import { contextBridge, ipcRenderer } from 'electron';
import type { Bridge } from '../shared/bridge';

const bridge: Bridge = {
  load: () => ipcRenderer.invoke('load') as ReturnType<Bridge['load']>,
  save: (json) => ipcRenderer.invoke('save', json) as Promise<void>,
  getSettings: () => ipcRenderer.invoke('getSettings') as ReturnType<Bridge['getSettings']>,
  setSettings: (settings) => ipcRenderer.invoke('setSettings', settings) as Promise<void>,
  openDataFolder: () => ipcRenderer.invoke('openDataFolder') as Promise<void>,
  openTrial: () => ipcRenderer.invoke('openTrial') as Promise<void>,
  setTheme: (theme) => ipcRenderer.invoke('setTheme', theme) as Promise<void>,
  showWindow: () => ipcRenderer.invoke('showWindow') as Promise<void>,
  reportError: (message) => ipcRenderer.invoke('reportError', message) as Promise<void>,
};

contextBridge.exposeInMainWorld('rotina', bridge);
