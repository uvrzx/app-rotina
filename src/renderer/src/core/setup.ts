import { parseISO, toISO, toMinutes, toTime } from './dates';
import { newId } from './state';
import type { AreaId, Board, Habit, ISODate, Item, RoutineBlock, State, Tag, Team, TrainingPlan } from './types';

/* ---------- a semana a partir dos horários fixos ---------- */

export interface Commitment { id: string; nome: string; tag: Tag | null; dias: number[]; inicio: string; fim: string; ativo: boolean }
export interface WeekShape { acorda: string; acordaFds: string; dorme: string; compromissos: Commitment[] }

const WORKDAYS = [1, 2, 3, 4, 5];
export const startingWeek = (): WeekShape => ({
  acorda: '07:00', acordaFds: '09:00', dorme: '23:00',
  compromissos: [
    { id: 'trabalho', nome: 'Trabalho', tag: 'trabalho', dias: WORKDAYS, inicio: '09:00', fim: '18:00', ativo: true },
    { id: 'almoco', nome: 'Almoço', tag: 'almoco', dias: [1, 2, 3, 4, 5, 6, 0], inicio: '12:00', fim: '13:00', ativo: true },
    { id: 'estudo', nome: 'Estudo', tag: 'estudo', dias: WORKDAYS, inicio: '19:30', fim: '21:00', ativo: false },
    { id: 'treino', nome: 'Treino', tag: 'treino', dias: [1, 3, 5], inicio: '18:30', fim: '19:30', ativo: false },
  ],
});

const DAY = 1440;
const LAST_MINUTE = DAY - 1;
const WAKE_UP_MIN = 30;
/** Intervalo menor que isso é respiro, não tempo livre. */
const MIN_FREE = 30;
interface Piece { id: string; nome: string; tag: Tag | null; start: number; end: number }

/** O mesmo bloco, no mesmo horário, tem o mesmo id em todos os dias: editar um vale para todos. */
const toBlock = ({ id, nome, tag, start, end }: Piece): RoutineBlock => {
  const [hora_inicio, hora_fim] = [toTime(start), toTime(end % DAY)];
  return { id: `${id}-${hora_inicio}-${hora_fim}`.replaceAll(':', ''), nome, hora_inicio, hora_fim, tag };
};

function buildDay(day: number, { acorda, acordaFds, dorme, compromissos }: WeekShape): RoutineBlock[] {
  const wake = toMinutes(day === 0 || day === 6 ? acordaFds : acorda);
  // Quem dorme depois da meia-noite fecha o dia às 23:59: o bloco precisa ficar no fim da lista.
  const bed = toMinutes(dorme) > wake ? toMinutes(dorme) : LAST_MINUTE;

  const wanted = compromissos.filter((c) => c.ativo && c.dias.includes(day)).map(({ id, nome, tag, inicio, fim }): Piece => {
    const [start, end] = [toMinutes(inicio), toMinutes(fim)];
    return { id, nome, tag, start, end: end <= start ? end + DAY : end };
  });
  // O compromisso mais curto abre espaço no mais longo: o almoço divide o trabalho em dois.
  let pieces: Piece[] = [];
  for (const next of wanted.sort((a, b) => (b.end - b.start) - (a.end - a.start))) {
    pieces = [...pieces.flatMap((p) => (next.start >= p.end || next.end <= p.start ? [p]
      : [{ ...p, end: next.start }, { ...p, start: next.end }].filter((part) => part.end > part.start))), next];
  }
  pieces.sort((a, b) => a.start - b.start);

  const blocks: Piece[] = [];
  let at = wake;
  const first = pieces.find((p) => p.end > wake)?.start ?? bed;
  if (first > wake) {
    at = Math.min(wake + WAKE_UP_MIN, first, bed);
    blocks.push({ id: 'acordar', nome: 'Acordar', tag: null, start: wake, end: at });
  }
  for (const piece of [...pieces, null]) {
    const until = Math.min(piece?.start ?? bed, bed);
    if (until - at >= MIN_FREE) blocks.push({ id: 'livre', nome: 'Tempo livre', tag: 'livre', start: at, end: until });
    if (piece) { blocks.push(piece); at = Math.max(at, piece.end); }
  }
  const sleeping = pieces.every((p) => bed < p.start || bed >= p.end);
  return [
    ...blocks.sort((a, b) => a.start - b.start).map(toBlock),
    ...(sleeping ? [{ id: `dormir-${toTime(bed)}`.replace(':', ''), nome: 'Dormir', hora_inicio: toTime(bed), hora_fim: null, tag: 'sono' as const }] : []),
  ];
}

/** Sete dias de blocos, 0 = domingo. */
export const buildRoutine = (week: WeekShape): RoutineBlock[][] => Array.from({ length: 7 }, (_, day) => buildDay(day, week));

/** O que falta preencher em um compromisso, em palavras. */
export function commitmentProblem({ nome, dias, inicio, fim, ativo }: Commitment): string | null {
  if (!ativo) return null;
  if (!nome.trim()) return 'Dê um nome ao compromisso.';
  if (!inicio || !fim || inicio === fim) return `Confira o horário de ${nome}.`;
  return dias.length ? null : `Escolha os dias de ${nome}.`;
}

/* ---------- respostas ---------- */

export interface Bill { id: string; nome: string; valor: number; dia: number }
export interface Answers {
  nome: string;
  areas: AreaId[];
  novasAreas: string[];
  /** null mantém a rotina que a pessoa já tem. */
  semana: WeekShape | null;
  habitos: Habit[];
  quadros: Board[];
  diario: string[];
  casa: string[];
  objetivos: string[];
  contas: Bill[];
  /** Treino de cada dia, 0 = domingo. */
  plano: string[];
  /** Os dias do plano que o programa conduz. */
  treinos: TrainingPlan[];
  peso: number | null;
  times: Team[];
  lembretes: boolean;
}

export const answersFrom = (state: State, isNew: boolean): Answers => ({
  nome: state.nome,
  areas: state.navConfig.filter((n) => n.visible).map((n) => n.id),
  novasAreas: [],
  semana: isNew ? startingWeek() : null,
  habitos: state.habits,
  quadros: isNew ? [] : state.workBoards,
  diario: state.blockLayout['pessoal.diario'] ?? [],
  casa: state.blockLayout['pessoal.residencial'] ?? [],
  objetivos: [],
  contas: [],
  plano: state.weeklyPlan,
  treinos: [],
  peso: null,
  times: state.times,
  lembretes: state.notif.enabled,
});

/** Próximo vencimento de uma conta que cai sempre no mesmo dia. Dia 31 vira o último dos meses curtos. */
export function nextDue(dia: number, today: ISODate): ISODate {
  const { year, month } = { year: parseISO(today).getFullYear(), month: parseISO(today).getMonth() };
  const inMonth = (m: number) => toISO(new Date(year, m, Math.min(dia, new Date(year, m + 1, 0).getDate())));
  return inMonth(month) >= today ? inMonth(month) : inMonth(month + 1);
}

/** Guarda a ordem que a pessoa já tinha e põe o que é novo no fim. */
const keepOrder = (current: string[], wanted: string[]): string[] => [...current.filter((id) => wanted.includes(id)), ...wanted.filter((id) => !current.includes(id))];

const item = (texto: string, patch: Partial<Item> = {}): Item => ({ id: newId(), texto, valor: null, data: null, status: 'a_fazer', compartilhada: false, mensal: false, ...patch });

/** Aplica as respostas sem apagar registros: tarefas, transações, treinos e histórico ficam como estão. */
export function applyAnswers(state: State, a: Answers, today: ISODate): void {
  state.nome = a.nome.trim();
  for (const entry of state.navConfig) entry.visible = a.areas.includes(entry.id);
  const order = Math.max(...state.navConfig.map((n) => n.order), ...Object.values(state.customTabs).map((t) => t.order));
  a.novasAreas.forEach((name, i) => {
    const id = newId();
    state.customTabs[id] = { id, label: name, order: order + 1 + i, lists: [{ id: newId(), nome: 'Geral', tasks: [] }] };
  });
  if (a.semana) state.routine = buildRoutine(a.semana);
  state.habits = a.habitos;
  // Quadro com tarefas nunca some por aqui.
  const inUse = state.workBoards.filter((b) => !a.quadros.some((q) => q.id === b.id) && state.workTasks.some((t) => t.board === b.id));
  const boards = [...a.quadros, ...inUse];
  state.workBoards = boards.length ? boards : [{ id: 'geral', nome: 'Geral' }];
  state.blockLayout['pessoal.diario'] = keepOrder(state.blockLayout['pessoal.diario'] ?? [], a.diario);
  state.blockLayout['pessoal.residencial'] = keepOrder(state.blockLayout['pessoal.residencial'] ?? [], a.casa);
  state.personal.objetivos.push(...a.objetivos.map((t) => t.trim()).filter(Boolean).map((t) => item(t)));
  state.finance.contas.push(...a.contas.map((c) => item(c.nome.trim(), { valor: c.valor, data: nextDue(c.dia, today), mensal: true })));
  // Só os dias que mudaram mexem nos treinos guiados que a pessoa já tem.
  for (const plan of state.fitness.planos) {
    plan.dias = a.plano.flatMap((now, d) => {
      const was = state.weeklyPlan[d];
      return (now === was ? plan.dias.includes(d) : now === plan.nome || (plan.dias.includes(d) && was !== plan.nome)) ? [d] : [];
    });
  }
  state.fitness.planos.push(...a.treinos.filter((t) => !state.fitness.planos.some((p) => p.nome === t.nome)));
  state.weeklyPlan = a.plano;
  if (a.peso !== null) state.fitness.medidas.push({ id: newId(), data: today, peso: a.peso, cintura: null, peito: null, braco: null, coxa: null });
  state.times = a.times;
  state.notif.enabled = a.lembretes;
}
