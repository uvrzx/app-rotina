import { MoreHorizontal, Palette, Pencil, Plus, Search, Settings, SlidersHorizontal, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { go } from '../core/hooks';
import { insertBefore } from '../core/order';
import { newId } from '../core/state';
import { undo, update, useStore } from '../core/store';
import type { PersonalSection, State } from '../core/types';
import { FocusChip } from '../features/foco/FocusPanel';
import { TrainingChip } from '../features/treino/PlayerPage';
import { useGames } from '../features/jogos/games';
import { removeTeam } from '../features/jogos/TeamsDialog';
import { Logo } from '../ui/art';
import { Button, cx, IconButton, InlineAdd } from '../ui/kit';
import { act, open, toast } from '../ui/overlay';
import { useDragSort, withPreview } from '../ui/useDragSort';
import { attention, navEntries, primaryAction, subItems, type SubItem } from './nav';

const mod = navigator.userAgent.includes('Mac') ? '⌘' : 'Ctrl';

/** Mantém o item ativo à vista quando a barra rola (janela baixa ou celular). */
function useActiveInView(root: RefObject<HTMLElement | null>, active: string | undefined): void {
  useEffect(() => { root.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [root, active]);
}

export function Rail({ area }: { area: string }) {
  const state = useStore();
  const root = useRef<HTMLElement>(null);
  useActiveInView(root, area);
  useGames();
  return (
    <nav className="rail" aria-label="Áreas" ref={root}>
      <div className="rail-items">
        {navEntries(state).filter((n) => n.visible).map((n) => {
          const count = attention(state, n.id);
          return (
            <a key={n.id} href={`#${n.id}`} className="rail-item" aria-current={n.id === area ? 'page' : undefined}>
              <span className="rail-icon"><n.icon size={19} />{count > 0 && <b aria-label={`${count} pedindo atenção`}>{count > 99 ? '99+' : count}</b>}</span>
              <span className="rail-label">{n.label}</span>
            </a>
          );
        })}
        <button type="button" className="rail-item" onClick={() => open({ type: 'tabs' })}>
          <span className="rail-icon"><SlidersHorizontal size={18} /></span><span className="rail-label">Abas</span>
        </button>
      </div>
      <button type="button" className="rail-item" onClick={() => open({ type: 'settings' })}>
        <span className="rail-icon"><Settings size={19} /></span><span className="rail-label">Ajustes</span>
      </button>
    </nav>
  );
}

export function Header({ area, sub }: { area: string; sub: string }) {
  const create = primaryAction(useStore(), area, sub);
  return (
    <header className="topbar">
      <a className="brand" href="#hoje" aria-label="Rotina, ir para hoje"><Logo /><span>rotina</span></a>
      <SubNav area={area} sub={sub} />
      <div className="topbar-tools">
        <TrainingChip />
        <FocusChip />
        <IconButton className="disc" label={`Desfazer (${mod}+Z)`} onClick={() => toast(undo() ? 'Última alteração desfeita' : 'Nada para desfazer')}><Undo2 size={18} /></IconButton>
        <IconButton className="disc" label={`Buscar ou criar (${mod}+K)`} onClick={() => open({ type: 'palette' })}><Search size={18} /></IconButton>
        <Button variant="primary" aria-label={create.label} onClick={() => open(create.overlay)}><Plus size={18} /><span>{create.label}</span></Button>
      </div>
    </header>
  );
}

/** O que dá para criar, renomear, excluir e reordenar entre as subpáginas de uma área. */
interface SubEditor {
  /** Sem isto, quem cria é o botão dourado do topo. */
  add?: { label: string; run: (name: string) => void };
  rename: (item: SubItem, name: string) => void;
  remove: (item: SubItem) => void;
  canRemove: (item: SubItem) => boolean;
  reorder?: (id: string, before: string | null) => void;
  edit?: (item: SubItem) => void;
  /** Pílula fixa: não muda de nome nem de lugar. */
  fixed?: (item: SubItem) => boolean;
}

function editorFor(state: State, area: string): SubEditor | null {
  const id = (item: SubItem) => item.route.slice(area.length + 1);
  const tab = state.customTabs[area];
  if (tab) {
    return {
      add: { label: 'Nova lista', run: (nome) => { const list = newId(); update((s) => { s.customTabs[area]?.lists.push({ id: list, nome, tasks: [] }); }); go(`${area}/${list}`); } },
      rename: (item, nome) => update((s) => { const l = s.customTabs[area]?.lists.find((x) => x.id === id(item)); if (l) l.nome = nome; }),
      canRemove: () => tab.lists.length > 1,
      remove: (item) => act(`Lista “${item.label}” excluída`, (s) => { const t = s.customTabs[area]; if (t) t.lists = t.lists.filter((l) => l.id !== id(item)); }),
      reorder: (from, before) => update((s) => { const t = s.customTabs[area]; if (t) t.lists = insertBefore(t.lists, from, before, (l) => l.id); }),
    };
  }
  if (area === 'trabalho') {
    return {
      add: { label: 'Novo board', run: (nome) => { const board = newId(); update((s) => { s.workBoards.push({ id: board, nome }); }); go(`trabalho/${board}`); } },
      rename: (item, nome) => update((s) => { const b = s.workBoards.find((x) => x.id === id(item)); if (b) b.nome = nome; }),
      canRemove: () => state.workBoards.length > 1,
      remove: (item) => act(`Board “${item.label}” excluído com suas tarefas`, (s) => {
        s.workBoards = s.workBoards.filter((b) => b.id !== id(item));
        s.workTasks = s.workTasks.filter((t) => t.board !== id(item));
      }),
      reorder: (from, before) => update((s) => { s.workBoards = insertBefore(s.workBoards, from, before, (b) => b.id); }),
    };
  }
  if (area === 'jogos') {
    return {
      fixed: (item) => id(item) === 'todos',
      rename: (item, apelido) => update((s) => { const t = s.times.find((x) => x.id === id(item)); if (t) t.apelido = apelido; }),
      edit: (item) => open({ type: 'team', id: id(item) }),
      canRemove: () => true,
      remove: (item) => removeTeam({ id: id(item), apelido: item.label }),
      reorder: (from, before) => update((s) => { s.times = insertBefore(s.times, from, before, (t) => t.id); }),
    };
  }
  if (area === 'pessoal') {
    const custom = (item: SubItem) => id(item).startsWith('custom.') ? id(item).slice(7) : null;
    return {
      add: { label: 'Nova categoria', run: (label) => {
        const list = newId();
        update((s) => { s.personal.customLists[list] = { id: list, label, order: Object.keys(s.personal.customLists).length, items: [] }; });
        go(`pessoal/custom.${list}`);
      } },
      rename: (item, name) => update((s) => {
        const list = s.personal.customLists[custom(item) ?? ''];
        if (list) list.label = name;
        else s.pessoalLabels[id(item) as PersonalSection] = name;
      }),
      remove: (item) => {
        const list = custom(item);
        if (list) act(`Categoria “${item.label}” excluída`, (s) => { delete s.personal.customLists[list]; });
      },
      canRemove: (item) => custom(item) !== null,
    };
  }
  return null;
}

function SubMenu({ item, onRename, onEdit, onRemove }: { item: SubItem; onRename: () => void; onEdit?: () => void; onRemove?: () => void }) {
  const id = useId();
  return (
    <>
      <button type="button" className="icon-btn sub-more" popoverTarget={id} style={{ anchorName: `--${CSS.escape(id)}` }} aria-label={`Opções de ${item.label}`}><MoreHorizontal size={15} /></button>
      <div id={id} popover="auto" className="menu" style={{ positionAnchor: `--${CSS.escape(id)}` }} onClick={(e) => e.currentTarget.hidePopover()}>
        <button type="button" onClick={onRename}><Pencil size={14} />Renomear</button>
        {onEdit && <button type="button" onClick={onEdit}><Palette size={14} />Nome e cores</button>}
        {onRemove && <button type="button" className="is-danger" onClick={onRemove}><Trash2 size={14} />Excluir</button>}
      </div>
    </>
  );
}

/** Pílulas do topo: as páginas da área. Quadros, listas, categorias e times podem ser criados, renomeados e arrastados. */
function SubNav({ area, sub }: { area: string; sub: string }) {
  const state = useStore();
  const [renaming, setRenaming] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const items = subItems(state, area);
  const editor = editorFor(state, area);
  const idOf = (item: SubItem) => item.route.slice(item.route.indexOf('/') + 1);
  const preview = useDragSort({ root: list, layout: 'grid', enabled: !!editor?.reorder, onDrop: ({ id, before }) => editor?.reorder?.(id, before) });
  const active = area === 'hoje' ? 'hoje' : items.some((i) => idOf(i) === sub) ? sub : items.map(idOf).find((id) => id !== 'hoje');
  useActiveInView(list, active);

  return (
    <nav className="subnav" aria-label="Páginas da área">
      <ul ref={list} data-drop="sub">
        {withPreview(items, preview, idOf).map((item) => {
          const current = active === idOf(item);
          return (
            <li key={item.route} data-drag={editor?.fixed?.(item) ? undefined : idOf(item)} className={cx(preview?.id === idOf(item) && 'is-placeholder')}>
              {renaming === item.route && editor ? (
                <input
                  className="input" autoFocus defaultValue={item.label} aria-label={`Novo nome de ${item.label}`}
                  onFocus={(e) => e.target.select()}
                  onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== item.label) editor.rename(item, name); setRenaming(null); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = item.label; e.currentTarget.blur(); } }}
                />
              ) : (
                <div className="tab" aria-current={current ? 'page' : undefined}>
                  <button type="button" data-drag-handle onClick={() => go(item.route)}>
                    {item.icon && <item.icon size={18} />}{item.label}{!!item.count && <span className="num">{item.count}</span>}
                  </button>
                  {current && editor && !editor.fixed?.(item) && <SubMenu item={item} onRename={() => setRenaming(item.route)} onEdit={editor.edit && (() => editor.edit?.(item))} onRemove={editor.canRemove(item) ? () => editor.remove(item) : undefined} />}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {editor?.add && <InlineAdd compact label={editor.add.label} placeholder={`${editor.add.label}: nome`} onAdd={editor.add.run} />}
    </nav>
  );
}
