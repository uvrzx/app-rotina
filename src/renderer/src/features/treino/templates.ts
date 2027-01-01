import { newId } from '../../core/state';
import type { PlanExercise, TrainingPlan } from '../../core/types';
import { minutesOf, planExercise, prepare } from './plan';

type Line = string | [nome: string, patch: Partial<PlanExercise>];
export interface Template { nome: string; texto: string; dias: number[]; aquecimento?: string[]; foco?: string; exercicios: Line[] }

const WARM_UP = ['Mobilidade de punhos', 'Círculos de ombro', 'Rotação torácica', 'Flexão escapular', 'Pendurado ativo', 'Barra escapular'];
const STRETCH = ['Gato-vaca', 'Abertura de tórax deitado', 'Flexor do quadril', 'Peitoral no batente', 'Anjo na parede', 'Posição da criança'];

/** O programa de quatro semanas do app de calistenia: três noites e as manhãs. */
export const PROGRAM: { nome: string; texto: string; treinos: Template[] } = {
  nome: 'Calistenia: Muscle-Up, handstand e L-sit',
  texto: 'Três treinos à noite (sábado, segunda e quarta) e as manhãs de alongamento, em quatro semanas com a última mais leve. Precisa de barra, paralelas e parede.',
  treinos: [
    { nome: 'Alongamento da manhã', texto: 'Mobilidade, sem treino extra', dias: [0, 1, 2, 4, 5], exercicios: STRETCH },
    { nome: 'Handstand em casa', texto: 'Alongar e praticar a linha', dias: [6], aquecimento: STRETCH, foco: 'Handstand na parede', exercicios: ['Mobilidade de punhos', ['Handstand na parede', { series: 4, descanso: 45 }]] },
    { nome: 'L-sit no chão', texto: 'Alongar e praticar a compressão', dias: [3], aquecimento: STRETCH, foco: 'Tuck L-sit no chão', exercicios: [['Compressão sentado', { min: 10, max: 10, descanso: 30 }], 'Tuck L-sit no chão'] },
    { nome: 'Muscle-Up', texto: 'Explosão, transição e dips', dias: [6], aquecimento: WARM_UP, foco: 'Barra explosiva', exercicios: [
      'Barra explosiva', 'Transição do Muscle-Up', ['Dips', { linear: true }], 'Pike com pés elevados', ['Remada na barra baixa', { max: 8 }], 'Tuck L-sit', 'Hollow',
    ] },
    { nome: 'Handstand e L-sit', texto: 'Equilíbrio e braço reto', dias: [1], aquecimento: WARM_UP, foco: 'L-sit com 1 perna', exercicios: [
      ['Handstand na parede', { series: 5 }], 'L-sit com 1 perna', 'Barra com folga', 'Flexão pseudo-planche', 'Tuck Ups na barra', 'Planche Lean', 'Compressão sentado',
    ] },
    { nome: 'Força de barra e dips', texto: 'O motor do Muscle-Up', dias: [3], aquecimento: WARM_UP, foco: 'Barra fixa', exercicios: [
      ['Handstand na parede', { series: 3, descanso: 60 }], ['Barra fixa', { max: 6, linear: true, teste: true }], ['Dips', { series: 4, linear: true, teste: true }], 'Pike com pés elevados',
      ['Remada na barra baixa', { series: 2, min: 8, max: 8 }], 'Face pull na barra baixa', 'Elevação de pernas na barra',
    ] },
  ],
};

export const TEMPLATES: Template[] = [
  { nome: 'Corpo todo em casa', texto: 'Sem equipamento, só uma mesa firme para a remada', dias: [], aquecimento: ['Círculos de ombro', 'Gato-vaca'], foco: 'Flexão de braço', exercicios: ['Flexão de braço', 'Agachamento', 'Remada invertida', ['Elevação de quadril', { lados: false }], 'Prancha'] },
  { nome: 'Pernas e abdômen', texto: 'Sem equipamento', dias: [], aquecimento: ['Flexor do quadril'], foco: 'Agachamento', exercicios: ['Agachamento', 'Afundo', 'Elevação de panturrilha', 'Hollow', 'Prancha lateral'] },
  { nome: 'Rápido', texto: 'Para o dia sem tempo', dias: [], foco: 'Flexão de braço', exercicios: [['Flexão de braço', { series: 2, descanso: 45 }], ['Agachamento', { series: 2, descanso: 45 }], ['Prancha', { series: 2, descanso: 30 }]] },
  ...PROGRAM.treinos,
];

export function planFrom({ nome, dias, aquecimento = [], foco, exercicios }: Template): TrainingPlan {
  const list = [
    ...aquecimento.map((name) => planExercise(name, { aquecimento: true })),
    ...exercicios.map((line) => (typeof line === 'string' ? planExercise(line) : planExercise(...line))),
  ];
  return { id: newId(), nome, dias: [...dias], foco: list.find((e) => !e.aquecimento && e.nome === foco)?.id ?? null, exercicios: list };
}

/** Duração do modelo completo, para quem ainda vai escolher. */
export const templateMinutes = (template: Template): number =>
  minutesOf(prepare(planFrom(template), { leve: false, aquecimento: true, alternar: false, minutos: null }).segundos);
/** O modelo de um dia do plano da semana: vale quando o nome é o mesmo. */
export const templateNamed = (nome: string): Template | undefined => TEMPLATES.find((t) => t.nome === nome);
