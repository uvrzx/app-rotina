import { daysBetween, todayISO } from './dates';
import { payBill, type Payment } from './finance';
import { label, type LabelKey } from './labels';
import { insertBefore } from './order';
import { newId } from './state';
import { DAILY_LISTS, HOME_LISTS, type ISODate, type Item, type State, type Status, type Task, type Tier } from './types';

/** Onde uma tarefa ou item mora dentro do estado. */
export type Ref =
  | { kind: 'work'; id: string }
  | { kind: 'custom'; tab: string; list: string; id: string }
  | { kind: 'item'; path: string; id: string };

/** Visão única de tarefas e itens, para quadro conjunto, prazos, busca e lembretes. */
export interface Entry {
  ref: Ref;
  title: string;
  due: ISODate | null;
  status: Status;
  tier: Tier;
  shared: boolean;
  origin: string;
  /** Endereço da página onde o item aparece. */
  route: string;
}

export const daysLate = (due: ISODate | null, today = todayISO()): number => (due ? Math.max(0, daysBetween(due, today)) : 0);

/** A prioridade sobe sozinha com o atraso: 1 dia vira alta, 3 dias vira urgente. */
export function effectiveTier(task: Pick<Task, 'status' | 'prazo' | 'tier'>, today = todayISO()): Tier {
  if (task.status === 'concluido') return 'normal';
  const late = daysLate(task.prazo, today);
  if (late >= 3 || task.tier === 'urgente') return 'urgente';
  if (late >= 1 || task.tier === 'alta') return 'alta';
  return 'normal';
}

export const isOpen = (x: { status: Status }): boolean => x.status !== 'concluido';
export const countOpen = (items: { status: Status }[]): number => items.filter(isOpen).length;
export const navLabel = (state: State, id: string): string =>
  state.navConfig.find((n) => n.id === id)?.label ?? state.customTabs[id]?.label ?? id;

export interface ItemList { path: string; name: string; origin: string; route: string; items: Item[] }

export function itemLists(state: State): ItemList[] {
  const { personal, pessoalLabels } = state;
  return [
    ...DAILY_LISTS.map((key) => {
      const name = personal.simpleLabels[key] ?? key;
      return { path: key, name, origin: name, route: 'pessoal/diario', items: personal[key] };
    }),
    ...(['objetivos', 'wishlist', 'veiculos'] as const).map((key) =>
      ({ path: key, name: pessoalLabels[key], origin: pessoalLabels[key], route: `pessoal/${key}`, items: personal[key] })),
    ...HOME_LISTS.map((key) => {
      const name = label(state, HOME_LABEL_KEYS[key]);
      return { path: `residencial.${key}`, name, origin: `${pessoalLabels.residencial} · ${name}`, route: 'pessoal/residencial', items: personal.residencial[key] };
    }),
    ...Object.values(personal.customLists).sort((a, b) => a.order - b.order).map((l) =>
      ({ path: `custom.${l.id}`, name: l.label, origin: l.label, route: `pessoal/custom.${l.id}`, items: l.items })),
    { path: 'contas', name: label(state, 'cardContasPagar'), origin: navLabel(state, 'financas'), route: 'financas/contas', items: state.finance.contas },
  ];
}
/** Itens abertos com prazo até hoje. */
export const dueEntries = (state: State, today = todayISO()) => allEntries(state).filter((e) => isOpen(e) && e.due !== null && e.due <= today);
const HOME_LABEL_KEYS = { limpeza: 'cardLimpeza', lixo: 'cardLixo', gatos: 'cardGatos' } as const satisfies Record<string, LabelKey>;

export function itemsAt(state: State, path: string): Item[] {
  const found = itemLists(state).find((l) => l.path === path);
  if (!found) throw new Error(`Lista desconhecida: ${path}`);
  return found.items;
}

export function allEntries(state: State): Entry[] {
  const fromTask = (t: Task, ref: Ref, origin: string, route: string): Entry =>
    ({ ref, title: t.titulo, due: t.prazo, status: t.status, tier: effectiveTier(t), shared: t.compartilhada, origin, route });
  return [
    ...state.workTasks.map((t) => fromTask(t, { kind: 'work', id: t.id },
      state.workBoards.find((b) => b.id === t.board)?.nome ?? navLabel(state, 'trabalho'), `trabalho/${t.board}`)),
    ...Object.values(state.customTabs).flatMap((tab) => tab.lists.flatMap((l) =>
      l.tasks.map((t) => fromTask(t, { kind: 'custom', tab: tab.id, list: l.id, id: t.id }, tab.label, `${tab.id}/${l.id}`)))),
    ...itemLists(state).flatMap((l) => l.items.map((i): Entry => ({
      ref: { kind: 'item', path: l.path, id: i.id }, title: i.texto, due: i.data, status: i.status,
      tier: effectiveTier({ status: i.status, prazo: i.data, tier: 'normal' }), shared: i.compartilhada, origin: l.origin, route: l.route,
    }))),
  ];
}

/** Lista de tarefas (mutável, dentro de um update) que contém a referência. */
export function tasksAt(state: State, ref: Exclude<Ref, { kind: 'item' }>): Task[] {
  if (ref.kind === 'work') return state.workTasks;
  return state.customTabs[ref.tab]?.lists.find((l) => l.id === ref.list)?.tasks ?? [];
}

/** Conta paga tem consequência própria (a mensal gera a próxima); nesse caso devolve o que foi pago. */
export function setStatus(state: State, ref: Ref, status: Status): Payment | undefined {
  if (ref.kind === 'item' && ref.path === 'contas' && status === 'concluido') return payBill(state, ref.id);
  const target = ref.kind === 'item'
    ? itemsAt(state, ref.path).find((i) => i.id === ref.id)
    : tasksAt(state, ref).find((t) => t.id === ref.id);
  if (target) target.status = status;
  return undefined;
}

/** Move a tarefa para outra coluna, antes de `before` (ou no fim). */
export function moveTask(tasks: Task[], id: string, status: Status, before: string | null): void {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;
  task.status = status;
  tasks.splice(0, tasks.length, ...insertBefore(tasks, id, before, (t) => t.id));
}

/** Onde uma tarefa nova pode nascer. */
export type Place = { kind: 'work'; board: string } | { kind: 'custom'; tab: string; list: string };
export const BLANK_TASK: Task = { id: '', titulo: '', inicio: null, prazo: null, status: 'a_fazer', tier: 'normal', compartilhada: false, notas: '' };

export function addTask(state: State, place: Place, fields: Partial<Task>): void {
  const task = { ...BLANK_TASK, ...fields, id: newId() };
  if (place.kind === 'work') state.workTasks.push({ ...task, board: place.board });
  else tasksAt(state, { ...place, id: task.id }).push(task);
}
