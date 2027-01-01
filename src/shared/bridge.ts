/** Contrato entre a janela (renderer) e o programa (processo principal). */
export interface LoadResult {
  json: string | null;
  /** Nome do backup usado quando o arquivo principal estava ilegível. */
  recoveredFrom: string | null;
}

export type ThemeChoice = 'light' | 'dark' | 'system';

export interface DesktopSettings {
  openAtLogin: boolean;
  closeToTray: boolean;
}

export interface Bridge {
  load(): Promise<LoadResult>;
  save(json: string): Promise<void>;
  /** `trial` marca a janela de teste, que começa vazia e some ao fechar. */
  getSettings(): Promise<DesktopSettings & { version: string; dataDir: string; trial: boolean }>;
  setSettings(settings: DesktopSettings): Promise<void>;
  openDataFolder(): Promise<void>;
  openTrial(): Promise<void>;
  setTheme(theme: ThemeChoice): Promise<void>;
  showWindow(): Promise<void>;
  reportError(message: string): Promise<void>;
}
