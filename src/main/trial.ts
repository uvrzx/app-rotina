import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { app } from 'electron';

/** Esta é a janela de teste, aberta por outro Rotina. */
export const IS_TRIAL = process.env['ROTINA_TESTE'] === '1';
let openDir: string | null = null;

/** Abre outro Rotina em uma pasta vazia, como para quem acabou de instalar. Os dados daqui não são lidos nem gravados por ele. */
export const openTrial = (): Promise<void> => new Promise((resolve, reject) => {
  // Com uma já aberta, repetir a pasta só traz a janela dela para a frente.
  const dir = openDir ?? mkdtempSync(join(app.getPath('temp'), 'rotina-teste-'));
  // Fechar a janela encerra o teste, em vez de deixá-lo perto do relógio.
  if (!openDir) writeFileSync(join(dir, 'programa.json'), JSON.stringify({ closeToTray: false }));
  const child = spawn(process.execPath, app.isPackaged ? [] : [app.getAppPath()], { env: { ...process.env, ROTINA_DATA_DIR: dir, ROTINA_TESTE: '1' }, stdio: 'ignore' });
  child.once('spawn', resolve);
  child.on('error', reject);
  if (openDir) return;
  openDir = dir;
  child.once('exit', () => {
    openDir = null;
    // O que sobrar fica na pasta temporária, que o Windows limpa.
    rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => undefined);
  });
  app.once('will-quit', () => child.kill());
});
