import { useEffect } from 'react';
import { go, useNow, useRoute } from './core/hooks';
import { runReminders } from './shell/reminders';
import { getState, undo, useStore } from './core/store';
import { FinancePage } from './features/financas/FinancePage';
import { FitnessPage } from './features/fitness/FitnessPage';
import { TodayPage } from './features/hoje/TodayPage';
import { GamesPage } from './features/jogos/GamesPage';
import { refreshGames } from './features/jogos/games';
import { PersonalPage } from './features/pessoal/PersonalPage';
import { RoutinePage } from './features/rotina/RoutinePage';
import { CustomPage } from './features/tarefas/CustomPage';
import { SharedPage } from './features/tarefas/SharedPage';
import { WorkPage } from './features/tarefas/WorkPage';
import { navEntries } from './shell/nav';
import { Overlays } from './shell/Overlays';
import { Panel, Rail, TopBar, usePanel } from './shell/Shell';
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
  const [panelOpen, setPanelOpen] = usePanel();

  useEffect(() => { void runReminders(getState(), now); }, [now]);
  useEffect(() => { void refreshGames(); }, [now]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const area = /^[1-9]$/.test(key) ? navEntries(getState()).filter((n) => n.visible)[Number(key) - 1] : undefined;
      if (key === 'k') open({ type: 'palette' });
      else if (key === 'b') setPanelOpen(!panelOpen);
      else if (key === ',') open({ type: 'settings' });
      else if (key === 'z' && !isTyping(event.target)) { if (undo()) toast('Última alteração desfeita'); }
      else if (area) go(area.id);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panelOpen, setPanelOpen]);

  const custom = state.customTabs[area];
  const Builtin = area in PAGES ? PAGES[area as keyof typeof PAGES] : TodayPage;

  return (
    <div className="shell" data-panel={panelOpen}>
      <Rail area={custom || area in PAGES ? area : 'hoje'} />
      <TopBar panelOpen={panelOpen} onTogglePanel={() => setPanelOpen(!panelOpen)} />
      <Panel area={area} sub={sub} />
      <main className="content" data-scroll key={area}>
        {custom ? <CustomPage tab={custom} sub={sub} /> : <Builtin sub={sub} />}
      </main>
      <Overlays />
      <Toasts />
    </div>
  );
}
