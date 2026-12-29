import { useStore } from '../../core/store';
import { Page } from '../../ui/Page';
import { TaskSpace } from './TaskSpace';

export function WorkPage({ sub }: { sub: string }) {
  const { workBoards, workTasks } = useStore();
  const board = workBoards.find((b) => b.id === sub) ?? workBoards[0];
  if (!board) return null;
  return (
    <Page area="trabalho" art="gold" title={board.nome} sub="A prioridade sobe sozinha quando o prazo passa: alta com 1 dia, urgente com 3.">
      <TaskSpace key={board.id} place={{ kind: 'work', board: board.id }} tasks={workTasks.filter((t) => t.board === board.id)} />
    </Page>
  );
}
