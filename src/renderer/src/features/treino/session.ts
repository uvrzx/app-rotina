import { nowMinutes, toISO } from '../../core/dates';
import { blockRange, blocksOn, isBlockDone, toggleBlock } from '../../core/routine';
import type { State, TrainingPlan, TrainingSession, Workout } from '../../core/types';
import { findExercise } from '../fitness/exercises';
import { goalsFor, minutesOf, paceOf, prepare, trainedMuscles, type Options, type SessionExercise, type Step } from './plan';
import { newId } from '../../core/state';

/* O treino em curso. Tudo aqui é cálculo puro: quem guarda, apita e fala é o player. */

/** fazer espera a pessoa; preparar e descansar contam para trás; correr é a isometria ou o alongamento rodando. */
export type Phase = 'fazer' | 'preparar' | 'correr' | 'descansar' | 'fim';
export interface Active {
  id: string;
  plano: string;
  nome: string;
  foco: string | null;
  exercicios: SessionExercise[];
  passos: Step[];
  /** Um valor por passo; null ainda não foi feito. */
  valores: (number | null)[];
  metas: number[][];
  cargas: (number | null)[];
  /** Exercícios que a pessoa decidiu não fazer hoje. */
  pulados: number[];
  passo: number;
  fase: Phase;
  /** Início da fase, em ms, e quanto ela dura, em segundos. */
  desde: number;
  duracao: number;
  /** Repetições marcadas no contador antes de concluir a série. */
  contador: number | null;
  /** Último passo com número, para corrigir durante o descanso. */
  ultimo: number | null;
  inicio: number;
  fim: number | null;
  previsto: number;
  /** ms em que o treino ficou parado, fora da conta da duração. */
  parado: number;
  pausadoEm: number | null;
}

const HOLD_PREP = 5;
const SHORT_PREP = 3;
const DEFAULT_REST = 30;

export const stepAt = (a: Active): Step => a.passos[a.passo] ?? { ex: 0, serie: 0, lado: null, descanso: 0 };
export const exerciseAt = (a: Active, step = stepAt(a)): SessionExercise => a.exercicios[step.ex] as SessionExercise;
/** Número do passo dentro das metas do exercício: série e lado. */
export const goalIndex = (a: Active, step: Step): number => step.serie * (a.exercicios[step.ex]?.lados ? 2 : 1) + (step.lado ?? 0);
export const goalAt = (a: Active, step = stepAt(a)): number => a.metas[step.ex]?.[goalIndex(a, step)] ?? exerciseAt(a, step).min;
/** O número entra no histórico? Aquecimento e alongamento só passam. */
export const counts = (e: SessionExercise): boolean => !e.aquecimento && e.tipo !== 'tempo';

export function begin(state: State, plan: TrainingPlan, options: Options, now: number): Active {
  const { exercicios, passos, segundos } = prepare(plan, options);
  return {
    id: newId(), plano: plan.id, nome: plan.nome, foco: plan.foco, exercicios, passos, valores: passos.map(() => null),
    metas: exercicios.map((e) => goalsFor(state, e, plan.id)),
    cargas: exercicios.map((e) => state.fitness.workouts.findLast((w) => w.exercicio === e.nome)?.carga ?? null),
    pulados: [], passo: 0, fase: 'fazer', desde: now, duracao: 0, contador: null, ultimo: null, inicio: now, fim: null,
    previsto: minutesOf(segundos, paceOf(state, plan.id)), parado: 0, pausadoEm: null,
  };
}

const phase = (a: Active, fase: Phase, now: number, duracao = 0): Active => ({ ...a, fase, desde: now, duracao });
export const elapsed = (a: Active, now: number): number => ((a.pausadoEm ?? now) - a.desde) / 1000;
/** Segundos que faltam na fase, arredondados como um relógio mostra. */
export const secondsLeft = (a: Active, now: number): number => Math.max(0, Math.ceil(a.duracao - elapsed(a, now)));

/** Próximo passo em aberto: depois deste e, se não houver, o que ficou para trás. */
function nextOpen(a: Active, from: number): number | null {
  const open = a.passos.map((s, i) => (a.valores[i] === null && !a.pulados.includes(s.ex) ? i : -1)).filter((i) => i >= 0);
  return open.find((i) => i > from) ?? open[0] ?? null;
}
const end = (a: Active, now: number): Active => ({ ...phase(a, 'fim', now), fim: a.fim ?? now });

/** Fecha a série com o que saiu e já emenda o que vem depois. */
export function completeSet(a: Active, value: number, now: number): Active {
  const [step, e] = [stepAt(a), exerciseAt(a)];
  const done: Active = { ...a, valores: a.valores.with(a.passo, value), contador: null, ultimo: counts(e) ? a.passo : null };
  const next = nextOpen(done, a.passo);
  if (next === null) return end(done, now);
  const moved = { ...done, passo: next };
  // Alongamento emenda no seguinte sem precisar tocar em nada.
  if (e.tipo === 'tempo') return exerciseAt(moved).tipo === 'tempo' ? phase(moved, 'preparar', now, HOLD_PREP) : phase(moved, 'fazer', now);
  return phase(moved, 'descansar', now, step.descanso || DEFAULT_REST);
}

export const startTimed = (a: Active, now: number): Active => phase(a, 'preparar', now, exerciseAt(a).tipo === 'isometria' ? HOLD_PREP : SHORT_PREP);
export const ready = (a: Active, now: number): Active => phase(a, 'fazer', now);
/** Solta a isometria antes do máximo. */
export function release(a: Active, now: number): Active {
  const seconds = Math.round(elapsed(a, now));
  return seconds < 1 ? a : completeSet(a, Math.min(seconds, a.duracao), now);
}
/** Aumenta ou diminui o descanso que está correndo. */
export const stretchRest = (a: Active, by: number, now: number): Active => ({ ...a, duracao: Math.max(Math.floor(elapsed(a, now)) + 1, a.duracao + by) });

/** O relógio andou: devolve o treino na fase seguinte, ou o mesmo objeto se nada mudou. */
export function tick(a: Active, now: number): Active {
  if (a.pausadoEm !== null || a.fase === 'fazer' || a.fase === 'fim' || elapsed(a, now) < a.duracao) return a;
  if (a.fase === 'preparar') return phase(a, 'correr', now, exerciseAt(a).maximo ? 600 : exerciseAt(a).max);
  return a.fase === 'correr' ? completeSet(a, a.duracao, now) : ready(a, now);
}

/** O número que o contador mostra antes de concluir: o marcado, ou a meta. */
export const counterOf = (a: Active): number => a.contador ?? goalAt(a);
export const count = (a: Active, by: number): Active => ({ ...a, contador: Math.max(0, counterOf(a) + by) });
export const correctLast = (a: Active, by: number): Active =>
  (a.ultimo === null ? a : { ...a, valores: a.valores.with(a.ultimo, Math.max(0, (a.valores[a.ultimo] ?? 0) + by)) });
export const setLoad = (a: Active, carga: number | null): Active => ({ ...a, cargas: a.cargas.with(stepAt(a).ex, carga) });

const at = (a: Active, passo: number, now: number): Active => phase({ ...a, passo, contador: null }, 'fazer', now);
export function skipExercises(a: Active, which: (e: SessionExercise, i: number) => boolean, now: number): Active {
  // O que já foi feito inteiro continua feito.
  const open = (i: number) => a.passos.some((s, p) => s.ex === i && a.valores[p] === null);
  const skipped = { ...a, pulados: [...new Set([...a.pulados, ...a.exercicios.flatMap((e, i) => (which(e, i) && open(i) ? [i] : []))])] };
  const next = nextOpen(skipped, a.passo);
  return next === null ? end(skipped, now) : at(skipped, next, now);
}
export function jumpTo(a: Active, ex: number, now: number): Active {
  const back = { ...a, pulados: a.pulados.filter((i) => i !== ex) };
  const steps = back.passos.flatMap((s, i) => (s.ex === ex ? [i] : []));
  const target = steps.find((i) => back.valores[i] === null) ?? steps.at(-1);
  return target === undefined ? a : at({ ...back, valores: back.valores.with(target, null) }, target, now);
}
/** Desfaz a última série concluída. */
export function undoSet(a: Active, now: number): Active {
  const last = a.ultimo ?? a.valores.findLastIndex((v, i) => v !== null && i < a.passo);
  return last < 0 ? a : at({ ...a, valores: a.valores.with(last, null), ultimo: null, fim: null }, last, now);
}
/** Troca o exercício pela alternativa, com as séries e o descanso que já estavam no plano. */
export function swap(state: State, a: Active, now: number): Active {
  const { ex } = stepAt(a);
  const e = exerciseAt(a);
  const other = findExercise(findExercise(e.nome)?.troca ?? '');
  if (!other?.padrao) return a;
  const { tipo, min, max } = other.padrao;
  // Os passos continuam os mesmos, então os lados também.
  const next: SessionExercise = { ...e, nome: other.nome, tipo, min, max, linear: false, maximo: false };
  const mine = (i: number) => a.passos[i]?.ex === ex;
  return at({
    ...a, exercicios: a.exercicios.with(ex, next), metas: a.metas.with(ex, goalsFor(state, next, a.plano)), cargas: a.cargas.with(ex, null),
    valores: a.valores.map((v, i) => (mine(i) ? null : v)), ultimo: null,
  }, a.passos.findIndex((_, i) => mine(i)), now);
}

export const pause = (a: Active, now: number): Active => (a.pausadoEm === null && a.fase !== 'fim' ? { ...a, pausadoEm: now } : a);
export function resume(a: Active, now: number): Active {
  if (a.pausadoEm === null) return a;
  const stopped = now - a.pausadoEm;
  const back = { ...a, pausadoEm: null, desde: a.desde + stopped, parado: a.parado + stopped };
  // Ninguém continua uma isometria do meio: a série recomeça.
  return back.fase === 'correr' && exerciseAt(back).tipo === 'isometria' ? ready(back, now) : back;
}
export const finish = (a: Active, now: number): Active => end({ ...a, pausadoEm: null, parado: a.parado + (a.pausadoEm === null ? 0 : now - a.pausadoEm) }, now);

export const activeMinutes = (a: Active, now: number): number => Math.max(1, Math.round(((a.fim ?? a.pausadoEm ?? now) - a.inicio - a.parado) / 60_000));
/** Minutos que ainda faltam, pelo que já foi feito do previsto. */
export function minutesLeft(a: Active): number {
  const open = a.passos.filter((s, i) => a.valores[i] === null && !a.pulados.includes(s.ex)).length;
  return Math.round((a.previsto * open) / Math.max(1, a.passos.length));
}
export const valuesOf = (a: Active, ex: number): number[] => a.passos.flatMap((s, i) => (s.ex === ex && a.valores[i] !== null ? [a.valores[i] ?? 0] : []));
export const progressOf = (a: Active, ex: number): { feitas: number; total: number } => ({ feitas: valuesOf(a, ex).length, total: a.passos.filter((s) => s.ex === ex).length });

export type Review = Pick<TrainingSession, 'sensacao' | 'dores' | 'nota'>;
/** Leva o treino para os registros: cada exercício vira uma linha do histórico, e o bloco de treino da rotina fica feito. */
export function save(state: State, a: Active, review: Review, now: number): void {
  const data = toISO(new Date(a.inicio));
  state.fitness.sessoes.push({ id: a.id, plano: a.plano, nome: a.nome, data, minutos: activeMinutes(a, now), previsto: a.previsto, ...review, nota: review.nota.trim() });
  a.exercicios.forEach((e, ex) => {
    const valores = counts(e) ? valuesOf(a, ex).filter((v) => v > 0) : [];
    if (!valores.length) return;
    const workout: Workout = {
      id: newId(), exercicio: e.nome, series: Math.ceil(valores.length / (e.lados ? 2 : 1)), reps: Math.max(...valores), carga: a.cargas[ex] ?? null,
      valores, sessao: a.id, data, ...trainedMuscles(state, e.nome),
    };
    state.fitness.workouts.push(workout);
  });
  const minutes = nowMinutes(new Date(a.inicio));
  const distance = (start: number, finish: number) => (minutes < start ? start - minutes : Math.max(0, minutes - finish));
  const block = blocksOn(state, data).filter((b) => b.tag === 'treino' && !isBlockDone(state, data, b.id))
    .toSorted((x, y) => distance(blockRange(x).start, blockRange(x).end) - distance(blockRange(y).start, blockRange(y).end))[0];
  if (block) toggleBlock(state, data, block.id);
}
