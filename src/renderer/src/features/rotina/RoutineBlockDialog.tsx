import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { WEEK_ORDER, WEEKDAYS, WEEKDAYS_SHORT } from '../../core/dates';
import { TAG_NAMES } from '../../core/labels';
import { newId } from '../../core/state';
import { update, useStore } from '../../core/store';
import type { RoutineBlock, Tag } from '../../core/types';
import { Button, closeDialog, Dialog, DialogForm, Field, Input, Select } from '../../ui/kit';
import { act } from '../../ui/overlay';

/** Um bloco repetido em vários dias é o mesmo bloco (mesmo id): editar aqui vale para os dias marcados. */
export function RoutineBlockDialog({ id, day, start = '09:00' }: { id: string | null; day: number; start?: string }) {
  const { routine } = useStore();
  const saved = routine[day]?.find((b) => b.id === id);
  const [block, setBlock] = useState<RoutineBlock>(() => {
    const [h = 9, m = 0] = start.split(':').map(Number);
    return saved ?? { id: newId(), nome: '', hora_inicio: start, hora_fim: h < 23 ? `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}` : '23:59', tag: null };
  });
  const [days, setDays] = useState<number[]>(() => (saved ? WEEK_ORDER.filter((d) => routine[d]?.some((b) => b.id === id)) : [day]));
  const set = (patch: Partial<RoutineBlock>) => setBlock({ ...block, ...patch });
  return (
    <Dialog title={saved ? 'Editar bloco' : 'Novo bloco'}>
      <DialogForm
        submitLabel={saved ? 'Salvar' : 'Criar bloco'}
        onSubmit={() => {
          const nome = block.nome.trim();
          if (!nome) return 'Dê um nome para o bloco.';
          if (!block.hora_inicio) return 'Informe a hora de início.';
          if (!days.length) return 'Escolha pelo menos um dia.';
          update((s) => {
            s.routine = s.routine.map((blocks, d) => {
              const others = blocks.filter((b) => b.id !== block.id);
              return days.includes(d) ? [...others, { ...block, nome }].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio)) : others;
            });
          });
        }}
        extra={saved && (
          <Button variant="danger" onClick={(e) => {
            act(`Bloco “${saved.nome}” excluído da rotina`, (s) => { s.routine = s.routine.map((blocks) => blocks.filter((b) => b.id !== saved.id)); });
            closeDialog(e.currentTarget);
          }}><Trash2 size={14} />Excluir</Button>
        )}
      >
        <Field label="Nome" wide>{(fid) => <Input id={fid} autoFocus value={block.nome} onChange={(e) => set({ nome: e.target.value })} />}</Field>
        <Field label="Início">{(fid) => <Input id={fid} type="time" value={block.hora_inicio} onChange={(e) => set({ hora_inicio: e.target.value })} />}</Field>
        <Field label="Fim (opcional)">{(fid) => <Input id={fid} type="time" value={block.hora_fim ?? ''} onChange={(e) => set({ hora_fim: e.target.value || null })} />}</Field>
        <Field label="Tipo" wide hint="Trabalho, estudo, vôlei e futsal avisam quando um jogo cai no mesmo horário.">{(fid) => (
          <Select id={fid} value={block.tag ?? ''} onChange={(e) => set({ tag: (e.target.value || null) as Tag | null })}>
            <option value="">Sem tipo</option>
            {Object.entries(TAG_NAMES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </Select>
        )}</Field>
        <fieldset className="field field-wide day-picker">
          <legend>Dias</legend>
          {WEEK_ORDER.map((d) => (
            <label key={d} title={WEEKDAYS[d]}><input type="checkbox" checked={days.includes(d)} onChange={(e) => setDays(e.target.checked ? [...days, d] : days.filter((x) => x !== d))} /><span>{WEEKDAYS_SHORT[d]}</span></label>
          ))}
        </fieldset>
      </DialogForm>
    </Dialog>
  );
}
