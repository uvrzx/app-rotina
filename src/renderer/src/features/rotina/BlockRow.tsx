import { Circle, CircleCheckBig, Pause, Play } from 'lucide-react';
import { formatDuration } from '../../core/dates';
import { hueOf } from '../../core/labels';
import { blockMinutes, isBlockDone, toggleBlock } from '../../core/routine';
import { update, useStore } from '../../core/store';
import type { ISODate, RoutineBlock } from '../../core/types';
import { cx, IconButton } from '../../ui/kit';
import { tagIcon, Tile } from '../../ui/icons';
import { open } from '../../ui/overlay';
import { pauseFocus, sameTarget, startFocus, useFocus, type FocusTarget } from '../foco/focus';

/** Bloco da rotina em linha. Sem `date` é só o modelo da semana: abre para editar, mas não marca nem cronometra. */
export function BlockRow({ block, day, date, past }: { block: RoutineBlock; day: number; date?: ISODate; past?: boolean }) {
  const state = useStore();
  const focus = useFocus();
  const done = !!date && isBlockDone(state, date, block.id);
  const target: FocusTarget | undefined = date ? { kind: 'block', id: block.id, date } : undefined;
  const running = !!target && !!focus?.deadline && sameTarget(focus.target, target);
  return (
    <div className={cx('block-row', done && 'is-done', past && !done && 'is-past')}>
      <time className="mono">{block.hora_inicio}</time>
      <Tile icon={tagIcon(block.tag)} hue={hueOf(block.tag)} />
      <button type="button" className="row-title" onClick={() => open({ type: 'routineBlock', id: block.id, day })}>
        {block.nome}{block.hora_fim && <small>{formatDuration(blockMinutes(block))}</small>}
      </button>
      {target && !done && block.hora_fim && (
        <IconButton className="disc" label={running ? `Pausar foco em ${block.nome}` : `Iniciar foco em ${block.nome}`} onClick={() => (running ? pauseFocus() : startFocus(target))}>
          {running ? <Pause size={18} /> : <Play size={18} />}
        </IconButton>
      )}
      {date && (
        <IconButton className="disc disc-check" role="checkbox" aria-checked={done} label={`Marcar ${block.nome}`} onClick={() => update((s) => toggleBlock(s, date, block.id))}>
          {done ? <CircleCheckBig size={20} /> : <Circle size={20} />}
        </IconButton>
      )}
    </div>
  );
}
