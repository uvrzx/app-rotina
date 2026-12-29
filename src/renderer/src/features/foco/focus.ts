import { useEffect, useReducer, useSyncExternalStore } from 'react';
import { nowMinutes, toISO, weekday } from '../../core/dates';
import { blockMinutes, blocksOn, currentAndNext, isBlockDone, toggleBlock } from '../../core/routine';
import { getState, update } from '../../core/store';
import { isOpen, tasksAt, type Ref } from '../../core/tasks';
import type { ISODate, State } from '../../core/types';
import { changeStatus } from '../../ui/overlay';

export type FocusTarget = { kind: 'block'; id: string; date: ISODate } | { kind: 'task'; ref: Exclude<Ref, { kind: 'item' }> };
/** Rodando: `deadline` marca o fim, e o relógio do computador manda. Parado: vale `remaining`, em segundos. */
interface Session { target: FocusTarget; minutes: number; remaining: number; deadline: number | null }

const KEY = 'rotina_foco';
const LONG_BLOCK = 60;
export const TASK_MINUTES = 25;

function read(): Session | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null;
    if (!saved?.target) return null;
    return saved.deadline && saved.deadline <= Date.now() ? { ...saved, remaining: 0, deadline: null } : saved;
  } catch {
    return null;
  }
}

let session = read();
let timer: ReturnType<typeof setTimeout> | undefined;
let onEnd: (target: FocusTarget) => void = () => undefined;
const listeners = new Set<() => void>();

function set(next: Session | null): void {
  session = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  schedule();
  listeners.forEach((listener) => listener());
}
function schedule(): void {
  clearTimeout(timer);
  if (!session?.deadline) return;
  timer = setTimeout(() => {
    if (!session) return;
    const { target } = session;
    set({ ...session, remaining: 0, deadline: null });
    onEnd(target);
  }, session.deadline - Date.now());
}
schedule();

export const onFocusEnd = (listener: typeof onEnd): void => { onEnd = listener; };
export const useFocus = (): Session | null =>
  useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, () => session);

export const sameTarget = (a: FocusTarget | undefined, b: FocusTarget): boolean => JSON.stringify(a) === JSON.stringify(b);
const secondsLeft = (s: Session): number => (s.deadline ? Math.max(0, Math.ceil((s.deadline - Date.now()) / 1000)) : s.remaining);

/** Segundos que faltam, renovados enquanto o foco roda. */
export function useSecondsLeft(): number {
  const current = useFocus();
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const deadline = current?.deadline;
  useEffect(() => {
    if (!deadline) return;
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [deadline]);
  return current ? secondsLeft(current) : 0;
}

/** Nome e duração sugerida do alvo. Undefined quando ele foi concluído ou não existe mais. */
export function describe(state: State, target: FocusTarget): { name: string; minutes: number } | undefined {
  if (target.kind === 'task') {
    const task = tasksAt(state, target.ref).find((t) => t.id === target.ref.id);
    return task && isOpen(task) ? { name: task.titulo, minutes: TASK_MINUTES } : undefined;
  }
  const block = state.routine[weekday(target.date)]?.find((b) => b.id === target.id);
  if (!block || isBlockDone(state, target.date, block.id)) return undefined;
  const minutes = blockMinutes(block);
  return { name: block.nome, minutes: minutes && minutes <= LONG_BLOCK ? minutes : 45 };
}

/** Sem foco escolhido, sugere o bloco de agora ou o próximo ainda aberto. */
export function suggestion(state: State, now: Date): FocusTarget | undefined {
  const date = toISO(now);
  const open = blocksOn(state, date).filter((b) => b.hora_fim && !isBlockDone(state, date, b.id));
  const { current, next } = currentAndNext(open, nowMinutes(now));
  const block = current ?? next;
  return block && { kind: 'block', id: block.id, date };
}

/** Prepara o alvo com a duração pedida, sem começar a contar. */
export const prepareFocus = (target: FocusTarget, minutes: number): void => set({ target, minutes, remaining: minutes * 60, deadline: null });

/** Começa, ou retoma de onde parou se for o mesmo alvo. */
export function startFocus(target: FocusTarget, minutes = describe(getState(), target)?.minutes ?? TASK_MINUTES): void {
  const resumed = session && sameTarget(session.target, target) && secondsLeft(session) > 0 ? session : { target, minutes, remaining: minutes * 60, deadline: null };
  set({ ...resumed, deadline: Date.now() + secondsLeft(resumed) * 1000 });
}
export function pauseFocus(): void {
  if (session) set({ ...session, remaining: secondsLeft(session), deadline: null });
}
export const clearFocus = (): void => set(null);

export function completeTarget(target: FocusTarget): void {
  if (session && sameTarget(session.target, target)) clearFocus();
  if (target.kind === 'task') changeStatus(target.ref, 'concluido');
  else update((s) => { if (!isBlockDone(s, target.date, target.id)) toggleBlock(s, target.date, target.id); });
}

export function clock(seconds: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  return `${hours ? `${hours}:` : ''}${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}
