import { addDays, mondayOf, todayISO } from '../../core/dates';
import type { ISODate, State, Workout } from '../../core/types';

export const MUSCLES = [
  'Peito', 'Costas', 'Trapézio', 'Ombros', 'Bíceps', 'Tríceps', 'Antebraço', 'Abdômen', 'Oblíquos', 'Lombar',
  'Quadríceps', 'Posterior de Coxa', 'Adutores/Abdutores', 'Glúteos', 'Panturrilha',
] as const;
export type Muscle = (typeof MUSCLES)[number];

/** Séries por músculo por semana: limite inferior da faixa, para não somar fadiga aos jogos. */
export const WEEKLY_TARGET = 10;

export type Level = 'nada' | 'pouco' | 'quase' | 'ideal' | 'acima';
export const LEVEL_NAMES: Record<Level, string> = {
  nada: 'sem estímulo', pouco: 'pouco', quase: 'quase lá', ideal: 'ideal', acima: 'acima do alvo',
};

export function levelOf(sets: number): Level {
  if (sets <= 0) return 'nada';
  if (sets < WEEKLY_TARGET * 0.4) return 'pouco';
  if (sets < WEEKLY_TARGET * 0.8) return 'quase';
  return sets <= WEEKLY_TARGET * 1.4 ? 'ideal' : 'acima';
}

/** Séries da semana (segunda a domingo) por músculo: principal conta inteiro, secundário metade. */
export function weeklySets(state: State, dayInWeek: ISODate = todayISO()): Map<string, number> {
  const from = mondayOf(dayInWeek);
  const to = addDays(from, 6);
  const totals = new Map<string, number>(MUSCLES.map((m) => [m, 0]));
  for (const w of state.fitness.workouts) {
    if (w.data < from || w.data > to) continue;
    const sets = w.series ?? 1;
    for (const m of w.primary) totals.set(m, (totals.get(m) ?? 0) + sets);
    for (const m of w.secondary) totals.set(m, (totals.get(m) ?? 0) + sets / 2);
  }
  return totals;
}

export const exerciseNames = (state: State): string[] =>
  [...new Set(state.fitness.workouts.map((w) => w.exercicio))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

export function lastWorkout(state: State, exercicio: string): Workout | undefined {
  const name = exercicio.trim().toLowerCase();
  return state.fitness.workouts.filter((w) => w.exercicio.toLowerCase() === name)
    .reduce<Workout | undefined>((last, w) => (last && last.data > w.data ? last : w), undefined);
}

/** Melhor marca por dia. Sem carga registrada, a evolução é medida em repetições. */
export function progress(state: State, exercicio: string): { unit: 'kg' | 'reps'; points: { x: ISODate; y: number }[] } {
  const entries = state.fitness.workouts.filter((w) => w.exercicio === exercicio);
  const unit = entries.some((w) => w.carga) ? 'kg' : 'reps';
  const best = new Map<ISODate, number>();
  for (const w of entries) {
    const value = unit === 'kg' ? w.carga : w.reps;
    if (value !== null) best.set(w.data, Math.max(best.get(w.data) ?? 0, value));
  }
  return { unit, points: [...best].map(([x, y]) => ({ x, y })).sort((a, b) => a.x.localeCompare(b.x)) };
}
