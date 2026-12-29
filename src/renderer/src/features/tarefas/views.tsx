import { ChevronLeft, ChevronRight, Play, Plus, Share2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { addDays, addMonths, daysBetween, formatDay, formatDayYear, formatMonth, mondayOf, monthGrid, monthOf, parseISO, relativeDay, todayISO, WEEKDAYS_SHORT } from '../../core/dates';
import { label, STATUSES, TIER_HUES, TIER_NAMES } from '../../core/labels';
import { useStore } from '../../core/store';
import { daysLate, isOpen } from '../../core/tasks';
import type { ISODate, Status, Tier } from '../../core/types';
import { Labeled } from '../../ui/Blocks';
import { Check, cx, Empty, IconButton, Pill } from '../../ui/kit';
import { useDragSort, withPreview } from '../../ui/useDragSort';

/** O que as visões precisam saber de uma tarefa, venha ela de onde vier. */
export interface CardData {
  id: string;
  title: string;
  start: ISODate | null;
  due: ISODate | null;
  status: Status;
  tier: Tier;
  shared: boolean;
  origin?: string;
  notes?: string;
}
export interface TaskActions {
  open: (id: string) => void;
  move: (id: string, status: Status, before: string | null) => void;
  focus: (id: string) => void;
  add?: (preset: { status?: Status; prazo?: ISODate }) => void;
}
interface ViewProps { cards: CardData[]; actions: TaskActions }

const toggleDone = (card: CardData, actions: TaskActions) => actions.move(card.id, isOpen(card) ? 'concluido' : 'a_fazer', null);
const TierPill = ({ tier }: { tier: Tier }) => (tier === 'normal' ? null : <Pill hue={TIER_HUES[tier]}>{TIER_NAMES[tier]}</Pill>);

const PlayButton = ({ card, actions }: { card: CardData; actions: TaskActions }) => (
  <IconButton className="task-play" label={`Iniciar foco em ${card.title}`} onClick={(e) => { e.stopPropagation(); actions.focus(card.id); }}><Play size={14} /></IconButton>
);

export function Due({ card }: { card: Pick<CardData, 'due' | 'status'> }) {
  if (!card.due) return null;
  const late = isOpen(card) && daysLate(card.due) > 0;
  return <time dateTime={card.due} title={formatDayYear(card.due)} className={cx('due', late && 'is-late')}>{isOpen(card) ? relativeDay(card.due) : formatDay(card.due)}</time>;
}

export function Board({ cards, actions }: ViewProps) {
  const state = useStore();
  const root = useRef<HTMLDivElement>(null);
  const preview = useDragSort({ root, layout: 'list', onDrop: ({ id, container, before }) => actions.move(id, container as Status, before) });
  const shown = cards.map((c) => (c.id === preview?.id ? { ...c, status: preview.container as Status } : c));

  return (
    <div className="board" ref={root}>
      {STATUSES.map(({ id: status, key }) => {
        const column = withPreview(shown.filter((c) => c.status === status), preview?.container === status ? preview : null, (c) => c.id);
        return (
          <section key={status} className={cx('column', preview?.container === status && 'is-target')} data-drop={status} data-status={status}>
            <header>
              <i className="status-dot" /><h3><Labeled name={key} /></h3><span className="count">{column.length}</span>
              {actions.add && <IconButton label={`Nova tarefa em ${label(state, key)}`} onClick={() => actions.add?.({ status })}><Plus size={15} /></IconButton>}
            </header>
            {column.map((c) => (
              <article
                key={c.id} data-drag={c.id} tabIndex={0} className={cx('task-card', preview?.id === c.id && 'is-placeholder')}
                aria-label={`${c.title}, ${label(state, key)}. Enter abre; Alt e setas mudam de coluna.`}
                onClick={() => actions.open(c.id)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter') actions.open(c.id);
                  const step = e.altKey ? { ArrowLeft: -1, ArrowRight: 1 }[e.key] : undefined;
                  const next = step && STATUSES[STATUSES.findIndex((s) => s.id === status) + step];
                  if (next) { e.preventDefault(); actions.move(c.id, next.id, null); }
                }}
              >
                <div className="task-top"><Check checked={!isOpen(c)} label={`Concluir ${c.title}`} onChange={() => toggleDone(c, actions)} /><h4>{c.title}</h4>{isOpen(c) && <PlayButton card={c} actions={actions} />}</div>
                {c.notes && <p className="task-notes">{c.notes}</p>}
                {(c.due || c.origin || c.shared || c.tier !== 'normal') && (
                  <footer>
                    <Due card={c} />{c.origin && <Pill>{c.origin}</Pill>}
                    <span className="spacer" />{c.shared && !c.origin && <Share2 size={13} aria-label="Compartilhada" />}<TierPill tier={c.tier} />
                  </footer>
                )}
              </article>
            ))}
            {column.length === 0 && <Empty>Arraste uma tarefa para cá.</Empty>}
          </section>
        );
      })}
    </div>
  );
}

export function List({ cards, actions }: ViewProps) {
  return (
    <div className="task-list">
      {STATUSES.map(({ id: status, key }) => {
        const group = cards.filter((c) => c.status === status);
        return (
          <section key={status} data-status={status}>
            <header><i className="status-dot" /><h3><Labeled name={key} /></h3><span className="count">{group.length}</span></header>
            {group.map((c) => (
              <div key={c.id} className={cx('row', !isOpen(c) && 'is-done')}>
                <Check checked={!isOpen(c)} label={`Concluir ${c.title}`} onChange={() => toggleDone(c, actions)} />
                <button type="button" className="row-title" onClick={() => actions.open(c.id)}>{c.title}</button>
                {c.shared && <Share2 size={13} aria-label="Compartilhada" />}<TierPill tier={c.tier} /><Due card={c} />{isOpen(c) && <PlayButton card={c} actions={actions} />}
              </div>
            ))}
            {group.length === 0 && <Empty>Nada aqui.</Empty>}
          </section>
        );
      })}
    </div>
  );
}

export function Table({ cards, actions }: ViewProps) {
  const state = useStore();
  if (!cards.length) return <Empty>Nenhuma tarefa para mostrar.</Empty>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr>{(['colNome', 'colStatus', 'colPrazo', 'colTier', 'colCompartilhada'] as const).map((k) => <th key={k} scope="col"><Labeled name={k} /></th>)}</tr></thead>
        <tbody>
          {cards.map((c) => (
            <tr key={c.id}>
              <td><button type="button" className="row-title" onClick={() => actions.open(c.id)}>{c.title}</button></td>
              <td>
                <select className="input input-small" aria-label={`Status de ${c.title}`} value={c.status} onChange={(e) => actions.move(c.id, e.target.value as Status, null)}>
                  {STATUSES.map((s) => <option key={s.id} value={s.id}>{label(state, s.key)}</option>)}
                </select>
              </td>
              <td>{c.due ? <>{formatDayYear(c.due)} <Due card={c} /></> : 'sem prazo'}</td>
              <td><Pill hue={TIER_HUES[c.tier]}>{TIER_NAMES[c.tier]}</Pill></td>
              <td>{c.shared ? 'sim' : 'não'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Calendar({ cards, actions }: ViewProps) {
  const [month, setMonth] = useState(monthOf(todayISO()));
  const today = todayISO();
  const shift = (n: number) => setMonth(monthOf(addMonths(`${month}-01`, n)));
  return (
    <div className="calendar">
      <header className="view-nav">
        <IconButton label="Mês anterior" onClick={() => shift(-1)}><ChevronLeft size={16} /></IconButton>
        <h3>{formatMonth(`${month}-01`)}</h3>
        <IconButton label="Próximo mês" onClick={() => shift(1)}><ChevronRight size={16} /></IconButton>
      </header>
      <div className="calendar-grid">
        {WEEKDAYS_SHORT.map((d) => <span key={d} className="calendar-weekday">{d}</span>)}
        {monthGrid(month).map((day) => {
          const due = cards.filter((c) => c.due === day);
          return (
            <div key={day} className={cx('calendar-day', monthOf(day) !== month && 'is-outside', day === today && 'is-today')}>
              <header>
                <time dateTime={day}>{parseISO(day).getDate()}</time>
                {actions.add && <IconButton label={`Nova tarefa em ${formatDay(day)}`} onClick={() => actions.add?.({ prazo: day })}><Plus size={13} /></IconButton>}
              </header>
              {due.slice(0, 3).map((c) => (
                <button key={c.id} type="button" data-hue={TIER_HUES[c.tier]} className={cx('calendar-task', !isOpen(c) && 'is-done')} onClick={() => actions.open(c.id)}>{c.title}</button>
              ))}
              {due.length > 3 && <small title={due.slice(3).map((c) => c.title).join('\n')}>+{due.length - 3}</small>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const GANTT_DAYS = 35;
export function Gantt({ cards, actions }: ViewProps) {
  const today = todayISO();
  const [from, setFrom] = useState(() => addDays(mondayOf(today), -7));
  const days = Array.from({ length: GANTT_DAYS }, (_, i) => addDays(from, i));
  const dated = cards.filter((c) => c.due ?? c.start).sort((a, b) => (a.start ?? a.due ?? '').localeCompare(b.start ?? b.due ?? ''));
  if (!dated.length) return <Empty>Nenhuma tarefa com data. Defina início e prazo em uma tarefa para vê-la como barra.</Empty>;
  return (
    <div className="gantt">
      <header className="view-nav">
        <IconButton label="Semanas anteriores" onClick={() => setFrom(addDays(from, -14))}><ChevronLeft size={16} /></IconButton>
        <h3>{formatDay(from)} a {formatDay(addDays(from, GANTT_DAYS - 1))}</h3>
        <IconButton label="Próximas semanas" onClick={() => setFrom(addDays(from, 14))}><ChevronRight size={16} /></IconButton>
      </header>
      <div className="gantt-grid" style={{ '--days': GANTT_DAYS }}>
        <span />
        <div className="gantt-days">{days.map((d) => <time key={d} dateTime={d} className={cx(d === today && 'is-today', [0, 6].includes(parseISO(d).getDay()) && 'is-weekend')}>{parseISO(d).getDate()}</time>)}</div>
        {dated.map((c) => {
          const end = daysBetween(from, c.due ?? c.start ?? from);
          const start = Math.min(end, daysBetween(from, c.start ?? c.due ?? from));
          const visible = end >= 0 && start < GANTT_DAYS;
          return (
            <div key={c.id} className="gantt-row">
              <button type="button" className="row-title" onClick={() => actions.open(c.id)}>{c.title}</button>
              <div className="gantt-track">
                {visible ? (
                  <button
                    type="button" className={cx('gantt-bar', !isOpen(c) && 'is-done')} data-hue={TIER_HUES[c.tier]} aria-label={`Abrir ${c.title}`}
                    title={[c.start && `início ${formatDay(c.start)}`, c.due && `prazo ${formatDay(c.due)}`].filter(Boolean).join(', ')}
                    style={{ gridColumn: `${Math.max(0, start) + 1} / ${Math.min(GANTT_DAYS, end + 1) + 1}` }}
                    onClick={() => actions.open(c.id)}
                  />
                ) : <small style={{ gridColumn: end < 0 ? '1 / 12' : '-12 / -1', textAlign: end < 0 ? 'left' : 'right' }}>{end < 0 ? `← ${formatDay(c.due ?? from)}` : `${formatDay(c.start ?? c.due ?? from)} →`}</small>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
