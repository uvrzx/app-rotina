import { Check, ChevronDown, GripVertical, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { relativeDay, todayISO, WEEK_ORDER, WEEKDAYS, WEEKDAYS_SHORT } from '../../core/dates';
import { go } from '../../core/hooks';
import { insertBefore } from '../../core/order';
import { newId } from '../../core/state';
import { update, useStore } from '../../core/store';
import type { PlanExercise, SetKind, State, TrainingPlan } from '../../core/types';
import { Button, Check as CheckBox, closeDialog, cx, Dialog, DialogForm, Empty, Field, IconButton, Input, Segmented, Select, Toggle } from '../../ui/kit';
import { act, open, toast } from '../../ui/overlay';
import { useDragSort, withPreview } from '../../ui/useDragSort';
import { PATHS } from '../fitness/calistenia';
import { EXERCISES } from '../fitness/exercises';
import { Figure } from './Figure';
import { CYCLE_WEEKS, cycleWeek, isPlanDone, minutesOf, nextPlan, paceOf, planExercise, plansOn, prepare } from './plan';
import { useTraining } from './player';
import { planFrom, PROGRAM, TEMPLATES, type Template } from './templates';

const daysText = (dias: number[]) => (dias.length === 7 ? 'todo dia' : WEEK_ORDER.filter((d) => dias.includes(d)).map((d) => WEEKDAYS_SHORT[d]).join(', '));
export const planMinutes = (state: State, plan: TrainingPlan, leve = cycleWeek(state, todayISO()) === CYCLE_WEEKS): number =>
  minutesOf(prepare(plan, { leve, aquecimento: true, alternar: false, minutos: null }).segundos, paceOf(state, plan.id));
const exercisesText = (plan: TrainingPlan) => { const n = plan.exercicios.filter((e) => !e.aquecimento).length; return n === 1 ? '1 exercício' : `${n} exercícios`; };

/** O botão de treinar, que vira "Continuar" quando já há um treino aberto. */
export function TrainButton({ plan }: { plan: TrainingPlan }) {
  const active = useTraining();
  const mine = active?.plano === plan.id;
  return <Button variant="ink" onClick={() => go(active ? 'treinar' : `treinar/${plan.id}`)}><Play size={17} />{active ? (mine ? 'Continuar treino' : 'Voltar ao treino aberto') : 'Treinar agora'}</Button>;
}

/** O que treinar hoje, no cartão dourado. null quando não há treino guiado para mostrar. */
export function TodayPlan({ state }: { state: State }) {
  const today = todayISO();
  const all = plansOn(state, today);
  const pending = all.filter((p) => !isPlanDone(state, p, today));
  const [plan, ...rest] = pending;
  if (!plan) {
    const next = nextPlan(state, today);
    return <><p className="gold-title">{all.length ? 'Treino de hoje feito' : 'Dia sem treino'}</p>{next && <p>Próximo: {next.plan.nome}, {relativeDay(next.day)}</p>}</>;
  }
  return (
    <>
      <p className="gold-title">{plan.nome}</p>
      <p className="num">{planMinutes(state, plan)} min · {exercisesText(plan)}</p>
      <div className="gold-actions"><TrainButton plan={plan} />{rest.map((p) => <Button key={p.id} onClick={() => go(`treinar/${p.id}`)}>{p.nome}</Button>)}</div>
    </>
  );
}

/* ---------- meus treinos ---------- */

export function MyPlans() {
  const state = useStore();
  const { planos, sessoes, ciclo } = state.fitness;
  const today = todayISO();
  const week = cycleWeek(state, today);
  if (!planos.length) {
    return (
      <>
        <Empty>Monte um treino e o Rotina conduz: uma série por vez, com descanso, voz e registro automático.</Empty>
        <div className="pills"><Button variant="primary" onClick={() => open({ type: 'planTemplates' })}>Ver modelos prontos</Button><Button onClick={() => open({ type: 'plan', id: null })}><Plus size={15} />Montar o meu</Button></div>
      </>
    );
  }
  return (
    <>
      {planos.map((plan) => {
        const last = sessoes.findLast((s) => s.plano === plan.id);
        return (
          <div key={plan.id} className={cx('row plan-item', plansOn(state, today).includes(plan) && 'is-now')}>
            <IconButton label={`Treinar ${plan.nome}`} className="disc" disabled={!plan.exercicios.length} onClick={() => go(`treinar/${plan.id}`)}><Play size={17} /></IconButton>
            <span className="row-title">{plan.nome}<small>{[daysText(plan.dias), `${planMinutes(state, plan)} min`, exercisesText(plan), last && `último ${relativeDay(last.data)}`].filter(Boolean).join(' · ')}</small></span>
            {isPlanDone(state, plan, today) && <span className="tile" data-hue="violet" title="Feito hoje"><Check size={17} /></span>}
            <IconButton label={`Editar ${plan.nome}`} onClick={() => open({ type: 'plan', id: plan.id })}><Pencil size={15} /></IconButton>
          </div>
        );
      })}
      <div className="plan-foot">
        <Toggle checked={ciclo !== null} onChange={(on) => update((s) => { s.fitness.ciclo = on ? today : null; })}>{week ? `Semana ${week} de ${CYCLE_WEEKS}${week === CYCLE_WEEKS ? ', a mais leve' : ''}` : `Aliviar uma semana a cada ${CYCLE_WEEKS}`}</Toggle>
        <span className="spacer" />
        <Button variant="quiet" onClick={() => open({ type: 'planTemplates' })}>Modelos</Button>
        <Button variant="quiet" onClick={() => open({ type: 'plan', id: null })}><Plus size={15} />Novo</Button>
      </div>
    </>
  );
}

export function TemplatesDialog() {
  const { planos } = useStore().fitness;
  const has = (t: Template) => planos.some((p) => p.nome === t.nome);
  const missing = PROGRAM.treinos.filter((t) => !has(t));
  const add = (list: Template[], ciclo: boolean) => act(list.length === 1 ? `${list[0]?.nome} entrou nos seus treinos` : 'Programa adicionado aos seus treinos', (s) => {
    s.fitness.planos.push(...list.map(planFrom));
    if (ciclo) s.fitness.ciclo ??= todayISO();
  });
  return (
    <Dialog title="Modelos de treino" className="dialog-wide">
      <div className="template-program">
        <div><b>{PROGRAM.nome}</b><p>{PROGRAM.texto}</p></div>
        <Button variant="ink" disabled={!missing.length} onClick={(e) => { add(missing, true); closeDialog(e.currentTarget); }}>{missing.length ? 'Usar o programa' : 'Já está nos seus treinos'}</Button>
      </div>
      {TEMPLATES.map((t) => {
        const plan = planFrom(t);
        return (
          <div key={t.nome} className="row">
            <span className="row-title">{t.nome}<small>{t.texto} · {minutesOf(prepare(plan, { leve: false, aquecimento: true, alternar: false, minutos: null }).segundos)} min · {plan.exercicios.filter((e) => !e.aquecimento).map((e) => e.nome).join(', ')}</small></span>
            {has(t) ? <span className="sub">adicionado</span> : <Button onClick={() => add([t], false)}><Plus size={15} />Adicionar</Button>}
          </div>
        );
      })}
    </Dialog>
  );
}

const KIND_LABELS: Record<SetKind, string> = { reps: 'repetições', isometria: 'segundos parado', tempo: 'segundos de alongamento' };
const FLAGS: { id: 'lados' | 'aquecimento' | 'linear' | 'teste'; nome: string; dica: string }[] = [
  { id: 'lados', nome: 'Cada lado', dica: 'Faz o esquerdo e depois o direito' },
  { id: 'aquecimento', nome: 'Aquecimento', dica: 'Não conta no histórico e pode ser pulado de uma vez' },
  { id: 'linear', nome: 'Subir 1 por vez', dica: 'Completou todas as séries, a meta sobe na próxima' },
  { id: 'teste', nome: 'Testar o máximo', dica: 'Na semana leve vira uma série só, no máximo' },
];

function ExerciseRow({ e, focus, onChange, onFocus, onRemove }: { e: PlanExercise; focus: boolean; onChange: (patch: Partial<PlanExercise>) => void; onFocus: () => void; onRemove: () => void }) {
  const [more, setMore] = useState(false);
  const number = (key: 'series' | 'min' | 'max' | 'descanso', name: string, max: number) =>
    <label>{name}<Input type="number" min={key === 'descanso' ? 0 : 1} max={max} value={e[key]} onChange={(ev) => { const v = ev.target.valueAsNumber; if (Number.isFinite(v)) onChange({ [key]: Math.min(max, Math.max(key === 'descanso' ? 0 : 1, Math.round(v))) }); }} /></label>;
  return (
    <div className="plan-exercise" data-drag={e.id}>
      <div>
        <button type="button" className="icon-btn" data-drag-handle aria-label={`Mover ${e.nome}`}><GripVertical size={15} /></button>
        <b>{e.nome}{focus && <small> principal</small>}{e.aquecimento && <small> aquecimento</small>}</b>
        <IconButton label={`${more ? 'Fechar' : 'Mais'} opções de ${e.nome}`} aria-expanded={more} onClick={() => setMore(!more)}><ChevronDown size={16} style={{ rotate: more ? '180deg' : undefined }} /></IconButton>
        <IconButton label={`Tirar ${e.nome}`} onClick={onRemove}><Trash2 size={15} /></IconButton>
      </div>
      <div className="plan-numbers">
        {number('series', 'Séries', 20)}
        {e.tipo !== 'tempo' && number('min', 'De', 3600)}
        {number('max', e.tipo === 'tempo' ? 'Dura' : 'Até', 3600)}
        <label>Medida<Select value={e.tipo} onChange={(ev) => onChange({ tipo: ev.target.value as SetKind })}>{Object.entries(KIND_LABELS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select></label>
        {number('descanso', 'Descanso (s)', 900)}
      </div>
      {more && <div className="setup-chips">
        {!e.aquecimento && <button type="button" className="setup-chip" aria-pressed={focus} title="Nunca é cortado nem alternado" onClick={onFocus}>Principal do dia</button>}
        {FLAGS.map((f) => <button key={f.id} type="button" className="setup-chip" aria-pressed={e[f.id]} title={f.dica} onClick={() => onChange({ [f.id]: !e[f.id] })}>{f.nome}</button>)}
      </div>}
    </div>
  );
}

export function PlanDialog({ id }: { id: string | null }) {
  const saved = useStore().fitness.planos.find((p) => p.id === id);
  const [plan, setPlan] = useState<TrainingPlan>(() => saved ?? { id: newId(), nome: '', dias: [], foco: null, exercicios: [] });
  const [name, setName] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const set = (patch: Partial<TrainingPlan>) => setPlan({ ...plan, ...patch });
  const preview = useDragSort({ root, layout: 'list', onDrop: ({ id: from, before }) => set({ exercicios: insertBefore(plan.exercicios, from, before, (e) => e.id) }) });
  const add = () => { const nome = name.trim(); if (!nome) return; set({ exercicios: [...plan.exercicios, planExercise(EXERCISES.find((e) => e.nome.toLowerCase() === nome.toLowerCase())?.nome ?? nome)] }); setName(''); };
  return (
    <Dialog title={saved ? 'Editar treino' : 'Novo treino'} className="dialog-wide">
      <DialogForm
        submitLabel={saved ? 'Salvar' : 'Criar treino'}
        onSubmit={() => {
          const nome = plan.nome.trim();
          if (!nome) return 'Dê um nome ao treino.';
          if (!plan.exercicios.length) return 'Adicione pelo menos um exercício.';
          const next: TrainingPlan = { ...plan, nome, foco: plan.exercicios.some((e) => e.id === plan.foco && !e.aquecimento) ? plan.foco : null, exercicios: plan.exercicios.map((e) => ({ ...e, max: Math.max(e.min, e.max) })) };
          update((s) => { const at = s.fitness.planos.findIndex((p) => p.id === next.id); if (at < 0) s.fitness.planos.push(next); else s.fitness.planos[at] = next; });
          toast(saved ? 'Treino salvo' : 'Treino criado');
        }}
        onDelete={saved && (() => act(`${saved.nome} excluído. O histórico fica.`, (s) => { s.fitness.planos = s.fitness.planos.filter((p) => p.id !== saved.id); }))}
      >
        <Field label="Nome" wide>{(fid) => <Input id={fid} autoFocus={!saved} value={plan.nome} onChange={(e) => set({ nome: e.target.value })} />}</Field>
        <fieldset className="field field-wide day-picker">
          <legend>Dias</legend>
          {WEEK_ORDER.map((d) => <label key={d} title={WEEKDAYS[d]}><input type="checkbox" checked={plan.dias.includes(d)} onChange={(e) => set({ dias: e.target.checked ? [...plan.dias, d] : plan.dias.filter((x) => x !== d) })} /><span>{WEEKDAYS_SHORT[d]}</span></label>)}
        </fieldset>
        <div className="field-wide plan-list" ref={root} data-drop="exercicios">
          {withPreview(plan.exercicios, preview, (e) => e.id).map((e) => (
            <ExerciseRow
              key={e.id} e={e} focus={plan.foco === e.id} onFocus={() => set({ foco: plan.foco === e.id ? null : e.id })}
              onChange={(patch) => set({ exercicios: plan.exercicios.map((x) => (x.id === e.id ? { ...x, ...patch } : x)) })}
              onRemove={() => set({ exercicios: plan.exercicios.filter((x) => x.id !== e.id) })}
            />
          ))}
        </div>
        <div className="field-wide plan-add">
          <Input list="exercicios-plano" value={name} placeholder="Adicionar exercício" aria-label="Adicionar exercício" autoComplete="off" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
          <datalist id="exercicios-plano">{EXERCISES.map((e) => <option key={e.nome} value={e.nome}>{e.dose}</option>)}</datalist>
          <Button onClick={add} disabled={!name.trim()}><Plus size={16} />Adicionar</Button>
        </div>
      </DialogForm>
    </Dialog>
  );
}

/* ---------- caminhos ---------- */

export function Paths() {
  const { caminho } = useStore().fitness;
  const [id, setId] = useState(PATHS[0]?.id ?? '');
  const path = PATHS.find((p) => p.id === id);
  const done = (i: number) => caminho.includes(`${id}${i}`);
  const now = path?.etapas.findIndex((_, i) => !done(i));
  return (
    <>
      <Segmented label="Habilidade" value={id} onChange={setId} options={PATHS.map((p) => ({ id: p.id, label: p.nome }))} />
      <ol className="paths">{path?.etapas.map(([nome, alvo, figura], i) => (
        <li key={`${id}${i}`} data-now={i === now || undefined} data-done={done(i) || undefined}>
          <Figure id={figura} live={i === now} />
          <span>{nome}<small>{alvo}</small></span>
          <CheckBox checked={done(i)} label={`Conquistei: ${nome}`} onChange={() => update((s) => { const key = `${id}${i}`; s.fitness.caminho = done(i) ? s.fitness.caminho.filter((x) => x !== key) : [...s.fitness.caminho, key]; })} />
        </li>
      ))}</ol>
    </>
  );
}
