import { Plus, TriangleAlert, X } from 'lucide-react';
import { useState } from 'react';
import { addDays, formatDay, todayISO, WEEK_ORDER, weekday, WEEKDAYS } from '../../core/dates';
import { usePref } from '../../core/hooks';
import { TAG_NAMES } from '../../core/labels';
import { sportOn } from '../../core/routine';
import { update, useStore } from '../../core/store';
import { MEASURES, type BodyEntry, type Hue, type Measure, type Workout } from '../../core/types';
import { Blocks } from '../../ui/Blocks';
import { LineChart, Meter, PERIODS } from '../../ui/charts';
import { Button, cx, EditableText, Empty, IconButton, Limited, Pill, Segmented, Select } from '../../ui/kit';
import { act, open } from '../../ui/overlay';
import { Page } from '../../ui/Page';
import { BodyMap } from './BodyMap';
import { EXERCISES, KIND_NAMES, type Exercise, type ExerciseKind } from './exercises';
import { presetFor, unitOf } from '../treino/plan';
import { MyPlans, Paths, TodayPlan } from '../treino/Plans';
import { Figure } from '../treino/Figure';
import { exerciseNames, LEVEL_NAMES, levelOf, MUSCLES, progress, WEEKLY_TARGET, weeklySets, type Level } from './training';

const LEVEL_HUES: Record<Level, Hue> = { nada: 'plain', pouco: 'violet', quase: 'violet', ideal: 'violet', acima: 'gold' };
const number = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export const MEASURE_NAMES: Record<Measure, { nome: string; unidade: string }> = {
  peso: { nome: 'Peso', unidade: 'kg' }, cintura: { nome: 'Cintura', unidade: 'cm' }, peito: { nome: 'Peito', unidade: 'cm' },
  braco: { nome: 'Braço', unidade: 'cm' }, coxa: { nome: 'Coxa', unidade: 'cm' },
};

export const describeWorkout = (w: Workout): string => [
  w.valores && w.valores.length > 1 ? `${w.valores.join(' · ')}${unitOf(presetFor(w.exercicio).tipo)}` : w.series && w.reps ? `${w.series} x ${w.reps}` : w.series ? `${w.series} séries` : w.reps ? `${w.reps} reps` : null,
  w.carga ? `${number(w.carga)} kg` : 'peso do corpo',
].filter(Boolean).join(', ');

export const MusclePills = ({ primary, secondary }: { primary: string[]; secondary: string[] }) => (
  <span className="pills">{primary.map((m) => <Pill key={m} hue="violet">{m}</Pill>)}{secondary.map((m) => <Pill key={m}>{m}</Pill>)}</span>
);

function ExerciseCard({ exercise }: { exercise: Exercise }) {
  // Só anima a figura de quem está aberto.
  const [shown, setShown] = useState(false);
  return (
    <details className="exercise" onToggle={(e) => setShown(e.currentTarget.open)}>
      <summary>
        <span className="row-title">{exercise.nome}<small>{exercise.dose}</small></span>
        <MusclePills {...exercise} />
      </summary>
      {shown && exercise.figura && <Figure id={exercise.figura} live />}
      <p>{exercise.efeito}</p>
      {exercise.progressao && <ol className="progression">{exercise.progressao.map((step) => <li key={step}>{step}</li>)}</ol>}
      {exercise.tipo !== 'mobilidade' && <Button onClick={() => open({ type: 'workout', exercicio: exercise.nome })}><Plus size={14} />Registrar</Button>}
    </details>
  );
}

function Library() {
  const [kind, setKind] = useState<ExerciseKind>('forca');
  return (
    <>
      <Segmented label="Tipo de exercício" value={kind} onChange={setKind} options={(Object.keys(KIND_NAMES) as ExerciseKind[]).map((id) => ({ id, label: KIND_NAMES[id] }))} />
      <div className="library">{EXERCISES.filter((e) => e.tipo === kind).map((e) => <ExerciseCard key={e.nome} exercise={e} />)}</div>
    </>
  );
}

function Training() {
  const state = useStore();
  const today = todayISO();
  const [week, setWeek] = useState<'atual' | 'passada'>('atual');
  const [muscle, setMuscle] = useState<string | null>(null);
  const [period, setPeriod] = usePref<number>('fitness_periodo', 90);
  const [picked, setPicked] = useState('');
  const names = exerciseNames(state);
  const history = [...state.fitness.workouts].reverse().sort((a, b) => b.data.localeCompare(a.data));
  const exercise = names.includes(picked) ? picked : (history[0]?.exercicio ?? '');
  const evolution = progress(state, exercise);
  const sets = weeklySets(state, week === 'atual' ? today : addDays(today, -7));
  const thisWeek = weeklySets(state);
  const sportToday = sportOn(state, today);
  const sportTomorrow = sportOn(state, addDays(today, 1));

  return (
    <Page area="fitness" art="violet" title="Treinos" sub={`Alvo de ${WEEKLY_TARGET} séries por músculo por semana, parando 1 a 2 repetições antes da falha.`}>
      {(editing) => (
        <>
          <Blocks ctx="fitness.treinos" editing={editing} blocks={{
            treinoHoje: {
              look: 'gold',
              body: (
                <>
                  {state.fitness.planos.length ? <TodayPlan state={state} /> : <p className="gold-title">{state.weeklyPlan[weekday(today)] || 'Descanso'}</p>}
                  {(sportToday?.tag ?? sportTomorrow?.tag) && (
                    <p className="gold-note"><TriangleAlert size={16} /><span>{sportToday?.tag
                      ? <>Hoje tem <b>{TAG_NAMES[sportToday.tag]}</b> às {sportToday.hora_inicio}: deixe pernas pesadas e saltos para outro dia.</>
                      : <>Amanhã tem <b>{sportTomorrow?.tag && TAG_NAMES[sportTomorrow.tag]}</b>: pegue leve nas pernas para chegar inteiro.</>}</span></p>
                  )}
                  <div className="gold-actions">{state.fitness.planos.length ? <button type="button" className="link-ink" onClick={() => open({ type: 'workout' })}>Registrar um exercício avulso</button> : <Button variant="ink" onClick={() => open({ type: 'workout' })}><Plus size={17} />Registrar treino</Button>}</div>
                </>
              ),
            },
            meusTreinos: { body: <MyPlans /> },
            caminhos: { sub: 'Marque o que já conquistou.', body: <Paths /> },
            avatarCorpo: {
              aside: <Segmented label="Semana" value={week} onChange={setWeek} options={[{ id: 'atual', label: 'Esta semana' }, { id: 'passada', label: 'Passada' }]} />,
              body: (
                <>
                  <BodyMap sets={sets} selected={muscle} onSelect={setMuscle} />
                  {muscle ? (
                    <div className="muscle-info">
                      <p><b>{muscle}</b>: {number(sets.get(muscle) ?? 0)} de {WEEKLY_TARGET} séries, {LEVEL_NAMES[levelOf(sets.get(muscle) ?? 0)]}</p>
                      <div className="pills">{EXERCISES.filter((e) => e.primary.includes(muscle)).map((e) => (
                        <button key={e.nome} type="button" className="chip" onClick={() => open({ type: 'workout', exercicio: e.nome })}><Plus size={12} />{e.nome}</button>
                      ))}</div>
                    </div>
                  ) : (
                    <div className="legend">{(Object.keys(LEVEL_NAMES) as Level[]).map((l) => <span key={l}><i data-level={l} />{LEVEL_NAMES[l]}</span>)}</div>
                  )}
                </>
              ),
            },
            volumeSemanal: {
              sub: 'Músculo principal conta a série inteira; secundário, metade.',
              body: <div className="volume">{MUSCLES.map((m) => {
                const total = thisWeek.get(m) ?? 0;
                return (
                  <button key={m} type="button" className="volume-row" aria-pressed={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>
                    <span>{m}</span><Meter value={(total / WEEKLY_TARGET) * 100} hue={LEVEL_HUES[levelOf(total)]} label={m} /><b className={cx(levelOf(total) === 'acima' && 'is-warn')}>{number(total)}</b>
                  </button>
                );
              })}</div>,
            },
            planoSemana: {
              body: WEEK_ORDER.map((d) => (
                <div key={d} className={cx('row plan-row', d === weekday(today) && 'is-now')}>
                  <b>{WEEKDAYS[d]}</b>
                  <EditableText label="Editar plano" value={state.weeklyPlan[d] ?? ''} onSave={(text) => update((s) => { s.weeklyPlan[d] = text; })} />
                </div>
              )),
            },
            progressoCarga: {
              aside: names.length > 0 && <Segmented label="Período" value={period} options={PERIODS} onChange={setPeriod} />,
              body: names.length === 0 ? <Empty>Registre um treino para acompanhar a evolução.</Empty> : (
                <>
                  <Select aria-label="Exercício" value={exercise} onChange={(e) => setPicked(e.target.value)}>{names.map((n) => <option key={n}>{n}</option>)}</Select>
                  <LineChart hue="violet" label={`Evolução de ${exercise}`} days={period} points={evolution.points} format={(v) => `${number(v)} ${evolution.unit}`} formatAxis={number} />
                </>
              ),
            },
            historicoTreino: {
              body: history.length === 0 ? <Empty>Nenhum treino registrado.</Empty> : <Limited items={history} limit={10}>{(w) => (
                <div key={w.id} className="row">
                  <span className="row-title">{w.exercicio}<small>{describeWorkout(w)}</small></span>
                  <MusclePills {...w} />
                  <time dateTime={w.data}>{formatDay(w.data)}</time>
                  <IconButton label={`Excluir ${w.exercicio}`} onClick={() => act('Treino excluído', (s) => { s.fitness.workouts = s.fitness.workouts.filter((x) => x.id !== w.id); })}><X size={14} /></IconButton>
                </div>
              )}</Limited>,
            },
            bibliotecaExercicios: { body: <Library /> },
          }} />
        </>
      )}
    </Page>
  );
}

function Measures() {
  const { fitness } = useStore();
  const [measure, setMeasure] = usePref<Measure>('medida', 'peso');
  const [period, setPeriod] = usePref<number>('fitness_periodo', 90);
  const entries = [...fitness.medidas].sort((a, b) => a.data.localeCompare(b.data));
  const unit = MEASURE_NAMES[measure].unidade;
  const describe = (m: BodyEntry) => MEASURES.filter((k) => m[k] !== null).map((k) => `${MEASURE_NAMES[k].nome.toLowerCase()} ${number(m[k] ?? 0)} ${MEASURE_NAMES[k].unidade}`).join(', ');
  return (
    <Page area="fitness" art="violet" title="Medidas">
      {(editing) => (
        <Blocks ctx="fitness.medidas" editing={editing} blocks={{
          evolucaoPeso: {
            aside: <Segmented label="Período" value={period} options={PERIODS} onChange={setPeriod} />,
            body: (
              <>
                <Segmented label="Medida" value={measure} onChange={setMeasure} options={MEASURES.map((id) => ({ id, label: MEASURE_NAMES[id].nome }))} />
                <LineChart hue="violet" label={MEASURE_NAMES[measure].nome} days={period} format={(v) => `${number(v)} ${unit}`} formatAxis={number}
                  points={[...new Map(entries.flatMap((m) => (m[measure] === null ? [] : [[m.data, { x: m.data, y: m[measure] }] as const]))).values()]} />
              </>
            ),
          },
          historicoMedidas: {
            body: entries.length === 0 ? <Empty>Nenhuma medida registrada.</Empty> : entries.toReversed().map((m) => (
              <div key={m.id} className="row">
                <span className="row-title">{describe(m)}</span><time dateTime={m.data}>{formatDay(m.data)}</time>
                <IconButton label={`Excluir medidas de ${formatDay(m.data)}`} onClick={() => act('Medidas excluídas', (s) => { s.fitness.medidas = s.fitness.medidas.filter((x) => x.id !== m.id); })}><X size={14} /></IconButton>
              </div>
            )),
          },
        }} />
      )}
    </Page>
  );
}

export const FitnessPage = ({ sub }: { sub: string }) => (sub === 'medidas' ? <Measures /> : <Training />);
