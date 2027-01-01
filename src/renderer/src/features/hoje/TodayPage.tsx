import { ArrowUpRight, Check as CheckIcon, Clock, Flame, Pause, Play, Share2, TriangleAlert, Trophy } from 'lucide-react';
import { addDays, formatDay, formatDuration, formatEyebrow, nowMinutes, relativeDay, toISO, toMinutes, weekday, WEEKDAYS_SHORT } from '../../core/dates';
import { useNow } from '../../core/hooks';
import { MARK_NAMES } from '../../core/labels';
import { bestStreak, blockMinutes, blockRange, blocksOn, currentAndNext, cycleHabit, habitMark, habitStreak, isBlockDone, progressOn, toggleBlock } from '../../core/routine';
import { update, useStore } from '../../core/store';
import { allEntries, dueEntries, isOpen, type Entry } from '../../core/tasks';
import type { ISODate, RoutineBlock, State } from '../../core/types';
import { attention, navEntries, subItems } from '../../shell/nav';
import { Blocks } from '../../ui/Blocks';
import { habitLook, Tile } from '../../ui/icons';
import { Button, Check, cx, EditableText, Empty, Pill } from '../../ui/kit';
import { changeStatus, open, openRef } from '../../ui/overlay';
import { Page } from '../../ui/Page';
import { completeTarget, pauseFocus, sameTarget, startFocus, useFocus, type FocusTarget } from '../foco/focus';
import { FocusPanel } from '../foco/FocusPanel';
import { isPlanDone, plansOn } from '../treino/plan';
import { TrainButton } from '../treino/Plans';
import { greeting } from './greeting';
import { channelsFor, clash, gameDay, gamesOn, gameTime, isUpcoming, useGames, versus, type Game } from '../jogos/games';
import { BlockRow } from '../rotina/BlockRow';
import { Due } from '../tarefas/views';


/** Barra do dia: cada parte é um bloco, do tamanho da duração, com a hora atual marcada. */
function DayBar({ state, today, minutes, games }: { state: State; today: ISODate; minutes: number; games: Game[] }) {
  const blocks = blocksOn(state, today).filter((b) => b.hora_fim);
  const progress = progressOn(state, [today]);
  const first = blocks[0];
  if (!first) return <p className="sub steps">Nenhum bloco hoje. Monte a sua semana em Agenda.</p>;
  const start = blockRange(first).start;
  const end = Math.max(...blocks.map((b) => blockRange(b).end));
  const at = (m: number) => `${((m - start) / (end - start)) * 100}%`;
  return (
    <div className="steps">
      <p><span>{progress.done} de {progress.total} blocos concluídos</span><b className="num">{progress.percent}%</b></p>
      <div className="day-bar">
        {blocks.map((b) => {
          const done = isBlockDone(state, today, b.id);
          return (
            <button
              key={b.id} type="button" aria-pressed={done} style={{ left: at(blockRange(b).start), width: `${(blockMinutes(b) / (end - start)) * 100}%` }}
              title={`${b.nome}, ${b.hora_inicio} às ${b.hora_fim}. Clique para ${done ? 'desmarcar' : 'marcar como feito'}.`} aria-label={`${b.nome}, ${b.hora_inicio}`}
              onClick={() => update((s) => toggleBlock(s, today, b.id))}
            />
          );
        })}
        {games.map((g) => {
          const time = gameTime(g);
          return time && toMinutes(time) >= start && toMinutes(time) <= end && <span key={g.id} className="day-bar-game" style={{ left: at(toMinutes(time)) }} title={`${versus(state, g)} às ${time}`}><Trophy size={11} /></span>;
        })}
        {minutes >= start && minutes <= end && <i style={{ left: at(minutes) }} />}
      </div>
    </div>
  );
}

function Now({ state, today, now, games }: { state: State; today: ISODate; now: Date; games: Game[] }) {
  const focus = useFocus();
  const minutes = nowMinutes(now);
  const { current, next } = currentAndNext(blocksOn(state, today).filter((b) => !isBlockDone(state, today, b.id)), minutes);
  const block = current ?? next;
  const clashes = games.map((g) => ({ game: g, block: clash(state, g) })).filter((c) => c.block);
  const target: FocusTarget | undefined = block && { kind: 'block', id: block.id, date: today };
  // No horário do treino, o que interessa é treinar, não cronometrar.
  const plan = block?.tag === 'treino' ? plansOn(state, today).find((p) => !isPlanDone(state, p, today)) : undefined;
  const mine = !!focus && !!target && sameTarget(focus.target, target);
  return (
    <>
      <p className="gold-title">{block ? block.nome : 'Dia concluído'}</p>
      <p className="num">
        {!block && 'Nada mais na rotina de hoje'}
        {current && (current.hora_fim ? `${current.hora_inicio} às ${current.hora_fim} · faltam ${formatDuration(blockRange(current).end - minutes)}` : current.hora_inicio)}
        {!current && next && `Começa às ${next.hora_inicio} · em ${formatDuration(toMinutes(next.hora_inicio) - minutes)}`}
      </p>
      <div className="gold-actions">
        {plan && <TrainButton plan={plan} />}
        {!plan && target && block?.hora_fim && (mine && focus.deadline
          ? <Button variant="ink" onClick={pauseFocus}><Pause size={17} />Pausar foco</Button>
          : <Button variant="ink" onClick={() => startFocus(target)}><Play size={17} />{mine && focus.remaining < focus.minutes * 60 ? 'Retomar foco' : 'Iniciar foco'}</Button>)}
        {target && <Button onClick={() => completeTarget(target)}><CheckIcon size={17} />Concluir</Button>}
        {!block && <Button variant="ink" onClick={() => open({ type: 'routineBlock', id: null, day: weekday(today) })}>Novo bloco</Button>}
      </div>
      {clashes.map(({ game, block: hit }) => (
        <p key={game.id} className="gold-note"><TriangleAlert size={16} /><span><b>{versus(state, game)}</b> às {gameTime(game)} bate com {hit?.nome} ({hit?.hora_inicio} às {hit?.hora_fim}).</span></p>
      ))}
    </>
  );
}

/** Resumo do que pede atenção, só com o que não está zerado. */
function Summary({ state, today }: { state: State; today: ISODate }) {
  const facts = [
    { icon: TriangleAlert, count: attention(state, 'trabalho'), text: 'urgentes', one: 'urgente', route: 'trabalho', hue: 'rose' },
    { icon: Clock, count: dueEntries(state, today).length, text: 'prazos', one: 'prazo', route: 'hoje', hue: 'gold' },
    { icon: Share2, count: allEntries(state).filter((e) => e.shared && isOpen(e)).length, text: 'compartilhadas', one: 'compartilhada', route: 'quadro', hue: 'blue' },
    { icon: Flame, count: bestStreak(state), text: 'em sequência', one: 'em sequência', route: 'rotina/habitos', hue: 'violet' },
  ].filter((f) => f.count > 0);
  return <div className="summary">{facts.map((f) => <a key={f.route} href={`#${f.route}`} data-hue={f.hue}><f.icon size={15} /><span><b>{f.count}</b> {f.count === 1 ? f.one : f.text}</span></a>)}</div>;
}

function DueRow({ entry }: { entry: Entry }) {
  return (
    <div className="row">
      <Check checked={false} label={`Concluir ${entry.title}`} onChange={() => changeStatus(entry.ref, 'concluido')} />
      <button type="button" className="row-title" onClick={() => openRef(entry.ref)}>{entry.title}<small>{entry.origin}</small></button>
      <Due card={{ due: entry.due, status: entry.status }} />
    </div>
  );
}

export function TodayPage() {
  const state = useStore();
  const { games } = useGames();
  const now = useNow();
  const today = toISO(now);
  const todayGames = gamesOn(games, today);
  const nextGames = games.filter((g) => isUpcoming(g, now.getTime()) && gameDay(g) > today).slice(0, 3);
  const due = dueEntries(state, today).sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''));
  const minutes = nowMinutes(now);
  const pending = blocksOn(state, today).filter((b) => !isBlockDone(state, today, b.id));
  const headline = currentAndNext(pending, minutes);
  const isPast = (b: RoutineBlock) => blockRange(b).end <= minutes;
  // O que vem primeiro; o que passou sem marcar fica no fim, para não sumir.
  const upNext = pending.filter((b) => b !== (headline.current ?? headline.next)).sort((a, b) => Number(isPast(a)) - Number(isPast(b)));
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  return (
    <Page
      area="hoje" art="gold" tall eyebrow={formatEyebrow(today)} title={greeting(now.getHours())} aside={<FocusPanel />}
      hand={<EditableText label="Mudar seu nome" placeholder="seu nome?" value={state.nome} onSave={(nome) => update((s) => { s.nome = nome; })} />}
      meter={<DayBar state={state} today={today} minutes={minutes} games={todayGames} />}
      tools={<Summary state={state} today={today} />}
    >
      {(editing) => (
        <Blocks ctx="hoje" editing={editing} blocks={{
          agora: { look: 'gold', body: <Now state={state} today={today} now={now} games={todayGames} /> },
          progresso: {
            aside: <a className="link" href="#rotina/progresso">Ver mais<ArrowUpRight size={14} /></a>,
            body: (
              <div className="week-bars">{week.map((d) => {
                const { percent } = progressOn(state, [d]);
                return <span key={d} title={`${formatDay(d)}: ${percent}%`} className={cx(d === today && 'is-today')}><b className="num">{percent}</b><i style={{ height: `${Math.max(percent, 3)}%` }} /><small>{WEEKDAYS_SHORT[weekday(d)]}</small></span>;
              })}</div>
            ),
          },
          prazosHoje: {
            aside: due.length > 0 && <span className="count">{due.length}</span>,
            body: due.length === 0 ? <Empty>Nada vencendo hoje nem atrasado.</Empty>
              : <>{due.slice(0, 6).map((e) => <DueRow key={JSON.stringify(e.ref)} entry={e} />)}{due.length > 6 && <Empty>E mais {due.length - 6}.</Empty>}</>,
          },
          jogosHoje: {
            aside: <a className="link" href="#jogos">Ver todos<ArrowUpRight size={14} /></a>,
            body: (
              <>
                {todayGames.map((g) => (
                  <div key={g.id} className="row">
                    <time className="row-time">{gameTime(g) ?? 'a definir'}</time><span className="row-title">{versus(state, g)}<small>{[g.competition, ...channelsFor(state, g).slice(0, 2)].join(' · ')}</small></span>
                    {g.score ? <b>{g.score.join(' x ')}</b> : clash(state, g) && <Pill hue="rose">Conflito</Pill>}
                  </div>
                ))}
                {todayGames.length === 0 && <Empty>Nenhum jogo hoje. Próximos:</Empty>}
                {todayGames.length === 0 && nextGames.map((g) => (
                  <div key={g.id} className="row"><span className="row-title">{versus(state, g)}<small>{g.competition}</small></span><time>{relativeDay(gameDay(g))}{gameTime(g) && `, ${gameTime(g)}`}</time></div>
                ))}
              </>
            ),
          },
          timeline: {
            look: 'flush',
            aside: <a className="link" href="#rotina/agenda">Ver agenda<ArrowUpRight size={16} /></a>,
            body: upNext.length === 0 ? <Empty>Nada mais na fila de hoje.</Empty>
              : upNext.map((b) => <BlockRow key={b.id} block={b} day={weekday(today)} date={today} past={isPast(b)} />),
          },
          habitosRapidos: {
            body: state.habits.length === 0 ? <Empty>Cadastre seus hábitos na página Hábitos.</Empty> : (
              <div className="habit-tiles">{state.habits.map((h) => {
                const mark = habitMark(state, today, h.id);
                const streak = habitStreak(state, h.id, today);
                return (
                  <button key={h.id} type="button" data-mark={mark} onClick={() => update((s) => cycleHabit(s, today, h.id))} aria-label={`${h.nome}: ${MARK_NAMES[mark]}`}>
                    <Tile {...habitLook(h.nome)} /><span>{h.nome}</span>{streak > 1 && <small className="num">{streak}d</small>}
                  </button>
                );
              })}</div>
            ),
          },
          atalhos: {
            body: (
              <div className="shortcuts">{navEntries(state).filter((n) => n.visible && n.id !== 'hoje').map((n) => {
                const counted = subItems(state, n.id).filter((i) => i.count !== undefined);
                return <a key={n.id} href={`#${n.id}`}><n.icon size={17} /><span>{n.label}</span>{counted.length > 0 && <b className="count">{counted.reduce((sum, i) => sum + (i.count ?? 0), 0)}</b>}</a>;
              })}</div>
            ),
          },
        }} />
      )}
    </Page>
  );
}

