import { ArrowLeft, Check, ChevronLeft, Mic, MicOff, Minus, Pause, Play, Plus, RefreshCw, SkipForward, Timer, TriangleAlert, Undo2, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { formatDay, pad, todayISO } from '../../core/dates';
import { go, usePref } from '../../core/hooks';
import { useStore } from '../../core/store';
import { FEELINGS, type TrainingPlan } from '../../core/types';
import { Logo } from '../../ui/art';
import { Button, cx, IconButton, Input, Segmented, Toggle } from '../../ui/kit';
import { toast } from '../../ui/overlay';
import { findExercise } from '../fitness/exercises';
import { Figure } from './Figure';
import { bestOf, CYCLE_WEEKS, cycleWeek, historyOf, minutesOf, paceOf, prepare, rangeOf, readyFor, total, unitOf, type Options } from './plan';
import { act, discardTraining, saveTraining, startTraining, useClock, useTraining } from './player';
import {
  activeMinutes, completeSet, correctLast, count, counterOf, counts, elapsed, exerciseAt, finish, goalAt, jumpTo, minutesLeft, pause, progressOf, ready, release, resume, save, secondsLeft, setLoad,
  skipExercises, startTimed, stepAt, stretchRest, swap, undoSet, valuesOf, type Active, type Review,
} from './session';
import { beep, hasVoice, setVoice, speak } from './sound';

const TIMES = [45, 30, 20, 10];
const PAINS = ['Punho', 'Cotovelo', 'Ombro', 'Costas', 'Joelho', 'Outra'];
const REST_STEP = 15;
const clockText = (seconds: number) => (seconds >= 60 ? `${Math.floor(seconds / 60)}:${pad(seconds % 60)}` : String(seconds));
const endsAt = (now: number, minutes: number) => new Date(now + minutes * 60_000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const sets = (list: number[], unit: string) => `${list.join(' · ')}${unit}`;

function Frame({ title, middle, children }: { title: ReactNode; middle?: ReactNode; children?: ReactNode }) {
  return <header className="treino-bar"><span className="brand"><Logo /><span>{title}</span></span><div>{middle}</div><div>{children}</div></header>;
}

/* ---------- antes de começar ---------- */

function Start({ plan }: { plan: TrainingPlan }) {
  const state = useStore();
  const now = useClock(true);
  const week = cycleWeek(state, todayISO());
  const [alternar, setAlternar] = usePref<boolean>('treino_alternar', false);
  const [options, setOptions] = useState<Omit<Options, 'alternar'>>({ leve: week === CYCLE_WEEKS, aquecimento: true, minutos: null });
  const set = (patch: Partial<typeof options>) => setOptions({ ...options, ...patch });
  const pace = paceOf(state, plan.id);
  const chosen = { ...options, alternar };
  const minutes = (patch: Partial<Options>) => minutesOf(prepare(plan, { ...chosen, ...patch }).segundos, pace);
  const session = prepare(plan, chosen);
  const time = minutes({});
  const full = minutes({ minutos: null });
  const saved = minutes({ alternar: false, minutos: null }) - minutes({ alternar: true, minutos: null });
  const hasWarmUp = plan.exercicios.some((e) => e.aquecimento);
  const last = state.fitness.sessoes.findLast((s) => s.plano === plan.id);
  const focus = session.exercicios.find((e) => e.id === plan.foco) ?? session.exercicios.find((e) => !e.aquecimento) ?? session.exercicios[0];
  const figure = focus && findExercise(focus.nome)?.figura;
  const warm = session.exercicios.filter((e) => e.aquecimento);

  return (
    <div className="treino">
      <Frame title="treino"><Button variant="quiet" onClick={() => go('fitness')}><ChevronLeft size={17} />Voltar</Button></Frame>
      <main className="treino-start">
        <section>
          <h1>{plan.nome}</h1>
          <p className="treino-time"><b className="num">{time} min</b><span>termina às <b className="num">{endsAt(now, time)}</b></span></p>
          {last && last.dores.length > 0 && <p className="notice"><TriangleAlert size={16} /><span>Da última vez você marcou dor: {last.dores.join(', ').toLowerCase()}. Vá com calma e troque o que incomodar.</span></p>}
          <div className="treino-options">
            <div><span><b>Tempo que você tem</b><small>Corta os acessórios e protege o exercício principal</small></span>
              <Segmented label="Tempo disponível" value={options.minutos ?? 0} onChange={(m) => set({ minutos: m || null })} options={[{ id: 0, label: 'Completo' }, ...TIMES.filter((m) => m < full - 3).map((m) => ({ id: m, label: `${m} min` }))]} /></div>
            {saved > 0 && <div><span><b>Alternar exercícios</b><small>Um trabalha enquanto o outro descansa. Economiza {saved} min</small></span><Toggle checked={alternar} onChange={setAlternar}>{alternar ? 'Sim' : 'Não'}</Toggle></div>}
            {hasWarmUp && <div><span><b>Aquecimento</b><small>{plan.exercicios.filter((e) => e.aquecimento).length} movimentos que correm sozinhos</small></span><Toggle checked={options.aquecimento} onChange={(aquecimento) => set({ aquecimento })}>{options.aquecimento ? 'Sim' : 'Não'}</Toggle></div>}
            <div><span><b>Mais leve hoje</b><small>{week ? `Semana ${week} de ${CYCLE_WEEKS}. ` : ''}Uma série a menos em cada exercício</small></span><Toggle checked={options.leve} onChange={(leve) => set({ leve })}>{options.leve ? 'Sim' : 'Não'}</Toggle></div>
          </div>
          <Button variant="primary" className="treino-go" autoFocus disabled={!session.passos.length} onClick={() => { beep(880); startTraining(plan, chosen); }}><Play size={19} />Começar</Button>
        </section>
        <aside className="card">
          {figure && <Figure id={figure} live className="treino-cover" />}
          <ol>
            {warm.length > 0 && <li><span>Aquecimento<small>{warm.map((e) => e.nome).join(', ')}</small></span></li>}
            {session.exercicios.filter((e) => !e.aquecimento).map((e) => {
              const before = historyOf(state, e.nome).at(-1);
              return <li key={e.id} data-focus={e.id === plan.foco || undefined}><span>{e.nome}{before && <small>Última vez: {sets(before.valores, unitOf(e.tipo))}</small>}</span><b className="num">{e.maximo ? 'máximo' : `${e.series} x ${rangeOf(e)}`}</b></li>;
            })}
          </ol>
        </aside>
      </main>
    </div>
  );
}

/* ---------- durante ---------- */

const where = (a: Active) => { const [s, e] = [stepAt(a), exerciseAt(a)]; return [e.series > 1 && `Série ${s.serie + 1} de ${e.series}`, s.lado !== null && (s.lado ? 'lado direito' : 'lado esquerdo')].filter(Boolean).join(', '); };
const goal = (a: Active) => { const e = exerciseAt(a); return e.maximo ? 'No máximo' : counts(e) ? `Meta: ${goalAt(a)}${e.tipo === 'reps' ? ' reps' : ' s'}` : `${rangeOf(e)}${e.tipo === 'reps' ? ' reps' : ''}`; };

/** O relógio ocupa a tela: dá para ler do outro lado do cômodo, e o nível mostra quanto falta. */
function Tank({ a, children }: { a: Active; children: (big: string) => ReactNode }) {
  const now = useClock(a.pausadoEm === null);
  const holding = a.fase === 'correr' && exerciseAt(a).tipo === 'isometria';
  const passed = Math.min(a.duracao, elapsed(a, Math.max(now, a.desde)));
  const big = clockText(holding ? Math.floor(passed) : secondsLeft(a, Math.max(now, a.desde)));
  const level = holding && exerciseAt(a).maximo ? 0 : a.duracao ? (holding ? passed : a.duracao - passed) / a.duracao : 0;
  const face = children(big);
  return (
    <div className="tank" data-phase={a.fase} role="timer" aria-label={holding ? `${big} segundos` : `Faltam ${big}`}>
      <div>{face}</div>
      <div className="tank-fill" aria-hidden style={{ clipPath: `inset(${((1 - level) * 100).toFixed(2)}% 0 0 0)` }}>{face}</div>
    </div>
  );
}

function Stage({ a }: { a: Active }) {
  const state = useStore();
  const e = exerciseAt(a);
  const info = findExercise(e.nome);
  const last = counts(e) ? historyOf(state, e.nome).at(-1) : undefined;
  if (a.fase === 'fazer') {
    return (
      <div className="treino-do">
        <div>
          <p className="treino-set"><b>{goal(a)}</b><span>{where(a)}</span></p>
          <h1>{e.nome}</h1>
          <p className="treino-cue">{info?.dica ?? info?.efeito}</p>
          {info?.detalhe && <p className="sub">{info.detalhe}</p>}
          {last && <p className="sub">Última vez: <b>{sets(last.valores, unitOf(e.tipo))}</b> em {formatDay(last.data)}</p>}
        </div>
        {info?.figura && <Figure key={info.figura} id={info.figura} live />}
      </div>
    );
  }
  const figure = info?.figura && <Figure id={info.figura} />;
  return (
    <Tank a={a}>{(big) => (
      <>
        <p>{a.fase === 'preparar' ? 'Prepara' : a.fase === 'correr' ? e.nome : stepAt(a).lado === 1 ? 'Troca de lado' : 'Descanso'}</p>
        <strong className="num" data-long={big.length > 2 || undefined}>{big}</strong>
        {a.fase === 'correr'
          ? <p>{e.tipo === 'isometria' ? (e.maximo ? 'O máximo que der' : `Meta ${goalAt(a)} s, para sozinho em ${a.duracao} s`) : info?.dica}</p>
          : <p><b>{e.nome}</b>{[where(a), goal(a)].filter(Boolean).join(' · ')}</p>}
        {a.fase !== 'correr' && figure}
      </>
    )}</Tank>
  );
}

const Key = ({ children }: { children: string }) => <kbd>{children}</kbd>;

function Controls({ a }: { a: Active }) {
  const state = useStore();
  const e = exerciseAt(a);
  const step = stepAt(a);
  if (a.pausadoEm !== null) return <footer className="treino-foot"><span className="sub">Parado. O tempo não está contando.</span><Button variant="primary" onClick={() => act(resume)}><Play size={18} />Continuar<Key>Espaço</Key></Button></footer>;
  if (a.fase === 'fazer') {
    return (
      <footer className="treino-foot">
        {e.aquecimento && <Button variant="quiet" onClick={() => act((x, now) => skipExercises(x, (y) => y.aquecimento, now))}><SkipForward size={16} />Pular aquecimento</Button>}
        {e.tipo === 'reps' && counts(e) && (
          <>
            <label className="treino-load">Carga<Input key={step.ex} className="input-small" inputMode="decimal" placeholder="corpo" aria-label="Carga em kg" defaultValue={a.cargas[step.ex] ? String(a.cargas[step.ex]).replace('.', ',') : ''} onBlur={(ev) => { const kg = Number(ev.target.value.replace(',', '.')); act((x) => setLoad(x, kg > 0 ? kg : null)); }} />kg</label>
            <div className="treino-count">
              <IconButton label="Uma a menos" className="disc" onClick={() => act((x) => count(x, -1))}><Minus size={22} /></IconButton>
              <strong className="num" aria-live="polite" aria-label={`${counterOf(a)} repetições`}>{counterOf(a)}</strong>
              <IconButton label="Uma a mais" className="disc" onClick={() => act((x) => count(x, 1))}><Plus size={22} /></IconButton>
            </div>
          </>
        )}
        {e.tipo === 'reps'
          ? <Button variant="primary" onClick={() => act((x, now) => completeSet(x, counterOf(x), now))}><Check size={19} />{counts(e) ? 'Série feita' : 'Feito'}<Key>Espaço</Key></Button>
          : <Button variant="primary" onClick={() => act(startTimed)}><Play size={18} />Começar<Key>Espaço</Key></Button>}
      </footer>
    );
  }
  if (a.fase === 'preparar') return <footer className="treino-foot"><Button onClick={() => act(ready)}>Cancelar</Button></footer>;
  if (a.fase === 'correr') {
    return (
      <footer className="treino-foot">
        <Button onClick={() => act(pause)}><Pause size={17} />Pausar</Button>
        {e.tipo === 'isometria'
          ? <Button variant="primary" onClick={() => act(release)}>Soltei<Key>Espaço</Key></Button>
          : <Button variant="primary" onClick={() => act((x, now) => completeSet(x, x.duracao, now))}><SkipForward size={17} />Próximo<Key>Espaço</Key></Button>}
      </footer>
    );
  }
  const done = a.ultimo === null ? null : a.passos[a.ultimo];
  const made = a.ultimo === null ? 0 : (a.valores[a.ultimo] ?? 0);
  const before = done ? bestOf(historyOf(state, a.exercicios[done.ex]?.nome ?? '')) : 0;
  return (
    <footer className="treino-foot">
      {done && (
        <div className="treino-fix">
          <span>{before > 0 && made > before && <b>Recorde! </b>}{a.exercicios[done.ex]?.tipo === 'reps' ? 'Repetições' : 'Segundos'} da série</span>
          <IconButton label="Diminuir" className="disc" onClick={() => act((x) => correctLast(x, -1))}><Minus size={17} /></IconButton>
          <strong className="num" aria-live="polite">{made}</strong>
          <IconButton label="Aumentar" className="disc" onClick={() => act((x) => correctLast(x, 1))}><Plus size={17} /></IconButton>
        </div>
      )}
      <Button onClick={() => act((x, now) => stretchRest(x, -REST_STEP, now))}>−15 s</Button>
      <Button onClick={() => act((x, now) => stretchRest(x, REST_STEP, now))}>+15 s</Button>
      <Button variant="primary" onClick={() => act(ready)}>Já estou pronto<Key>Espaço</Key></Button>
    </footer>
  );
}

/** A ação principal de cada fase, a mesma do botão dourado. */
function mainAction(a: Active, now: number): Active {
  if (a.pausadoEm !== null) return resume(a, now);
  const e = exerciseAt(a);
  if (a.fase === 'fazer') return e.tipo === 'reps' ? completeSet(a, counterOf(a), now) : startTimed(a, now);
  if (a.fase === 'descansar') return ready(a, now);
  if (a.fase === 'correr') return e.tipo === 'isometria' ? release(a, now) : completeSet(a, a.duracao, now);
  return a;
}

function Playing({ a }: { a: Active }) {
  const state = useStore();
  const now = useClock(a.pausadoEm === null);
  const [sound, setSound] = usePref<boolean>('treino_som', true);
  const [voice, setVoiceOn] = usePref<boolean>('treino_voz', true);
  const e = exerciseAt(a);
  const { ex } = stepAt(a);
  const other = findExercise(e.nome)?.troca;
  const left = minutesLeft(a);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.ctrlKey || event.metaKey || event.altKey || target.matches('input, select, textarea') || document.querySelector('dialog[open]')) return;
      // Quem navega pelo teclado até um botão quer aquele botão.
      if (target.matches('button:focus-visible, a:focus-visible') && !event.key.startsWith('Arrow')) return;
      const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
      if (event.key === ' ' || event.key === 'Enter') { if (!event.repeat) act(mainAction); }
      else if (by) act((x) => (x.fase === 'descansar' ? correctLast(x, by) : x.fase === 'fazer' ? count(x, by) : x));
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Depois de um clique, o foco ficaria no botão e a barra de espaço o apertaria de novo no lugar de concluir a série.
  const letGo = (event: MouseEvent) => { const focused = document.activeElement; if (event.detail && focused instanceof HTMLElement && !focused.matches('input')) focused.blur(); };

  return (
    <div className="treino" onClick={letGo}>
      <Frame
        title={a.nome}
        middle={<>
          <div className="treino-progress" aria-hidden>{a.exercicios.map((x, i) => { const p = progressOf(a, i); return <i key={x.id} data-skipped={a.pulados.includes(i) || undefined}><u style={{ width: `${(p.feitas / Math.max(1, p.total)) * 100}%` }} /></i>; })}</div>
          <small className="num">{activeMinutes(a, Math.max(now, a.inicio))} min · termina às {endsAt(now, left)}</small>
        </>}
      >
        <IconButton className="disc" label={sound ? 'Desligar som' : 'Ligar som'} onClick={() => { setSound(!sound); if (!sound) beep(880); }}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</IconButton>
        {hasVoice() && <IconButton className="disc" label={voice ? 'Desligar voz' : 'Ligar voz'} onClick={() => { setVoiceOn(!voice); setVoice(!voice); if (!voice) speak('Voz ligada.'); }}>{voice ? <Mic size={18} /> : <MicOff size={18} />}</IconButton>}
        <IconButton className="disc" label={a.pausadoEm === null ? 'Pausar treino' : 'Continuar treino'} onClick={() => act(a.pausadoEm === null ? pause : resume)}>{a.pausadoEm === null ? <Pause size={18} /> : <Play size={18} />}</IconButton>
        <Button variant="quiet" onClick={() => act(finish)}>Encerrar</Button>
        <IconButton className="disc" label="Voltar ao programa, com o treino aberto" onClick={() => go('fitness')}><ChevronLeft size={19} /></IconButton>
      </Frame>
      <main className={cx('treino-stage', a.pausadoEm !== null && 'is-paused')}><Stage key={`${a.passo}-${a.fase}`} a={a} /></main>
      <Controls a={a} />
      <aside className="treino-queue" aria-label="Exercícios do treino">
        <div className="treino-moves">
          {other && counts(e) && <Button variant="quiet" onClick={() => act((x, n) => swap(state, x, n))}><RefreshCw size={15} />Trocar por {other}</Button>}
          <Button variant="quiet" onClick={() => act((x, n) => skipExercises(x, (_, i) => i === ex, n))}><SkipForward size={15} />Pular este</Button>
          {a.valores.some((v) => v !== null) && <Button variant="quiet" onClick={() => act(undoSet)}><Undo2 size={15} />Voltar uma série</Button>}
        </div>
        <ol>{a.exercicios.map((x, i) => {
          const p = progressOf(a, i);
          const made = counts(x) ? valuesOf(a, i) : [];
          return (
            <li key={x.id}><button type="button" aria-current={i === ex ? 'step' : undefined} data-done={p.feitas === p.total || undefined} data-skipped={a.pulados.includes(i) || undefined} onClick={() => act((y, n) => jumpTo(y, i, n))}>
              <span>{x.nome}<small>{a.pulados.includes(i) ? 'pulado' : made.length ? sets(made, unitOf(x.tipo)) : x.aquecimento ? 'aquecimento' : `${x.series} x ${x.maximo ? 'máximo' : rangeOf(x)}`}</small></span>
              {p.feitas === p.total ? <Check size={16} /> : p.total > 1 && <b className="num">{p.feitas}/{p.total}</b>}
            </button></li>
          );
        })}</ol>
      </aside>
    </div>
  );
}

/* ---------- depois ---------- */

function Done({ a }: { a: Active }) {
  const state = useStore();
  const [review, setReview] = useState<Review>({ sensacao: null, dores: [], nota: '' });
  const set = (patch: Partial<Review>) => setReview({ ...review, ...patch });
  const made = a.exercicios.map((e, i) => ({ e, values: counts(e) ? valuesOf(a, i) : [] })).filter((x) => x.values.length > 0);
  const records = made.filter(({ e, values }) => { const best = bestOf(historyOf(state, e.nome)); return best > 0 && Math.max(...values) > best; });
  const main = made.find(({ e }) => e.id === a.foco);
  const before = main && historyOf(state, main.e.nome, a.plano).at(-1);
  // Como o histórico fica depois de salvar, para saber quem já pode subir.
  const after = structuredClone(state);
  save(after, a, review, a.fim ?? a.inicio);
  const ready = made.flatMap(({ e }) => { const next = e.maximo ? null : readyFor(after, e); return next ? [{ nome: e.nome, next }] : []; });
  const minutes = activeMinutes(a, a.fim ?? a.inicio);
  const complete = a.valores.every((v) => v !== null);
  const series = made.reduce((n, { e, values }) => n + Math.ceil(values.length / (e.lados ? 2 : 1)), 0);

  return (
    <div className="treino">
      <Frame title={a.nome}>
        <Button variant="quiet" onClick={() => act(undoSet)}><ArrowLeft size={16} />Voltar ao treino</Button>
        <Button variant="quiet" onClick={() => { const back = discardTraining(); go('fitness'); toast('Treino descartado', { action: { label: 'Desfazer', run: () => { back(); go('treinar'); } } }); }}>Descartar</Button>
      </Frame>
      <main className="treino-done">
        <h1>{records.length ? 'Treino feito, com recorde' : 'Treino feito'}</h1>
        <div className="treino-facts">
          <p><strong className="num">{minutes}</strong>min{complete && minutes < a.previsto && <small>{a.previsto - minutes} a menos que o previsto</small>}</p>
          <p><strong className="num">{series}</strong>{series === 1 ? 'série' : 'séries'}</p>
          {main && <p><strong className="num">{total(main.values)}</strong>{main.e.nome.toLowerCase()}{before && <small>da última vez, {total(before.valores)}</small>}</p>}
        </div>
        {records.length > 0 && <p className="treino-good"><b>Recorde:</b> {records.map(({ e, values }) => `${e.nome} (${Math.max(...values)}${unitOf(e.tipo)})`).join(', ')}</p>}
        {ready.map((r) => <p key={r.nome} className="treino-good"><b>Pronto para subir:</b> {r.nome}. Próximo passo: {r.next}.</p>)}
        {made.length > 0 && <ul className="card">{made.map(({ e, values }) => <li key={e.id}>{e.nome}<b className="num">{sets(values, unitOf(e.tipo))}</b></li>)}</ul>}
        <h2>Como foi?</h2>
        <div className="setup-chips">{FEELINGS.map((f) => <button key={f} type="button" className="setup-chip" aria-pressed={review.sensacao === f} onClick={() => set({ sensacao: review.sensacao === f ? null : f })}>{f.replace(/^./, (c) => c.toUpperCase())}</button>)}</div>
        <h2>Alguma dor?</h2>
        <div className="setup-chips">{PAINS.map((p) => <button key={p} type="button" className="setup-chip" aria-pressed={review.dores.includes(p)} onClick={() => set({ dores: review.dores.includes(p) ? review.dores.filter((x) => x !== p) : [...review.dores, p] })}>{p}</button>)}</div>
        {review.dores.length > 0 && <p className="sub">Vou lembrar disso no começo do próximo. Se a dor continuar, procure um profissional.</p>}
        <textarea className="input" rows={2} aria-label="Anotação do treino" placeholder="O que sentiu, o que mudar" value={review.nota} onChange={(ev) => set({ nota: ev.target.value })} />
        <Button variant="primary" className="treino-go" onClick={() => { saveTraining(review); go('fitness'); toast(made.length ? `Treino salvo, com ${made.length} ${made.length === 1 ? 'exercício' : 'exercícios'} no histórico` : 'Treino salvo'); }}><Check size={19} />Salvar treino</Button>
      </main>
    </div>
  );
}

/** Tela cheia do treino. Sem treino em curso, mostra como começar o que foi pedido. */
export function PlayerPage({ sub }: { sub: string }) {
  const { fitness } = useStore();
  const a = useTraining();
  const plan = fitness.planos.find((p) => p.id === sub);
  useEffect(() => { if (!a && !plan) go('fitness'); }, [a, plan]);
  if (a) return a.fase === 'fim' ? <Done a={a} /> : <Playing a={a} />;
  return plan ? <Start key={plan.id} plan={plan} /> : null;
}

/** Atalho no topo enquanto o treino está aberto e a pessoa foi para outra tela. */
export function TrainingChip() {
  const a = useTraining();
  const counting = a !== null && a.pausadoEm === null && ['descansar', 'preparar', 'correr'].includes(a.fase);
  const now = useClock(counting);
  if (!a) return null;
  return (
    <a className="focus-chip treino-chip" href="#treinar">
      <Timer size={17} /><span>{a.fase === 'fim' ? 'Salvar treino' : a.pausadoEm !== null ? 'Treino pausado' : a.fase === 'descansar' ? 'Descanso' : exerciseAt(a).nome}</span>{counting && <b className="num">{clockText(secondsLeft(a, Math.max(now, a.desde)))}</b>}
    </a>
  );
}
