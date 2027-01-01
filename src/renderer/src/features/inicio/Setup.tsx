import { ArrowLeft, ArrowRight, Monitor, Moon, Plus, Sun, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { DesktopSettings, ThemeChoice } from '../../../../shared/bridge';
import { todayISO, WEEK_ORDER, WEEKDAYS, WEEKDAYS_SHORT } from '../../core/dates';
import { parseMoney } from '../../core/finance';
import { applyTheme, go, themeChoice } from '../../core/hooks';
import { label } from '../../core/labels';
import { answersFrom, applyAnswers, commitmentProblem, startingWeek, type Answers, type Bill, type Commitment, type WeekShape } from '../../core/setup';
import { newId } from '../../core/state';
import { getState, importState, isBlank, update } from '../../core/store';
import type { AreaId } from '../../core/types';
import { Toasts } from '../../shell/Toasts';
import { AREA_ICONS } from '../../shell/nav';
import { Logo, type ArtHue } from '../../ui/art';
import { Button, cx, Field, IconButton, InlineAdd, Input, Segmented, Toggle } from '../../ui/kit';
import { act, toast } from '../../ui/overlay';
import { TeamPicker } from '../jogos/TeamPicker';
import { planFrom, TEMPLATES } from '../treino/templates';
import { AREA_OPTIONS, BOARD_OPTIONS, GUIDED_PRESETS, HABIT_OPTIONS, TRAINING_PRESETS, TRAINING_WORDS } from './options';
import { Preview, type StepId } from './Preview';

const STEPS: { id: StepId; hue: ArtHue; area?: AreaId; title: string; sub: string }[] = [
  { id: 'nome', hue: 'gold', title: 'Vamos montar o seu Rotina', sub: 'São poucas perguntas, e tudo pode ser mudado depois dentro do programa.' },
  { id: 'areas', hue: 'violet', title: 'O que você quer organizar?', sub: 'Hoje e Rotina já vêm no programa. Do resto, marque o que faz sentido para você.' },
  { id: 'semana', hue: 'gold', title: 'Como é a sua semana?', sub: 'Conte só os horários fixos. O que sobrar vira tempo livre.' },
  { id: 'habitos', hue: 'rose', title: 'Que hábitos quer manter?', sub: 'Eles aparecem todo dia para marcar. Começar com três costuma ser mais fácil.' },
  { id: 'quadros', hue: 'gold', area: 'trabalho', title: 'Em que você trabalha ou estuda?', sub: 'Cada escolha vira um quadro com as próprias tarefas.' },
  { id: 'pessoal', hue: 'rose', area: 'pessoal', title: 'E na vida pessoal?', sub: 'Escolha o que acompanhar e, se quiser, já anote seus objetivos.' },
  { id: 'contas', hue: 'blue', area: 'financas', title: 'Que contas chegam todo mês?', sub: 'Quando você marca uma como paga, a do mês seguinte aparece sozinha.' },
  { id: 'treino', hue: 'violet', area: 'fitness', title: 'Como são os seus treinos?', sub: 'Escolha um modelo e ajuste o que quiser em cada dia. Dá para montar os seus depois.' },
  { id: 'times', hue: 'blue', area: 'jogos', title: 'Para quem você torce?', sub: 'Marque quantos times quiser. Precisa de internet; dá para fazer isso depois.' },
  { id: 'fim', hue: 'gold', title: 'Tudo pronto', sub: 'Últimos ajustes antes de abrir.' },
];

const toggleIn = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
const Chip = ({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) =>
  <button type="button" className="setup-chip" aria-pressed={on} disabled={disabled} onClick={onClick}>{children}</button>;

/** Sugestões e o que a pessoa criou, tudo na mesma lista. */
function ChipPicker<T extends { id: string; nome: string }>({ label: name, options, value, onChange, create, add, locked }: {
  label: string; options: T[]; value: T[]; onChange: (value: T[]) => void; create: (nome: string) => T; add: string; locked?: (item: T) => string | null;
}) {
  const all = [...value.filter((v) => !options.some((o) => o.id === v.id)), ...options.map((o) => value.find((v) => v.id === o.id) ?? o)];
  const [custom, setCustom] = useState<T[]>([]);
  const shown = [...all, ...custom.filter((c) => !all.some((x) => x.id === c.id))];
  return (
    <div className="setup-chips" role="group" aria-label={name}>
      {shown.map((item) => {
        const on = value.some((v) => v.id === item.id);
        const reason = on ? locked?.(item) : null;
        return <Chip key={item.id} on={on} disabled={!!reason} onClick={() => onChange(on ? value.filter((v) => v.id !== item.id) : [...value, item])}>{item.nome}{reason && <small>{reason}</small>}</Chip>;
      })}
      <InlineAdd label={add} placeholder={`${add}: nome`} onAdd={(nome) => { const item = create(nome); setCustom([...custom, item]); onChange([...value, item]); }} />
    </div>
  );
}

function DayPicker({ name, days, onChange }: { name: string; days: number[]; onChange: (days: number[]) => void }) {
  return (
    <fieldset className="day-picker">
      <legend className="sr-only">Dias de {name}</legend>
      {WEEK_ORDER.map((d) => <label key={d} title={WEEKDAYS[d]}><input type="checkbox" checked={days.includes(d)} onChange={() => onChange(toggleIn(days, d))} /><span>{WEEKDAYS_SHORT[d]}</span></label>)}
    </fieldset>
  );
}

function WeekQuestion({ week, onChange }: { week: WeekShape; onChange: (week: WeekShape) => void }) {
  const set = (id: string, patch: Partial<Commitment>) => onChange({ ...week, compromissos: week.compromissos.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const time = (key: 'acorda' | 'acordaFds' | 'dorme', text: string) =>
    <Field label={text}>{(id) => <Input id={id} type="time" required value={week[key]} onChange={(e) => { if (e.target.value) onChange({ ...week, [key]: e.target.value }); }} />}</Field>;
  const fixed = startingWeek().compromissos.map((c) => c.id);
  return (
    <>
      <div className="setup-times">{time('acorda', 'Acordo às')}{time('acordaFds', 'No fim de semana')}{time('dorme', 'Durmo às')}</div>
      {week.compromissos.map((c) => (
        <div key={c.id} className="setup-commitment" data-on={c.ativo || undefined}>
          <div>
            {fixed.includes(c.id)
              ? <Toggle checked={c.ativo} onChange={(ativo) => set(c.id, { ativo })}><b>{c.nome}</b></Toggle>
              : <Input aria-label="Nome do compromisso" value={c.nome} onChange={(e) => set(c.id, { nome: e.target.value })} />}
            {c.ativo && (
              <span className="setup-range">
                <Input type="time" className="input-small" aria-label={`Início de ${c.nome}`} value={c.inicio} onChange={(e) => set(c.id, { inicio: e.target.value })} />às
                <Input type="time" className="input-small" aria-label={`Fim de ${c.nome}`} value={c.fim} onChange={(e) => set(c.id, { fim: e.target.value })} />
              </span>
            )}
            {!fixed.includes(c.id) && <IconButton label={`Tirar ${c.nome}`} onClick={() => onChange({ ...week, compromissos: week.compromissos.filter((x) => x.id !== c.id) })}><Trash2 size={15} /></IconButton>}
          </div>
          {c.ativo && <DayPicker name={c.nome} days={c.dias} onChange={(dias) => set(c.id, { dias })} />}
        </div>
      ))}
      <InlineAdd label="Outro compromisso" placeholder="Inglês, culto, futebol…" onAdd={(nome) => onChange({ ...week, compromissos: [...week.compromissos, { id: newId(), nome, tag: null, dias: [], inicio: '19:00', fim: '20:00', ativo: true }] })} />
    </>
  );
}

interface BillDraft { id: string; nome: string; valor: string; dia: string }
const emptyBill = (): BillDraft => ({ id: newId(), nome: '', valor: '', dia: '' });
const isEmptyBill = (b: BillDraft) => !b.nome.trim() && !b.valor.trim() && !b.dia.trim();
/** Só as linhas completas viram conta. */
const readBills = (drafts: BillDraft[]): Bill[] => drafts.flatMap((b) => {
  const [valor, dia] = [parseMoney(b.valor), Number(b.dia)];
  return b.nome.trim() && valor && Number.isInteger(dia) && dia >= 1 && dia <= 31 ? [{ id: b.id, nome: b.nome.trim(), valor, dia }] : [];
});

const parseWeight = (input: string): number | null => { const n = Number(input.replace(',', '.')); return n >= 20 && n <= 400 ? Math.round(n * 10) / 10 : null; };

/** Questionário de quem está começando. Pelos Ajustes, também serve para rever as escolhas. */
export function Setup() {
  const [isNew] = useState(isBlank);
  const [state] = useState(getState);
  const [a, setA] = useState<Answers>(() => answersFrom(state, isNew));
  const set = (patch: Partial<Answers>) => setA({ ...a, ...patch });
  const [bills, setBills] = useState<BillDraft[]>(() => [emptyBill()]);
  const [weight, setWeight] = useState('');
  const [theme, setTheme] = useState(themeChoice);
  const [program, setProgram] = useState<DesktopSettings | null>(null);
  const [step, setStep] = useState<StepId>('nome');
  const [reached, setReached] = useState(0);
  const [checked, setChecked] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { void window.rotina?.getSettings().then(({ openAtLogin, closeToTray }) => setProgram({ openAtLogin, closeToTray })); }, []);
  // Quem usa leitor de tela ou teclado continua do começo da pergunta nova.
  useEffect(() => { if (step !== 'nome') title.current?.focus(); }, [step]);

  const steps = STEPS.filter((s) => !s.area || a.areas.includes(s.area));
  const index = Math.max(0, steps.findIndex((s) => s.id === step));
  const current = steps[index] ?? { ...STEPS[0]!, id: step };
  const goTo = (to: number) => { const next = steps[to]; if (!next) return; setChecked(false); setStep(next.id); setReached(Math.max(reached, to)); };

  const problemHere = (): string | null => {
    if (step === 'semana') return a.semana?.compromissos.map(commitmentProblem).find(Boolean) ?? null;
    if (step === 'contas' && bills.some((b) => !isEmptyBill(b) && readBills([b]).length === 0)) return 'Cada conta precisa de nome, valor e um dia de 1 a 31. Para não incluir, deixe a linha vazia.';
    if (step === 'treino' && weight.trim() && parseWeight(weight) === null) return 'Confira o peso, em quilos. Exemplo: 72,5.';
    return null;
  };

  // Depois de apontado, o aviso acompanha a correção e some sozinho.
  const problem = checked ? problemHere() : null;

  const finish = (answers: Answers) => {
    const plano = answers.plano.map((p) => p.trim() || 'Descanso');
    const treinos = TEMPLATES.map((t) => planFrom({ ...t, dias: plano.flatMap((p, d) => (p === t.nome ? [d] : [])) })).filter((t) => t.dias.length);
    const final = { ...answers, contas: readBills(bills), peso: parseWeight(weight), plano, treinos };
    const change = (s: ReturnType<typeof getState>) => applyAnswers(s, final, todayISO());
    go('hoje');
    if (isNew) update(change); else act('Respostas aplicadas', change);
    if (program) void window.rotina?.setSettings(program);
    if (final.lembretes && 'Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
  };
  /** Quem pula antes de falar da semana não recebe um horário de trabalho inventado. */
  const skip = () => finish(reached > steps.findIndex((s) => s.id === 'semana') ? a : { ...a, semana: { ...startingWeek(), compromissos: [] } });

  const next = (event: FormEvent) => {
    event.preventDefault();
    if (problemHere()) { setChecked(true); return; }
    if (step === 'fim') { finish(a); return; }
    const training = a.semana?.compromissos.find((c) => c.id === 'treino' && c.ativo);
    if (step === 'semana' && training && a.plano.every((p) => p === 'Descanso')) set({ plano: a.plano.map((p, d) => (training.dias.includes(d) ? 'Treino' : p)) });
    goTo(index + 1);
  };

  const onImport = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      await importState(chosen);
      go('hoje');
      toast('Seus dados foram importados.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Não deu para ler o arquivo.', { tone: 'error' });
    }
  };

  const applyPreset = (words: string[]) => {
    const active = WEEK_ORDER.filter((d) => a.plano[d] !== 'Descanso');
    const days: readonly number[] = active.length ? active : [1, 3, 5];
    set({ plano: a.plano.map((_, d) => { const at = WEEK_ORDER.filter((w) => days.includes(w)).findIndex((w) => w === d); return at < 0 ? 'Descanso' : (words[at % words.length] ?? 'Treino'); }) });
  };

  const body: Record<StepId, ReactNode> = {
    nome: (
      <>
        <Field label="Seu nome ou apelido">{(id) => <Input id={id} autoFocus className="setup-name" maxLength={40} value={a.nome} onChange={(e) => set({ nome: e.target.value })} />}</Field>
        {isNew && <p className="setup-import"><span className="sub">Já usa o Rotina em outro lugar?</span><Button variant="quiet" onClick={() => file.current?.click()}><Upload size={15} />Importar meus dados</Button></p>}
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = ''; }} />
      </>
    ),
    areas: (
      <>
        <div className="setup-areas" role="group" aria-label="Áreas">
          {AREA_OPTIONS.map(({ id, text }) => {
            const Icon = AREA_ICONS[id];
            return <button key={id} type="button" aria-pressed={a.areas.includes(id)} onClick={() => set({ areas: toggleIn(a.areas, id) })}><Icon size={21} /><span>{state.navConfig.find((n) => n.id === id)?.label}<small>{text}</small></span></button>;
          })}
        </div>
        <div className="setup-chips" role="group" aria-label="Áreas criadas por você">
          {a.novasAreas.map((name) => <Chip key={name} on onClick={() => set({ novasAreas: a.novasAreas.filter((n) => n !== name) })}>{name}</Chip>)}
          <InlineAdd label="Criar outra área" placeholder="Igreja, Viagem, Estúdio…" onAdd={(name) => { if (!a.novasAreas.includes(name)) set({ novasAreas: [...a.novasAreas, name] }); }} />
        </div>
      </>
    ),
    semana: (
      <>
        {!isNew && <Toggle checked={!a.semana} onChange={(keep) => set({ semana: keep ? null : startingWeek() })}>Manter a rotina que já tenho</Toggle>}
        {a.semana && <WeekQuestion week={a.semana} onChange={(semana) => set({ semana })} />}
      </>
    ),
    habitos: <ChipPicker label="Hábitos" options={HABIT_OPTIONS} value={a.habitos} onChange={(habitos) => set({ habitos })} create={(nome) => ({ id: newId(), nome, porque: '' })} add="Outro hábito" />,
    quadros: (
      <ChipPicker
        label="Quadros" options={BOARD_OPTIONS} value={a.quadros} onChange={(quadros) => set({ quadros })} create={(nome) => ({ id: newId(), nome })} add="Outro quadro"
        locked={(board) => (state.workTasks.some((t) => t.board === board.id) ? 'tem tarefas' : null)}
      />
    ),
    pessoal: (
      <>
        <h2>No dia a dia</h2>
        <div className="setup-chips" role="group" aria-label="No dia a dia">{Object.entries(state.personal.simpleLabels).map(([id, name]) => <Chip key={id} on={a.diario.includes(id)} onClick={() => set({ diario: toggleIn(a.diario, id) })}>{name}</Chip>)}</div>
        <h2>Em casa</h2>
        <div className="setup-chips" role="group" aria-label="Em casa">{([['limpeza', 'cardLimpeza'], ['lixo', 'cardLixo'], ['gatos', 'cardGatos']] as const).map(([id, key]) => <Chip key={id} on={a.casa.includes(id)} onClick={() => set({ casa: toggleIn(a.casa, id) })}>{label(state, key)}</Chip>)}</div>
        <h2>Objetivos deste ano</h2>
        {[0, 1, 2].map((i) => <Input key={i} aria-label={`Objetivo ${i + 1}`} placeholder={['Ler 12 livros', 'Fazer uma viagem', 'Juntar uma reserva'][i]} value={a.objetivos[i] ?? ''} onChange={(e) => set({ objetivos: [0, 1, 2].map((n) => (n === i ? e.target.value : (a.objetivos[n] ?? ''))) })} />)}
      </>
    ),
    contas: (
      <>
        {bills.map((b, i) => {
          const edit = (patch: Partial<BillDraft>) => setBills(bills.map((x) => (x.id === b.id ? { ...x, ...patch } : x)));
          return (
            <div key={b.id} className="setup-bill">
              <Input aria-label={`Conta ${i + 1}`} placeholder={['Aluguel', 'Internet', 'Luz', 'Celular'][i] ?? 'Outra conta'} value={b.nome} onChange={(e) => edit({ nome: e.target.value })} />
              <Input aria-label={`Valor da conta ${i + 1}`} inputMode="decimal" placeholder="R$ 0,00" value={b.valor} onChange={(e) => edit({ valor: e.target.value })} />
              <Input aria-label={`Dia do vencimento da conta ${i + 1}`} inputMode="numeric" placeholder="Dia" maxLength={2} value={b.dia} onChange={(e) => edit({ dia: e.target.value })} />
              <IconButton label={`Tirar a conta ${i + 1}`} onClick={() => setBills(bills.length > 1 ? bills.filter((x) => x.id !== b.id) : [emptyBill()])}><Trash2 size={15} /></IconButton>
            </div>
          );
        })}
        <Button variant="quiet" onClick={() => setBills([...bills, emptyBill()])}><Plus size={15} />Outra conta</Button>
      </>
    ),
    treino: (
      <>
        {([['O Rotina conduz', 'Uma série por vez, com a figura do movimento, descanso e voz.', GUIDED_PRESETS], ['Já tenho meu treino', 'Aparece no dia certo, e você registra o que fez.', TRAINING_PRESETS]] as const).map(([name, text, presets]) => (
          <div key={name} className="setup-presets">
            <h2>{name}</h2><p className="sub">{text}</p>
            <div className="setup-chips" role="group" aria-label={name}>{presets.map((p) => <Chip key={p.nome} on={p.dias.every((w) => a.plano.includes(w))} onClick={() => applyPreset(p.dias)}>{p.nome}</Chip>)}</div>
          </div>
        ))}
        <datalist id="treinos">{TRAINING_WORDS.map((w) => <option key={w} value={w} />)}</datalist>
        <div className="setup-plan">{WEEK_ORDER.map((d) => (
          <div key={d}>
            <Toggle checked={a.plano[d] !== 'Descanso'} onChange={(on) => set({ plano: a.plano.map((p, i) => (i === d ? (on ? 'Treino' : 'Descanso') : p)) })}>{WEEKDAYS[d]}</Toggle>
            <Input aria-label={`Treino de ${WEEKDAYS[d]}`} list="treinos" value={a.plano[d] ?? ''} onChange={(e) => set({ plano: a.plano.map((p, i) => (i === d ? e.target.value : p)) })} />
          </div>
        ))}</div>
        <Field label="Peso atual, em kg (opcional)">{(id) => <Input id={id} className="input-money" inputMode="decimal" placeholder="72,5" value={weight} onChange={(e) => setWeight(e.target.value)} />}</Field>
      </>
    ),
    times: <TeamPicker times={a.times} onAdd={(team) => set({ times: [...a.times, team] })} onRemove={(team) => set({ times: a.times.filter((t) => t.id !== team.id) })} />,
    fim: (
      <div className="setup-final">
        <div><b>Aparência</b><Segmented<ThemeChoice> label="Aparência" value={theme} onChange={(choice) => { setTheme(choice); applyTheme(choice); }} options={[{ id: 'light', label: <><Sun size={14} />Clara</> }, { id: 'dark', label: <><Moon size={14} />Escura</> }, { id: 'system', label: <><Monitor size={14} />Do sistema</> }]} /></div>
        <div><span><b>Lembretes</b><small>Início dos blocos, prazos do dia e jogos</small></span><Toggle checked={a.lembretes} onChange={(lembretes) => set({ lembretes })}>{a.lembretes ? 'Ligados' : 'Desligados'}</Toggle></div>
        {program && <div><span><b>Abrir com o Windows</b><small>Inicia escondido, perto do relógio</small></span><Toggle checked={program.openAtLogin} onChange={(openAtLogin) => setProgram({ ...program, openAtLogin })}>{program.openAtLogin ? 'Sim' : 'Não'}</Toggle></div>}
      </div>
    ),
  };

  return (
    <>
      <form className="setup" onSubmit={next} noValidate>
        <header className="setup-bar">
          <span className="brand"><Logo /><span>rotina</span></span>
          <div className="setup-progress" role="progressbar" aria-label="Andamento" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}>{steps.map((s, i) => <i key={s.id} data-done={i <= index || undefined} />)}</div>
          <Button variant="quiet" onClick={isNew ? skip : () => go('hoje')}>{isNew ? 'Configurar depois' : 'Cancelar'}</Button>
        </header>
        <main className="setup-ask">
          <div key={step} className={cx('setup-step')}>
            <h1 ref={title} tabIndex={-1}>{step === 'fim' && a.nome.trim() ? `Tudo pronto, ${a.nome.trim()}` : current.title}</h1>
            <p className="sub">{current.sub}</p>
            <div className="setup-body">{body[step]}</div>
          </div>
        </main>
        <footer className="setup-foot">
          {problem && <p className="form-error" role="alert">{problem}</p>}
          {index > 0 && <Button onClick={() => goTo(index - 1)}><ArrowLeft size={17} />Voltar</Button>}
          <Button variant="primary" type="submit">{step === 'fim' ? (isNew ? 'Começar a usar' : 'Aplicar respostas') : 'Continuar'}<ArrowRight size={17} /></Button>
        </footer>
        <Preview step={step} hue={current.hue} a={a} state={state} bills={readBills(bills)} />
      </form>
      <Toasts />
    </>
  );
}
