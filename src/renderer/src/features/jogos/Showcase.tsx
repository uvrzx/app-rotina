import { ArrowRight, ChevronLeft, ChevronRight, Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useRef, useState, type PointerEvent } from 'react';
import { relativeDay } from '../../core/dates';
import { glideTo, useNow, usePref } from '../../core/hooks';
import { useStore } from '../../core/store';
import { navLabel } from '../../core/tasks';
import { teamStyle } from '../../core/teams';
import type { Team } from '../../core/types';
import { Button, cx, EditableText, Empty, IconButton, Limited } from '../../ui/kit';
import { open } from '../../ui/overlay';
import { renameArea } from '../../ui/Page';
import { TeamCrest } from './Crest';
import { GameRow } from './GameRow';
import { channelsFor, gameDay, gameTime, isUpcoming, refreshGames, useGames } from './games';
import { groupOf, recordOf, refreshLeagues, rowOf, useTable } from './league';
import { COMPETITIONS, SPORTS, sportId } from './teams';

const SWIPE_PX = 45;
const RAYS = Array.from({ length: 36 }, (_, i) => i * 10);

/** Cartão em forma de escudo, com raios de estádio na cor do time. */
function Shield() {
  const id = useId();
  const shape = 'M14 34Q14 26 22 26L58 26Q66 26 70 18L74 10Q77 4 84 4L116 4Q123 4 126 10L130 18Q134 26 142 26L178 26Q186 26 186 34L186 214Q186 222 178 225L108 253Q100 256 92 253L22 225Q14 222 14 214Z';
  return (
    <svg className="shield" viewBox="0 0 200 260" aria-hidden>
      <defs>
        <clipPath id={`${id}c`}><path d={shape} /></clipPath>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="shield-top" /><stop offset="1" className="shield-bottom" /></linearGradient>
      </defs>
      <path d={shape} fill={`url(#${id}g)`} />
      <g clipPath={`url(#${id}c)`} className="shield-rays">{RAYS.map((a) => <path key={a} d="M100 118L96 -140L104 -140Z" transform={`rotate(${a} 100 118)`} />)}</g>
      <path d={shape} className="shield-edge" />
    </svg>
  );
}

function TeamCard({ team, offset, onPick }: { team: Team; offset: number; onPick: () => void }) {
  const row = rowOf(useTable(team.liga).data, team);
  const front = offset === 0;
  return (
    <button
      type="button" className="team-card" data-offset={offset} tabIndex={front ? 0 : -1} style={teamStyle(team)}
      aria-label={front ? `Abrir ${team.nome}` : `Trazer ${team.nome} para a frente`} onClick={onPick}
    >
      <Shield />
      <TeamCrest team={team} size={300} onDark className="team-card-crest" />
      {row && row.rank < 99 && <span className="rank" aria-label={`${row.rank}º lugar`}>{row.rank}<sup>º</sup></span>}
      <span className="team-card-name">{team.apelido}</span>
    </button>
  );
}

/** Vitrine: os times em carrossel. Setas, arraste ou clique trazem um time para a frente; clicar nele abre a tela do time. */
function Stage({ teams, first }: { teams: Team[]; first: Team }) {
  const state = useStore();
  const { games } = useGames();
  const now = useNow();
  const [saved, save] = usePref<string>('time', '');
  // Conta sem dar a volta: cada posição tem a sua chave, e o cartão que troca de ponta entra em vez de atravessar a tela.
  const [at, setAt] = useState(0);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  // A lista pode mudar com a vitrine aberta: quem manda é o time da frente, não a posição.
  const index = Math.max(0, teams.findIndex((t) => t.id === saved));
  const team = teams[index] ?? first;
  const teamAt = (offset: number) => teams[(((index + offset) % teams.length) + teams.length) % teams.length] ?? team;
  // Com poucos times, cada um aparece uma vez só.
  const offsets = [-2, -1, 0, 1, 2].filter((o) => o > -teams.length / 2 && o <= teams.length / 2);
  const table = useTable(team.liga).data;
  const row = rowOf(table, team);
  const next = games.find((g) => g.team === team.id && isUpcoming(g, now.getTime()));

  const move = (step: number) => { if (teams.length < 2) return; setAt(at + step); save(teamAt(step).id); };
  const openTeam = () => glideTo(`jogos/${team.id}`);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
    if (event.target instanceof HTMLElement && event.target.matches('input, textarea, select')) return;
    event.preventDefault();
    move(step);
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const onPointerMove = (event: PointerEvent) => {
    if (!drag.current || drag.current.moved) return;
    const dx = event.clientX - drag.current.x;
    if (Math.abs(dx) < SWIPE_PX) return;
    drag.current.moved = true;
    move(dx < 0 ? 1 : -1);
  };
  // O clique que vem junto com o soltar ainda precisa saber se houve arraste.
  const release = () => { setTimeout(() => { drag.current = null; }); };
  const pick = (offset: number) => {
    if (drag.current?.moved) return;
    if (offset) move(offset); else openTeam();
  };

  return (
    <section
      className="stage" style={teamStyle(team)} aria-roledescription="carrossel" aria-label="Seus times"
      onPointerDown={(e) => { drag.current = { x: e.clientX, moved: false }; }} onPointerMove={onPointerMove}
      onPointerUp={release} onPointerCancel={release} onPointerLeave={release}
    >
      <header className="stage-top">
        <h1><EditableText value={navLabel(state, 'jogos')} onSave={(value) => renameArea('jogos', value)} /></h1>
        <span className="num">{index + 1} / {teams.length}</span>
      </header>
      <span key={`${team.id}-ghost`} className="stage-ghost" aria-hidden>{team.apelido}</span>
      <div className="stage-cards">
        {offsets.map((offset) => <TeamCard key={at + offset} team={teamAt(offset)} offset={offset} onPick={() => pick(offset)} />)}
        <span key={`${team.id}-sport`} className="stage-sport">{SPORTS[sportId(team)].nome}</span>
      </div>
      <div className="stage-name" key={team.id} aria-live="polite">{team.pre && <small>{team.pre}</small>}<strong data-long={team.apelido.length > 11 || undefined}>{team.apelido}</strong></div>
      <footer className="stage-foot">
        <div>
          {row ? <><b>{recordOf(row)}</b><span>{COMPETITIONS[team.liga]?.nome}{table && table.groups.length > 1 && `, ${groupOf(table, team)?.name}`}</span></> : <span>{COMPETITIONS[team.liga]?.nome}</span>}
        </div>
        <div className="stage-controls">
          {teams.length > 1 && <IconButton label="Time anterior" className="disc" onClick={() => move(-1)}><ChevronLeft size={20} /></IconButton>}
          <Button className="btn-accent" onClick={openTeam}>Ver {team.apelido}<ArrowRight size={17} /></Button>
          {teams.length > 1 && <IconButton label="Próximo time" className="disc" onClick={() => move(1)}><ChevronRight size={20} /></IconButton>}
        </div>
        <div>
          {next ? <><b>{next.home ? 'x' : '@'} {next.opponent}</b><span>{[`${relativeDay(gameDay(next))}${gameTime(next) ? `, ${gameTime(next)}` : ''}`, channelsFor(state, next).slice(0, 2).join(', ')].filter(Boolean).join(' · ')}</span></> : <span>Nenhum jogo marcado</span>}
        </div>
      </footer>
    </section>
  );
}

/** Quando os dados foram buscados, com o botão de buscar de novo. */
export function Freshness() {
  const { times } = useStore();
  const { fetchedAt, status } = useGames();
  const updated = fetchedAt ? new Date(fetchedAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <div className="freshness">
      {status === 'falhou'
        ? <span className="is-late"><TriangleAlert size={15} />Sem conexão com a ESPN. Mostrando os últimos dados.</span>
        : <span>{updated ? `Atualizado em ${updated}` : 'Ainda não atualizado pela internet'}</span>}
      <Button variant="quiet" onClick={() => { void refreshGames(times, { force: true }); refreshLeagues(); }} disabled={status === 'carregando'}><RefreshCw size={15} className={cx(status === 'carregando' && 'is-spinning')} />Atualizar</Button>
    </div>
  );
}

export function Showcase() {
  const { times } = useStore();
  const [first] = times;
  const { games } = useGames();
  const now = useNow();
  const upcoming = games.filter((g) => isUpcoming(g, now.getTime()));
  return (
    <div className="page sports">
      {first ? <Stage teams={times} first={first} /> : (
        <section className="stage stage-empty">
          <h1><small>Sua vitrine está vazia</small>Quais times você acompanha?</h1>
          <Button className="btn-accent" onClick={() => open({ type: 'teams' })}><Plus size={17} />Adicionar time</Button>
        </section>
      )}
      {first && <section className="card">
        <header className="card-head"><div><h2>Próximos jogos de todos</h2><p className="sub">Horários no fuso deste computador. Os canais são os que costumam transmitir cada campeonato: confirme no dia.</p></div><Freshness /></header>
        <Limited items={upcoming} limit={7}>{(g) => <GameRow key={`${g.team}-${g.id}`} game={g} showTeam />}</Limited>
        {upcoming.length === 0 && <Empty>Nenhum jogo marcado no momento.</Empty>}
      </section>}
    </div>
  );
}
