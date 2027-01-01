import {
  Briefcase, CalendarDays, ChartNoAxesColumnIncreasing, CircleCheckBig, Dumbbell, Folder, Heart, House, Layers, Trophy, Wallet, type LucideIcon,
} from 'lucide-react';
import { todayISO } from '../core/dates';
import { label } from '../core/labels';
import { allEntries, countOpen, dueEntries, itemLists, navLabel } from '../core/tasks';
import type { Overlay } from '../ui/overlay';
import { PERSONAL_SECTIONS, type AreaId, type State } from '../core/types';
import { gamesOn, getGames } from '../features/jogos/games';

export const AREA_ICONS: Record<AreaId, LucideIcon> = {
  hoje: House, rotina: CalendarDays, trabalho: Briefcase, pessoal: Heart,
  financas: Wallet, fitness: Dumbbell, jogos: Trophy, quadro: Layers,
};

export interface NavItem { id: string; label: string; icon: LucideIcon; visible: boolean; custom: boolean }

export function navEntries(state: State): NavItem[] {
  return [
    ...state.navConfig.map((n) => ({ ...n, icon: AREA_ICONS[n.id], custom: false })),
    ...Object.values(state.customTabs).map((t) => ({ ...t, icon: Folder, visible: true, custom: true })),
  ].sort((a, b) => a.order - b.order);
}

/** Só o que pede atenção agora; contagens completas ficam no painel. */
export function attention(state: State, id: string): number {
  if (id === 'hoje') return dueEntries(state).length;
  if (id === 'jogos') return gamesOn(getGames(state), todayISO()).length;
  const entries = id === 'financas' ? dueEntries(state) : allEntries(state).filter((e) => e.tier === 'urgente');
  return entries.filter((e) => e.route.startsWith(`${id}/`)).length;
}

export interface SubItem { route: string; label: string; count?: number; icon?: LucideIcon }

/** Subpáginas de cada área, mostradas como pílulas no topo. Hoje e Rotina formam um grupo só: o dia. */
export function subItems(state: State, area: string): SubItem[] {
  const tab = state.customTabs[area];
  if (tab) return tab.lists.map((l) => ({ route: `${area}/${l.id}`, label: l.nome, count: countOpen(l.tasks) }));
  switch (area) {
    case 'hoje':
    case 'rotina':
      return [
        { route: 'hoje', label: navLabel(state, 'hoje'), icon: House },
        { route: 'rotina/agenda', label: 'Agenda', icon: CalendarDays },
        { route: 'rotina/habitos', label: label(state, 'cardHabitos'), icon: CircleCheckBig },
        { route: 'rotina/progresso', label: 'Progresso', icon: ChartNoAxesColumnIncreasing },
      ];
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
      return [{ route: 'jogos/todos', label: 'Times' }, ...state.times.map((t) => ({ route: `jogos/${t.id}`, label: t.apelido }))];
    default:
      return [];
  }
}

/** A criação que faz mais sentido em cada área: é o botão dourado do topo. */
export function primaryAction(state: State, area: string, sub: string): { label: string; overlay: Overlay } {
  const tab = state.customTabs[area];
  const list = tab?.lists.find((l) => l.id === sub) ?? tab?.lists[0];
  if (list) return { label: 'Nova tarefa', overlay: { type: 'newTask', at: { kind: 'custom', tab: area, list: list.id } } };
  const board = state.workBoards.find((b) => b.id === sub) ?? state.workBoards[0];
  if (area === 'trabalho' && board) return { label: 'Nova tarefa', overlay: { type: 'newTask', at: { kind: 'work', board: board.id } } };
  if (area === 'financas') return { label: 'Nova transação', overlay: { type: 'transaction', id: null } };
  if (area === 'fitness') return sub === 'medidas' ? { label: 'Registrar medidas', overlay: { type: 'measures' } } : { label: 'Registrar treino', overlay: { type: 'workout' } };
  if (area === 'jogos') return { label: 'Adicionar time', overlay: { type: 'teams' } };
  if (area === 'pessoal' || area === 'quadro') return { label: 'Criar', overlay: { type: 'palette' } };
  return { label: 'Novo bloco', overlay: { type: 'routineBlock', id: null, day: new Date().getDay() } };
}
