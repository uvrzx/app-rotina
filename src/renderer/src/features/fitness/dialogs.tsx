import { useState } from 'react';
import { formatDay, todayISO } from '../../core/dates';
import { newId } from '../../core/state';
import { update, useStore } from '../../core/store';
import { MEASURES, type BodyEntry } from '../../core/types';
import { Dialog, DialogForm, Field, Input, Pill, Select } from '../../ui/kit';
import { toast } from '../../ui/overlay';
import { EXERCISES, findExercise } from './exercises';
import { describeWorkout, MEASURE_NAMES } from './FitnessPage';
import { lastWorkout, MUSCLES } from './training';

/** Campo numérico opcional: vazio vira null; texto inválido ou negativo vira erro. */
function readNumber(value: string): number | null | 'erro' {
  if (!value.trim()) return null;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 'erro';
}

export function WorkoutDialog({ exercicio = '' }: { exercicio?: string }) {
  const state = useStore();
  const [nome, setNome] = useState(exercicio);
  const [group, setGroup] = useState('');
  const [fields, setFields] = useState({ series: '3', reps: '', carga: '' });
  const [data, setData] = useState(todayISO());
  const known = findExercise(nome);
  const last = lastWorkout(state, nome);
  const field = (key: keyof typeof fields) => ({ inputMode: 'decimal' as const, value: fields[key], onChange: (e: { target: HTMLInputElement }) => setFields({ ...fields, [key]: e.target.value }) });
  return (
    <Dialog title="Registrar treino">
      <DialogForm
        submitLabel="Registrar"
        onSubmit={() => {
          if (!nome.trim()) return 'Escolha ou escreva o exercício.';
          if (!data) return 'Informe a data.';
          const series = readNumber(fields.series);
          const reps = readNumber(fields.reps);
          const carga = readNumber(fields.carga);
          if (series === 'erro' || reps === 'erro' || carga === 'erro') return 'Séries, repetições e carga precisam ser números maiores que zero.';
          if (series === null) return 'Informe quantas séries fez: é o que conta para o volume da semana.';
          update((s) => {
            s.fitness.workouts.push({
              id: newId(), exercicio: known?.nome ?? last?.exercicio ?? nome.trim(), series, reps, carga, data,
              primary: known?.primary ?? (group ? [group] : (last?.primary ?? [])),
              secondary: known?.secondary ?? (group ? [] : (last?.secondary ?? [])),
            });
          });
          toast('Treino registrado');
        }}
      >
        <Field label="Exercício" wide>{(id) => (
          <>
            <Input id={id} autoFocus={!exercicio} list="exercicios" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Flexão de braço" autoComplete="off" />
            <datalist id="exercicios">{EXERCISES.filter((e) => e.tipo !== 'mobilidade').map((e) => <option key={e.nome} value={e.nome} />)}</datalist>
          </>
        )}</Field>
        {(known ?? last) && (
          <div className="field-wide workout-hint">
            {known && <p className="pills">{known.primary.map((m) => <Pill key={m} tone="green">{m}</Pill>)}{known.secondary.map((m) => <Pill key={m}>{m}</Pill>)}</p>}
            {known && <p>Sugestão: {known.dose}</p>}
            {last && <p>Última vez: {describeWorkout(last)} em {formatDay(last.data)}. <button type="button" className="link" onClick={() => setFields({
              series: String(last.series ?? ''), reps: String(last.reps ?? ''), carga: last.carga ? String(last.carga).replace('.', ',') : '',
            })}>Repetir</button></p>}
          </div>
        )}
        {nome.trim() && !known && (
          <Field label="Músculo principal" wide hint="Este exercício não está na biblioteca. Escolha o músculo para ele contar no volume.">{(id) => (
            <Select id={id} value={group} onChange={(e) => setGroup(e.target.value)}><option value="">{last?.primary.join(', ') || 'Não contar'}</option>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</Select>
          )}</Field>
        )}
        <Field label="Séries">{(id) => <Input id={id} {...field('series')} autoFocus={!!exercicio} />}</Field>
        <Field label="Repetições ou segundos">{(id) => <Input id={id} {...field('reps')} />}</Field>
        <Field label="Carga em kg (opcional)" hint="Vazio = peso do corpo">{(id) => <Input id={id} {...field('carga')} />}</Field>
        <Field label="Data">{(id) => <Input id={id} type="date" value={data} onChange={(e) => setData(e.target.value)} />}</Field>
      </DialogForm>
    </Dialog>
  );
}

export function MeasuresDialog() {
  const [values, setValues] = useState(Object.fromEntries(MEASURES.map((m) => [m, ''])) as Record<(typeof MEASURES)[number], string>);
  const [data, setData] = useState(todayISO());
  return (
    <Dialog title="Registrar medidas">
      <DialogForm submitLabel="Registrar" onSubmit={() => {
        const parsed = MEASURES.map((m) => [m, readNumber(values[m])] as const);
        if (parsed.some(([, v]) => v === 'erro')) return 'As medidas precisam ser números maiores que zero.';
        if (parsed.every(([, v]) => v === null)) return 'Preencha pelo menos uma medida.';
        if (!data) return 'Informe a data.';
        update((s) => { s.fitness.medidas.push({ id: newId(), data, ...Object.fromEntries(parsed) } as BodyEntry); });
      }}>
        {MEASURES.map((m, i) => (
          <Field key={m} label={`${MEASURE_NAMES[m].nome} (${MEASURE_NAMES[m].unidade})`}>{(id) => (
            <Input id={id} autoFocus={i === 0} inputMode="decimal" value={values[m]} onChange={(e) => setValues({ ...values, [m]: e.target.value })} />
          )}</Field>
        ))}
        <Field label="Data">{(id) => <Input id={id} type="date" value={data} onChange={(e) => setData(e.target.value)} />}</Field>
      </DialogForm>
    </Dialog>
  );
}
