import { addDays, mondayOf, nowMinutes, todayISO, toMinutes, weekday } from './dates';
import { hueOf } from './labels';
import type { Hue, ISODate, RoutineBlock, State } from './types';

const DAY = 1440;

/** Início e fim em minutos; um bloco sem fim dura um instante e um que cruza a meia-noite passa de 1440. */
export function blockRange(block: RoutineBlock): { start: number; end: number } {
  const start = toMinutes(block.hora_inicio);
  if (!block.hora_fim) return { start, end: start + 1 };
  const end = toMinutes(block.hora_fim);
  return { start, end: end <= start ? end + DAY : end };
}

export const blocksOn = (state: State, date: ISODate): RoutineBlock[] =>
  [...(state.routine[weekday(date)] ?? [])].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));

export function currentAndNext(blocks: RoutineBlock[], minutes = nowMinutes()) {
  // Um bloco criado dentro do tempo livre começa depois dele e é o que vale.
  const current = blocks.findLast((b) => { const r = blockRange(b); return minutes >= r.start && minutes < r.end; });
  const next = blocks.find((b) => blockRange(b).start > minutes);
  return { current, next };
}

export const isBlockDone = (state: State, date: ISODate, id: string): boolean => state.routineCompletion[date]?.[id] === true;

export function toggleBlock(state: State, date: ISODate, id: string): void {
  const day = (state.routineCompletion[date] ??= {});
  if (day[id]) delete day[id];
  else day[id] = true;
}

export const habitMark = (state: State, date: ISODate, id: string) => state.habitLog[date]?.[id] ?? 'none';

/** vazio → feito → pulado → vazio */
export function cycleHabit(state: State, date: ISODate, id: string): void {
  const day = (state.habitLog[date] ??= {});
  if (!day[id]) day[id] = 'done';
  else if (day[id] === 'done') day[id] = 'skip';
  else delete day[id];
}

/** Dias seguidos com o hábito feito. Hoje ainda em aberto não zera a sequência. */
export function habitStreak(state: State, id: string, today = todayISO()): number {
  let streak = 0;
  let day = today;
  if (habitMark(state, day, id) === 'none') day = addDays(day, -1);
  while (habitMark(state, day, id) === 'done') {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

export const bestStreak = (state: State): number => Math.max(0, ...state.habits.map((h) => habitStreak(state, h.id)));

export const sportOn = (state: State, date: ISODate): RoutineBlock | undefined =>
  blocksOn(state, date).find((b) => b.tag === 'volei' || b.tag === 'futsal');

export const blockMinutes = (block: RoutineBlock): number => { const { start, end } = blockRange(block); return block.hora_fim ? end - start : 0; };

/** Bloco que já ocupa o horário em algum dos dias. Tempo livre existe para ser ocupado. */
export function conflictFor(state: State, block: RoutineBlock, days: number[]): RoutineBlock | undefined {
  if (!block.hora_fim || block.tag === 'livre') return undefined;
  const { start, end } = blockRange(block);
  return days.flatMap((day) => state.routine[day] ?? []).find((other) => {
    if (other.id === block.id || other.tag === 'livre' || !other.hora_fim) return false;
    const range = blockRange(other);
    return start < range.end && end > range.start;
  });
}

export interface Progress { done: number; total: number; percent: number }
const progressOf = (done: number, total: number): Progress => ({ done, total, percent: total ? Math.round((done / total) * 100) : 0 });

export function progressOn(state: State, dates: ISODate[]): Progress {
  const blocks = dates.flatMap((date) => blocksOn(state, date).map((b) => isBlockDone(state, date, b.id)));
  return progressOf(blocks.filter(Boolean).length, blocks.length);
}

export const PROGRESS_PERIODS = [{ id: 'dia', label: 'Dia' }, { id: 'semana', label: 'Semana' }, { id: 'mes', label: 'Mês' }, { id: 'ano', label: 'Ano' }] as const;
export type ProgressPeriod = (typeof PROGRESS_PERIODS)[number]['id'];

/** Dias do período até hoje, sem contar os de antes do primeiro registro. */
export function periodDates(state: State, period: ProgressPeriod, today = todayISO()): ISODate[] {
  const start = { dia: today, semana: mondayOf(today), mes: `${today.slice(0, 7)}-01`, ano: `${today.slice(0, 4)}-01-01` }[period];
  const first = Object.keys(state.routineCompletion).filter((d) => Object.keys(state.routineCompletion[d] ?? {}).length > 0).sort()[0] ?? today;
  const dates: ISODate[] = [];
  for (let d = first > start ? first : start; d < today; d = addDays(d, 1)) dates.push(d);
  return [...dates, today];
}

/** Minutos feitos e planejados por categoria. */
export function timeByCategory(state: State, dates: ISODate[]): Map<Hue, { done: number; total: number }> {
  const totals = new Map<Hue, { done: number; total: number }>();
  for (const date of dates) {
    for (const b of blocksOn(state, date)) {
      const sum = totals.get(hueOf(b.tag)) ?? { done: 0, total: 0 };
      sum.total += blockMinutes(b);
      if (isBlockDone(state, date, b.id)) sum.done += blockMinutes(b);
      totals.set(hueOf(b.tag), sum);
    }
  }
  return totals;
}
