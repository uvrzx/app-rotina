import { CalendarDays, ChartGantt, Kanban, List as ListIcon, Table2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { addDays, mondayOf, todayISO } from '../../core/dates';
import { TIER_NAMES } from '../../core/labels';
import { usePref } from '../../core/hooks';
import { update } from '../../core/store';
import { addTask, BLANK_TASK, effectiveTier, isOpen, moveTask, tasksAt, type Place, type Ref } from '../../core/tasks';
import type { Task, Tier } from '../../core/types';
import { Button, Input, Segmented, Select } from '../../ui/kit';
import { open, toast } from '../../ui/overlay';
import { startFocus } from '../foco/focus';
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

const toCard = (t: Task): CardData => ({
  id: t.id, title: t.titulo, start: t.inicio, due: t.prazo, status: t.status, tier: effectiveTier(t), shared: t.compartilhada, notes: t.notas,
});

/** Tem estado próprio para que digitar não redesenhe o quadro inteiro. */
function QuickAdd({ onAdd }: { onAdd: (fields: Pick<Task, 'titulo' | 'prazo' | 'tier'>) => void }) {
  const [titulo, setTitulo] = useState('');
  const [prazo, setPrazo] = useState('');
  const [tier, setTier] = useState<Tier>('normal');
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!titulo.trim()) return;
    onAdd({ titulo: titulo.trim(), prazo: prazo || null, tier });
    setTitulo('');
    setPrazo('');
    setTier('normal');
  };
  return (
    <form className="quick-add" onSubmit={onSubmit}>
      <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Nova tarefa" aria-label="Nova tarefa" />
      <Input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} aria-label="Prazo" />
      <Select value={tier} onChange={(e) => setTier(e.target.value as Tier)} aria-label="Prioridade">
        {Object.entries(TIER_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </Select>
      <Button variant="primary" type="submit" disabled={!titulo.trim()}>Adicionar</Button>
    </form>
  );
}

/** Quadro, lista, calendário, Gantt e tabela sobre a mesma lista de tarefas. */
export function TaskSpace({ tasks, place }: { tasks: Task[]; place: Place }) {
  const key = place.kind === 'work' ? place.board : place.list;
  const [view, setView] = usePref<keyof typeof VIEW_COMPONENTS>(`visao_${key}`, 'quadro');
  const [filter, setFilter] = usePref<Filter>(`filtro_${key}`, 'todas');
  const cards = tasks.map(toCard);
  const shown = cards.filter((c) => matches(c, filter));
  const refTo = (id: string): Exclude<Ref, { kind: 'item' }> => (place.kind === 'work' ? { kind: 'work', id } : { ...place, id });
  const actions: TaskActions = {
    open: (id) => open({ type: 'task', ref: refTo(id) }),
    move: (id, status, before) => update((s) => moveTask(tasksAt(s, refTo(id)), id, status, before)),
    focus: (id) => startFocus({ kind: 'task', ref: refTo(id) }),
    add: (preset) => open({ type: 'newTask', at: place, ...preset }),
  };
  const onAdd = (fields: Partial<Task>) => {
    update((s) => addTask(s, place, fields));
    if (matches(toCard({ ...BLANK_TASK, ...fields }), filter)) return;
    setFilter('todas');
    toast('Mostrando todas: a tarefa nova não entrava no filtro.');
  };
  const View = VIEW_COMPONENTS[view] ?? Board;

  return (
    <>
      <QuickAdd onAdd={onAdd} />
      <div className="toolbar">
        <Segmented label="Visão" value={view} options={VIEWS} onChange={setView} />
        <Segmented label="Filtro" value={filter} options={FILTERS} onChange={setFilter} />
        <span className="sub">{shown.length === cards.length ? `${cards.length} no total` : `${shown.length} de ${cards.length}`}</span>
      </div>
      <View cards={shown} actions={actions} />
    </>
  );
}
