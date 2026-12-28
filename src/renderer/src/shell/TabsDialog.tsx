import { Eye, EyeOff, GripVertical, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { go } from '../core/hooks';
import { insertBefore } from '../core/order';
import { newId } from '../core/state';
import { update, useStore } from '../core/store';
import { cx, Dialog, EditableText, IconButton, InlineAdd } from '../ui/kit';
import { act } from '../ui/overlay';
import { renameArea } from '../ui/Page';
import { useDragSort, withPreview } from '../ui/useDragSort';
import { navEntries } from './nav';

export function TabsDialog() {
  const entries = navEntries(useStore());
  const root = useRef<HTMLDivElement>(null);
  const move = (id: string, before: string | null) => update((s) => {
    insertBefore(navEntries(s), id, before, (n) => n.id).forEach((n, order) => {
      const entry = s.navConfig.find((x) => x.id === n.id) ?? s.customTabs[n.id];
      if (entry) entry.order = order;
    });
  });
  const preview = useDragSort({ root, layout: 'list', onDrop: ({ id, before }) => move(id, before) });
  return (
    <Dialog title="Suas abas">
      <p className="sub">Arraste para mudar a ordem. As abas criadas por você têm quadro, lista, calendário, Gantt e tabela.</p>
      <div ref={root} data-drop="abas" className="tab-list">
        {withPreview(entries, preview, (n) => n.id).map((n) => (
          <div key={n.id} data-drag={n.id} className={cx('tab-row', !n.visible && 'is-hidden', preview?.id === n.id && 'is-placeholder')}>
            <button
              type="button" className="icon-btn block-grip" data-drag-handle aria-label={`Mover ${n.label} (setas para cima e para baixo)`}
              onKeyDown={(e) => {
                const index = entries.findIndex((x) => x.id === n.id);
                if (e.key === 'ArrowUp') move(n.id, entries[Math.max(0, index - 1)]?.id ?? null);
                else if (e.key === 'ArrowDown') move(n.id, entries[index + 2]?.id ?? null);
                else return;
                e.preventDefault();
              }}
            ><GripVertical size={15} /></button>
            <n.icon size={16} />
            <EditableText value={n.label} onSave={(value) => renameArea(n.id, value)} />
            <span className="spacer" />
            {n.custom
              ? <IconButton label={`Excluir ${n.label}`} onClick={() => { act(`Aba “${n.label}” excluída`, (s) => { delete s.customTabs[n.id]; }); if (location.hash.startsWith(`#${n.id}`)) go('hoje'); }}><Trash2 size={15} /></IconButton>
              : <IconButton label={n.visible ? `Esconder ${n.label}` : `Mostrar ${n.label}`} onClick={() => update((s) => { const e = s.navConfig.find((x) => x.id === n.id); if (e) e.visible = !e.visible; })}>{n.visible ? <Eye size={15} /> : <EyeOff size={15} />}</IconButton>}
          </div>
        ))}
      </div>
      <InlineAdd label="Nova aba" placeholder="Nome da aba" onAdd={(label) => {
        const id = newId();
        update((s) => { s.customTabs[id] = { id, label, order: entries.length, lists: [{ id: newId(), nome: 'Lista 1', tasks: [] }] }; });
      }} />
    </Dialog>
  );
}
