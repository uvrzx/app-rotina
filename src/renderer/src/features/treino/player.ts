import { useEffect, useReducer, useSyncExternalStore } from 'react';
import { getState, update } from '../../core/store';
import type { TrainingPlan } from '../../core/types';
import { rangeOf, type Options } from './plan';
import { begin, elapsed, exerciseAt, goalAt, pause, save, secondsLeft, stepAt, tick, type Active, type Review } from './session';
import { beep, chime, hush, speak } from './sound';

/** Andamento do aparelho, como o foco: sobrevive a fechar o programa e fica fora de backup e de desfazer. */
const KEY = 'rotina_treino';
const SAVE_EVERY_MS = 10_000;
/** Ficou mais que isso sem o programa aberto: o tempo parado não conta. */
const AWAY_MS = 60_000;

function read(): Active | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { treino: Active; visto: number } | null;
    if (!saved?.treino.passos.length) return null;
    return Date.now() - saved.visto > AWAY_MS ? pause(saved.treino, saved.visto) : saved.treino;
  } catch {
    return null;
  }
}

let active = read();
let savedAt = 0;
let lastCue = '';
let timer: ReturnType<typeof setInterval> | undefined;
let lock: WakeLockSentinel | null = null;
const listeners = new Set<() => void>();

function store(): void {
  savedAt = Date.now();
  try {
    if (active) localStorage.setItem(KEY, JSON.stringify({ treino: active, visto: savedAt }));
    else localStorage.removeItem(KEY);
  } catch { /* sem espaço: o treino segue, só não sobrevive a fechar */ }
}

/** A tela não pode apagar no meio de uma série. */
async function keepAwake(on: boolean): Promise<void> {
  try {
    if (on && !lock && !document.hidden) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    if (!on) await lock?.release();
  } catch { /* o sistema pode recusar, por exemplo com bateria baixa */ }
}
document.addEventListener('visibilitychange', () => void keepAwake(running()));

const running = (): boolean => active !== null && active.fase !== 'fim' && active.pausadoEm === null;

const setText = (a: Active): string => { const s = stepAt(a); const e = exerciseAt(a); return [e.series > 1 && `série ${s.serie + 1} de ${e.series}`, s.lado !== null && (s.lado ? 'lado direito' : 'lado esquerdo')].filter(Boolean).join(', '); };
const goalText = (a: Active): string => { const e = exerciseAt(a); return e.maximo ? 'no máximo' : e.tipo === 'reps' ? `${e.aquecimento ? rangeOf(e) : goalAt(a)} repetições` : `${e.tipo === 'tempo' ? e.max : goalAt(a)} segundos`; };

/** O que dizer quando a fase muda. */
function announce(a: Active, before: Active | null): void {
  const e = exerciseAt(a);
  if (a.fase === 'fim') { chime(); speak('Treino feito.'); return; }
  if (a.fase === 'descansar') { beep(660, 0.2); speak(`Descanse ${a.duracao} segundos. Depois, ${e.nome}, ${[setText(a), goalText(a)].filter(Boolean).join(', ')}.`); }
  if (a.fase === 'fazer' && (!before || before.fase === 'descansar')) { beep(1200, 0.35); speak(`${e.nome}. ${goalText(a)}.`); }
  if (a.fase === 'preparar') speak(`Prepare: ${e.nome}${stepAt(a).lado === null ? '' : `, ${setText(a)}`}.`);
  if (a.fase === 'correr') beep(1200, 0.35);
}

/** Bipes do relógio: os três últimos segundos, a meta da isometria e cada cinco segundos dela. */
function cue(a: Active, now: number): void {
  const e = exerciseAt(a);
  const holding = a.fase === 'correr' && e.tipo === 'isometria';
  const second = holding ? Math.floor(elapsed(a, now)) : secondsLeft(a, now);
  const key = `${a.passo}-${a.fase}-${second}`;
  if (key === lastCue || a.fase === 'fazer' || a.fase === 'fim') return;
  lastCue = key;
  if (holding) { if (second === goalAt(a)) { beep(990, 0.2); speak('Meta.'); } else if (second && second % 5 === 0) beep(520, 0.07); }
  else if (second > 0 && second <= 3) beep(700, 0.09);
}

function set(next: Active | null): void {
  const before = active;
  if (next === before) return;
  active = next;
  if (next && (next.fase !== before?.fase || next.passo !== before.passo) && next.pausadoEm === null) announce(next, before);
  if (!next || next.pausadoEm !== null) hush();
  store();
  schedule();
  listeners.forEach((listener) => listener());
}

function schedule(): void {
  void keepAwake(running());
  clearInterval(timer);
  if (!running()) return;
  timer = setInterval(() => {
    if (!active) return;
    const now = Date.now();
    set(tick(active, now));
    cue(active, now);
    if (now - savedAt > SAVE_EVERY_MS) store();
  }, 200);
}
schedule();

export const useTraining = (): Active | null =>
  useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, () => active);

/** Redesenha a cada quarto de segundo enquanto um relógio corre. */
export function useClock(on: boolean): number {
  const [now, next] = useReducer(() => Date.now(), 0, () => Date.now());
  useEffect(() => {
    if (!on) return;
    next();
    const interval = setInterval(next, 250);
    return () => clearInterval(interval);
  }, [on]);
  return now;
}

export const startTraining = (plan: TrainingPlan, options: Options): void => set(begin(getState(), plan, options, Date.now()));
/** Aplica um passo da sessão com a hora de agora. */
export const act = (change: (a: Active, now: number) => Active): void => { if (active) set(change(active, Date.now())); };
export function saveTraining(review: Review): void {
  const done = active;
  if (!done) return;
  update((s) => save(s, done, review, Date.now()));
  set(null);
}
/** Joga fora o treino em curso e devolve como trazê-lo de volta. */
export function discardTraining(): () => void {
  const discarded = active && pause(active, Date.now());
  set(null);
  return () => { if (!active) set(discarded); };
}
