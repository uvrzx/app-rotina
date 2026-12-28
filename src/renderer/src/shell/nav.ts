import {
  Briefcase, CalendarDays, Dumbbell, Folder, Heart, House, Layers, Trophy, Wallet, type LucideIcon,
} from 'lucide-react';
import { todayISO } from '../core/dates';
import { allEntries, countOpen, effectiveTier, isOpen, itemLists } from '../core/tasks';
import { PERSONAL_SECTIONS, type AreaId, type State } from '../core/types';
import { gamesOn, getGames, TEAM_IDS, TEAMS } from '../features/jogos/games';

const ICONS: Record<AreaId, LucideIcon> = {
  hoje: House, rotina: CalendarDays, trabalho: Briefcase, pessoal: Heart,
  financas: Wallet, fitness: Dumbbell, jogos: Trophy, quadro: Layers,
};

export interface NavItem { id: string; label: string; icon: LucideIcon; visible: boolean; custom: boolean }

export function navEntries(state: State): NavItem[] {
  return [
    ...state.navConfig.map((n) => ({ ...n, icon: ICONS[n.id], custom: false })),
    ...Object.values(state.customTabs).map((t) => ({ ...t, icon: Folder, visible: true, custom: true })),
  ].sort((a, b) => a.order - b.order);
}

/** Itens abertos com prazo até hoje. */
export const dueEntries = (state: State, today = todayISO()) => allEntries(state).filter((e) => isOpen(e) && e.due !== null && e.due <= today);

/** Só o que pede atenção agora; contagens completas ficam no painel. */
export function attention(state: State, id: string): number {
  if (id === 'hoje') return dueEntries(state).length;
  if (id === 'trabalho') return state.workTasks.filter((t) => effectiveTier(t) === 'urgente').length;
  if (id === 'financas') return state.finance.contas.filter((c) => isOpen(c) && c.data !== null && c.data <= todayISO()).length;
  if (id === 'jogos') return gamesOn(getGames(), todayISO()).length;
  return 0;
}

export interface SubItem { route: string; label: string; count?: number }

/** Subpáginas de cada área, mostradas no painel lateral. */
export function subItems(state: State, area: string): SubItem[] {
  const tab = state.customTabs[area];
  if (tab) return tab.lists.map((l) => ({ route: `${area}/${l.id}`, label: l.nome, count: countOpen(l.tasks) }));
  switch (area) {
    case 'trabalho':
      return state.workBoards.map((b) => ({ route: `trabalho/${b.id}`, label: b.nome, count: countOpen(state.workTasks.filter((t) => t.board === b.id)) }));
    case 'pessoal': {
      const lists = itemLists(state);
      const count = (route: string) => countOpen(lists.filter((l) => l.route === route).flatMap((l) => l.items));
      return [
        ...PERSONAL_SECTIONS.map((id) => ({ route: `pessoal/${id}`, label: state.pessoalLabels[id], count: count(`pessoal/${id}`) })),
        ...Object.values(state.personal.customLists).sort((a, b) => a.order - b.order)
          .map((l) => ({ route: `pessoal/custom.${l.id}`, label: l.label, count: countOpen(l.items) })),
      ];
    }
    case 'financas':
      return [
        { route: 'financas/geral', label: 'Visão geral' },
        { route: 'financas/contas', label: 'Contas a pagar', count: countOpen(state.finance.contas) },
        { route: 'financas/orcamento', label: 'Orçamento' },
      ];
    case 'fitness':
      return [{ route: 'fitness/treinos', label: 'Treinos' }, { route: 'fitness/medidas', label: 'Medidas' }];
    case 'jogos':
      return [{ route: 'jogos/todos', label: 'Todos os times' }, ...TEAM_IDS.map((id) => ({ route: `jogos/${id}`, label: TEAMS[id].nome }))];
    default:
      return [];
  }
}

