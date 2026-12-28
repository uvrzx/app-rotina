import { CalendarDays, ChartGantt, Kanban, List as ListIcon, Table2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { addDays, mondayOf, todayISO } from '../../core/dates';
import { TIER_NAMES } from '../../core/labels';
import { usePref } from '../../core/hooks';
import { newId } from '../../core/state';
import { update } from '../../core/store';
import { effectiveTier, isOpen, moveTask, tasksAt, type Ref } from '../../core/tasks';
import type { State, Task, Tier } from '../../core/types';
import { Button, Input, Segmented, Select } from '../../ui/kit';
import { open, toast } from '../../ui/overlay';
import { Board, Calendar, Gantt, List, Table, type CardData, type TaskActions } from './views';

const icon = (Icon: typeof Kanban, text: string) => <><Icon size={14} />{text}</>;
const VIEWS = [
  { id: 'quadro', label: icon(Kanban, 'Quadro') },
  { id: 'lista', label: icon(ListIcon, 'Lista') },
  { id: 'calendario', label: icon(CalendarDays, 'Calendário') },
  { id: 'gantt', label: icon(ChartGantt, 'Gantt') },
  { id: 'tabela', label: icon(Table2, 'Tabela') },
] as const;
const VIEW_COMPONENTS = { quadro: Board, lista: List, calendario: Calendar, gantt: Gantt, tabela: Table };

const FILTERS = [
  { id: 'todas', label: 'Todas' }, { id: 'alta', label: 'Prioridade alta' }, { id: 'semana', label: 'Vence esta semana' },
] as const;
type Filter = (typeof FILTERS)[number]['id'];

export function matches(card: CardData, filter: Filter, today = todayISO()): boolean {
  if (filter === 'alta') return card.tier !== 'normal';
  if (filter === 'semana') return isOpen(card) && card.due !== null && card.due >= today && card.due <= addDays(mondayOf(today), 6);
  return true;
}

export type Place = { kind: 'work'; board: string } | { kind: 'custom'; tab: string; list: string };
const refAt = (place: Place, id: string): Exclude<Ref, { kind: 'item' }> =>
  (place.kind === 'work' ? { kind: 'work', id } : { ...place, id });

export function addTask(state: State, place: Place, task: Omit<Task, 'id'>): void {
  if (place.kind === 'work') state.workTasks.push({ ...task, id: newId(), board: place.board });
  else tasksAt(state, refAt(place, '')).push({ ...task, id: newId() });
}

/** Quadro, lista, calendário, Gantt e tabela sobre a mesma lista de tarefas. */
export function TaskSpace({ tasks, place }: { tasks: Task[]; place: Place }) {
  const key = place.kind === 'work' ? place.board : place.list;
  const [view, setView] = usePref<keyof typeof VIEW_COMPONENTS>(`visao_${key}`, 'quadro');
  const [filter, setFilter] = usePref<Filter>(`filtro_${key}`, 'todas');
  const [titulo, setTitulo] = useState('');
  const [prazo, setPrazo] = useState('');
  const [tier, setTier] = useState<Tier>('normal');

  const cards = tasks.map((t): CardData => ({
    id: t.id, title: t.titulo, start: t.inicio, due: t.prazo, status: t.status, tier: effectiveTier(t), shared: t.compartilhada, notes: t.notas,
  }));
  const shown = cards.filter((c) => matches(c, filter));
  const actions: TaskActions = {
    open: (id) => open({ type: 'task', ref: refAt(place, id) }),
    move: (id, status, before) => update((s) => moveTask(tasksAt(s, refAt(place, id)), id, status, before)),
    add: (preset) => open({ type: 'newTask', at: place, ...preset }),
  };
  const onAdd = (event: FormEvent) => {
    event.preventDefault();
    if (!titulo.trim()) return;
    const task: Task = { id: '', titulo: titulo.trim(), prazo: prazo || null, inicio: null, tier, status: 'a_fazer', compartilhada: false, notas: '' };
    update((s) => addTask(s, place, task));
    if (!matches({ id: '', title: '', start: null, due: task.prazo, status: 'a_fazer', tier: effectiveTier(task), shared: false }, filter)) {
      setFilter('todas');
      toast('Mostrando todas: a tarefa nova não entrava no filtro.');
    }
    setTitulo('');
    setPrazo('');
    setTier('normal');
  };
  const View = VIEW_COMPONENTS[view] ?? Board;

  return (
    <>
      <form className="quick-add" onSubmit={onAdd}>
        <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Nova tarefa" aria-label="Nova tarefa" />
        <Input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} aria-label="Prazo" />
        <Select value={tier} onChange={(e) => setTier(e.target.value as Tier)} aria-label="Prioridade">
          {Object.entries(TIER_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </Select>
        <Button variant="primary" type="submit" disabled={!titulo.trim()}>Adicionar</Button>
      </form>
      <div className="toolbar">
        <Segmented label="Visão" value={view} options={VIEWS} onChange={setView} />
        <Segmented label="Filtro" value={filter} options={FILTERS} onChange={setFilter} />
        <span className="sub">{shown.length === cards.length ? `${cards.length} no total` : `${shown.length} de ${cards.length}`}</span>
      </div>
      <View cards={shown} actions={actions} />
    </>
  );
}
