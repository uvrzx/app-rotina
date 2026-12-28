import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { DataFile } from '../../src/main/dataFile';

let dir: string;
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'rotina-')); });
afterEach(() => rm(dir, { recursive: true, force: true }));
const today = () => `rotina-${new Date().toLocaleDateString('sv')}.json`;

it('começa vazio e devolve o que foi salvo', async () => {
  const file = new DataFile(dir);
  expect(await file.load()).toEqual({ json: null, recoveredFrom: null });
  await file.save('{"a":1}');
  expect(await new DataFile(dir).load()).toEqual({ json: '{"a":1}', recoveredFrom: null });
});

it('várias gravações seguidas terminam na mais recente', async () => {
  const file = new DataFile(dir);
  await file.load();
  await Promise.all([1, 2, 3, 4, 5].map((n) => file.save(`{"n":${n}}`)));
  await file.save('{"n":6}');
  expect(await readFile(join(dir, 'rotina.json'), 'utf8')).toBe('{"n":6}');
  expect((await readdir(dir)).filter((f) => f.endsWith('.tmp'))).toEqual([]);
});

it('recupera do backup mais novo e guarda o arquivo estragado', async () => {
  await new DataFile(dir).load();
  await writeFile(join(dir, 'rotina.json'), '{"a":');
  await writeFile(join(dir, 'backups/rotina-2026-12-26.json'), '{"dia":26}');
  await writeFile(join(dir, 'backups/rotina-2026-12-27.json'), 'lixo');
  expect(await new DataFile(dir).load()).toEqual({ json: '{"dia":26}', recoveredFrom: 'rotina-2026-12-26.json' });
  expect((await readdir(dir)).some((f) => f.startsWith('rotina-ilegivel-'))).toBe(true);
  expect(await new DataFile(dir).load()).toEqual({ json: '{"dia":26}', recoveredFrom: null });
});

it('recupera também quando o arquivo principal sumiu', async () => {
  await new DataFile(dir).load();
  await writeFile(join(dir, 'backups/rotina-2026-12-26.json'), '{"dia":26}');
  expect((await new DataFile(dir).load()).json).toBe('{"dia":26}');
});

it('ao sair, tenta de novo a gravação que falhou', async () => {
  const file = new DataFile(dir);
  await file.load();
  await mkdir(join(dir, 'rotina.json.tmp'));
  await expect(file.save('{"n":1}')).rejects.toThrow();
  await rm(join(dir, 'rotina.json.tmp'), { recursive: true });
  await file.flush();
  expect(await readFile(join(dir, 'rotina.json'), 'utf8')).toBe('{"n":1}');
});

it('faz uma cópia por dia e mantém as 30 mais novas', async () => {
  const file = new DataFile(dir);
  await file.load();
  for (let d = 1; d <= 31; d++) await writeFile(join(dir, `backups/rotina-2020-01-${String(d).padStart(2, '0')}.json`), '{}');
  await writeFile(join(dir, 'rotina.json'), '{"antes":1}');
  await file.save('{"depois":1}');
  const names = await readdir(join(dir, 'backups'));
  expect(names).toHaveLength(30);
  expect(names).not.toContain('rotina-2020-01-02.json');
  expect(await readFile(join(dir, 'backups', today()), 'utf8')).toBe('{"antes":1}');
});

it('recusa gravar algo que não é o estado', async () => {
  const file = new DataFile(dir);
  await file.load();
  await expect(file.save('[]')).rejects.toThrow('inválido');
  await expect(file.save('undefined')).rejects.toThrow('inválido');
  await file.save('{"ok":1}');
});
