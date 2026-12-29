import { LayoutGrid } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { update, useStore } from '../core/store';
import { navLabel } from '../core/tasks';
import { Art, type ArtHue } from './art';
import { Button, EditableText } from './kit';

export function renameArea(id: string, value: string): void {
  update((s) => {
    const entry = s.navConfig.find((n) => n.id === id) ?? s.customTabs[id];
    if (entry) entry.label = value;
  });
}

/** Moldura das páginas: capa com a arte da área e, com `children` em função, o modo "Personalizar" dos blocos. */
export function Page({ area, art, title, eyebrow, hand, sub, meter, tools, tall, aside, children }: {
  area: string; art: ArtHue; title?: ReactNode; eyebrow?: ReactNode; sub?: ReactNode;
  /** Segunda linha do título, em letra cursiva. */
  hand?: ReactNode;
  /** Vai logo abaixo da capa. */
  meter?: ReactNode;
  tools?: ReactNode;
  /** Capa grande, das páginas do dia. */
  tall?: boolean;
  aside?: ReactNode;
  children: ReactNode | ((editing: boolean) => ReactNode);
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
  const customize = customizable && (
    <Button className="customize" variant={editing ? 'primary' : 'quiet'} onClick={() => setEditing(!editing)} aria-pressed={editing}>
      <LayoutGrid size={16} />{editing ? 'Concluir' : 'Personalizar'}
    </Button>
  );
  return (
    <div className="page" data-aside={!!aside || undefined}>
      <div className="page-main">
        <header className="hero" data-tall={tall || undefined}>
          <Art hue={art} />
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h1>{title ?? <EditableText value={navLabel(state, area)} onSave={(value) => renameArea(area, value)} />}{hand && <span className="hand">{hand}</span>}</h1>
            {sub && <p className="sub">{sub}</p>}
          </div>
          {!tall && customize}
        </header>
        {meter}
        {(tools ?? (tall && customize)) && <div className="page-tools">{tools}{tall && customize}</div>}
        {customizable ? children(editing) : children}
      </div>
      {aside}
    </div>
  );
}
