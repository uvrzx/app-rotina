import { useSyncExternalStore } from 'react';
import type { Bridge } from '../../../shared/bridge';
import { todayISO } from './dates';
import { defaultState, NewerVersionError, readState, versionOf } from './state';
import type { State } from './types';

declare global {
  interface Window { rotina?: Bridge }
}

const WEB_KEY = 'rotina2026_v1';
const HISTORY_LIMIT = 20;

let state: State = defaultState();
/** Ninguém usou o programa aqui ainda: não há nada salvo nem editado. */
let blank = true;
export const isBlank = (): boolean => blank;
const past: State[] = [];
const listeners = new Set<() => void>();
let onSaveError: (error: unknown) => void = () => undefined;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const emit = () => listeners.forEach((listener) => listener());

export const useStore = (): State => useSyncExternalStore(subscribe, () => state);
export const getState = (): State => state;

async function persist(): Promise<void> {
  const json = JSON.stringify(state);
  try {
    if (window.rotina) await window.rotina.save(json);
    else localStorage.setItem(WEB_KEY, json);
  } catch (error) {
    onSaveError(error);
  }
}

function commit(next: State): void {
  blank = false;
  state = next;
  emit();
  void persist();
}

/** Única porta de escrita: altera uma cópia, avisa a tela, salva e guarda a versão anterior para desfazer. */
export function update(change: (draft: State) => void): void {
  const draft = structuredClone(state);
  change(draft);
  replaceState(draft);
}

export function undo(): boolean {
  const previous = past.pop();
  if (previous) commit(previous);
  return previous !== undefined;
}

function replaceState(next: State): void {
  // A primeira gravação não tem passado: desfazer não pode voltar ao programa vazio.
  if (!blank) past.push(state);
  if (past.length > HISTORY_LIMIT) past.shift();
  commit(next);
}

/** Carrega os dados salvos. Devolve um aviso quando foi preciso recuperar algo. */
export async function loadStore(reportSaveError: (error: unknown) => void): Promise<string | null> {
  onSaveError = reportSaveError;
  if (window.rotina) {
    const { json, recoveredFrom } = await window.rotina.load();
    if (json) { state = readState(JSON.parse(json)); blank = false; }
    return recoveredFrom && `O arquivo de dados faltava ou estava danificado. Recuperado de: ${recoveredFrom}.`;
  }

  const saved = localStorage.getItem(WEB_KEY);
  window.addEventListener('storage', (event) => {
    // Outra aba salvou: fica valendo o estado mais recente.
    if (event.key !== WEB_KEY || !event.newValue) return;
    state = readState(JSON.parse(event.newValue));
    blank = false;
    past.length = 0;
    emit();
  });
  if (!saved) return null;
  let version: number;
  try {
    const parsed: unknown = JSON.parse(saved);
    version = versionOf(parsed);
    state = readState(parsed);
    blank = false;
  } catch (error) {
    // Começar do zero faria a primeira edição gravar por cima dos dados mais novos.
    if (error instanceof NewerVersionError) throw error;
    localStorage.setItem(`${WEB_KEY}_ilegivel_${Date.now()}`, saved);
    return 'Os dados salvos não puderam ser lidos. Uma cópia foi guardada neste navegador e o app recomeçou do zero.';
  }

  // Uma cópia por migração, sem substituir a que já existe: ela é o caminho de volta para a versão anterior.
  const copyKey = `${WEB_KEY}_antes_da_v${state.version}`;
  if (version >= state.version || localStorage.getItem(copyKey) !== null) return null;
  try {
    localStorage.setItem(copyKey, saved);
    return null;
  } catch {
    return 'Não houve espaço neste navegador para guardar uma cópia dos dados antigos. Exporte seus dados em Ajustes.';
  }
}

export function exportState(): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `rotina-${todayISO()}.json` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function importState(file: File): Promise<void> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  replaceState(readState(parsed));
}
