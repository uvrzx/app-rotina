import { ArrowRight, Check, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { setPref } from '../../core/hooks';
import { update, useStore } from '../../core/store';
import { teamStyle } from '../../core/teams';
import type { State, Team } from '../../core/types';
import { Button, closeDialog, Dialog, DialogForm, Empty, Field, Input, Select } from '../../ui/kit';
import { act } from '../../ui/overlay';
import { refreshCatalog, sameTeam, searchTeams, useCatalog } from './catalog';
import { TeamCrest } from './Crest';
import { COMPETITIONS, LEAGUES } from './teams';

const PAGE = 48;

export const removeTeam = (team: Pick<Team, 'id' | 'apelido'>): void =>
  act(`${team.apelido} saiu dos seus times`, (s: State) => { s.times = s.times.filter((t) => t.id !== team.id); });

/** Procura em todas as ligas de uma vez. A janela fica aberta para marcar vários times. */
export function TeamsDialog() {
  const { times } = useStore();
  const { teams, loading, failed } = useCatalog();
  const [query, setQuery] = useState('');
  const [liga, setLiga] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const found = searchTeams(teams, query, liga);

  const toggle = (team: Team) => {
    const mine = times.find((t) => sameTeam(t, team));
    if (mine) { removeTeam(mine); return; }
    update((s) => { s.times.push(team); });
    // Quem acabou de entrar já fica na frente da vitrine.
    setPref('time', team.id);
  };

  return (
    <Dialog title="Adicionar time" className="dialog-wide">
      <div className="team-search">
        <div className="palette-input"><Search size={18} /><input autoFocus type="search" value={query} placeholder="Flamengo, Real Madrid, Warriors…" aria-label="Nome do time" onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} /></div>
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
      <footer className="dialog-foot">
        <span className="sub" role="status">{times.length === 1 ? '1 time' : `${times.length} times`} na sua vitrine</span><span className="spacer" />
        <Button variant="primary" onClick={(e) => closeDialog(e.currentTarget)}>Pronto</Button>
      </footer>
    </Dialog>
  );
}

/** Nome e cores de um time, com a prévia de como fica no palco. */
export function TeamDialog({ id }: { id: string }) {
  const saved = useStore().times.find((t) => t.id === id);
  const [team, setTeam] = useState(saved);
  if (!saved || !team) return null;
  const set = (patch: Partial<Team>) => setTeam({ ...team, ...patch });
  return (
    <Dialog title={`Editar ${saved.apelido}`}>
      <DialogForm
        onSubmit={() => {
          const apelido = team.apelido.trim();
          if (!apelido) return 'Dê um nome ao time.';
          update((s) => { s.times = s.times.map((t) => (t.id === id ? { ...team, apelido, pre: team.pre.trim() } : t)); });
        }}
        onDelete={() => removeTeam(saved)} deleteLabel="Remover"
      >
        <div className="team-preview field-wide" style={teamStyle(team)} aria-hidden>
          <span><small>{team.pre}</small><strong>{team.apelido || saved.apelido}</strong></span>
          <em>Ver time<ArrowRight size={14} /></em>
          <TeamCrest team={team} size={120} onDark />
        </div>
        <Field label="Nome">{(fid) => <Input id={fid} autoFocus maxLength={24} value={team.apelido} onChange={(e) => set({ apelido: e.target.value })} />}</Field>
        <Field label="Linha de cima (opcional)">{(fid) => <Input id={fid} maxLength={32} placeholder="Cidade ou apelido da torcida" value={team.pre} onChange={(e) => set({ pre: e.target.value })} />}</Field>
        <Field label="Cor do palco">{(fid) => <input id={fid} type="color" className="input" value={team.color} onChange={(e) => set({ color: e.target.value })} />}</Field>
        <Field label="Cor de destaque">{(fid) => <input id={fid} type="color" className="input" value={team.accent} onChange={(e) => set({ accent: e.target.value })} />}</Field>
        <p className="field-wide sub">Cores muito claras ou escuras são ajustadas para o texto continuar legível.</p>
      </DialogForm>
    </Dialog>
  );
}
