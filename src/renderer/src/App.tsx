import { useEffect } from 'react';
import { go, useNow, useRoute } from './core/hooks';
import { getState, undo, useStore } from './core/store';
import { FinancePage } from './features/financas/FinancePage';
import { FitnessPage } from './features/fitness/FitnessPage';
import { clearFocus, completeTarget, describe, onFocusEnd, useFocus } from './features/foco/focus';
import { TodayPage } from './features/hoje/TodayPage';
import { GamesPage } from './features/jogos/GamesPage';
import { refreshGames } from './features/jogos/games';
import { PlayerPage } from './features/treino/PlayerPage';
import { PersonalPage } from './features/pessoal/PersonalPage';
import { RoutinePage } from './features/rotina/RoutinePage';
import { CustomPage } from './features/tarefas/CustomPage';
import { SharedPage } from './features/tarefas/SharedPage';
import { WorkPage } from './features/tarefas/WorkPage';
import { navEntries } from './shell/nav';
import { notify, runReminders } from './shell/reminders';
import { Overlays } from './shell/Overlays';
import { Header, Rail } from './shell/Shell';
import { Toasts } from './shell/Toasts';
import { open, toast } from './ui/overlay';

const PAGES = {
  hoje: TodayPage, rotina: RoutinePage, trabalho: WorkPage, pessoal: PersonalPage,
  financas: FinancePage, fitness: FitnessPage, jogos: GamesPage, quadro: SharedPage,
};

const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && target.matches('input, textarea, select');

export function App() {
  const state = useStore();
  const { area, sub } = useRoute();
  const now = useNow();
  const focus = useFocus();

  useEffect(() => { void runReminders(getState(), now); }, [now]);
  useEffect(() => { void refreshGames(state.times); }, [now, state.times]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const area = /^[1-9]$/.test(key) ? navEntries(getState()).filter((n) => n.visible)[Number(key) - 1] : undefined;
      if (key === 'k') open({ type: 'palette' });
      else if (key === ',') open({ type: 'settings' });
      else if (key === 'z' && !isTyping(event.target)) { if (undo()) toast('Última alteração desfeita'); }
      else if (area) go(area.id);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    onFocusEnd((target) => {
      const name = describe(getState(), target)?.name;
      if (!name) return;
      void notify({ title: 'Foco concluído', body: name });
      toast(`Foco em “${name}” terminou`, { action: { label: 'Concluir', run: () => completeTarget(target) } });
    });
  }, []);
  // O alvo foi concluído ou excluído por outra tela: não sobra o que cronometrar.
  useEffect(() => { if (focus && !describe(state, focus.target)) clearFocus(); }, [focus, state]);

  // O treino ocupa a tela toda, mas os lembretes e as janelas continuam.
  if (area === 'treinar') return <><PlayerPage sub={sub} /><Overlays /><Toasts /></>;

  const custom = state.customTabs[area];
  const Builtin = area in PAGES ? PAGES[area as keyof typeof PAGES] : TodayPage;

  const known = custom || area in PAGES ? area : 'hoje';
  // Cada página começa do topo e com a sua entrada; o foco é a mesma tela Hoje.
  const hash = area === 'rotina' || area === 'jogos' ? `${area}/${sub}` : area;

  return (
    <div className="shell" data-area={known}>
      <Header area={known} sub={sub} />
      <Rail area={known} />
      <main className="content" data-scroll data-focus={sub === 'foco' || undefined} key={hash}>
        {custom ? <CustomPage tab={custom} sub={sub} /> : <Builtin sub={sub} />}
      </main>
      <Overlays />
      <Toasts />
    </div>
  );
}
