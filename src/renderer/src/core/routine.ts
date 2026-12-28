import { addDays, nowMinutes, todayISO, toMinutes, weekday } from './dates';
import type { ISODate, RoutineBlock, State } from './types';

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
  const current = blocks.find((b) => { const r = blockRange(b); return minutes >= r.start && minutes < r.end; });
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
