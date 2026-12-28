import { RefreshCw, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { formatLong, relativeDay } from '../../core/dates';
import { useNow } from '../../core/hooks';
import { useStore } from '../../core/store';
import { Button, cx, Empty, Pill, Segmented } from '../../ui/kit';
import { Page } from '../../ui/Page';
import { clash, gameDay, gameTime, isUpcoming, refreshGames, TEAMS, useGames, type Game } from './games';

const PAGE = 40;

function GameRow({ game }: { game: Game }) {
  const block = clash(useStore(), game);
  const team = TEAMS[game.team];
  const [us = 0, them = 0] = game.score ?? [];
  return (
    <div className="row game">
      <time className="row-time">{gameTime(game) ?? 'a definir'}</time>
      <span className="crest" data-team={game.team}>{team.sigla}</span>
      <span className="row-title">{team.nome} {game.home ? 'x' : '@'} {game.opponent}<small>{game.competition}</small></span>
      {game.score
        ? <b className={cx('result', us > them ? 'is-win' : us < them ? 'is-loss' : undefined)}>{us} x {them}</b>
        : <>{block && <Pill tone="red">bate com {block.nome}</Pill>}<Pill>{game.home ? 'Casa' : 'Fora'}</Pill></>}
    </div>
  );
}

export function GamesPage({ sub }: { sub: string }) {
  const { games, fetchedAt, status } = useGames();
  const now = useNow();
  const [tab, setTab] = useState<'proximos' | 'resultados'>('proximos');
  const [limit, setLimit] = useState(PAGE);
  const mine = games.filter((g) => !(sub in TEAMS) || g.team === sub);
  const list = tab === 'proximos' ? mine.filter((g) => isUpcoming(g, now.getTime())) : mine.filter((g) => g.score).reverse();
  const byDay = Map.groupBy(list.slice(0, limit), gameDay);
  const updated = fetchedAt ? new Date(fetchedAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <Page
      area="jogos" title={sub in TEAMS ? TEAMS[sub as keyof typeof TEAMS].nome : undefined}
      sub={`Horários no fuso deste computador. ${updated ? `Atualizado em ${updated}.` : 'Ainda não atualizado pela internet.'}`}
      actions={<Button onClick={() => void refreshGames({ force: true })} disabled={status === 'carregando'}><RefreshCw size={14} className={cx(status === 'carregando' && 'is-spinning')} />Atualizar</Button>}
    >
      {status === 'falhou' && <p className="notice is-alert"><TriangleAlert size={16} /><span>Não deu para buscar os jogos agora. Mostrando os últimos que o programa tem.</span></p>}
      <Segmented label="Mostrar" value={tab} onChange={setTab} options={[{ id: 'proximos', label: 'Próximos' }, { id: 'resultados', label: 'Resultados' }]} />
      <div className="agenda">
        {[...byDay].map(([day, dayGames]) => (
          <section key={day} className="card"><header><h2>{formatLong(day)}</h2><span className="sub">{relativeDay(day)}</span></header>{dayGames.map((g) => <GameRow key={`${g.team}-${g.id}`} game={g} />)}</section>
        ))}
        {list.length === 0 && <Empty>{tab === 'proximos' ? 'Nenhum jogo marcado no momento.' : 'Nenhum resultado ainda.'}</Empty>}
      </div>
      {list.length > limit && <Button onClick={() => setLimit(limit + PAGE)}>Mostrar mais</Button>}
    </Page>
  );
}
