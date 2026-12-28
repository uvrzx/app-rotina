import { GripVertical, Minus, Plus } from 'lucide-react';
import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { label, type LabelKey } from '../core/labels';
import { BLOCKS } from '../core/state';
import { update, useStore } from '../core/store';
import { isLabelKey } from '../core/tasks';
import { act } from './overlay';
import { cx, EditableText, IconButton } from './kit';
import { useDragSort, withPreview } from './useDragSort';

const COLUMNS = 12;
const MIN_SPAN = 3;

export interface BlockDef {
  body: ReactNode;
  /** Controle à direita do título. */
  aside?: ReactNode;
  sub?: ReactNode;
  /** Só para títulos que não moram em uiLabels. */
  title?: { value: string; onSave: (value: string) => void };
}

const labelKey = (id: string): LabelKey => {
  const key = `card${id.charAt(0).toUpperCase()}${id.slice(1)}`;
  if (!isLabelKey(key)) throw new Error(`Bloco sem título: ${id}`);
  return key;
};

export function Labeled({ name }: { name: LabelKey }) {
  const state = useStore();
  return <EditableText value={label(state, name)} onSave={(value) => update((s) => { s.uiLabels[name] = value; })} />;
}

/** Área de blocos: no modo de edição dá para arrastar, redimensionar, remover e adicionar. */
export function Blocks({ ctx, blocks, editing }: { ctx: string; blocks: Record<string, BlockDef>; editing: boolean }) {
  const state = useStore();
  const root = useRef<HTMLDivElement>(null);
  const defaults = BLOCKS[ctx] ?? {};
  const layout = (state.blockLayout[ctx] ?? Object.keys(defaults)).filter((id) => blocks[id]);
  const span = (id: string) => state.blockSizes[ctx]?.[id] ?? defaults[id] ?? COLUMNS;
  const nameOf = (id: string) => blocks[id]?.title?.value ?? label(state, labelKey(id));

  const move = (id: string, before: string | null) => update((s) => {
    const rest = layout.filter((x) => x !== id);
    s.blockLayout[ctx] = rest.toSpliced(before === null ? rest.length : rest.indexOf(before), 0, id);
  });
  const resize = (id: string, columns: number) => {
    const next = Math.min(COLUMNS, Math.max(MIN_SPAN, columns));
    if (next !== span(id)) update((s) => { (s.blockSizes[ctx] ??= {})[id] = next; });
  };
  const preview = useDragSort({ root, layout: 'grid', enabled: editing, onDrop: ({ id, before }) => move(id, before) });
  const missing = Object.keys(blocks).filter((id) => !layout.includes(id));

  const onHandleKey = (event: KeyboardEvent, id: string) => {
    const index = layout.indexOf(id);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') move(id, layout[Math.max(0, index - 1)] ?? null);
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') move(id, layout[index + 2] ?? null);
    else return;
    event.preventDefault();
  };
  const onResizeStart = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    const handle = event.currentTarget;
    const grid = root.current?.getBoundingClientRect();
    const card = handle.closest('.block')?.getBoundingClientRect();
    if (!grid || !card) return;
    event.stopPropagation();
    handle.setPointerCapture(event.pointerId);
    handle.onpointermove = (e) => resize(id, Math.round((e.clientX - card.left) / (grid.width / COLUMNS)));
    handle.onpointerup = handle.onpointercancel = () => { handle.onpointermove = null; };
  };

  return (
    <>
      <div className={cx('blocks', editing && 'is-editing')} ref={root} data-drop={ctx}>
        {withPreview(layout, preview, (id) => id).map((id) => {
          const def = blocks[id];
          if (!def) return null;
          const title = def.title ?? { value: label(state, labelKey(id)), onSave: (value: string) => update((s) => { s.uiLabels[labelKey(id)] = value; }) };
          return (
            <section key={id} className={cx('card block', preview?.id === id && 'is-placeholder')} style={{ '--span': span(id) }} data-drag={id} data-block={id}>
              <header className="card-head">
                {editing && (
                  <button type="button" className="icon-btn block-grip" data-drag-handle aria-label={`Mover ${title.value} (setas do teclado)`} onKeyDown={(e) => onHandleKey(e, id)}>
                    <GripVertical size={16} />
                  </button>
                )}
                <div>
                  <h2><EditableText {...title} /></h2>
                  {def.sub && <p className="sub">{def.sub}</p>}
                </div>
                {!editing && def.aside}
              </header>
              <div className="card-body" inert={editing}>{def.body}</div>
              {editing && (
                <>
                  <IconButton
                    label={`Remover ${title.value}`} className="block-remove"
                    onClick={() => act(`“${title.value}” saiu da página`, (s) => { s.blockLayout[ctx] = layout.filter((x) => x !== id); })}
                  ><Minus size={14} strokeWidth={3} /></IconButton>
                  <button
                    type="button" className="block-resize" aria-label={`Largura de ${title.value}: ${span(id)} de ${COLUMNS} colunas`}
                    onPointerDown={(e) => onResizeStart(e, id)}
                    onKeyDown={(e) => { if (e.key === 'ArrowLeft') resize(id, span(id) - 1); if (e.key === 'ArrowRight') resize(id, span(id) + 1); }}
                  />
                </>
              )}
            </section>
          );
        })}
      </div>
      {editing && (
        <div className="block-gallery">
          {missing.length === 0 && <p>Todos os blocos desta página já estão em uso.</p>}
          {missing.map((id) => (
            <button key={id} type="button" onClick={() => update((s) => { s.blockLayout[ctx] = [...layout, id]; })}>
              <Plus size={16} />{nameOf(id)}
            </button>
          ))}
        </div>
      )}
      {!editing && layout.length === 0 && <p className="empty">Esta página está vazia. Use “Personalizar” para adicionar blocos.</p>}
    </>
  );
}
