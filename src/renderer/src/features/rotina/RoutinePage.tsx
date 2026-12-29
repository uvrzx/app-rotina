import { Circle, CircleCheckBig, CircleSlash, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { addDays, formatDay, formatDuration, formatEyebrow, formatMonth, mondayOf, nowMinutes, pad, toISO, toTime, WEEK_ORDER, weekday, WEEKDAYS, WEEKDAYS_SHORT } from '../../core/dates';
import { useNow, usePref } from '../../core/hooks';
import { CATEGORIES, hueOf, MARK_NAMES } from '../../core/labels';
import { blockRange, cycleHabit, habitMark, habitStreak, periodDates, PROGRESS_PERIODS, progressOn, timeByCategory, type ProgressPeriod } from '../../core/routine';
import { newId } from '../../core/state';
import { update, useStore } from '../../core/store';
import { isOpen } from '../../core/tasks';
import type { Habit, ISODate, Task } from '../../core/types';
import { Labeled } from '../../ui/Blocks';
import { Meter, Steps } from '../../ui/charts';
import { habitLook, Tile } from '../../ui/icons';
import { cx, EditableText, Empty, IconButton, InlineAdd, Segmented } from '../../ui/kit';
import { act, open } from '../../ui/overlay';
import { Page } from '../../ui/Page';
import { FocusPanel } from '../foco/FocusPanel';
import { BlockRow } from './BlockRow';

const HOUR_PX = 44;
const HEATMAP_WEEKS = 16;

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
      <div className="timetable-hours mono" style={{ height }}>{hours.map((h) => <span key={h} style={{ top: top(h * 60) }}>{pad(h)}h</span>)}</div>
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
                open({ type: 'routineBlock', id: null, day, start: toTime(half) });
              }}
            >
              {(routine[day] ?? []).map((b) => {
                const range = blockRange(b);
                const size = Math.max(20, top(Math.min(range.end, 1440)) - top(range.start) - 2);
                return (
                  <button
                    key={b.id} type="button" data-hue={hueOf(b.tag)} className={cx('slot', size < 34 && 'is-small')}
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

function Agenda({ now, today }: { now: Date; today: ISODate }) {
  const { routine } = useStore();
  const [view, setView] = usePref<'dia' | 'semana'>('agenda', 'dia');
  const [picked, setPicked] = useState<number | null>(null);
  const day = picked ?? weekday(today);
  const isToday = day === weekday(today);
  const blocks = [...(routine[day] ?? [])].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
  return (
    <Page
      area="rotina" art="violet" tall title="Agenda" eyebrow={formatEyebrow(today)} aside={view === 'dia' && <FocusPanel />}
      tools={<Segmented label="Visão" value={view} onChange={setView} options={[{ id: 'dia', label: 'Dia' }, { id: 'semana', label: 'Semana' }]} />}
    >
      {view === 'semana' ? (
        <section className="card"><header className="card-head"><div><h2><Labeled name="cardGradeSemanal" /></h2><p className="sub">Clique em um bloco para editar ou num horário vazio para criar.</p></div></header><Timetable now={now} /></section>
      ) : (
        <>
          <div className="day-strip" role="group" aria-label="Dia da semana">
            {WEEK_ORDER.map((d) => <button key={d} type="button" aria-pressed={d === day} data-today={d === weekday(today) || undefined} title={WEEKDAYS[d]} onClick={() => setPicked(d)}>{WEEKDAYS_SHORT[d]}</button>)}
          </div>
          {!isToday && <p className="sub">{WEEKDAYS[day]}: o modelo da sua semana. Marcar e cronometrar só vale para hoje.</p>}
          {blocks.map((b) => <BlockRow key={b.id} block={b} day={day} date={isToday ? today : undefined} past={isToday && blockRange(b).end <= nowMinutes(now)} />)}
          {blocks.length === 0 && <Empty>Nenhum bloco neste dia. Crie o primeiro em “Novo bloco”.</Empty>}
        </>
      )}
    </Page>
  );
}

const MARK_ICONS = { none: Circle, done: CircleCheckBig, skip: CircleSlash };

function HabitRow({ habit, today }: { habit: Habit; today: ISODate }) {
  const state = useStore();
  const mark = habitMark(state, today, habit.id);
  const Mark = MARK_ICONS[mark];
  const streak = habitStreak(state, habit.id, today);
  const cycle = (d: ISODate) => update((s) => cycleHabit(s, d, habit.id));
  return (
    <div className={cx('block-row', mark === 'done' && 'is-done')}>
      <Tile {...habitLook(habit.nome)} />
      <div className="row-title">
        <EditableText value={habit.nome} onSave={(nome) => update((s) => { const h = s.habits.find((x) => x.id === habit.id); if (h) h.nome = nome; })} />
        <small>{[habit.porque, streak > 0 && `${streak} ${streak === 1 ? 'dia' : 'dias seguidos'}`].filter(Boolean).join(' · ') || 'comece hoje'}</small>
      </div>
      <IconButton className="row-delete" label={`Excluir hábito ${habit.nome}`} onClick={() => act(`Hábito “${habit.nome}” excluído`, (s) => { s.habits = s.habits.filter((h) => h.id !== habit.id); })}><Trash2 size={15} /></IconButton>
      <div className="habit-days">
        {Array.from({ length: 6 }, (_, i) => addDays(today, i - 6)).map((d) => {
          const past = habitMark(state, d, habit.id);
          return <button key={d} type="button" data-mark={past} title={`${WEEKDAYS_SHORT[weekday(d)]}, ${formatDay(d)}: ${MARK_NAMES[past]}`} aria-label={`${habit.nome}, ${formatDay(d)}: ${MARK_NAMES[past]}`} onClick={() => cycle(d)} />;
        })}
      </div>
      <IconButton className="disc disc-check" label={`${habit.nome}, hoje: ${MARK_NAMES[mark]}`} aria-checked={mark === 'done'} role="checkbox" onClick={() => cycle(today)}><Mark size={20} /></IconButton>
    </div>
  );
}

function Habits({ today }: { today: ISODate }) {
  const state = useStore();
  const start = addDays(mondayOf(today), -(HEATMAP_WEEKS - 1) * 7);
  const cells = Array.from({ length: HEATMAP_WEEKS * 7 }, (_, i) => addDays(start, i));
  const doneOn = (d: ISODate) => state.habits.filter((h) => habitMark(state, d, h.id) === 'done').length;
  return (
    <Page area="rotina" art="rose" tall title={<Labeled name="cardHabitos" />} eyebrow={formatEyebrow(today)} aside={<FocusPanel />}
      meter={state.habits.length > 0 && <Steps done={doneOn(today)} total={state.habits.length} what="hábitos concluídos" />}>
      {state.habits.map((h) => <HabitRow key={h.id} habit={h} today={today} />)}
      {state.habits.length === 0 && <Empty>Nenhum hábito ainda.</Empty>}
      <InlineAdd label="Novo hábito" placeholder="Nome do hábito" onAdd={(nome) => update((s) => { s.habits.push({ id: newId(), nome, porque: '' }); })} />
      <section className="card heat-card">
        <div><h2>Últimas {HEATMAP_WEEKS} semanas</h2><p className="sub">Quanto mais dourado, mais hábitos feitos no dia.</p></div>
        <div className="heatmap">{cells.map((d) => {
          const level = state.habits.length ? Math.ceil((doneOn(d) / state.habits.length) * 4) : 0;
          return <i key={d} data-level={d > today ? 'future' : level} title={d > today ? undefined : `${formatDay(d)}: ${doneOn(d)} de ${state.habits.length}`} />;
        })}</div>
      </section>
    </Page>
  );
}

function Progress({ today }: { today: ISODate }) {
  const state = useStore();
  const [period, setPeriod] = usePref<ProgressPeriod>('progresso', 'dia');
  const dates = periodDates(state, period, today);
  const progress = progressOn(state, dates);
  const time = timeByCategory(state, dates);
  const eyebrow = { dia: 'Progresso do dia', semana: 'Progresso da semana', mes: formatMonth(today), ano: today.slice(0, 4) }[period];
  const projects: { id: string; name: string; tasks: Task[] }[] = [
    ...state.workBoards.map((b) => ({ id: b.id, name: b.nome, tasks: state.workTasks.filter((t) => t.board === b.id) })),
    ...Object.values(state.customTabs).flatMap((tab) => tab.lists.map((l) => ({ id: l.id, name: tab.lists.length > 1 ? `${tab.label}, ${l.nome}` : tab.label, tasks: l.tasks }))),
  ].filter((p) => p.tasks.length > 0);
  return (
    <Page
      area="rotina" art="blue" tall eyebrow={eyebrow} title={<span className="big-number">{progress.percent}%</span>} aside={<FocusPanel />}
      meter={<Steps done={progress.done} total={progress.total} what="blocos concluídos" />}
      tools={<Segmented label="Período" value={period} onChange={setPeriod} options={PROGRESS_PERIODS} />}
    >
      <h2 className="section-title">Tempo concluído por categoria</h2>
      {Object.entries(CATEGORIES).map(([key, name]) => {
        const hue = key as keyof typeof CATEGORIES;
        const { done, total } = time.get(hue) ?? { done: 0, total: 0 };
        return (
          <div key={hue} className="bar-row">
            <span>{name}</span><Meter value={total ? (done / total) * 100 : 0} hue={hue} label={name} /><span className="mono">{done ? formatDuration(done) : '0'} / {formatDuration(total)}</span>
          </div>
        );
      })}
      <h2 className="section-title">Projetos</h2>
      {projects.map(({ id, name, tasks }) => {
        const done = tasks.filter((t) => !isOpen(t)).length;
        return <div key={id} className="bar-row"><span>{name}</span><Meter value={(done / tasks.length) * 100} hue="gold" label={name} /><span className="mono">{done} / {tasks.length}</span></div>;
      })}
      {projects.length === 0 && <Empty>Crie tarefas em Trabalho para ver o andamento de cada quadro aqui.</Empty>}
    </Page>
  );
}

export function RoutinePage({ sub }: { sub: string }) {
  const now = useNow();
  const today = toISO(now);
  if (sub === 'habitos') return <Habits today={today} />;
  if (sub === 'progresso') return <Progress today={today} />;
  return <Agenda now={now} today={today} />;
}
