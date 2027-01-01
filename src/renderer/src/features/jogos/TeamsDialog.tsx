import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { setPref } from '../../core/hooks';
import { update, useStore } from '../../core/store';
import { teamStyle } from '../../core/teams';
import type { State, Team } from '../../core/types';
import { Button, closeDialog, Dialog, DialogForm, Field, Input } from '../../ui/kit';
import { act } from '../../ui/overlay';
import { TeamCrest } from './Crest';
import { TeamPicker } from './TeamPicker';

export const removeTeam = (team: Pick<Team, 'id' | 'apelido'>): void =>
  act(`${team.apelido} saiu dos seus times`, (s: State) => { s.times = s.times.filter((t) => t.id !== team.id); });

/** A janela fica aberta para marcar vários times. */
export function TeamsDialog() {
  const { times } = useStore();
  return (
    <Dialog title="Adicionar time" className="dialog-wide">
      <TeamPicker times={times} onRemove={removeTeam} onAdd={(team) => {
        update((s) => { s.times.push(team); });
        // Quem acabou de entrar já fica na frente da vitrine.
        setPref('time', team.id);
      }} />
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
