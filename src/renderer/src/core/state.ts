import { isISODate, todayISO, daysBetween } from './dates';
import { DEFAULT_LABELS, isLabelKey } from './labels';
import { DEFAULT_TEAMS, readTeam } from './teams';
import {
  AREAS, DAILY_LISTS, FEELINGS, HOME_LISTS, MEASURES, SET_KINDS, TAGS,
  type BodyEntry, type CustomTab, type HabitMark, type Item, type NavEntry, type PlanExercise, type RoutineBlock,
  type State, type Status, type Task, type Tier, type TrainingPlan, type TrainingSession, type Transaction, type Workout,
} from './types';

export const newId = (): string => crypto.randomUUID();

/** Grade dos blocos e a menor largura que um bloco pode ter. */
export const COLUMNS = 12;
export const MIN_SPAN = 3;
/** Blocos de cada página, na ordem padrão, com a largura inicial (de 12 colunas). */
export const BLOCKS: Record<string, Record<string, number>> = {
  hoje: { agora: 12, timeline: 12, prazosHoje: 6, jogosHoje: 6, habitosRapidos: 6, progresso: 6, atalhos: 12 },
  'pessoal.diario': { alimentacao: 4, hidratacao: 4, atividade: 4, cuidados: 6, estudos: 6 },
  'pessoal.residencial': { limpeza: 4, lixo: 4, gatos: 4 },
  'financas.overview': {
    saldoTotal: 3, receitasMes: 3, despesasMes: 3, economiaMes: 3,
    evolucaoSaldo: 8, gastosCategoria: 4, historicoTransacoes: 12,
  },
  'fitness.treinos': { treinoHoje: 12, meusTreinos: 6, caminhos: 6, avatarCorpo: 6, volumeSemanal: 6, planoSemana: 6, progressoCarga: 6, historicoTreino: 12, bibliotecaExercicios: 12 },
  'fitness.medidas': { evolucaoPeso: 12, historicoMedidas: 12 },
};
/** Blocos criados na versão 2: entram no layout de quem já tinha um salvo. */
const NEW_IN_V2 = ['agora', 'atalhos'];
/** Ordem padrão da versão 2: quem não mexeu nela recebe a da versão 3. */
const V2_TODAY = ['agora', 'progresso', 'prazosHoje', 'jogosHoje', 'timeline', 'habitosRapidos', 'atalhos'];

/** Títulos padrão da versão 1 que mudaram depois. */
const V1_TITLES: Record<string, string> = { cardTimeline: 'Timeline de Hoje', cardProgresso: 'Progresso do Dia', cardGradeSemanal: 'Grade Semanal' };

const AREA_LABELS: Record<(typeof AREAS)[number], string> = {
  hoje: 'Hoje', rotina: 'Rotina', trabalho: 'Trabalho', pessoal: 'Pessoal',
  financas: 'Finanças', fitness: 'Fitness', jogos: 'Esportes', quadro: 'Quadro Conjunto',
};

const block = (id: string, hora_inicio: string, hora_fim: string | null, nome: string, tag: RoutineBlock['tag'] = null): RoutineBlock =>
  ({ id, hora_inicio, hora_fim, nome, tag });

/** Rotina das versões 1 a 4. A versão 1 nem a gravava, e o histórico dela aponta para estes ids. */
function oldRoutine(): RoutineBlock[][] {
  const weekdayWith = (...evening: RoutineBlock[]) => [
    block('acordar', '08:00', '09:00', 'Acordar'),
    block('treino', '09:00', '10:00', 'Treino', 'treino'),
    block('trabalho1', '10:30', '12:00', 'Trabalho', 'trabalho'),
    block('almoco', '12:00', '13:30', 'Almoço', 'almoco'),
    block('trabalho2', '13:30', '18:00', 'Trabalho', 'trabalho'),
    block('estudo', '18:00', '19:00', 'Estudo', 'estudo'),
    ...evening,
    block('dormir', '23:59', null, 'Dormir', 'sono'),
  ];
  const free = block('livre', '19:00', '23:59', 'Livre', 'livre');
  return [
    [
      block('acordar-dom', '09:00', '10:00', 'Acordar'),
      block('treino-dom', '10:00', '11:00', 'Treino', 'treino'),
      block('livre-dom-1', '11:00', '19:00', 'Folga', 'livre'),
      block('volei-dom', '19:00', '21:00', 'Vôlei', 'volei'),
      block('livre-dom-2', '21:00', '23:59', 'Folga', 'livre'),
      block('dormir-dom', '23:59', null, 'Dormir', 'sono'),
    ],
    weekdayWith(free),
    weekdayWith(free),
    weekdayWith(block('volei-qua', '19:00', '23:00', 'Vôlei', 'volei')),
    weekdayWith(free),
    weekdayWith(block('futsal-sex', '19:00', '22:00', 'Futsal', 'futsal'), block('livre-sex', '22:00', '23:59', 'Livre', 'livre')),
    [
      block('acordar-sab', '09:00', '10:00', 'Acordar'),
      block('treino-sab', '10:00', '11:00', 'Treino', 'treino'),
      block('livre-sab', '11:00', '23:59', 'Folga', 'livre'),
      block('dormir-sab', '23:59', null, 'Dormir', 'sono'),
    ],
  ];
}

/** Começo de quem nunca usou o programa: nada que seja de outra pessoa. O questionário inicial preenche o resto. */
export function defaultState(): State {
  return {
    version: 6,
    nome: '',
    routine: Array.from({ length: 7 }, () => []),
    habits: [],
    weeklyPlan: Array<string>(7).fill('Descanso'),
    routineCompletion: {},
    habitLog: {},
    workBoards: [{ id: 'geral', nome: 'Geral' }],
    workTasks: [],
    pessoalLabels: { diario: 'Diário', objetivos: 'Objetivos', wishlist: 'Wish List', residencial: 'Residencial', veiculos: 'Veículos' },
    uiLabels: { cardGatos: 'Cuidados com os Pets' },
    personal: {
      alimentacao: [], hidratacao: [], atividade: [], cuidados: [], estudos: [],
      objetivos: [], wishlist: [], veiculos: [],
      simpleLabels: { alimentacao: 'Alimentação', hidratacao: 'Hidratação', atividade: 'Atividade Física', cuidados: 'Cuidados', estudos: 'Estudos' },
      residencial: { limpeza: [], lixo: [], gatos: [] },
      customLists: {},
    },
    fitness: { workouts: [], medidas: [], planos: [], sessoes: [], caminho: [], ciclo: null },
    finance: {
      contas: [], transacoes: [],
      categorias: ['Alimentação', 'Transporte', 'Moradia', 'Lazer', 'Saúde', 'Educação', 'Salário', 'Outros'],
      orcamentos: {},
    },
    navConfig: AREAS.map((id, order) => ({ id, label: AREA_LABELS[id], visible: true, order })),
    customTabs: {},
    blockLayout: Object.fromEntries(Object.entries(BLOCKS).map(([ctx, blocks]) => [ctx, Object.keys(blocks)])),
    blockSizes: {},
    notif: { enabled: true, leadMinutes: 15 },
    times: [],
    canais: {},
  };
}

/** Padrões das versões 1 a 4. Completam o que aquelas versões não gravavam; ninguém novo começa por aqui. */
export function oldDefaults(): State {
  return {
    ...defaultState(),
    routine: oldRoutine(),
    habits: [
      { id: 'agua', nome: 'Água antes do celular', porque: 'fisiológico' },
      { id: 'alongamento', nome: 'Alongamento', porque: 'mobilidade' },
      { id: 'sem-tela-cama', nome: 'Sem tela na cama', porque: 'sono' },
      { id: 'leitura', nome: 'Leitura 10min', porque: 'mente' },
      { id: 'gratidao', nome: '3 coisas boas do dia', porque: 'mental' },
    ],
    weeklyPlan: [
      'Descanso ativo/mobilidade + Vôlei à noite',
      'Push A: peito/ombro/tríceps + core (volume moderado)',
      'Pull A: costas/bíceps + lombar + mobilidade de ombro/quadril',
      'Mobilidade leve + Vôlei à noite (sem treino de força pesado)',
      'Pernas + explosão/pliometria moderada',
      'Ativação leve (mobilidade + saltos submáximos) + Futsal à noite',
      'Full body leve (push + pull + core, volume reduzido) + flexibilidade',
    ],
    workBoards: [
      { id: 'projeto-yt', nome: 'Projeto Yt' },
      { id: 'imobiliaria', nome: 'Imobiliária' },
      { id: 'prospeccao-ativa', nome: 'Prospecção Ativa' },
    ],
    uiLabels: {},
    times: structuredClone(DEFAULT_TEAMS),
  };
}

/** Antecedência do aviso de jogo, em minutos. */
export const clampLead = (minutes: number | null): number => Math.min(120, Math.max(1, Math.round(minutes ?? 15)));

/* ---------- leitura de dados externos: nada aqui confia no formato recebido ---------- */

type Dict = Record<string, unknown>;
const isDict = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v);
const dict = (v: unknown): Dict => (isDict(v) ? v : {});
const text = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const label = (v: unknown, fallback: string): string => text(v).trim() || fallback;
const finite = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const date = (v: unknown): string | null => (isISODate(v) ? v : null);
const time = (v: unknown): string | null => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);
const oneOf = <T extends string>(options: readonly T[], v: unknown): T | null => options.find((o) => o === v) ?? null;
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function list<T>(v: unknown, read: (item: Dict) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((item) => (isDict(item) ? (read(item) ?? []) : []));
}
/** fromEntries cria propriedades próprias, então uma chave como "__proto__" é só mais uma chave. */
function mapValues<T>(v: unknown, read: (value: unknown, key: string) => T | null): Record<string, T> {
  return Object.fromEntries(Object.entries(dict(v)).flatMap(([key, value]) => {
    const parsed = read(value, key);
    return parsed === null ? [] : [[key, parsed]];
  }));
}
const labels = <K extends string>(defaults: Record<K, string>, v: unknown): Record<K, string> => {
  const saved = dict(v);
  return Object.fromEntries(Object.entries<string>(defaults).map(([key, name]) => [key, label(saved[key], name)])) as Record<K, string>;
};

const STATUSES: readonly Status[] = ['a_fazer', 'em_andamento', 'concluido'];
const TIERS: readonly Tier[] = ['normal', 'alta', 'urgente'];

function readTask(raw: Dict, savedVersion: number): Task | null {
  const titulo = text(raw['titulo']).trim();
  if (!titulo) return null;
  const prazo = date(raw['prazo']);
  // Na versão 1 o atraso sobrescrevia a prioridade; ali não dá para saber qual era a escolhida.
  const escalated = savedVersion < 2 && prazo !== null && daysBetween(prazo, todayISO()) > 0;
  return {
    id: label(raw['id'], newId()),
    titulo,
    inicio: date(raw['inicio']),
    prazo,
    status: oneOf(STATUSES, raw['status']) ?? 'a_fazer',
    tier: escalated ? 'normal' : (oneOf(TIERS, raw['tier']) ?? 'normal'),
    compartilhada: raw['compartilhada'] === true,
    notas: text(raw['notas']),
  };
}

function readItem(raw: Dict): Item | null {
  const texto = text(raw['texto']).trim();
  if (!texto) return null;
  return {
    id: label(raw['id'], newId()),
    texto,
    valor: finite(raw['valor']),
    data: date(raw['data']),
    status: oneOf(STATUSES, raw['status']) ?? 'a_fazer',
    compartilhada: raw['compartilhada'] === true,
    mensal: raw['mensal'] === true,
  };
}

function readRoutineBlock(raw: Dict): RoutineBlock | null {
  const start = time(raw['hora_inicio']);
  const nome = text(raw['nome']).trim();
  if (!start || !nome) return null;
  return block(label(raw['id'], newId()), start, time(raw['hora_fim']), nome, oneOf(TAGS, raw['tag']));
}

function readWorkout(raw: Dict): Workout | null {
  const exercicio = text(raw['exercicio']).trim();
  const data = date(raw['data']);
  if (!exercicio || !data) return null;
  const primary = strings(raw['primary']);
  return {
    id: label(raw['id'], newId()),
    exercicio,
    series: finite(raw['series']),
    reps: finite(raw['reps']),
    carga: finite(raw['carga']) || null,
    valores: Array.isArray(raw['valores']) ? raw['valores'].filter((v): v is number => finite(v) !== null) : null,
    sessao: text(raw['sessao']) || null,
    data,
    primary: primary.length ? primary : (text(raw['grupo']) ? [text(raw['grupo'])] : []),
    secondary: strings(raw['secondary']),
  };
}

const within = (v: unknown, min: number, max: number, fallback: number): number => Math.min(max, Math.max(min, Math.round(finite(v) ?? fallback)));

function readPlanExercise(raw: Dict): PlanExercise | null {
  const nome = text(raw['nome']).trim();
  if (!nome) return null;
  const min = within(raw['min'], 1, 3600, 8);
  return {
    id: label(raw['id'], newId()), nome, tipo: oneOf(SET_KINDS, raw['tipo']) ?? 'reps',
    series: within(raw['series'], 1, 20, 3), min, max: Math.max(min, within(raw['max'], 1, 3600, min)), descanso: within(raw['descanso'], 0, 900, 60),
    lados: raw['lados'] === true, aquecimento: raw['aquecimento'] === true, linear: raw['linear'] === true, teste: raw['teste'] === true,
  };
}

function readPlan(raw: Dict): TrainingPlan | null {
  const nome = text(raw['nome']).trim();
  const exercicios = list(raw['exercicios'], readPlanExercise);
  if (!nome) return null;
  const dias = Array.isArray(raw['dias']) ? raw['dias'].filter((d): d is number => [0, 1, 2, 3, 4, 5, 6].includes(d as number)) : [];
  return { id: label(raw['id'], newId()), nome, dias: [...new Set(dias)], foco: exercicios.some((e) => e.id === raw['foco']) ? text(raw['foco']) : null, exercicios };
}

function readSession(raw: Dict): TrainingSession | null {
  const data = date(raw['data']);
  if (!data) return null;
  return {
    id: label(raw['id'], newId()), plano: text(raw['plano']), nome: label(raw['nome'], 'Treino'), data, minutos: within(raw['minutos'], 0, 1440, 0), previsto: within(raw['previsto'], 0, 1440, 0),
    sensacao: oneOf(FEELINGS, raw['sensacao']), dores: strings(raw['dores']), nota: text(raw['nota']),
  };
}

function readBody(raw: Dict): BodyEntry | null {
  const data = date(raw['data']);
  if (!data) return null;
  const values = Object.fromEntries(MEASURES.map((m) => [m, finite(raw[m])])) as Record<(typeof MEASURES)[number], number | null>;
  return { id: label(raw['id'], newId()), data, ...values };
}

function readTransaction(raw: Dict): Transaction | null {
  const valor = finite(raw['valor']);
  const data = date(raw['data']);
  const tipo = oneOf(['receita', 'despesa'] as const, raw['tipo']);
  if (!valor || valor < 0 || !data || !tipo) return null;
  return { id: label(raw['id'], newId()), tipo, categoria: label(raw['categoria'], 'Outros'), valor, data, obs: text(raw['obs']) };
}

function readCustomTab(value: unknown, key: string, savedVersion: number): CustomTab | null {
  const raw = dict(value);
  const lists = list(raw['lists'], (l) => ({
    id: label(l['id'], newId()),
    nome: label(l['nome'], 'Lista'),
    tasks: list(l['tasks'], (t) => readTask(t, savedVersion)),
  }));
  return {
    id: key,
    label: label(raw['label'], 'Aba'),
    order: finite(raw['order']) ?? 99,
    lists: lists.length ? lists : [{ id: newId(), nome: 'Lista 1', tasks: [] }],
  };
}

/** Os blocos do treino guiado nasceram na versão 6: entram para quem já tinha um layout salvo. */
function readLayout(ctx: string, saved: unknown, savedVersion: number): string[] {
  const layout = readOlderLayout(ctx, saved, savedVersion);
  if (savedVersion >= 6 || ctx !== 'fitness.treinos' || layout.includes('meusTreinos')) return layout;
  return layout.toSpliced(layout.indexOf('treinoHoje') + 1, 0, 'meusTreinos', 'caminhos');
}

function readOlderLayout(ctx: string, saved: unknown, savedVersion: number): string[] {
  const known = Object.keys(BLOCKS[ctx] ?? {});
  if (!Array.isArray(saved)) return known;
  const kept = [...new Set(strings(saved))].filter((id) => known.includes(id));
  if (savedVersion >= 3) return kept;
  if (savedVersion === 2) {
    if (ctx === 'fitness.treinos') return ['treinoHoje', ...kept];
    return ctx === 'hoje' && kept.join() === V2_TODAY.join() ? known : kept;
  }
  const added = NEW_IN_V2.filter((id) => known.includes(id) && !kept.includes(id));
  if (ctx === 'fitness.treinos') return ['treinoHoje', ...kept];
  return added.length ? ['agora', ...kept, 'atalhos'] : kept;
}

export class NewerVersionError extends Error {}

/** Versão dos dados salvos. A primeira não gravava número. */
export const versionOf = (saved: unknown): number => finite((saved as { version?: unknown } | null)?.version) ?? 1;

/** Converte qualquer versão salva (ou um backup importado) no formato atual. Lança se não for do Rotina. */
export function readState(input: unknown): State {
  const raw = dict(input);
  if (!isDict(input) || !['workTasks', 'personal', 'habitLog', 'navConfig'].some((key) => key in raw)) {
    throw new TypeError('Este arquivo não é um backup do Rotina.');
  }
  const savedVersion = versionOf(raw);
  const base = savedVersion < 5 ? oldDefaults() : defaultState();
  if (savedVersion > base.version) throw new NewerVersionError('Estes dados são de uma versão mais nova do Rotina. Atualize o programa.');
  const personal = dict(raw['personal']);
  const finance = dict(raw['finance']);
  const fitness = dict(raw['fitness']);
  const notif = dict(raw['notif']);
  const items = (v: unknown) => list(v, readItem);

  const workBoards = list(raw['workBoards'], (b) => (text(b['id']) ? { id: text(b['id']), nome: label(b['nome'], 'Board') } : null));
  const boards = workBoards.length ? workBoards : base.workBoards;
  const firstBoard = boards[0]?.id ?? '';

  const savedNav = new Map(list(raw['navConfig'], (n) => n).map((n) => [text(n['id']), n]));
  const navConfig = base.navConfig.map((entry): NavEntry => {
    const saved = savedNav.get(entry.id);
    if (!saved) return entry;
    // A área Jogos virou Esportes; quem tinha dado outro nome fica com o seu.
    const renamed = savedVersion < 4 && entry.id === 'jogos' && saved['label'] === 'Jogos';
    return { id: entry.id, label: renamed ? entry.label : label(saved['label'], entry.label), visible: saved['visible'] !== false, order: finite(saved['order']) ?? entry.order };
  });

  const routine = Array.isArray(raw['routine']) && raw['routine'].length === 7
    ? raw['routine'].map((day) => list(day, readRoutineBlock))
    : base.routine;
  const plan = strings(raw['weeklyPlan']);

  return {
    version: 6,
    nome: text(raw['nome']).trim(),
    routine,
    habits: Array.isArray(raw['habits'])
      ? list(raw['habits'], (h) => (text(h['nome']) ? { id: label(h['id'], newId()), nome: text(h['nome']), porque: text(h['porque']) } : null))
      : base.habits,
    weeklyPlan: plan.length === 7 ? plan : base.weeklyPlan,
    routineCompletion: mapValues(raw['routineCompletion'], (day) => mapValues(day, (done) => (done === true ? true : null))),
    habitLog: mapValues(raw['habitLog'], (day) => mapValues(day, (mark) => oneOf<HabitMark>(['done', 'skip'], mark))),
    workBoards: boards,
    workTasks: list(raw['workTasks'], (t) => {
      const task = readTask(t, savedVersion);
      return task && { ...task, board: boards.some((b) => b.id === t['board']) ? text(t['board']) : firstBoard };
    }),
    pessoalLabels: labels(base.pessoalLabels, raw['pessoalLabels']),
    // A versão 1 salvava todos os títulos; só interessa o que foi mesmo renomeado.
    uiLabels: mapValues(raw['uiLabels'], (v, key) => { const name = text(v).trim(); return name && isLabelKey(key) && name !== DEFAULT_LABELS[key] && name !== V1_TITLES[key] ? name : null; }),
    personal: {
      ...(Object.fromEntries([...DAILY_LISTS, 'objetivos', 'wishlist', 'veiculos'].map((key) => [key, items(personal[key])])) as
        Record<(typeof DAILY_LISTS)[number] | 'objetivos' | 'wishlist' | 'veiculos', Item[]>),
      simpleLabels: labels(base.personal.simpleLabels, personal['simpleLabels']),
      residencial: Object.fromEntries(HOME_LISTS.map((key) => [key, items(dict(personal['residencial'])[key])])) as State['personal']['residencial'],
      customLists: mapValues(personal['customLists'], (value, id) => {
        const saved = dict(value);
        return { id, label: label(saved['label'], 'Categoria'), order: finite(saved['order']) ?? 99, items: items(saved['items']) };
      }),
    },
    fitness: {
      workouts: list(fitness['workouts'], readWorkout),
      medidas: list(fitness['medidas'], readBody),
      planos: list(fitness['planos'], readPlan),
      sessoes: list(fitness['sessoes'], readSession),
      caminho: [...new Set(strings(fitness['caminho']))],
      ciclo: date(fitness['ciclo']),
    },
    finance: {
      // Antes de existir a área Finanças, as contas moravam em Pessoal.
      contas: items(finance['contas'] ?? personal['financas']),
      transacoes: list(finance['transacoes'], readTransaction),
      categorias: Array.isArray(finance['categorias']) ? [...new Set(strings(finance['categorias']))] : base.finance.categorias,
      orcamentos: mapValues(finance['orcamentos'], (v) => { const n = finite(v); return n && n > 0 ? n : null; }),
    },
    navConfig,
    customTabs: mapValues(raw['customTabs'], (value, key) => readCustomTab(value, key, savedVersion)),
    blockLayout: Object.fromEntries(Object.keys(BLOCKS).map((ctx) => [ctx, readLayout(ctx, dict(raw['blockLayout'])[ctx], savedVersion)])),
    blockSizes: mapValues(raw['blockSizes'], (ctx) => mapValues(ctx, (v) => { const n = finite(v); return n && n >= MIN_SPAN && n <= COLUMNS ? Math.round(n) : null; })),
    notif: {
      enabled: notif['enabled'] !== false,
      leadMinutes: clampLead(finite(notif['leadMinutes'])),
    },
    // Até a versão 4 os times eram fixos. Depois disso, lista vazia é escolha da pessoa.
    times: Array.isArray(raw['times']) ? list(raw['times'], readTeam).filter((t, i, all) => all.findIndex((x) => x.id === t.id) === i) : base.times,
    canais: mapValues(raw['canais'], (v) => text(v).trim() || null),
  };
}

