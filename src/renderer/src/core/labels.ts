import type { Hue, State, Status, Tag, Tier } from './types';

/** Textos padrão que o usuário pode renomear (salvos em state.uiLabels só quando mudam). */
export const DEFAULT_LABELS = {
  cardAgora: 'Agora',
  cardAtalhos: 'Atalhos',
  cardProgresso: 'Últimos 7 dias',
  cardJogosHoje: 'Jogos de Hoje',
  cardPrazosHoje: 'Prazos de Hoje',
  cardTimeline: 'A seguir',
  cardHabitosRapidos: 'Hábitos Rápidos',
  cardGradeSemanal: 'Semana',
  cardHabitos: 'Hábitos',
  cardLimpeza: 'Limpeza da Casa',
  cardLixo: 'Troca de Lixo',
  cardGatos: 'Cuidados com os Gatos',
  cardSaldoTotal: 'Saldo Total',
  cardReceitasMes: 'Receitas do Mês',
  cardDespesasMes: 'Despesas do Mês',
  cardEconomiaMes: 'Economia do Mês',
  cardGastosCategoria: 'Gastos por Categoria',
  cardEvolucaoSaldo: 'Evolução do Saldo',
  cardHistoricoTransacoes: 'Histórico de Transações',
  cardContasPagar: 'Contas a Pagar',
  cardOrcamento: 'Orçamento por Categoria',
  cardTreinoHoje: 'Treino de hoje',
  cardMeusTreinos: 'Meus treinos',
  cardCaminhos: 'Caminhos',
  cardAvatarCorpo: 'Avatar do Corpo',
  cardVolumeSemanal: 'Volume Semanal',
  cardPlanoSemana: 'Plano da Semana',
  cardProgressoCarga: 'Progresso de carga',
  cardHistoricoTreino: 'Histórico',
  cardBibliotecaExercicios: 'Biblioteca de Exercícios',
  cardEvolucaoPeso: 'Evolução do peso',
  cardHistoricoMedidas: 'Histórico',
  colNome: 'Nome', colStatus: 'Status', colPrazo: 'Prazo', colTier: 'Tier', colCompartilhada: 'Compartilhada',
  statusAFazer: 'A Fazer', statusEmAndamento: 'Em Andamento', statusConcluido: 'Concluído',
} as const;
export type LabelKey = keyof typeof DEFAULT_LABELS;
export const isLabelKey = (key: string): key is LabelKey => key in DEFAULT_LABELS;

export const label = (state: State, key: LabelKey): string => state.uiLabels[key] ?? DEFAULT_LABELS[key];

export const STATUSES: { id: Status; key: LabelKey }[] = [
  { id: 'a_fazer', key: 'statusAFazer' },
  { id: 'em_andamento', key: 'statusEmAndamento' },
  { id: 'concluido', key: 'statusConcluido' },
];
export const TIER_NAMES = { normal: 'Normal', alta: 'Alta', urgente: 'Urgente' } as const;
export const TIER_HUES: Record<Tier, Hue> = { normal: 'blue', alta: 'gold', urgente: 'rose' };
export const MARK_NAMES = { none: 'em aberto', done: 'feito', skip: 'pulado' } as const;
export const TAG_NAMES = {
  trabalho: 'Trabalho', treino: 'Treino', volei: 'Vôlei', futsal: 'Futsal',
  estudo: 'Estudo', almoco: 'Almoço', livre: 'Livre', sono: 'Sono',
} as const;

export const CATEGORIES = { gold: 'Trabalho', blue: 'Estudo', violet: 'Movimento', rose: 'Bem-estar' } as const satisfies Partial<Record<Hue, string>>;
const TAG_HUES: Record<Tag, Hue> = {
  trabalho: 'gold', estudo: 'blue', treino: 'violet', volei: 'violet', futsal: 'violet', almoco: 'rose', sono: 'rose', livre: 'plain',
};
/** Tempo livre não conta como categoria; bloco sem tipo é bem-estar. */
export const hueOf = (tag: Tag | null): Hue => (tag ? TAG_HUES[tag] : 'rose');

/** Texto sem acentos nem maiúsculas, para buscas. */
export const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
