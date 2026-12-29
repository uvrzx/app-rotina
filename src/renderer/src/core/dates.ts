import type { ISODate } from './types';

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] as const;
export const WEEKDAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;
/** Ordem de exibição da semana: segunda a domingo. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const pad = (n: number) => String(n).padStart(2, '0');
const DAY_MS = 86_400_000;

export const toISO = (d: Date): ISODate => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = (): ISODate => toISO(new Date());

export function parseISO(iso: ISODate): Date {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isISODate(value: unknown): value is ISODate {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toISO(parseISO(value)) === value;
}

export function addDays(iso: ISODate, days: number): ISODate {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

/** Mantém o dia, encurtando para o fim do mês quando ele não existe (31/01 → 28/02). */
export function addMonths(iso: ISODate, months: number): ISODate {
  const d = parseISO(iso);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + months + 1, 0);
  return toISO(new Date(lastDay.getFullYear(), lastDay.getMonth(), Math.min(d.getDate(), lastDay.getDate())));
}

export const weekday = (iso: ISODate): number => parseISO(iso).getDay();
export const daysBetween = (from: ISODate, to: ISODate): number =>
  Math.round((parseISO(to).getTime() - parseISO(from).getTime()) / DAY_MS);
export const monthOf = (iso: ISODate): string => iso.slice(0, 7);
export const mondayOf = (iso: ISODate): ISODate => addDays(iso, -((weekday(iso) + 6) % 7));

/** Seis semanas começando no domingo, para calendários. */
export function monthGrid(month: string): ISODate[] {
  const first = `${month}-01`;
  const start = addDays(first, -weekday(first));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function toMinutes(time: string): number {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
}
export const toTime = (minutes: number): string => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
export const nowMinutes = (now = new Date()): number => now.getHours() * 60 + now.getMinutes();

export function relativeDay(iso: ISODate, today = todayISO()): string {
  const diff = daysBetween(today, iso);
  if (diff === 0) return 'hoje';
  if (diff === 1) return 'amanhã';
  if (diff === -1) return 'ontem';
  return diff > 0 ? `em ${diff} dias` : `há ${-diff} dias`;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('pt-BR', options);
  return (iso: ISODate) => formatter.format(parseISO(iso)).replace(/\./g, '');
};
export const formatDay = format({ day: '2-digit', month: 'short' });
export const formatDayYear = format({ day: '2-digit', month: 'short', year: 'numeric' });
export const formatLong = format({ weekday: 'long', day: 'numeric', month: 'long' });
/** "seg, 28 de dezembro": linha pequena acima dos títulos. */
export const formatEyebrow = format({ weekday: 'short', day: 'numeric', month: 'long' });
export const formatMonth = format({ month: 'long', year: 'numeric' });

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h${pad(m)}` : `${h}h`;
}
