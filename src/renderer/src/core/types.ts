export type ISODate = string; // AAAA-MM-DD
export type Status = 'a_fazer' | 'em_andamento' | 'concluido';
export type Tier = 'normal' | 'alta' | 'urgente';
export type HabitMark = 'none' | 'done' | 'skip';

export interface Task {
  id: string;
  titulo: string;
  inicio: ISODate | null;
  prazo: ISODate | null;
  status: Status;
  /** Prioridade escolhida; o atraso só a eleva na exibição (ver effectiveTier). */
  tier: Tier;
  compartilhada: boolean;
  notas: string;
}
export interface WorkTask extends Task { board: string }
export interface Board { id: string; nome: string }

export interface Item {
  id: string;
  texto: string;
  valor: number | null;
  data: ISODate | null;
  status: Status;
  compartilhada: boolean;
  /** Conta que se repete todo mês. */
  mensal: boolean;
}

export const TAGS = ['trabalho', 'treino', 'volei', 'futsal', 'estudo', 'almoco', 'livre', 'sono'] as const;
export type Tag = (typeof TAGS)[number];
/** Cores da interface. Cada categoria da rotina tem a sua; plain é neutro. */
export type Hue = 'gold' | 'violet' | 'blue' | 'rose' | 'plain';
export interface RoutineBlock {
  id: string;
  nome: string;
  hora_inicio: string;
  hora_fim: string | null;
  tag: Tag | null;
}
export interface Habit { id: string; nome: string; porque: string }

export interface Workout {
  id: string;
  exercicio: string;
  series: number | null;
  reps: number | null;
  /** null = peso do corpo */
  carga: number | null;
  /** O que saiu em cada série, quando veio do treino guiado. `reps` guarda a melhor. */
  valores: number[] | null;
  /** Sessão guiada que gerou o registro. */
  sessao: string | null;
  data: ISODate;
  primary: string[];
  secondary: string[];
}
export const SET_KINDS = ['reps', 'isometria', 'tempo'] as const;
/** reps conta repetições; isometria conta segundos até soltar; tempo só passa, como no alongamento. */
export type SetKind = (typeof SET_KINDS)[number];
export interface PlanExercise {
  id: string;
  nome: string;
  tipo: SetKind;
  series: number;
  /** Faixa de repetições ou segundos por série. Em "tempo" vale o `max`. */
  min: number;
  max: number;
  /** Segundos depois de cada série. */
  descanso: number;
  /** Faz um lado e depois o outro. */
  lados: boolean;
  aquecimento: boolean;
  /** Quando completa todas as séries, a mais baixa sobe 1 na vez seguinte. */
  linear: boolean;
  /** Na semana leve vira uma série só, no máximo. */
  teste: boolean;
}
export interface TrainingPlan {
  id: string;
  nome: string;
  /** Dias da semana, 0 = domingo. */
  dias: number[];
  /** O exercício principal: nunca é cortado nem alternado. */
  foco: string | null;
  exercicios: PlanExercise[];
}
export const FEELINGS = ['leve', 'no ponto', 'pesado'] as const;
export interface TrainingSession {
  id: string;
  plano: string;
  nome: string;
  data: ISODate;
  minutos: number;
  previsto: number;
  sensacao: (typeof FEELINGS)[number] | null;
  dores: string[];
  nota: string;
}
export const MEASURES = ['peso', 'cintura', 'peito', 'braco', 'coxa'] as const;
export type Measure = (typeof MEASURES)[number];
export type BodyEntry = { id: string; data: ISODate } & Record<Measure, number | null>;

export interface Transaction {
  id: string;
  tipo: 'receita' | 'despesa';
  categoria: string;
  valor: number;
  data: ISODate;
  obs: string;
}

export interface CustomList { id: string; nome: string; tasks: Task[] }
export interface CustomTab { id: string; label: string; order: number; lists: CustomList[] }
export interface NavEntry { id: AreaId; label: string; visible: boolean; order: number }

export interface Team {
  id: string;
  nome: string;
  apelido: string;
  /** Linha pequena acima do apelido nas telas grandes: cidade ou apelido da torcida. */
  pre: string;
  sigla: string;
  espnId: string;
  /** Endereço do calendário na ESPN, como "basketball/nba"; no futebol, "soccer/all" traz todas as competições. */
  path: string;
  /** Competição principal, a da tabela e das estatísticas. */
  liga: string;
  /** Escudo no servidor da ESPN, como "nba/500/lal". */
  logo: string | null;
  color: string;
  accent: string;
}

export const AREAS = ['hoje', 'rotina', 'trabalho', 'pessoal', 'financas', 'fitness', 'jogos', 'quadro'] as const;
export type AreaId = (typeof AREAS)[number];

export const DAILY_LISTS = ['alimentacao', 'hidratacao', 'atividade', 'cuidados', 'estudos'] as const;
export const HOME_LISTS = ['limpeza', 'lixo', 'gatos'] as const;
export const PERSONAL_SECTIONS = ['diario', 'objetivos', 'wishlist', 'residencial', 'veiculos'] as const;
export type PersonalSection = (typeof PERSONAL_SECTIONS)[number];

export interface State {
  version: 6;
  /** Como a pessoa quer ser chamada; vazio até ela dizer. */
  nome: string;
  /** Blocos por dia da semana, 0 = domingo. */
  routine: RoutineBlock[][];
  habits: Habit[];
  /** Foco de treino por dia da semana, 0 = domingo. */
  weeklyPlan: string[];
  routineCompletion: Record<ISODate, Record<string, boolean>>;
  habitLog: Record<ISODate, Record<string, HabitMark>>;
  workBoards: Board[];
  workTasks: WorkTask[];
  pessoalLabels: Record<PersonalSection, string>;
  uiLabels: Record<string, string>;
  personal: {
    simpleLabels: Record<string, string>;
    residencial: Record<(typeof HOME_LISTS)[number], Item[]>;
    customLists: Record<string, { id: string; label: string; order: number; items: Item[] }>;
  } & Record<(typeof DAILY_LISTS)[number] | 'objetivos' | 'wishlist' | 'veiculos', Item[]>;
  fitness: {
    workouts: Workout[];
    medidas: BodyEntry[];
    planos: TrainingPlan[];
    sessoes: TrainingSession[];
    /** Etapas conquistadas nos caminhos de habilidade. */
    caminho: string[];
    /** Início das quatro semanas, com a última mais leve. null = sem semana leve. */
    ciclo: ISODate | null;
  };
  finance: {
    contas: Item[];
    transacoes: Transaction[];
    categorias: string[];
    orcamentos: Record<string, number>;
  };
  navConfig: NavEntry[];
  customTabs: Record<string, CustomTab>;
  blockLayout: Record<string, string[]>;
  /** Largura de cada bloco em colunas de uma grade de 12. */
  blockSizes: Record<string, Record<string, number>>;
  notif: { enabled: boolean; leadMinutes: number };
  /** Times acompanhados, na ordem da vitrine. */
  times: Team[];
  /** Canais que a pessoa definiu para uma competição, separados por vírgula. */
  canais: Record<string, string>;
}
