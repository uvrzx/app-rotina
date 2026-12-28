import { LayoutGrid } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { update, useStore } from '../core/store';
import { navLabel } from '../core/tasks';
import { Button, EditableText } from './kit';

export function renameArea(id: string, value: string): void {
  update((s) => {
    const entry = s.navConfig.find((n) => n.id === id) ?? s.customTabs[id];
    if (entry) entry.label = value;
  });
}

/** Moldura das páginas. Com `children` em função, oferece o modo "Personalizar" dos blocos. */
export function Page({ area, title, sub, actions, children }: {
  area: string; title?: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode | ((editing: boolean) => ReactNode);
}) {
  const state = useStore();
  const [editing, setEditing] = useState(false);
  const customizable = typeof children === 'function';
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setEditing(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing]);
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{title ?? <EditableText value={navLabel(state, area)} onSave={(value) => renameArea(area, value)} />}</h1>
          {sub && <p className="sub">{sub}</p>}
        </div>
        <div className="page-actions">
          {customizable && (
            <Button variant={editing ? 'primary' : 'ghost'} onClick={() => setEditing(!editing)} aria-pressed={editing}>
              <LayoutGrid size={15} />{editing ? 'Concluir' : 'Personalizar'}
            </Button>
          )}
          {!editing && actions}
        </div>
      </header>
      {customizable ? children(editing) : children}
    </div>
  );
}
