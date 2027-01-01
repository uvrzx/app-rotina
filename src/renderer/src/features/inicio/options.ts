import type { AreaId, Habit } from '../../core/types';

export const AREA_OPTIONS: { id: AreaId; text: string }[] = [
  { id: 'trabalho', text: 'Quadros de tarefas com prazo, prioridade e calendário' },
  { id: 'pessoal', text: 'Objetivos, casa, veículo e cuidados do dia' },
  { id: 'financas', text: 'Saldo, contas do mês e orçamento' },
  { id: 'fitness', text: 'Treino guiado, cargas, músculos e medidas' },
  { id: 'jogos', text: 'Seus times: tabela, jogos e onde passa' },
  { id: 'quadro', text: 'O que você divide com outra pessoa, em um só lugar' },
];

export const HABIT_OPTIONS: Habit[] = [
  { id: 'beber-agua', nome: 'Beber água ao acordar', porque: 'corpo' },
  { id: 'cama', nome: 'Arrumar a cama', porque: 'casa' },
  { id: 'alongamento', nome: 'Alongar', porque: 'mobilidade' },
  { id: 'caminhada', nome: 'Caminhar', porque: 'corpo' },
  { id: 'leitura', nome: 'Ler 10 minutos', porque: 'mente' },
  { id: 'meditar', nome: 'Meditar', porque: 'mente' },
  { id: 'idioma', nome: 'Praticar um idioma', porque: 'estudo' },
  { id: 'fio-dental', nome: 'Passar fio dental', porque: 'saúde' },
  { id: 'remedio', nome: 'Tomar remédio ou vitamina', porque: 'saúde' },
  { id: 'gratidao', nome: 'Anotar 3 coisas boas', porque: 'mente' },
  { id: 'planejar', nome: 'Planejar o dia seguinte', porque: 'foco' },
  { id: 'sem-tela-cama', nome: 'Sem tela antes de dormir', porque: 'sono' },
];

export const BOARD_OPTIONS = ['Trabalho', 'Faculdade', 'Escola', 'Clientes', 'Freelance', 'Projeto pessoal', 'Concurso', 'Redes sociais']
  .map((nome) => ({ id: nome.toLowerCase().replace(' ', '-'), nome }));

/** Modelos que o programa conduz. As palavras são nomes de `TEMPLATES`. */
export const GUIDED_PRESETS = [
  { nome: 'Em casa, sem equipamento', dias: ['Corpo todo em casa', 'Pernas e abdômen'] },
  { nome: 'Pouco tempo', dias: ['Rápido'] },
  { nome: 'Barra e paralelas', dias: ['Força de barra e dips', 'Handstand e L-sit', 'Muscle-Up'] },
];
/** O treino de cada dia, em ordem; quando acaba, recomeça. */
export const TRAINING_PRESETS = [
  { nome: 'Musculação ABC', dias: ['Peito, ombro e tríceps', 'Costas e bíceps', 'Pernas e abdômen'] },
  { nome: 'Corpo todo', dias: ['Corpo todo'] },
  { nome: 'Força e cardio', dias: ['Força', 'Cardio'] },
  { nome: 'Corrida', dias: ['Corrida leve', 'Tiros', 'Corrida longa'] },
];
export const TRAINING_WORDS = ['Descanso', 'Treino', 'Mobilidade', 'Esporte', ...new Set([...GUIDED_PRESETS, ...TRAINING_PRESETS].flatMap((p) => p.dias))];
