import { CornerDownLeft, Dumbbell, FileText, Plus, Search, Settings, Timer, Trophy, Wallet, type LucideIcon } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { go } from '../core/hooks';
import { fold } from '../core/labels';
import { update, useStore } from '../core/store';
import { addTask, allEntries, isOpen } from '../core/tasks';
import type { State } from '../core/types';
import { EXERCISES } from '../features/fitness/exercises';
import { closeDialog, cx, Dialog } from '../ui/kit';
import { open, openRef, toast } from '../ui/overlay';
import { navEntries, subItems } from './nav';

interface Command { id: string; icon: LucideIcon; label: string; hint?: string; run: () => void }

function commands(state: State, query: string): Command[] {
  const areas = navEntries(state).flatMap((n): Command[] => [
    { id: n.id, icon: n.icon, label: n.label, run: () => go(n.id) },
    // As páginas do dia aparecem uma vez, em Rotina.
    ...(n.id === 'hoje' ? [] : subItems(state, n.id).filter((s) => s.route !== 'hoje')).map((s) => ({ id: s.route, icon: n.icon, label: s.label, hint: n.label, run: () => go(s.route) })),
  ]);
  const actions: Command[] = [
    { id: 'transacao', icon: Wallet, label: 'Registrar receita ou despesa', run: () => open({ type: 'transaction', id: null }) },
    { id: 'treino', icon: Dumbbell, label: 'Registrar treino', run: () => open({ type: 'workout' }) },
    ...state.fitness.planos.map((p): Command => ({ id: `treinar-${p.id}`, icon: Dumbbell, label: `Treinar: ${p.nome}`, run: () => go(`treinar/${p.id}`) })),
    { id: 'foco', icon: Timer, label: 'Modo foco', run: () => go('hoje/foco') },
    { id: 'time', icon: Trophy, label: 'Adicionar time', run: () => open({ type: 'teams' }) },
    { id: 'ajustes', icon: Settings, label: 'Abrir ajustes', run: () => open({ type: 'settings' }) },
  ];
  if (!query) return [...actions, ...areas.filter((a) => !a.hint)];

  const entries = allEntries(state).sort((a, b) => Number(isOpen(b)) - Number(isOpen(a))).map((e): Command => ({
    id: JSON.stringify(e.ref), icon: FileText, label: e.title, hint: isOpen(e) ? e.origin : `${e.origin}, concluído`, run: () => { go(e.route); openRef(e.ref); },
  }));
  const exercises = EXERCISES.filter((e) => e.tipo !== 'mobilidade').map((e): Command => ({
    id: `ex-${e.nome}`, icon: Dumbbell, label: e.nome, hint: 'Registrar treino', run: () => open({ type: 'workout', exercicio: e.nome }),
  }));
  const words = fold(query).split(/\s+/);
  const found = [...areas, ...actions, ...entries, ...exercises].filter((c) => { const text = fold(`${c.label} ${c.hint ?? ''}`); return words.every((w) => text.includes(w)); });
  const board = state.workBoards[0];
  const create: Command[] = board ? [{
    id: 'criar', icon: Plus, label: `Criar tarefa “${query}”`, hint: board.nome,
    run: () => {
      update((s) => addTask(s, { kind: 'work', board: board.id }, { titulo: query }));
      go(`trabalho/${board.id}`);
      toast(`Tarefa criada em ${board.nome}`);
    },
  }] : [];
  return [...found.slice(0, 12), ...create];
}

export function Palette() {
  const state = useStore();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const list = commands(state, query.trim());
  const active = Math.min(index, list.length - 1);
  const run = (command: Command | undefined, from: Element) => {
    if (!command) return;
    closeDialog(from);
    command.run();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) { event.preventDefault(); setIndex((active + step + list.length) % list.length); }
    if (event.key === 'Enter') { event.preventDefault(); run(list[active], event.currentTarget); }
  };
  return (
    <Dialog title="Buscar ou criar" className="palette" bare>
      <div className="palette-input">
        <Search size={17} />
        <input
          autoFocus value={query} placeholder="Busque uma tarefa, área ou exercício, ou escreva para criar" aria-label="Buscar ou criar"
          role="combobox" aria-expanded aria-controls="palette-list" aria-activedescendant={list[active] && `cmd-${active}`}
          onChange={(e) => { setQuery(e.target.value); setIndex(0); }} onKeyDown={onKeyDown}
        />
      </div>
      <ul id="palette-list" role="listbox" aria-label="Resultados">
        {list.map((c, i) => (
          <li
            key={c.id} id={`cmd-${i}`} role="option" aria-selected={i === active} className={cx(i === active && 'is-active')}
            ref={i === active ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
            onPointerMove={() => { if (i !== active) setIndex(i); }} onClick={(e) => run(c, e.currentTarget)}
          ><c.icon size={16} /><span>{c.label}</span>{c.hint && <small>{c.hint}</small>}{i === active && <CornerDownLeft size={13} />}</li>
        ))}
      </ul>
    </Dialog>
  );
}
