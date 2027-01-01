import type { PlanExercise } from '../../core/types';
import type { FigureId } from '../treino/figures';
import { CALISTHENICS } from './calistenia';

/** Banco de calistenia fornecido pelo usuário: treino em casa, com vôlei qua/dom e futsal sex. */
export type ExerciseKind = 'forca' | 'explosao' | 'mobilidade' | 'prevencao';
export type Preset = Pick<PlanExercise, 'tipo' | 'series' | 'min' | 'max' | 'descanso' | 'lados'>;
export interface Exercise {
  nome: string;
  tipo: ExerciseKind;
  primary: string[];
  secondary: string[];
  dose: string;
  efeito: string;
  progressao?: string[];
  /** O que pensar durante a série, lido de longe. */
  dica?: string;
  detalhe?: string;
  figura?: FigureId;
  /** Versão seguinte, quando esta ficou fácil. */
  proximo?: string;
  /** Outro exercício para o mesmo fim. */
  troca?: string;
  padrao?: Preset;
}

export const KIND_NAMES: Record<ExerciseKind, string> = {
  forca: 'Força', explosao: 'Explosão', mobilidade: 'Mobilidade', prevencao: 'Prevenção',
};

const BASE: Exercise[] = [
  {
    nome: 'Flexão de braço', tipo: 'forca', primary: ['Peito'], secondary: ['Tríceps', 'Ombros', 'Abdômen'],
    dose: '3-4x10-15, descanso 60-90s',
    efeito: 'Adução horizontal do ombro; tensão mecânica alta na fase excêntrica controlada.',
    progressao: ['Inclinada (iniciante)', 'Padrão (intermediário)', 'Declinada', 'Diamante (foco tríceps)', 'Arqueira (unilateral)', 'Pseudo planche', 'Com palmas (explosiva)'],
  },
  {
    nome: 'Pike push-up', tipo: 'forca', primary: ['Ombros'], secondary: ['Tríceps', 'Abdômen'],
    dose: '3x8-12, descanso 75s',
    efeito: 'Simula press militar vertical; recruta deltoide anterior/lateral e estabilizadores de escápula.',
    progressao: ['No chão (iniciante)', 'Pés elevados em cadeira', 'HSPU assistido na parede', 'HSPU completo'],
  },
  {
    nome: 'Elevação lateral', tipo: 'forca', primary: ['Ombros'], secondary: [],
    dose: '3x12-15, descanso 60s',
    efeito: 'Isola deltoide lateral; estabilidade do manguito rotador em movimentos aéreos (saque, cortada).',
    progressao: ['Sem carga + isometria', 'Com mochila/garrafas', 'Unilateral com pausa'],
  },
  {
    nome: 'Mergulho', tipo: 'forca', primary: ['Tríceps'], secondary: ['Peito', 'Ombros'],
    dose: '3x8-12, descanso 75s',
    efeito: 'Extensão de cotovelo sob carga corporal; forte construtor de tríceps e peitoral inferior.',
    progressao: ['Pernas flexionadas no chão', 'Pernas estendidas', 'Pés elevados', 'Unilateral'],
  },
  {
    nome: 'Remada invertida', tipo: 'forca', primary: ['Costas'], secondary: ['Bíceps', 'Antebraço'],
    dose: '3-4x10-15, descanso 75s',
    efeito: 'Contrabalança o volume de empurrar; ativa latíssimo, romboides e trapézio médio.',
    progressao: ['Corpo vertical (mesa)', 'Corpo em 45°', 'Pés elevados (horizontal)', 'Unilateral'],
  },
  {
    nome: 'Barra fixa', tipo: 'forca', primary: ['Costas'], secondary: ['Bíceps', 'Antebraço'],
    dose: '3-4x5-10 (ou negativas 4-6s)', padrao: { tipo: 'reps', series: 4, min: 5, max: 10, descanso: 120, lados: false },
    dica: 'Braço esticado embaixo, queixo acima da barra em cima.', detalhe: 'Desce em 2 segundos, sem balançar o corpo.', figura: 'pullup', proximo: 'Séries de 8 limpas',
    efeito: 'Padrão de puxada vertical mais completo para latíssimo. Sem barra, substituir por remada invertida.',
    progressao: ['Negativa', 'Chin-up (supinada)', 'Pull-up (pronada)', 'Archer pull-up', 'Muscle-up'],
  },
  {
    nome: 'Superman', tipo: 'forca', primary: ['Lombar'], secondary: ['Glúteos'],
    dose: '3x12-15 ou 20-30s, descanso 45s',
    efeito: 'Fortalece eretores da espinha, protegendo a lombar em saltos e mudanças de direção.',
    progressao: ['Estático', 'Dinâmico', 'Alternado (braço/perna opostos)'],
  },
  {
    nome: 'Prancha', tipo: 'forca', primary: ['Abdômen'], secondary: ['Lombar', 'Ombros'],
    dose: '3x30-60s, descanso 45s',
    efeito: 'Estabilização anti-extensão; transfere força entre pernas e braços em saltos e chutes.',
    progressao: ['Joelho apoiado', 'Padrão', 'Shoulder tap', 'Elevação de perna alternada', 'RKC plank'],
  },
  {
    nome: 'Prancha lateral', tipo: 'forca', primary: ['Oblíquos'], secondary: ['Adutores/Abdutores'],
    dose: '3x20-40s cada lado, descanso 30s',
    efeito: 'Oblíquos e quadrado lombar estabilizam o tronco em movimentos laterais rápidos do futsal.',
    progressao: ['Joelho apoiado', 'Padrão', 'Com elevação de perna', 'Com rotação'],
  },
  {
    nome: 'Elevação de pernas', tipo: 'forca', primary: ['Abdômen'], secondary: [],
    dose: '3x12-20, descanso 45s',
    efeito: 'Flexão de quadril sob resistência das pernas; trabalha o reto abdominal inferior.',
    progressao: ['Joelhos deitado', 'Pernas estendidas', 'V-up completo', 'Dragon flag'],
  },
  {
    nome: 'Agachamento', tipo: 'forca', primary: ['Quadríceps', 'Glúteos'], secondary: ['Posterior de Coxa'],
    dose: '3-4x15-20, descanso 60-75s (volume moderado — pernas já recebem carga do vôlei/futsal)',
    efeito: 'Padrão fundamental de flexão de joelho/quadril; base para potência de salto.',
    progressao: ['Livre', 'Sumo (foco adutor/glúteo)', 'Búlgaro (unilateral)', 'Pistol (assistido)'],
  },
  {
    nome: 'Afundo', tipo: 'forca', primary: ['Quadríceps', 'Glúteos'], secondary: ['Posterior de Coxa', 'Adutores/Abdutores'],
    dose: '3x10-12 cada perna, descanso 60s',
    efeito: 'Trabalho unilateral corrige assimetrias entre pernas, comuns em quem chuta de um lado.',
    progressao: ['Estático', 'Caminhando', 'Reverso', 'Lateral', 'Curtsy'],
  },
  {
    nome: 'Elevação de quadril', tipo: 'forca', primary: ['Glúteos'], secondary: ['Posterior de Coxa'],
    dose: '3x12-15 cada perna, descanso 60s',
    efeito: 'Isola extensão de quadril, ligada diretamente à impulsão vertical do vôlei.',
    progressao: ['Bipodal', 'Unilateral', 'Unilateral com pausa'],
  },
  {
    nome: 'Ponte de glúteo/isquio deslizante', tipo: 'forca', primary: ['Posterior de Coxa'], secondary: ['Glúteos'],
    dose: '3x8-12, descanso 75s',
    efeito: 'Isquiotibiais raramente trabalhados no treino de peso corporal; reduz risco de lesão em sprints.',
    progressao: ['Ponte com pés apoiados', 'Deslizando com toalha', 'Nordic curl assistido'],
  },
  {
    nome: 'Elevação de panturrilha', tipo: 'forca', primary: ['Panturrilha'], secondary: [],
    dose: '3-4x15-20, descanso 45s',
    efeito: 'Absorve impacto de aterrissagem; reduz risco de tendinite patelar e de Aquiles.',
    progressao: ['Bipodal no chão', 'Bipodal em degrau', 'Unilateral em degrau'],
  },
  {
    nome: 'Cossack squat', tipo: 'forca', primary: ['Adutores/Abdutores', 'Quadríceps'], secondary: ['Glúteos'],
    dose: '3x8-10 cada lado, descanso 60s',
    efeito: 'Mobilidade e força em plano frontal — essencial para deslocamento lateral e defesa.',
    progressao: ['Amplitude parcial', 'Amplitude completa', 'Com pausa embaixo'],
  },
  {
    nome: 'Jump squat', tipo: 'explosao', primary: ['Quadríceps', 'Glúteos'], secondary: [],
    dose: '3-4x6-8 (qualidade > quantidade), descanso 2min',
    efeito: 'Ciclo alongamento-encurtamento do quadríceps/glúteo; transfere para bloqueio/ataque no vôlei.',
  },
  {
    nome: 'Salto em caixote', tipo: 'explosao', primary: ['Quadríceps', 'Glúteos'], secondary: [],
    dose: '3-4x5-6, descanso 2min',
    efeito: 'Potência concêntrica pura, mais seguro para começar pliometria em casa.',
  },
  {
    nome: 'Salto lateral', tipo: 'explosao', primary: ['Adutores/Abdutores', 'Glúteos'], secondary: ['Quadríceps'],
    dose: '3x6-8 cada lado, descanso 90s',
    efeito: 'Potência em plano frontal — transferência direta para cortes de direção no futsal.',
  },
  {
    nome: 'Burpee', tipo: 'explosao', primary: ['Peito', 'Quadríceps'], secondary: ['Ombros', 'Abdômen'],
    dose: '3x8-12, descanso 60-90s',
    efeito: 'Combina força, explosão e condicionamento — usar com moderação (compete com CNS).',
  },
  {
    nome: 'Salto vertical', tipo: 'explosao', primary: ['Quadríceps', 'Glúteos'], secondary: ['Panturrilha'],
    dose: '3-5x3-5 saltos máximos, descanso 2-3min',
    efeito: 'Padrão-ouro de potência de perna; poucas reps de máxima qualidade > muitas cansadas.',
  },
  {
    nome: 'Salto em distância', tipo: 'explosao', primary: ['Glúteos', 'Posterior de Coxa'], secondary: ['Quadríceps'],
    dose: '3x4-6, descanso 90s',
    efeito: 'Potência horizontal, ativa cadeia posterior de forma explosiva.',
  },
  {
    nome: 'Tuck jump', tipo: 'explosao', primary: ['Quadríceps', 'Abdômen'], secondary: ['Glúteos'],
    dose: '3x6-8, descanso 90s',
    efeito: 'Alta demanda de flexão de quadril explosiva e controle de aterrissagem.',
  },
  {
    nome: 'Flexão com palmas', tipo: 'explosao', primary: ['Peito'], secondary: ['Tríceps', 'Ombros'],
    dose: '3x4-6, descanso 90s',
    efeito: 'Versão de trem superior da pliometria; útil para cortadas e saques mais fortes.',
  },
  {
    nome: 'Nordic hamstring', tipo: 'prevencao', primary: ['Posterior de Coxa'], secondary: [],
    dose: '1-2x/semana, até 3x6-10',
    efeito: 'Reduz risco de lesão de isquiotibiais em sprints do futsal.',
  },
  {
    nome: 'Copenhagen adduction', tipo: 'prevencao', primary: ['Adutores/Abdutores'], secondary: [],
    dose: '1-2x/semana, progressão até 3x15',
    efeito: 'Reduz problemas de virilha ligados a sprint e mudança de direção.',
  },
  {
    nome: 'Mobilidade de quadril 90/90', tipo: 'mobilidade', primary: [], secondary: [],
    dose: '2-3x8-10 transições cada lado',
    efeito: 'Rotação de quadril para agachar fundo e mudar de direção sem compensar na lombar.',
  },
  {
    nome: 'Leg swings (frontal e lateral)', tipo: 'mobilidade', primary: [], secondary: [],
    dose: '2x10-15 cada direção e perna, no aquecimento',
    efeito: 'Aquece e solta quadril, isquiotibiais e adutores sem tirar força explosiva.',
  },
  {
    nome: 'Mobilidade de tornozelo (dorsiflexão na parede)', tipo: 'mobilidade', primary: [], secondary: [],
    dose: '3x10 cada lado',
    efeito: 'Reduz risco de entorse na aterrissagem e melhora a profundidade do agachamento.',
  },
  {
    nome: 'Ankle circles + pogo hops', tipo: 'mobilidade', primary: [], secondary: [],
    dose: '2x20-30s',
    efeito: 'Ativa a rigidez elástica do tendão de Aquiles para saltos repetidos.',
  },
  {
    nome: 'Cat-cow + rotação torácica', tipo: 'mobilidade', primary: [], secondary: [],
    dose: '2x8-10 cada movimento',
    efeito: 'Rotação de tronco para saque e ataque, com menos sobrecarga no ombro.',
  },
  {
    nome: 'Shoulder dislocates com toalha', tipo: 'mobilidade', primary: [], secondary: [],
    dose: '2x10-12',
    efeito: 'Amplitude de ombro para saque, cortada e handstand push-up.',
  },
  {
    nome: 'Alongamento estático pós-treino', tipo: 'mobilidade', primary: [], secondary: [],
    dose: '4x30-45s cada grupo, só depois do treino ou jogo',
    efeito: 'Ajuda no conforto e na amplitude; antes do esforço explosivo atrapalha.',
  },
];

export const EXERCISES: Exercise[] = [...BASE, ...CALISTHENICS];

const BY_NAME = new Map(EXERCISES.map((e) => [e.nome.toLowerCase(), e]));
/** Nomes usados nos registros da versão 1. */
const OLD_NAMES: Record<string, string> = {
  'nordic hamstring (prevenção)': 'nordic hamstring',
  'copenhagen adduction (prevenção)': 'copenhagen adduction',
};

export function findExercise(nome: string): Exercise | undefined {
  const key = nome.trim().toLowerCase();
  return BY_NAME.get(OLD_NAMES[key] ?? key);
}
