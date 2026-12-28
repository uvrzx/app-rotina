import { Plus, Trash2 } from 'lucide-react';
import { addDays, formatDay, nowMinutes, toISO, WEEK_ORDER, weekday, WEEKDAYS, WEEKDAYS_SHORT } from '../../core/dates';
import { useNow } from '../../core/hooks';
import { blockRange, cycleHabit, habitMark, habitStreak } from '../../core/routine';
import { newId } from '../../core/state';
import { update, useStore } from '../../core/store';
import type { Habit, ISODate } from '../../core/types';
import { Blocks } from '../../ui/Blocks';
import { Button, cx, EditableText, Empty, IconButton, InlineAdd } from '../../ui/kit';
import { act, open } from '../../ui/overlay';
import { Page } from '../../ui/Page';

const HOUR_PX = 44;
const HEATMAP_WEEKS = 16;
const pad = (n: number) => String(n).padStart(2, '0');

function Timetable({ now }: { now: Date }) {
  const { routine } = useStore();
  const all = routine.flat();
  const firstHour = Math.floor(Math.min(480, ...all.map((b) => blockRange(b).start)) / 60);
  const hours = Array.from({ length: 24 - firstHour }, (_, i) => firstHour + i);
  const top = (minutes: number) => ((minutes - firstHour * 60) / 60) * HOUR_PX;
  const height = hours.length * HOUR_PX;
  const minutes = nowMinutes(now);
  return (
    <div className="timetable">
      <div className="timetable-hours" style={{ height }}>{hours.map((h) => <span key={h} style={{ top: top(h * 60) }}>{pad(h)}h</span>)}</div>
      {WEEK_ORDER.map((day) => {
        const isToday = day === now.getDay();
        return (
          <section key={day} className={cx('timetable-day', isToday && 'is-today')} aria-label={WEEKDAYS[day]}>
            <h3>{WEEKDAYS_SHORT[day]}</h3>
            <div
              className="timetable-slots" style={{ height, backgroundSize: `100% ${HOUR_PX}px` }} title="Clique num horário vazio para criar um bloco"
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const half = Math.floor((e.nativeEvent.offsetY / HOUR_PX) * 2) * 30 + firstHour * 60;
                open({ type: 'routineBlock', id: null, day, start: `${pad(Math.floor(half / 60))}:${pad(half % 60)}` });
              }}
            >
              {(routine[day] ?? []).map((b) => {
                const range = blockRange(b);
                const size = Math.max(20, top(Math.min(range.end, 1440)) - top(range.start) - 2);
                return (
                  <button
                    key={b.id} type="button" data-tag={b.tag ?? 'plain'} className={cx('slot', size < 34 && 'is-small')}
                    style={{ top: Math.min(top(range.start), height - 20), height: size }}
                    onClick={() => open({ type: 'routineBlock', id: b.id, day })}
                  ><b>{b.nome}</b><small>{b.hora_inicio}{b.hora_fim && ` às ${b.hora_fim}`}</small></button>
                );
              })}
              {isToday && minutes >= firstHour * 60 && <i className="timetable-now" style={{ top: top(minutes) }} />}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const MARK_NAMES = { none: 'em aberto', done: 'feito', skip: 'pulado' } as const;

function HabitRow({ habit, days, today }: { habit: Habit; days: ISODate[]; today: ISODate }) {
  const state = useStore();
  const patch = (change: (h: Habit) => void) => update((s) => { const h = s.habits.find((x) => x.id === habit.id); if (h) change(h); });
  return (
    <tr>
      <th scope="row"><EditableText value={habit.nome} onSave={(nome) => patch((h) => { h.nome = nome; })} />{habit.porque && <small>{habit.porque}</small>}</th>
      {days.map((d) => {
        const mark = habitMark(state, d, habit.id);
        return <td key={d}><button type="button" className="habit-cell" data-mark={mark} aria-label={`${habit.nome}, ${formatDay(d)}: ${MARK_NAMES[mark]}`} onClick={() => update((s) => cycleHabit(s, d, habit.id))} /></td>;
      })}
      <td className="habit-streak"><b>{habitStreak(state, habit.id, today)}</b></td>
      <td><IconButton label={`Excluir hábito ${habit.nome}`} onClick={() => act(`Hábito “${habit.nome}” excluído`, (s) => { s.habits = s.habits.filter((h) => h.id !== habit.id); })}><Trash2 size={14} /></IconButton></td>
    </tr>
  );
}

function Habits({ today }: { today: ISODate }) {
  const state = useStore();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const start = addDays(today, -((weekday(today) + 6) % 7) - (HEATMAP_WEEKS - 1) * 7);
  const cells = Array.from({ length: HEATMAP_WEEKS * 7 }, (_, i) => addDays(start, i));
  return (
    <>
      {state.habits.length === 0 ? <Empty>Nenhum hábito ainda.</Empty> : (
        <div className="table-wrap"><table className="habit-table">
          <thead><tr><th scope="col">Hábito</th>{days.map((d) => <th key={d} scope="col" className={cx(d === today && 'is-today')}>{WEEKDAYS_SHORT[weekday(d)]}</th>)}<th scope="col">Sequência</th><th /></tr></thead>
          <tbody>{state.habits.map((h) => <HabitRow key={h.id} habit={h} days={days} today={today} />)}</tbody>
        </table></div>
      )}
      <div className="habit-foot">
        <InlineAdd label="Novo hábito" placeholder="Nome do hábito" onAdd={(nome) => update((s) => { s.habits.push({ id: newId(), nome, porque: '' }); })} />
        <div>
          <p className="sub">Últimas {HEATMAP_WEEKS} semanas</p>
          <div className="heatmap">{cells.map((d) => {
            const done = state.habits.filter((h) => habitMark(state, d, h.id) === 'done').length;
            const level = done === 0 ? 0 : Math.ceil((done / state.habits.length) * 4);
            return <i key={d} data-level={d > today ? 'future' : level} title={d > today ? undefined : `${formatDay(d)}: ${done} de ${state.habits.length}`} />;
          })}</div>
        </div>
      </div>
    </>
  );
}

export function RoutinePage() {
  const now = useNow();
  return (
    <Page area="rotina" sub="Clique em um bloco para editar ou num horário vazio para criar." actions={(
      <Button variant="primary" onClick={() => open({ type: 'routineBlock', id: null, day: now.getDay() })}><Plus size={15} />Novo bloco</Button>
    )}>
      {(editing) => <Blocks ctx="rotina" editing={editing} blocks={{ gradeSemanal: { body: <Timetable now={now} /> }, habitos: { body: <Habits today={toISO(now)} /> } }} />}
    </Page>
  );
}
