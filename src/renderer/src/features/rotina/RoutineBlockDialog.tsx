import { useState } from 'react';
import { toMinutes, toTime, WEEK_ORDER, WEEKDAYS, WEEKDAYS_SHORT } from '../../core/dates';
import { TAG_NAMES } from '../../core/labels';
import { blockMinutes, conflictFor } from '../../core/routine';
import { newId } from '../../core/state';
import { update, useStore } from '../../core/store';
import type { RoutineBlock, Tag } from '../../core/types';
import { Dialog, DialogForm, Field, Input, Select } from '../../ui/kit';
import { act } from '../../ui/overlay';

/** Um bloco repetido em vários dias é o mesmo bloco (mesmo id): editar aqui vale para os dias marcados. */
export function RoutineBlockDialog({ id, day, start = '09:00' }: { id: string | null; day: number; start?: string }) {
  const state = useStore();
  const { routine } = state;
  const saved = routine[day]?.find((b) => b.id === id);
  const [block, setBlock] = useState<RoutineBlock>(() => saved ?? { id: newId(), nome: '', hora_inicio: start, hora_fim: null, tag: null });
  const [minutos, setMinutos] = useState(() => (saved ? String(blockMinutes(saved) || '') : '60'));
  const [days, setDays] = useState<number[]>(() => (saved ? WEEK_ORDER.filter((d) => routine[d]?.some((b) => b.id === id)) : [day]));
  const set = (patch: Partial<RoutineBlock>) => setBlock({ ...block, ...patch });
  const endOf = (length: number) => (length > 0 && block.hora_inicio ? toTime((toMinutes(block.hora_inicio) + length) % 1440) : null);
  return (
    <Dialog title={saved ? 'Editar bloco' : 'Novo bloco'}>
      <DialogForm
        submitLabel={saved ? 'Salvar' : 'Criar bloco'}
        onSubmit={() => {
          const nome = block.nome.trim();
          if (!nome) return 'Dê um nome para o bloco.';
          if (!block.hora_inicio) return 'Informe a hora de início.';
          if (!days.length) return 'Escolha pelo menos um dia.';
          const length = Number(minutos || 0);
          if (!Number.isInteger(length) || length < 0 || length > 1439) return 'A duração vai de 1 a 1439 minutos. Deixe vazio para um bloco sem fim.';
          const next: RoutineBlock = { ...block, nome, hora_fim: endOf(length) };
          const clash = conflictFor(state, next, days);
          if (clash) return `Já existe um bloco nesse horário: ${clash.nome}, ${clash.hora_inicio} às ${clash.hora_fim}.`;
          update((s) => {
            s.routine = s.routine.map((blocks, d) => {
              const others = blocks.filter((b) => b.id !== block.id);
              return days.includes(d) ? [...others, next].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio)) : others;
            });
          });
        }}
        onDelete={saved && (() => act(`Bloco “${saved.nome}” excluído da rotina`, (s) => { s.routine = s.routine.map((blocks) => blocks.filter((b) => b.id !== saved.id)); }))}
      >
        <Field label="Nome" wide>{(fid) => <Input id={fid} autoFocus value={block.nome} onChange={(e) => set({ nome: e.target.value })} />}</Field>
        <Field label="Início">{(fid) => <Input id={fid} type="time" value={block.hora_inicio} onChange={(e) => set({ hora_inicio: e.target.value })} />}</Field>
        <Field label="Duração em minutos" hint={endOf(Number(minutos)) ? `Termina às ${endOf(Number(minutos))}` : 'Vazio: só um horário, sem fim'}>{(fid) => (
          <Input id={fid} type="number" min={1} max={1439} value={minutos} onChange={(e) => setMinutos(e.target.value)} />
        )}</Field>
        <Field label="Categoria" wide hint="Trabalho, estudo, vôlei e futsal avisam quando um jogo cai no mesmo horário.">{(fid) => (
          <Select id={fid} value={block.tag ?? ''} onChange={(e) => set({ tag: (e.target.value || null) as Tag | null })}>
            <option value="">Bem-estar</option>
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
