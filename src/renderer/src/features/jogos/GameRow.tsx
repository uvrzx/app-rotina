import { Pencil, TriangleAlert, Tv } from 'lucide-react';
import { useState } from 'react';
import { formatDay, parseISO, WEEKDAYS_SHORT } from '../../core/dates';
import { update, useStore } from '../../core/store';
import { IconButton, Input } from '../../ui/kit';
import { Crest, TeamCrest } from './Crest';
import { channelsFor, clash, gameDay, gameTime, type Game } from './games';
import { outcome } from './league';

/** Quem costuma transmitir. Editável por competição, porque os direitos mudam a cada temporada. */
export function Channels({ game, editable }: { game: Game; editable?: boolean }) {
  const state = useStore();
  const [editing, setEditing] = useState(false);
  const list = channelsFor(state, game);
  if (editing) {
    return (
      <Input
        autoFocus className="input-small channels-input" defaultValue={list.join(', ')} aria-label={`Canais de ${game.competition}, separados por vírgula`}
        onFocus={(e) => e.target.select()}
        onBlur={(e) => {
          const value = e.target.value.trim();
          if (value !== list.join(', ')) update((s) => { if (value) s.canais[game.comp] = value; else delete s.canais[game.comp]; });
          setEditing(false);
        }}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = list.join(', '); e.currentTarget.blur(); } }}
      />
    );
  }
  if (!list.length && !editable) return null;
  return (
    <span className="channels">
      <Tv size={15} aria-label="Costuma passar em" />
      {list.map((c) => <span key={c}>{c}</span>)}
      {list.length === 0 && 'Não achei quem transmite. Se souber, anote aqui.'}
      {editable && <IconButton label={`Mudar os canais de ${game.competition}`} onClick={() => setEditing(true)}><Pencil size={13} /></IconButton>}
    </span>
  );
}

const OUTCOME_NAMES = { V: 'Vitória', E: 'Empate', D: 'Derrota' };
export const OutcomeBadge = ({ game, score }: { game: Game; score: [number, number] }) => {
  const result = outcome(score);
  return <span className="outcome" data-outcome={result} title={`${OUTCOME_NAMES[result]}: ${score.join(' x ')} contra ${game.opponent}, ${formatDay(gameDay(game))}`}>{result}</span>;
};

/** Uma partida em linha. Na lista geral mostra também qual é o seu time. */
export function GameRow({ game, showTeam }: { game: Game; showTeam?: boolean }) {
  const state = useStore();
  const team = showTeam ? state.times.find((t) => t.id === game.team) : undefined;
  const block = game.score ? undefined : clash(state, game);
  const day = parseISO(gameDay(game));
  return (
    <div className="game-row">
      <time dateTime={gameDay(game)}><b>{day.getDate()}</b><small>{formatDay(gameDay(game)).split(' de ')[1]}<br />{WEEKDAYS_SHORT[day.getDay()]}</small></time>
      <span className="game-crests">{team && <TeamCrest team={team} size={36} />}<Crest path={game.crest} name={game.opponent} size={36} /></span>
      <div className="row-title">
        {team && `${team.nome} `}<span className="versus">{game.home ? 'x' : team ? 'x' : 'em casa de'}</span> {game.opponent}
        <small>{game.competition}{game.venue && ` · ${game.venue}`}</small>
        {block && <span className="game-clash" title={`${block.hora_inicio} às ${block.hora_fim}`}><TriangleAlert size={14} />Bate com {block.nome}</span>}
      </div>
      {game.score ? (
        <><b className="game-score num">{game.score.join(' x ')}</b><OutcomeBadge game={game} score={game.score} /></>
      ) : (
        <>
          <Channels game={game} />
          <div className="game-when"><b className="num">{gameTime(game) ?? 'a definir'}</b><small>{game.home ? 'em casa' : 'fora'}</small></div>
        </>
      )}
    </div>
  );
}
