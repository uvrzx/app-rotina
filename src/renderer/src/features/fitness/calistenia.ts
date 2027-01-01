import type { SetKind } from '../../core/types';
import type { FigureId } from '../treino/figures';
import type { Exercise } from './exercises';

/** Exercícios do app de calistenia da pessoa, com as instruções que ela usa durante a série. */
type Extra = Partial<Pick<Exercise, 'proximo' | 'troca' | 'tipo'>> & { lados?: true };
function move(
  nome: string, figura: FigureId, [primary, secondary]: [string[], string[]], [tipo, series, min, max, descanso]: [SetKind, number, number, number, number],
  dica: string, detalhe = '', { lados, ...extra }: Extra = {},
): Exercise {
  const range = `${min === max ? min : `${min} a ${max}`}${tipo === 'reps' ? '' : ' s'}`;
  return {
    nome, tipo: 'forca', primary, secondary, figura, dica, ...(detalhe && { detalhe }), efeito: [dica, detalhe].filter(Boolean).join(' '),
    dose: `${series} x ${range}${lados ? ' cada lado' : ''}${descanso ? `, descanso ${descanso}s` : ''}`, padrao: { tipo, series, min, max, descanso, lados: lados ?? false }, ...extra,
  };
}
const PULL: [string[], string[]] = [['Costas'], ['Bíceps', 'Antebraço']];
const CORE: [string[], string[]] = [['Abdômen'], ['Tríceps']];
const OVERHEAD: [string[], string[]] = [['Ombros'], ['Tríceps']];
const NONE: [string[], string[]] = [[], []];
const stretch = (nome: string, figura: FigureId, seconds: number, dica: string, lados?: true) => move(nome, figura, NONE, ['tempo', 1, seconds, seconds, 0], dica, '', { tipo: 'mobilidade', ...(lados && { lados }) });

export const CALISTHENICS: Exercise[] = [
  move('Barra explosiva', 'explo', PULL, ['reps', 4, 2, 3, 150], 'Puxa o mais rápido que der, até a barra chegar no peito alto.', 'Só conta a rep que chega no peito alto. Perdeu velocidade, acabou a série.', { tipo: 'explosao', proximo: 'Levar a barra até o peito baixo' }),
  move('Transição do Muscle-Up', 'trans', [['Tríceps'], ['Costas', 'Peito']], ['reps', 3, 3, 3, 120], 'Na barra baixa, empurra com os pés e passa o peito por cima da barra.', 'Cotovelos giram para trás e para cima. Usa só a ajuda do pé que precisar.', { troca: 'Barra negativa', proximo: 'Negativa lenta de Muscle-Up' }),
  move('Barra negativa', 'neg', PULL, ['reps', 3, 3, 3, 120], 'Começa com o queixo acima da barra e desce em 5 segundos.', 'Sobe com um pulo ou apoio. Mantém o controle até o braço esticar.', { troca: 'Transição do Muscle-Up' }),
  move('Barra com folga', 'pullup', PULL, ['reps', 3, 4, 4, 120], 'Barra fixa normal, limpa, parando longe do limite.', 'É só volume leve. Não busca recorde.'),
  move('Dips', 'dips', [['Tríceps'], ['Peito', 'Ombros']], ['reps', 3, 5, 6, 120], 'Desce até o cotovelo dobrar 90° e sobe até travar o braço.', 'Ombros longe das orelhas. Sem meia repetição.', { proximo: 'Séries de 8 completos' }),
  move('Pike com pés elevados', 'pike', OVERHEAD, ['reps', 3, 6, 8, 120], 'Quadril alto. A cabeça desce à frente das mãos, formando um triângulo.', 'Se sair menos de 6, faz a última série com os pés no chão.', { troca: 'Pike no solo', proximo: 'Pike com déficit' }),
  move('Pike no solo', 'pikes', OVERHEAD, ['reps', 3, 10, 14, 120], 'Quadril alto e cabeça descendo à frente das mãos.', 'Empurra o chão até esticar os braços.', { troca: 'Pike com pés elevados', proximo: 'Pike com pés elevados' }),
  move('Remada na barra baixa', 'row', PULL, ['reps', 3, 7, 10, 90], 'Corpo reto como prancha. O peito encosta na barra.', 'Se parou de encostar, a série acabou.', { troca: 'Remada nas paralelas', proximo: 'Pausa de 2 s com o peito na barra' }),
  move('Remada nas paralelas', 'row', PULL, ['reps', 3, 7, 10, 90], 'Corpo embaixo das paralelas, segurando uma em cada mão.', 'Puxa até o peito ficar na altura das mãos.', { troca: 'Remada na barra baixa' }),
  move('Face pull na barra baixa', 'face', [['Ombros'], ['Trapézio']], ['reps', 2, 12, 15, 60], 'Inclina para trás e puxa a barra até a testa, cotovelos altos.', 'Movimento leve e controlado. É cuidado com o ombro, não força máxima.', { proximo: 'Corpo mais inclinado' }),
  move('Flexão pseudo-planche', 'pppu', [['Peito'], ['Ombros', 'Tríceps']], ['reps', 3, 6, 8, 120], 'Mãos na linha do quadril e ombros à frente delas.', 'Mantém a inclinação na subida e na descida.', { proximo: 'Mais inclinação' }),
  move('Planche Lean', 'lean', [['Ombros'], ['Abdômen', 'Peito']], ['isometria', 2, 20, 25, 90], 'Braços travados e ombros à frente das mãos.', 'Dedos um pouco para fora. Empurra o chão com as costas largas.', { proximo: 'Mais inclinação' }),
  move('Handstand na parede', 'hs', [['Ombros'], ['Abdômen', 'Tríceps']], ['isometria', 4, 20, 30, 90], 'Barriga para a parede. Empurra o chão e aperta glúteo e abdômen.', 'Corpo em linha reta. Sai andando com as mãos, sem cair.', { proximo: 'Tirar os pés da parede' }),
  move('Tuck L-sit', 'lsit', CORE, ['isometria', 3, 20, 30, 60], 'Empurra as paralelas para baixo e segura os joelhos altos.', 'Braços travados, ombros longe das orelhas.', { proximo: 'L-sit com 1 perna' }),
  move('L-sit com 1 perna', 'lsit1', CORE, ['isometria', 4, 5, 10, 75], 'Um joelho encolhido, a outra perna esticada à frente.', 'Braços travados. Se a perna cair, para.', { lados: true, troca: 'Tuck L-sit', proximo: '1 perna por 15 s' }),
  move('Tuck L-sit no chão', 'lchao', CORE, ['isometria', 4, 5, 10, 30], 'Mãos no chão ao lado do quadril. Empurra e tira o corpo do chão.', 'Se os pés não saírem, deixa os calcanhares apoiados e empurra.', { proximo: 'Tuck L-sit' }),
  move('Hollow', 'hollow', [['Abdômen'], []], ['isometria', 2, 30, 45, 60], 'Lombar colada no chão, braços e pernas esticados.', 'Se a lombar descolar, sobe um pouco os pés.', { proximo: 'Hollow com balanço' }),
  move('Compressão sentado', 'comp', [['Abdômen'], ['Quadríceps']], ['reps', 2, 10, 12, 45], 'Mãos no chão ao lado das coxas. Sobe as pernas esticadas.', 'Pausa de 1 s em cima, sem jogar o tronco para trás.', { proximo: 'Mãos mais à frente' }),
  move('Tuck Ups na barra', 'tuckup', [['Abdômen'], ['Costas']], ['reps', 3, 6, 8, 120], 'Braços travados. Empurra a barra para baixo e leva os joelhos até ela.', 'Sem balanço. O tronco inclina para trás enquanto sobe.', { proximo: 'Ficar invertido, encolhido' }),
  move('Elevação de pernas na barra', 'leg', [['Abdômen'], ['Antebraço']], ['reps', 3, 8, 12, 75], 'Pendurado, sobe as pernas sem balançar.', 'Se esticado não sair limpo, dobra os joelhos.', { proximo: 'Pés até a barra' }),
  move('Flexão escapular', 'scap', NONE, ['reps', 1, 12, 12, 20], 'Em prancha, braços travados. Só as escápulas se mexem.', '', { tipo: 'mobilidade' }),
  move('Barra escapular', 'hang', NONE, ['reps', 1, 8, 10, 45], 'Braços travados. Sobe e desce só com os ombros.', '', { tipo: 'mobilidade' }),
  stretch('Pendurado ativo', 'hang', 30, 'Pendurado, puxa os ombros para longe das orelhas.'),
  stretch('Mobilidade de punhos', 'wrist', 50, 'Mãos no chão. Leva o peso para a frente e para trás.'),
  stretch('Círculos de ombro', 'arms', 40, 'Círculos grandes com os braços, para os dois lados.'),
  stretch('Rotação torácica', 'thor', 40, 'De quatro, abre um braço para o teto. Troca de lado na metade.'),
  stretch('Gato-vaca', 'cat', 40, '8 a 10 ciclos lentos, soltando o ar ao arredondar.'),
  stretch('Abertura de tórax deitado', 'book', 40, 'Deitado de lado, abre o braço e segura 2 s. 6 a 8 reps.', true),
  stretch('Flexor do quadril', 'hip', 35, 'Glúteo contraído, sem arquear a lombar.', true),
  stretch('Peitoral no batente', 'chest', 30, 'Antebraço no batente da porta, gira o peito para fora.', true),
  stretch('Anjo na parede', 'angel', 40, 'Costas na parede. 8 a 10 reps lentas, de W até Y.'),
  stretch('Posição da criança', 'child', 40, '5 a 6 respirações fundas.'),
];

/** Caminhos de habilidade: cada etapa prepara a seguinte. */
export const PATHS: { id: string; nome: string; etapas: [nome: string, alvo: string, figura: FigureId][] }[] = [
  { id: 'mu', nome: 'Muscle-Up', etapas: [
    ['Barra no peito alto', '4 séries de 3', 'explo'], ['Barra no peito baixo', '4 séries de 3', 'explo'], ['Transição na barra baixa', '3 séries de 3, pouca ajuda', 'trans'],
    ['Negativa de Muscle-Up', 'Descida lenta e controlada', 'mu'], ['Muscle-Up na barra baixa', 'Com pouca ajuda dos pés', 'trans'], ['Muscle-Up', 'Completo, na barra alta', 'mu'],
  ] },
  { id: 'hs', nome: 'Handstand', etapas: [
    ['Linha na parede', '3 séries de 30 s alinhado', 'hs'], ['Primeiros instantes sem parede', '1 a 2 s', 'hsoff'], ['Handstand livre curto', '3 a 5 s', 'hsfree'], ['Handstand livre', '5 a 10 s', 'hsfree'],
  ] },
  { id: 'ls', nome: 'L-sit', etapas: [
    ['Tuck L-sit', '3 séries de 30 s', 'lsit'], ['1 perna esticada', '3 séries de 10 s por lado', 'lsit1'], ['1 perna, mais tempo', '3 séries de 15 s por lado', 'lsit1'], ['L-sit completo', '5 a 10 s', 'lfull'],
  ] },
  { id: 'bd', nome: 'Barra e dips', etapas: [
    ['Barra 3x6', 'Limpas, sem falhar', 'pullup'], ['Dips 3x6', 'Completos', 'dips'], ['Barra 3x8', 'Limpas', 'pullup'], ['Dips 3x8', 'Completos', 'dips'], ['Barra 3x10', 'Limpas', 'pullup'], ['Dips 3x10', 'Completos', 'dips'],
  ] },
];
