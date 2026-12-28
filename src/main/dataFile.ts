import { copyFile, mkdir, open, readFile, readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { LoadResult } from '../shared/bridge';

const FILE = 'rotina.json';
const BACKUPS_KEPT = 30;

function isStateJson(json: string): boolean {
  try {
    const value: unknown = JSON.parse(json);
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  } catch {
    return false;
  }
}

function hasCode(error: unknown, ...codes: string[]): boolean {
  return error instanceof Error && 'code' in error && codes.includes(String(error.code));
}

/** Guarda os dados em um arquivo JSON: gravação atômica, uma cópia por dia e recuperação automática. */
export class DataFile {
  readonly #file: string;
  readonly #backups: string;
  #pending: string | null = null;
  #writing: Promise<void> | null = null;
  #lastBackupDay = '';

  constructor(readonly dir: string) {
    this.#file = join(dir, FILE);
    this.#backups = join(dir, 'backups');
  }

  async load(): Promise<LoadResult> {
    await mkdir(this.#backups, { recursive: true });
    const json = await readFile(this.#file, 'utf8').catch((error: unknown) => {
      if (hasCode(error, 'ENOENT')) return null;
      throw error;
    });
    if (json !== null && isStateJson(json)) return { json, recoveredFrom: null };

    if (json !== null) await rename(this.#file, join(this.dir, `rotina-ilegivel-${Date.now()}.json`));
    for (const name of await this.#backupNames()) {
      const backup = await readFile(join(this.#backups, name), 'utf8');
      if (!isStateJson(backup)) continue;
      // De volta ao disco já: a pessoa pode fechar o programa sem alterar nada.
      await this.#writeAtomic(backup);
      return { json: backup, recoveredFrom: name };
    }
    return { json: null, recoveredFrom: json === null ? null : 'nenhum backup' };
  }

  /** Só a versão mais recente importa: gravações pedidas durante outra gravação viram uma só. */
  save(json: string): Promise<void> {
    if (!isStateJson(json)) return Promise.reject(new TypeError('Conteúdo inválido para salvar'));
    this.#pending = json;
    this.#writing ??= this.#drain();
    return this.#writing;
  }

  /** Termina o que estiver em curso e tenta de novo o que tiver falhado. */
  async flush(): Promise<void> {
    await this.#writing?.catch(() => undefined);
    if (this.#pending !== null) await this.#drain();
  }

  async #drain(): Promise<void> {
    try {
      while (this.#pending !== null) {
        const json = this.#pending;
        this.#pending = null;
        try {
          await this.#backupOncePerDay();
          await this.#writeAtomic(json);
        } catch (error) {
          this.#pending ??= json;
          throw error;
        }
      }
    } finally {
      this.#writing = null;
    }
  }

  async #writeAtomic(json: string): Promise<void> {
    const temp = `${this.#file}.tmp`;
    const handle = await open(temp, 'w');
    try {
      await handle.writeFile(json, 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
    // No Windows, antivírus e indexador seguram o arquivo por instantes.
    for (let attempt = 1; ; attempt++) {
      try {
        await rename(temp, this.#file);
        return;
      } catch (error) {
        if (attempt === 5 || !hasCode(error, 'EPERM', 'EBUSY', 'EACCES')) throw error;
        await sleep(attempt * 50);
      }
    }
  }

  async #backupOncePerDay(): Promise<void> {
    const day = new Date().toLocaleDateString('sv');
    if (day === this.#lastBackupDay) return;
    await mkdir(this.#backups, { recursive: true });
    const names = await this.#backupNames();
    const name = `rotina-${day}.json`;
    if (!names.includes(name)) {
      try {
        await copyFile(this.#file, join(this.#backups, name));
      } catch (error) {
        if (!hasCode(error, 'ENOENT')) throw error;
      }
      await Promise.all(names.slice(BACKUPS_KEPT - 1).map((old) => rm(join(this.#backups, old))));
    }
    this.#lastBackupDay = day;
  }

  async #backupNames(): Promise<string[]> {
    const names = await readdir(this.#backups);
    return names.filter((name) => /^rotina-\d{4}-\d{2}-\d{2}\.json$/.test(name)).sort().reverse();
  }
}
