import { appendFileSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';

const MAX_BYTES = 1_000_000;

/** Ponto único de registro de erros. Síncrono de propósito: também roda quando o programa está caindo. */
export function logError(context: string, error: unknown): void {
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  const line = `${new Date().toISOString()} [${context}] ${detail}\n`;
  console.error(line);
  try {
    const file = join(app.getPath('userData'), 'erros.log');
    if ((statSync(file, { throwIfNoEntry: false })?.size ?? 0) > MAX_BYTES) renameSync(file, `${file}.1`);
    appendFileSync(file, line);
  } catch (writeError) {
    console.error('Não foi possível gravar erros.log', writeError);
  }
}
