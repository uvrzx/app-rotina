import { addDays, daysBetween, weekday } from '../../core/dates';
import { newId } from '../../core/state';
import type { ISODate, PlanExercise, State, TrainingPlan, Workout } from '../../core/types';
import { findExercise, type Preset } from '../fitness/exercises';
import { lastWorkout } from '../fitness/training';

/* ---------- montar um treino ---------- */

const GENERIC: Preset = { tipo: 'reps', series: 3, min: 8, max: 12, descanso: 60, lados: false };
/** Lê "3-4x10-15, descanso 60-90s" da biblioteca. O que não der para entender fica no comum. */
export function presetFor(nome: string): Preset {
  const known = findExercise(nome);
  if (!known) return GENERIC;
  if (known.padrao) return known.padrao;
  const dose = /(\d+)(?:-(\d+))?\s*x\s*(\d+)(?:-(\d+))?\s*(s\b)?/.exec(known.dose);
  const rest = /descanso (\d+)(?:-(\d+))?\s*(min|s)/.exec(known.dose);
  const min = Number(dose?.[3] ?? GENERIC.min);
  const timed = !!dose?.[5];
  return {
    tipo: timed ? (known.tipo === 'mobilidade' ? 'tempo' : 'isometria') : 'reps',
    series: Number(dose?.[1] ?? GENERIC.series), min, max: Number(dose?.[4] ?? min),
    descanso: rest ? Number(rest[1]) * (rest[3] === 'min' ? 60 : 1) : GENERIC.descanso, lados: /cada (lado|perna)/.test(known.dose),
  };
}
export const planExercise = (nome: string, patch: Partial<PlanExercise> = {}): PlanExercise =>
  ({ id: newId(), nome, ...presetFor(nome), aquecimento: false, linear: false, teste: false, ...patch });

export const plansOn = (state: State, day: ISODate): TrainingPlan[] => state.fitness.planos.filter((p) => p.dias.includes(weekday(day)));
export const isPlanDone = (state: State, plan: TrainingPlan, day: ISODate): boolean => state.fitness.sessoes.some((s) => s.plano === plan.id && s.data === day);

export const CYCLE_WEEKS = 4;
/** Semana do ciclo, de 1 a 4. A última é a leve. */
export function cycleWeek(state: State, day: ISODate): number | null {
  const { ciclo } = state.fitness;
  if (!ciclo || day < ciclo) return null;
  return (Math.floor(daysBetween(ciclo, day) / 7) % CYCLE_WEEKS) + 1;
}

/* ---------- a sessão: o que fazer, em que ordem e em quanto tempo ---------- */

export interface SessionExercise extends PlanExercise { maximo: boolean }
export interface Step { ex: number; serie: number; lado: 0 | 1 | null; descanso: number }
export interface Options {
  /** Uma série a menos, e máximo nos exercícios de teste. */
  leve: boolean;
  aquecimento: boolean;
  /** Um exercício trabalha enquanto os músculos do outro descansam. */
  alternar: boolean;
  /** Tempo disponível, em minutos. null = completo. */
  minutos: number | null;
}
export interface Prepared { exercicios: SessionExercise[]; passos: Step[]; segundos: number }

export const SIDE_CHANGE = 10;
const TEST_REST = 180;
const FEW_SETS = 2;
const roundTo5 = (n: number) => Math.round(n / 5) * 5;
/** Segundos de uma série, contando a preparação. */
const work = (e: SessionExercise): number => (e.maximo ? 40 : e.tipo === 'reps' ? e.max * 4 + 8 : e.max + (e.tipo === 'isometria' ? 10 : 5));

const musclesOf = (nome: string) => { const known = findExercise(nome); return { primary: known?.primary ?? [], all: [...(known?.primary ?? []), ...(known?.secondary ?? [])] }; };
/** Dá para alternar quando o principal de um não trabalha no outro. */
function canPair(a: SessionExercise, b: SessionExercise, foco: string | null): boolean {
  if ([a, b].some((e) => e.aquecimento || e.maximo || e.tipo === 'tempo' || e.id === foco)) return false;
  const [x, y] = [musclesOf(a.nome), musclesOf(b.nome)];
  return x.primary.length > 0 && y.primary.length > 0 && Math.abs(a.series - b.series) <= 1
    && !x.primary.some((m) => y.all.includes(m)) && !y.primary.some((m) => x.all.includes(m));
}

export function buildSteps(list: SessionExercise[], foco: string | null, alternar: boolean): Step[] {
  const steps: Step[] = [];
  const used = new Set<number>();
  // Nada atravessa o foco: um exercício puxado para antes dele o encontraria já cansado.
  const main = list.findIndex((e) => e.id === foco);
  const sameSide = (i: number, k: number) => main < 0 || (i < main) === (k < main);
  const addSet = (ex: number, serie: number, descanso: number) => {
    if (!list[ex]?.lados) steps.push({ ex, serie, lado: null, descanso });
    else steps.push({ ex, serie, lado: 0, descanso: SIDE_CHANGE }, { ex, serie, lado: 1, descanso });
  };
  list.forEach((a, i) => {
    if (used.has(i)) return;
    const j = alternar ? list.findIndex((b, k) => k > i && !used.has(k) && sameSide(i, k) && canPair(a, b, foco)) : -1;
    const b = list[j];
    if (!b) { for (let s = 0; s < a.series; s++) addSet(i, s, a.descanso); return; }
    used.add(j);
    // Cada um ainda descansa o que precisa: parte disso é a série do outro.
    const rest = Math.max(20, roundTo5((Math.max(a.descanso, b.descanso) - Math.min(work(a), work(b))) / 2));
    for (let s = 0; s < Math.max(a.series, b.series); s++) {
      if (s < a.series) addSet(i, s, rest);
      if (s < b.series) addSet(j, s, rest);
    }
  });
  return steps;
}
const duration = (list: SessionExercise[], steps: Step[]): number =>
  steps.reduce((total, s, i) => { const e = list[s.ex]; return total + (e ? work(e) : 0) + (i < steps.length - 1 ? s.descanso : 0); }, 0);

/** Encolhe o treino até caber: primeiro séries dos acessórios, do fim para o começo; depois eles saem. O foco é o último a perder. */
function shorten(list: SessionExercise[], foco: string | null, seconds: number, alternar: boolean): SessionExercise[] {
  let kept = list;
  const less = (e: SessionExercise) => { kept = kept.map((x) => (x === e ? { ...x, series: x.series - 1 } : x)); };
  while (duration(kept, buildSteps(kept, foco, alternar)) > seconds) {
    const extra = (e: SessionExercise) => !e.aquecimento && e.id !== foco;
    const trim = kept.findLast((e) => extra(e) && e.series > FEW_SETS);
    if (trim) { less(trim); continue; }
    const drop = kept.filter((e) => !e.aquecimento).length > 1 ? kept.findLast(extra) : undefined;
    const warm = kept.findLast((e) => e.aquecimento);
    const main = kept.findLast((e) => e.series > FEW_SETS);
    if (drop) kept = kept.filter((e) => e !== drop);
    else if (main) less(main);
    else if (warm && kept.length > 1) kept = kept.filter((e) => e !== warm);
    else break;
  }
  return kept;
}

export function prepare(plan: TrainingPlan, { leve, aquecimento, alternar, minutos }: Options): Prepared {
  let list = plan.exercicios.filter((e) => aquecimento || !e.aquecimento).map((e): SessionExercise => {
    if (leve && e.teste) return { ...e, series: 1, descanso: TEST_REST, maximo: true };
    return { ...e, series: leve && e.series > 1 ? e.series - 1 : e.series, maximo: false };
  });
  if (minutos !== null) list = shorten(list, plan.foco, minutos * 60, alternar);
  const passos = buildSteps(list, plan.foco, alternar);
  return { exercicios: list, passos, segundos: duration(list, passos) };
}

/** Quanto a pessoa costuma levar em relação ao previsto, pelas últimas vezes deste treino. */
export function paceOf(state: State, plano: string): number {
  const last = state.fitness.sessoes.filter((s) => s.plano === plano && s.previsto > 0 && s.minutos > 0).slice(-3);
  if (!last.length) return 1;
  return Math.min(1.6, Math.max(0.7, last.reduce((sum, s) => sum + s.minutos / s.previsto, 0) / last.length));
}
export const minutesOf = (seconds: number, pace = 1): number => Math.max(1, Math.round((seconds * pace) / 60));

/* ---------- histórico e metas ---------- */

/** Vezes anteriores com série por série, da mais antiga para a mais nova. Com `plano`, só as daquele treino. */
export function historyOf(state: State, nome: string, plano?: string): (Workout & { valores: number[] })[] {
  const planOf = new Map(state.fitness.sessoes.map((s) => [s.id, s.plano]));
  return state.fitness.workouts
    .filter((w): w is Workout & { valores: number[] } => w.exercicio === nome && !!w.valores?.length && (plano === undefined || planOf.get(w.sessao ?? '') === plano))
    .toSorted((a, b) => a.data.localeCompare(b.data));
}
export const bestOf = (list: { valores: number[] }[]): number => Math.max(0, ...list.flatMap((w) => w.valores));
export const total = (values: (number | null)[]): number => values.reduce<number>((sum, v) => sum + (v ?? 0), 0);
export const unitOf = (tipo: PlanExercise['tipo']): string => (tipo === 'reps' ? '' : ' s');
export const rangeOf = (e: Pick<PlanExercise, 'min' | 'max' | 'tipo'>): string =>
  `${e.min === e.max || e.tipo === 'tempo' ? e.max : `${e.min} a ${e.max}`}${unitOf(e.tipo)}`;

/** Meta de cada série, pela última vez. Nos lineares, quem completou tudo sobe 1 na série mais baixa. */
export function goalsFor(state: State, e: SessionExercise, plano: string): number[] {
  const count = e.series * (e.lados ? 2 : 1);
  const last = historyOf(state, e.nome, e.linear ? plano : undefined).at(-1)?.valores ?? [];
  const goals = Array.from({ length: count }, (_, i) => Math.min(e.max, Math.max(e.min, last[i] ?? e.min)));
  if (e.linear && last.length >= count && last.slice(0, count).every((v) => v >= e.min)) {
    const low = Math.min(...goals);
    if (low < e.max) goals[goals.indexOf(low)] = low + 1;
  }
  return goals;
}

/** Duas vezes seguidas no topo da faixa em todas as séries: hora da versão seguinte. */
export function readyFor(state: State, e: PlanExercise): string | null {
  const next = findExercise(e.nome)?.proximo;
  const last = historyOf(state, e.nome).slice(-2);
  const enough = Math.min(e.series, 3) * (e.lados ? 2 : 1);
  return next && last.length === 2 && last.every((w) => w.valores.length >= enough && w.valores.every((v) => v >= e.max)) ? next : null;
}

/** Músculos de quem não está na biblioteca vêm do último registro. */
export const trainedMuscles = (state: State, nome: string): { primary: string[]; secondary: string[] } => {
  const source = findExercise(nome) ?? lastWorkout(state, nome);
  return { primary: source?.primary ?? [], secondary: source?.secondary ?? [] };
};

/** Próximo dia com treino, a partir de amanhã. */
export function nextPlan(state: State, today: ISODate): { plan: TrainingPlan; day: ISODate } | null {
  for (let i = 1; i <= 7; i++) {
    const day = addDays(today, i);
    const plan = plansOn(state, day).at(-1);
    if (plan) return { plan, day };
  }
  return null;
}
