import {
  Asterisk, Flame, Clock, MoreHorizontal, PanelLeft, Pencil, Search, Settings, Share2, SlidersHorizontal, Trash2, TriangleAlert, Undo2,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { go, usePref } from '../core/hooks';
import { bestStreak } from '../core/routine';
import { newId } from '../core/state';
import { undo, update, useStore } from '../core/store';
import { allEntries, effectiveTier, isOpen, navLabel } from '../core/tasks';
import type { PersonalSection, State } from '../core/types';
import { useGames } from '../features/jogos/games';
import { cx, IconButton, InlineAdd } from '../ui/kit';
import { act, open, toast } from '../ui/overlay';
import { useDragSort, withPreview } from '../ui/useDragSort';
import { attention, dueEntries, navEntries, subItems, type SubItem } from './nav';

export const usePanel = () => usePref<boolean>('painel', true);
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
      <Asterisk className="rail-logo" size={22} strokeWidth={2.6} aria-hidden />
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

export function TopBar({ panelOpen, onTogglePanel }: { panelOpen: boolean; onTogglePanel: () => void }) {
  return (
    <header className="topbar">
      <IconButton label={`${panelOpen ? 'Recolher' : 'Mostrar'} painel (${mod}+B)`} onClick={onTogglePanel} aria-expanded={panelOpen}><PanelLeft size={17} /></IconButton>
      <button type="button" className="search-trigger" onClick={() => open({ type: 'palette' })}>
        <Search size={14} /><span>Buscar ou criar</span><kbd>{mod} K</kbd>
      </button>
      <IconButton label={`Desfazer (${mod}+Z)`} onClick={() => toast(undo() ? 'Última alteração desfeita' : 'Nada para desfazer')}><Undo2 size={16} /></IconButton>
    </header>
  );
}

/** O que dá para criar, renomear, excluir e reordenar entre as subpáginas de uma área. */
interface SubEditor {
  add: { label: string; run: (name: string) => void };
  rename: (item: SubItem, name: string) => void;
  remove: (item: SubItem) => void;
  canRemove: (item: SubItem) => boolean;
  reorder?: (id: string, before: string | null) => void;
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
      reorder: (from, before) => update((s) => { const t = s.customTabs[area]; if (t) t.lists = reorder(t.lists, from, before); }),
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
      reorder: (from, before) => update((s) => { s.workBoards = reorder(s.workBoards, from, before); }),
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

function reorder<T extends { id: string }>(items: T[], id: string, before: string | null): T[] {
  return withPreview(items, { id, before, container: '' }, (x) => x.id);
}

function SubMenu({ item, onRename, onRemove }: { item: SubItem; onRename: () => void; onRemove?: () => void }) {
  const id = useId();
  return (
    <>
      <button type="button" className="icon-btn sub-more" popoverTarget={id} style={{ anchorName: `--${CSS.escape(id)}` }} aria-label={`Opções de ${item.label}`}><MoreHorizontal size={15} /></button>
      <div id={id} popover="auto" className="menu" style={{ positionAnchor: `--${CSS.escape(id)}` }} onClick={(e) => e.currentTarget.hidePopover()}>
        <button type="button" onClick={onRename}><Pencil size={14} />Renomear</button>
        {onRemove && <button type="button" className="is-danger" onClick={onRemove}><Trash2 size={14} />Excluir</button>}
      </div>
    </>
  );
}

export function Panel({ area, sub }: { area: string; sub: string }) {
  const state = useStore();
  const [renaming, setRenaming] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const items = subItems(state, area);
  const editor = editorFor(state, area);
  const idOf = (item: SubItem) => item.route.slice(area.length + 1);
  const preview = useDragSort({ root: list, layout: 'list', enabled: !!editor?.reorder, onDrop: ({ id, before }) => editor?.reorder?.(id, before) });
  const activeSub = items.some((i) => idOf(i) === sub) ? sub : items[0] && idOf(items[0]);
  useActiveInView(list, activeSub);

  const entries = allEntries(state);
  const status = [
    { icon: TriangleAlert, label: 'Urgentes', value: state.workTasks.filter((t) => effectiveTier(t) === 'urgente').length, route: 'trabalho', alert: true },
    { icon: Clock, label: 'Vencem até hoje', value: dueEntries(state).length, route: 'hoje' },
    { icon: Share2, label: 'Compartilhadas', value: entries.filter((e) => e.shared && isOpen(e)).length, route: 'quadro' },
    { icon: Flame, label: 'Melhor sequência', value: bestStreak(state), route: 'rotina' },
  ];

  return (
    <aside className="panel" aria-label="Painel da área">
      <p className="panel-title">{navLabel(state, area)}</p>
      {items.length > 0 && (
        <ul className="sub-list" ref={list} data-drop="sub">
          {withPreview(items, preview, idOf).map((item) => (
            <li key={item.route} data-drag={idOf(item)} className={cx(preview?.id === idOf(item) && 'is-placeholder')}>
              {renaming === item.route && editor ? (
                <input
                  className="input" autoFocus defaultValue={item.label} aria-label={`Novo nome de ${item.label}`}
                  onFocus={(e) => e.target.select()}
                  onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== item.label) editor.rename(item, name); setRenaming(null); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = item.label; e.currentTarget.blur(); } }}
                />
              ) : (
                <div className="sub-item" aria-current={activeSub === idOf(item) ? 'page' : undefined} onClick={() => go(item.route)}>
                  <button type="button" data-drag-handle className="sub-link">{item.label}</button>
                  {item.count !== undefined && <span className="count">{item.count}</span>}
                  {editor && (
                    <span onClick={(e) => e.stopPropagation()}>
                      <SubMenu
                        item={item} onRename={() => setRenaming(item.route)}
                        onRemove={editor.canRemove(item) ? () => editor.remove(item) : undefined}
                      />
                    </span>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {editor && <InlineAdd label={editor.add.label} placeholder={`${editor.add.label}: nome`} onAdd={editor.add.run} />}
      <ul className="status-list">
        {status.map((s) => (
          <li key={s.label}><a href={`#${s.route}`}><s.icon size={15} /><span>{s.label}</span><b className={cx('count', s.alert && s.value > 0 && 'is-alert')}>{s.value}</b></a></li>
        ))}
      </ul>
    </aside>
  );
}
