import { ChevronLeft, Pencil, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { formatLong, relativeDay } from '../../core/dates';
import { glideTo, useNow } from '../../core/hooks';
import { useStore } from '../../core/store';
import { teamStyle } from '../../core/teams';
import type { Team } from '../../core/types';
import { Ornament } from '../../ui/art';
import { cx, Empty, IconButton, Limited, Segmented } from '../../ui/kit';
import { open } from '../../ui/overlay';
import { Crest, TeamCrest } from './Crest';
import { Channels, GameRow, OutcomeBadge } from './GameRow';
import { channelsFor, clash, gameDay, gameTime, isUpcoming, useGames, type Game } from './games';
import { cell, compare, groupOf, recentForm, rowOf, soccerFacts, splitRecord, useFacts, useTable, type Table } from './league';
import { Freshness } from './Showcase';
import { COMPETITIONS, SPORTS, sportId, tablesOf } from './teams';

const WINDOW = 9;
type Column = [stat: string, short: string, long: string];
const SOCCER: Column[] = [['points', 'P', 'Pontos'], ['gamesplayed', 'J', 'Jogos'], ['wins', 'V', 'Vitórias'], ['ties', 'E', 'Empates'], ['losses', 'D', 'Derrotas'], ['pointdifferential', 'SG', 'Saldo de gols']];
const BASKETBALL: Column[] = [['wins', 'V', 'Vitórias'], ['losses', 'D', 'Derrotas'], ['winpercent', '%', 'Aproveitamento'], ['gamesbehind', 'JA', 'Jogos atrás do líder'], ['lasttengames', 'Últ. 10', 'Últimos 10 jogos'], ['streak', 'Seq.', 'Sequência']];
const COLUMNS: Record<string, Column[]> = {
  nba: BASKETBALL,
  wnba: BASKETBALL,
  nhl: [['points', 'P', 'Pontos'], ['gamesplayed', 'J', 'Jogos'], ['wins', 'V', 'Vitórias'], ['losses', 'D', 'Derrotas'], ['overtimelosses', 'DP', 'Derrotas na prorrogação'], ['pointdifferential', 'SG', 'Saldo de gols']],
  nfl: [['wins', 'V', 'Vitórias'], ['losses', 'D', 'Derrotas'], ['ties', 'E', 'Empates'], ['pointsfor', 'PF', 'Pontos feitos'], ['pointsagainst', 'PS', 'Pontos sofridos'], ['streak', 'Seq.', 'Sequência']],
  mlb: [['wins', 'V', 'Vitórias'], ['losses', 'D', 'Derrotas'], ['winpercent', '%', 'Aproveitamento'], ['gamesbehind', 'JA', 'Jogos atrás do líder'], ['lasttengames', 'Últ. 10', 'Últimos 10 jogos'], ['streak', 'Seq.', 'Sequência']],
};

/** Tabela aberta em volta do seu time; o resto aparece a pedido. */
function Standings({ team, comp, table }: { team: Team; comp: string; table: Table }) {
  const [all, setAll] = useState(false);
  const rows = groupOf(table, team)?.rows ?? [];
  const mine = rows.findIndex((r) => r.id === team.espnId);
  const from = Math.max(0, Math.min(mine - Math.floor(WINDOW / 2), rows.length - WINDOW));
  const shown = all ? rows : rows.slice(from, from + WINDOW);
  const columns = COLUMNS[comp] ?? SOCCER;
  const zones = [...new Map(shown.flatMap((r) => (r.zone ? [[r.zone.text, r.zone.color] as const] : [])))];
  if (!rows.length) return <Empty>O time ainda não aparece em uma tabela desta competição.</Empty>;
  return (
    <>
      <div className="table-wrap">
        <table className="standings">
          <thead><tr><th scope="col" colSpan={2}><span className="sr-only">Posição e </span>Time</th>{columns.map(([stat, short, long]) => <th key={stat} scope="col"><abbr title={long}>{short}</abbr></th>)}</tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className={cx(r.id === team.espnId && 'is-mine')} style={{ '--zone': r.zone?.color }} title={r.zone?.text}>
                <td>{r.rank}</td>
                <th scope="row"><Crest path={r.crest} name={r.name} size={24} />{r.name}</th>
                {columns.map(([stat]) => <td key={stat}>{cell(r, stat)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer className="standings-foot">
        {zones.map(([text, color]) => <span key={text} style={{ '--zone': color }}><i />{text}</span>)}
        {rows.length > WINDOW && <button type="button" className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Mostrar só em volta' : `Tabela completa (${rows.length})`}</button>}
      </footer>
    </>
  );
}

function NextGame({ game }: { game: Game }) {
  const state = useStore();
  const block = clash(state, game);
  const day = gameDay(game);
  return (
    <section className="card next-game" data-look="gold">
      <Ornament />
      <header className="card-head"><div><h2>Próximo jogo</h2></div><span className="num">{relativeDay(day)}</span></header>
      <div className="next-game-main">
        <Crest path={game.crest} name={game.opponent} size={92} />
        <div>
          <p className="gold-title">{game.home ? 'Recebe' : 'Visita'} {game.opponent}</p>
          <p>{formatLong(day).replace(/^./, (c) => c.toUpperCase())}{gameTime(game) ? `, às ${gameTime(game)}` : ', horário a definir'}</p>
          <p>{[game.competition, game.venue].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <div className="next-game-tv"><b>Onde costuma passar</b><Channels game={game} editable />{channelsFor(state, game).length > 0 && <small>A escolha dos canais muda por jogo. Confirme no dia.</small>}</div>
      {block && <p className="gold-note"><TriangleAlert size={16} /><span>Bate com <b>{block.nome}</b>, das {block.hora_inicio} às {block.hora_fim}.</span></p>}
    </section>
  );
}

export function TeamPage({ team }: { team: Team }) {
  const { games } = useGames();
  const now = useNow();
  const mine = games.filter((g) => g.team === team.id);
  const upcoming = mine.filter((g) => isUpcoming(g, now.getTime()));
  const played = mine.filter((g) => g.score && g.comp !== 'club.friendly');
  const [comp, setComp] = useState(team.liga);
  const [tab, setTab] = useState<'proximos' | 'resultados'>('proximos');

  const main = useTable(team.liga).data;
  const { data: table, status } = useTable(comp);
  const usFacts = useFacts(team).data;
  const facts = sportId(team) === 'soccer' ? soccerFacts(played, comp) : (usFacts ?? []);
  const row = rowOf(main, team);
  const form = recentForm(played);
  const compared = table ? compare(table, team) : [];
  const [next] = upcoming;
  const tables = tablesOf(team, games);

  return (
    <div className="page sports" style={teamStyle(team)}>
      <header className="team-hero">
        <span className="stage-ghost" aria-hidden>{team.apelido}</span>
        <div className="team-hero-text">
          <p className="team-hero-top">
            <IconButton label="Voltar para os times" className="disc" onClick={() => glideTo('jogos')}><ChevronLeft size={19} /></IconButton>
            <span className="tag">{SPORTS[sportId(team)].nome}</span>{COMPETITIONS[team.liga]?.nome}
            <IconButton label={`Editar ${team.apelido}`} className="disc" onClick={() => open({ type: 'team', id: team.id })}><Pencil size={16} /></IconButton>
          </p>
          <h1 data-long={team.apelido.length > 11 || undefined}>{team.pre && <small>{team.pre}</small>}{team.apelido}{row && row.rank < 99 && <span className="rank" aria-label={`${row.rank}º lugar`}>{row.rank}<sup>º</sup></span>}</h1>
          <dl>{facts.map((f) => <div key={f.label}><dd>{f.value}</dd><dt>{f.label}</dt></div>)}</dl>
        </div>
        <TeamCrest team={team} size={440} onDark className="team-hero-crest" />
      </header>

      <div className="team-grid">
        {next ? <NextGame game={next} /> : <section className="card"><h2>Próximo jogo</h2><Empty>Nenhum jogo marcado no momento.</Empty></section>}

        <section className="card">
          <header className="card-head"><div><h2>Momento</h2><p className="sub">Últimos {form.length} jogos, do mais antigo ao mais recente.</p></div></header>
          <div className="form">{form.map((g) => <div key={g.id}><OutcomeBadge game={g} score={g.score} /><Crest path={g.crest} name={g.opponent} size={26} /><small className="num">{g.score.join('-')}</small></div>)}</div>
          {form.length === 0 && <Empty>Sem resultados recentes.</Empty>}
          {row?.stats['home'] && row.stats['road'] && <div className="form-split"><span>Em casa<b>{splitRecord(row.stats['home'], team)}</b></span><span>Fora<b>{splitRecord(row.stats['road'], team)}</b></span></div>}
          <h2 className="compare-title">Entre os {compared[0]?.of ?? ''} times</h2>
          {compared.map((c) => (
            <div key={c.label} className="compare">
              <span>{c.label}</span><b className="num">{c.value}</b>
              <div role="img" aria-label={`${c.rank}º de ${c.of}`}><i style={{ left: `${(1 - (c.rank - 1) / Math.max(c.of - 1, 1)) * 100}%` }} /></div>
              <small className="num">{c.rank}º</small>
            </div>
          ))}
          {compared.length === 0 && <Empty>{status === 'falhou' ? 'Sem conexão para comparar com a liga.' : 'A comparação aparece quando a temporada tiver jogos.'}</Empty>}
        </section>

        <section className="card">
          <header className="card-head">
            <div><h2>Tabela</h2><p className="sub">{[COMPETITIONS[comp]?.nome, table && table.groups.length > 1 && groupOf(table, team)?.name, table?.season && `temporada ${table.season}`].filter(Boolean).join(' · ')}</p></div>
            {tables.length > 1 && <Segmented label="Competição" value={comp} onChange={setComp} options={tables.map((t) => ({ id: t, label: COMPETITIONS[t]?.nome ?? t }))} />}
          </header>
          {table ? <Standings key={comp} team={team} comp={comp} table={table} />
            : status === 'falhou' ? <Empty>Não deu para buscar a tabela. Ela aparece assim que houver conexão.</Empty>
              : <div className="skeleton" aria-label="Carregando a tabela">{Array.from({ length: WINDOW }, (_, i) => <i key={i} />)}</div>}
        </section>

        <section className="card">
          <header className="card-head">
            <div><h2>Jogos</h2></div>
            <Segmented label="Mostrar" value={tab} onChange={setTab} options={[{ id: 'proximos', label: 'Próximos' }, { id: 'resultados', label: 'Resultados' }]} />
          </header>
          <Limited key={tab} items={tab === 'proximos' ? upcoming : played.toReversed()} limit={8}>{(g) => <GameRow key={g.id} game={g} />}</Limited>
          {(tab === 'proximos' ? upcoming : played).length === 0 && <Empty>{tab === 'proximos' ? 'Nenhum jogo marcado no momento.' : `Nenhum resultado de ${team.nome} ainda.`}</Empty>}
          <Freshness />
        </section>
      </div>
    </div>
  );
}
