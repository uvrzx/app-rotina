import { ArrowRight, TriangleAlert, Trophy } from 'lucide-react';
import { addDays, formatDay, formatDuration, formatLong, nowMinutes, relativeDay, toISO, toMinutes, weekday, WEEKDAYS_SHORT } from '../../core/dates';
import { useNow } from '../../core/hooks';
import { TAG_NAMES } from '../../core/labels';
import { blockRange, blocksOn, currentAndNext, cycleHabit, habitMark, habitStreak, isBlockDone, toggleBlock } from '../../core/routine';
import { update, useStore } from '../../core/store';
import { setStatus, type Entry } from '../../core/tasks';
import type { ISODate, State } from '../../core/types';
import { Blocks } from '../../ui/Blocks';
import { Ring } from '../../ui/charts';
import { Check, cx, Empty, Pill } from '../../ui/kit';
import { openRef } from '../../ui/overlay';
import { Page } from '../../ui/Page';
import { clash, gameDay, gamesOn, gameTime, isUpcoming, TEAMS, useGames, type Game } from '../jogos/games';
import { Due } from '../tarefas/views';
import { dueEntries, navEntries, subItems } from '../../shell/nav';

const versus = (game: Game) => `${TEAMS[game.team].nome} ${game.home ? 'x' : '@'} ${game.opponent}`;

/** Régua do dia: os blocos da rotina em escala de tempo, com o marcador da hora atual. */
function DayRuler({ state, today, minutes, games }: { state: State; today: ISODate; minutes: number; games: Game[] }) {
  const blocks = blocksOn(state, today).filter((b) => b.hora_fim);
  const first = blocks[0];
  if (!first) return <Empty>Nenhum bloco na rotina de hoje. Monte a sua semana em Rotina.</Empty>;
  const start = Math.floor(blockRange(first).start / 60) * 60;
  const end = Math.max(1440, ...blocks.map((b) => blockRange(b).end));
  const at = (m: number) => `${((m - start) / (end - start)) * 100}%`;
  const hours = Array.from({ length: Math.floor((end - start) / 120) + 1 }, (_, i) => start + i * 120);
  return (
    <div className="ruler">
      <div className="ruler-track">
        {blocks.map((b) => {
          const range = blockRange(b);
          const done = isBlockDone(state, today, b.id);
          return (
            <button
              key={b.id} type="button" data-tag={b.tag ?? 'plain'} aria-pressed={done}
              className={cx('ruler-block', done && 'is-done', minutes >= range.end && 'is-past')}
              style={{ left: at(range.start), width: `${((range.end - range.start) / (end - start)) * 100}%` }}
              title={`${b.nome}, ${b.hora_inicio} às ${b.hora_fim}. Clique para ${done ? 'desmarcar' : 'marcar como feito'}.`}
              onClick={() => update((s) => toggleBlock(s, today, b.id))}
            ><span>{b.nome}</span></button>
          );
        })}
        {games.map((g) => {
          const time = gameTime(g);
          return time && toMinutes(time) >= start && <span key={g.id} className="ruler-game" style={{ left: at(toMinutes(time)) }} title={`${versus(g)} às ${time}`}><Trophy size={11} /></span>;
        })}
        {minutes >= start && minutes <= end && <i className="ruler-now" style={{ left: at(minutes) }} />}
      </div>
      <div className="ruler-hours" aria-hidden>{hours.map((h) => <span key={h} style={{ left: at(h) }}>{String((h / 60) % 24).padStart(2, '0')}h</span>)}</div>
    </div>
  );
}

function Now({ state, today, now, games }: { state: State; today: ISODate; now: Date; games: Game[] }) {
  const minutes = nowMinutes(now);
  const { current, next } = currentAndNext(blocksOn(state, today), minutes);
  const headline = current ?? next;
  const clashes = games.map((g) => ({ game: g, block: clash(state, g) })).filter((c) => c.block);
  return (
    <>
      <div className="now">
        <p className="now-title">{headline ? headline.nome : 'Dia encerrado'}</p>
        <p className="sub">
          {current?.hora_fim && <>até {current.hora_fim}, faltam {formatDuration(blockRange(current).end - minutes)}. </>}
          {!current && next && <>começa às {next.hora_inicio}, em {formatDuration(toMinutes(next.hora_inicio) - minutes)}. </>}
          {current && next && <>Depois: <b>{next.nome}</b> às {next.hora_inicio}.</>}
        </p>
      </div>
      <DayRuler state={state} today={today} minutes={minutes} games={games} />
      {clashes.map(({ game, block }) => (
        <p key={game.id} className="notice is-alert"><TriangleAlert size={16} /><span><b>{versus(game)}</b> às {gameTime(game)} bate com <b>{block?.nome}</b> ({block?.hora_inicio} às {block?.hora_fim}).</span></p>
      ))}
    </>
  );
}

function DueRow({ entry }: { entry: Entry }) {
  return (
    <div className="row">
      <Check checked={false} label={`Concluir ${entry.title}`} onChange={() => update((s) => setStatus(s, entry.ref, 'concluido'))} />
      <button type="button" className="row-title" onClick={() => openRef(entry.ref)}>{entry.title}<small>{entry.origin}</small></button>
      <Due card={{ due: entry.due, status: entry.status }} />
    </div>
  );
}

function dayProgress(state: State, date: ISODate): { done: number; total: number; percent: number } {
  const blocks = blocksOn(state, date);
  const done = blocks.filter((b) => isBlockDone(state, date, b.id)).length;
  return { done, total: blocks.length, percent: blocks.length ? Math.round((done / blocks.length) * 100) : 0 };
}

export function TodayPage() {
  const state = useStore();
  const { games } = useGames();
  const now = useNow();
  const today = toISO(now);
  const todayGames = gamesOn(games, today);
  const nextGames = games.filter((g) => isUpcoming(g, now.getTime()) && gameDay(g) > today).slice(0, 3);
  const due = dueEntries(state, today).sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''));
  const progress = dayProgress(state, today);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  return (
    <Page area="hoje" title={formatLong(today).replace(/^./, (c) => c.toUpperCase())}>
      {(editing) => (
        <Blocks ctx="hoje" editing={editing} blocks={{
          agora: { body: <Now state={state} today={today} now={now} games={todayGames} /> },
          progresso: {
            body: (
              <div className="progress-block">
                <Ring value={progress.percent} label={`${progress.done} de ${progress.total} blocos feitos`} />
                <div>
                  <p><b>{progress.done}</b> de {progress.total} blocos feitos</p>
                  <div className="week-bars">{week.map((d) => {
                    const p = dayProgress(state, d);
                    return <span key={d} title={`${formatDay(d)}: ${p.percent}%`} className={cx(d === today && 'is-today')}><i style={{ height: `${Math.max(p.percent, 4)}%` }} /><small>{WEEKDAYS_SHORT[weekday(d)]?.charAt(0)}</small></span>;
                  })}</div>
                </div>
              </div>
            ),
          },
          prazosHoje: {
            aside: due.length > 0 && <span className="count">{due.length}</span>,
            body: due.length === 0 ? <Empty>Nada vencendo hoje nem atrasado.</Empty>
              : <>{due.slice(0, 6).map((e) => <DueRow key={JSON.stringify(e.ref)} entry={e} />)}{due.length > 6 && <Empty>E mais {due.length - 6}.</Empty>}</>,
          },
          jogosHoje: {
            aside: <a className="link" href="#jogos">Ver todos<ArrowRight size={13} /></a>,
            body: (
              <>
                {todayGames.map((g) => (
                  <div key={g.id} className="row">
                    <time className="row-time">{gameTime(g) ?? 'a definir'}</time><span className="row-title">{versus(g)}<small>{g.competition}</small></span>
                    {g.score ? <b>{g.score.join(' x ')}</b> : clash(state, g) && <Pill tone="red">Conflito</Pill>}
                  </div>
                ))}
                {todayGames.length === 0 && <Empty>Nenhum jogo hoje. Próximos:</Empty>}
                {todayGames.length === 0 && nextGames.map((g) => (
                  <div key={g.id} className="row"><span className="row-title">{versus(g)}<small>{g.competition}</small></span><time>{relativeDay(gameDay(g))}{gameTime(g) && `, ${gameTime(g)}`}</time></div>
                ))}
              </>
            ),
          },
          timeline: {
            body: blocksOn(state, today).map((b) => {
              const range = blockRange(b);
              const minutes = nowMinutes(now);
              const done = isBlockDone(state, today, b.id);
              return (
                <div key={b.id} className={cx('row', done && 'is-done', minutes >= range.start && minutes < range.end && 'is-now')}>
                  <time className="row-time">{b.hora_inicio}</time>
                  <span className="row-title">{b.nome}</span>
                  {b.tag && b.tag !== 'livre' && TAG_NAMES[b.tag] !== b.nome && <Pill tone={b.tag}>{TAG_NAMES[b.tag]}</Pill>}
                  <Check checked={done} label={`Marcar ${b.nome}`} onChange={() => update((s) => toggleBlock(s, today, b.id))} />
                </div>
              );
            }),
          },
          habitosRapidos: {
            body: state.habits.length === 0 ? <Empty>Cadastre seus hábitos em Rotina.</Empty> : (
              <div className="habit-tiles">{state.habits.map((h) => {
                const mark = habitMark(state, today, h.id);
                const streak = habitStreak(state, h.id, today);
                return (
                  <button key={h.id} type="button" data-mark={mark} onClick={() => update((s) => cycleHabit(s, today, h.id))} aria-label={`${h.nome}: ${{ none: 'em aberto', done: 'feito', skip: 'pulado' }[mark]}`}>
                    <i className="habit-mark" /><span>{h.nome}</span>{streak > 1 && <small>{streak} dias</small>}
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

