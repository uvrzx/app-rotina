import { useSyncExternalStore } from 'react';
import { getState, undo, update } from '../core/store';
import { setStatus, type Place, type Ref } from '../core/tasks';
import type { Payment } from '../core/finance';
import type { ISODate, State, Status, Transaction } from '../core/types';

/** Janela aberta por cima da página. Só existe uma por vez. */
export type Overlay =
  | { type: 'task'; ref: Exclude<Ref, { kind: 'item' }> }
  | { type: 'newTask'; at: Place; status?: Status; prazo?: ISODate | null }
  | { type: 'item'; ref: Extract<Ref, { kind: 'item' }> }
  | { type: 'routineBlock'; id: string | null; day: number; start?: string }
  | { type: 'transaction'; id: string | null; preset?: Partial<Transaction> }
  | { type: 'workout'; exercicio?: string }
  | { type: 'measures' }
  | { type: 'palette' }
  | { type: 'settings' }
  | { type: 'tabs' }
  | { type: 'teams' }
  | { type: 'team'; id: string }
  | { type: 'plan'; id: string | null }
  | { type: 'planTemplates' };

export interface Toast { id: number; text: string; action?: { label: string; run: () => void }; tone?: 'error' }

/** openId distingue duas aberturas seguidas da mesma janela. */
type OpenOverlay = Overlay & { openId: number };
let overlay: OpenOverlay | null = null;
let nextOpen = 1;
let toasts: Toast[] = [];
let nextToast = 1;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); };
const emit = () => listeners.forEach((listener) => listener());

export const useOverlay = () => useSyncExternalStore(subscribe, () => overlay);
export const useToasts = () => useSyncExternalStore(subscribe, () => toasts);

export function open(next: Overlay): void { overlay = { ...next, openId: nextOpen++ }; emit(); }
export const currentOverlay = (): OpenOverlay | null => overlay;
/** Fecha depois da animação de saída, a menos que outra janela já tenha tomado o lugar. */
export function closeAfterExit(leaving: OpenOverlay | null): void {
  setTimeout(() => { if (overlay === leaving) { overlay = null; emit(); } }, 160);
}
export const openRef = (ref: Ref): void => open(ref.kind === 'item' ? { type: 'item', ref } : { type: 'task', ref });

export function dismissToast(id: number): void { toasts = toasts.filter((t) => t.id !== id); emit(); }
export function toast(text: string, options: Omit<Toast, 'id' | 'text'> = {}): void {
  const id = nextToast++;
  toasts = [...toasts.slice(-2), { id, text, ...options }];
  emit();
  setTimeout(() => dismissToast(id), options.tone === 'error' ? 12_000 : 6000);
}

/** Altera os dados e oferece desfazer: substitui os antigos "tem certeza?". */
export function act(message: string, change: (draft: State) => void): void {
  update(change);
  const result = getState();
  toast(message, {
    action: {
      label: 'Desfazer',
      run: () => { if (getState() === result) undo(); else toast('Já houve outra alteração. Use Ctrl+Z para voltar passo a passo.'); },
    },
  });
}

export function announcePayment({ bill, next }: Payment): void {
  toast(`“${bill.texto}” paga${next ? '. A do próximo mês já está na lista' : ''}`, {
    action: bill.valor === null ? undefined : {
      label: 'Lançar como despesa',
      run: () => open({ type: 'transaction', id: null, preset: { valor: bill.valor ?? 0, obs: bill.texto } }),
    },
  });
}
/** Muda o status de qualquer tarefa ou item, de qualquer tela. */
export function changeStatus(ref: Ref, status: Status): void {
  let payment: Payment | undefined;
  update((s) => { payment = setStatus(s, ref, status); });
  if (payment) announcePayment(payment);
}
