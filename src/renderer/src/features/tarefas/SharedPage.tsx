import { useStore } from '../../core/store';
import { allEntries, type Entry } from '../../core/tasks';
import { Empty } from '../../ui/kit';
import { changeStatus, openRef } from '../../ui/overlay';
import { Page } from '../../ui/Page';
import { startFocus } from '../foco/focus';
import { Board } from './views';

const keyOf = (entry: Entry) => JSON.stringify(entry.ref);

export function SharedPage() {
  const shared = new Map(allEntries(useStore()).filter((e) => e.shared).map((e) => [keyOf(e), e]));
  const cards = [...shared].map(([id, e]) => ({ id, title: e.title, start: null, due: e.due, status: e.status, tier: e.tier, shared: true, origin: e.origin }));
  return (
    <Page area="quadro" art="blue" sub="Tudo que você marcou como compartilhado, de qualquer área.">
      {cards.length === 0
        ? <Empty>Nada compartilhado ainda. Abra uma tarefa, conta ou item e ligue “Compartilhada” para ele aparecer aqui.</Empty>
        : <Board cards={cards} actions={{
            open: (id) => { const e = shared.get(id); if (e) openRef(e.ref); },
            focus: (id) => { const ref = shared.get(id)?.ref; if (ref && ref.kind !== 'item') startFocus({ kind: 'task', ref }); },
            move: (id, status) => { const e = shared.get(id); if (e) changeStatus(e.ref, status); },
          }} />}
    </Page>
  );
}
