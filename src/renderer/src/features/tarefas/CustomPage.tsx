import type { CustomTab } from '../../core/types';
import { Page } from '../../ui/Page';
import { TaskSpace } from './TaskSpace';

export function CustomPage({ tab, sub }: { tab: CustomTab; sub: string }) {
  const list = tab.lists.find((l) => l.id === sub) ?? tab.lists[0];
  if (!list) return null;
  return (
    <Page area={tab.id} art="gold" sub={tab.lists.length > 1 ? list.nome : undefined}>
      <TaskSpace key={list.id} place={{ kind: 'custom', tab: tab.id, list: list.id }} tasks={list.tasks} />
    </Page>
  );
}
