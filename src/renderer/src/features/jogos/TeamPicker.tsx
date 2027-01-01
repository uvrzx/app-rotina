import { Check, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { teamStyle } from '../../core/teams';
import type { Team } from '../../core/types';
import { Button, Empty, Select } from '../../ui/kit';
import { refreshCatalog, sameTeam, searchTeams, useCatalog } from './catalog';
import { TeamCrest } from './Crest';
import { COMPETITIONS, LEAGUES } from './teams';

const PAGE = 48;

/** Procura em todas as ligas de uma vez. Clicar marca; clicar de novo desmarca. */
export function TeamPicker({ times, onAdd, onRemove }: { times: Team[]; onAdd: (team: Team) => void; onRemove: (team: Team) => void }) {
  const { teams, loading, failed } = useCatalog();
  const [query, setQuery] = useState('');
  const [liga, setLiga] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const found = searchTeams(teams, query, liga);
  const toggle = (team: Team) => {
    const mine = times.find((t) => sameTeam(t, team));
    if (mine) onRemove(mine); else onAdd(team);
  };
  return (
    <>
      <div className="team-search">
        <div className="palette-input"><Search size={18} /><input autoFocus type="search" value={query} placeholder="Flamengo, Real Madrid, Warriors…" aria-label="Nome do time" onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} /></div>
        <Select aria-label="Liga" value={liga} onChange={(e) => { setLiga(e.target.value); setLimit(PAGE); }}>
          <option value="">Todas as ligas</option>
          {LEAGUES.map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.ligas.map((l) => <option key={l} value={l}>{l === 'fifa.world' ? 'Seleções' : COMPETITIONS[l]?.nome}</option>)}</optgroup>)}
        </Select>
      </div>
      <div className="team-options" role="group" aria-label="Times encontrados" aria-busy={loading}>
        {found.slice(0, limit).map((team) => {
          const added = times.some((t) => sameTeam(t, team));
          return (
            <button key={team.id} type="button" className="team-option" aria-pressed={added} style={teamStyle(team)} onClick={() => toggle(team)}>
              <TeamCrest team={team} size={42} />
              <span>{team.nome}<small>{team.liga === 'fifa.world' ? 'Seleção' : COMPETITIONS[team.liga]?.nome}</small></span>
              <i aria-hidden>{added ? <Check size={15} strokeWidth={3} /> : <Plus size={16} />}</i>
            </button>
          );
        })}
        {loading && teams.length === 0 && Array.from({ length: 12 }, (_, i) => <span key={i} className="team-option is-loading" />)}
        {found.length > limit && <Button variant="quiet" className="more" onClick={() => setLimit(limit + PAGE)}>Mostrar mais ({found.length - limit})</Button>}
        {failed && <Empty>Não deu para buscar a lista de times. Confira a internet e <button type="button" className="link" onClick={refreshCatalog}>tente de novo</button>.</Empty>}
        {!failed && !loading && found.length === 0 && <Empty>Nenhum time com esse nome {liga ? 'nessa liga' : 'nas ligas que acompanhamos'}.</Empty>}
      </div>
    </>
  );
}
