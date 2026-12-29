import { Check, ChevronLeft, Pause, Play, RotateCcw } from 'lucide-react';
import { useNow } from '../../core/hooks';
import { useStore } from '../../core/store';
import { Art } from '../../ui/art';
import { Button, IconButton } from '../../ui/kit';
import { clock, completeTarget, describe, pauseFocus, prepareFocus, startFocus, suggestion, useFocus, useSecondsLeft, type FocusTarget } from './focus';

const TICKS = Array.from({ length: 120 }, (_, i) => i);
const CHOICES = [15, 25, 45, 60];

function Dial({ percent, running }: { percent: number; running: boolean }) {
  return (
    <div className="dial" data-running={running || undefined}>
      <svg viewBox="-170 -170 340 340" fill="none" aria-hidden>
        {TICKS.map((i) => <path key={i} d={`M0 -164V-${i % 10 ? 158 : 151}`} className="dial-tick" strokeWidth={i % 10 ? 1.25 : 2.4} transform={`rotate(${3 * i})`} />)}
        <circle r="142" className="dial-track" />
        <circle r="142" className="dial-arc" pathLength="100" strokeDasharray={`${percent} 100`} transform="rotate(-90)" />
        <circle cy="-142" r="6" className="dial-mark" transform={`rotate(${percent * 3.6})`} />
      </svg>
      <Art hue="violet" />
    </div>
  );
}

function Session({ target }: { target: FocusTarget }) {
  const state = useStore();
  const session = useFocus();
  const left = useSecondsLeft();
  const info = describe(state, target);
  if (!info) return null;
  const minutes = session?.minutes ?? info.minutes;
  const seconds = session ? left : minutes * 60;
  const running = !!session?.deadline;
  const started = running || seconds < minutes * 60;
  return (
    <>
      <Dial percent={100 * (1 - seconds / (minutes * 60))} running={running} />
      <h2>{info.name}</h2>
      <p className="count-down" role="timer" aria-label={`Faltam ${Math.ceil(seconds / 60)} minutos`}>{clock(seconds)}</p>
      {started ? <span className="eyebrow focus-note">{minutes} min de foco</span> : (
        <div className="focus-choices" role="group" aria-label="Duração do foco">
          {[...new Set([...CHOICES, info.minutes])].sort((a, b) => a - b).map((m) => (
            <button key={m} type="button" className="num" aria-pressed={m === minutes} onClick={() => prepareFocus(target, m)}>{m} min</button>
          ))}
        </div>
      )}
      <div className="focus-actions">
        {running
          ? <Button variant="violet" onClick={pauseFocus}><Pause size={18} />Pausar</Button>
          : <Button variant="violet" onClick={() => startFocus(target, minutes)}><Play size={18} />{seconds === 0 ? 'Reiniciar' : started ? 'Retomar' : 'Iniciar'}</Button>}
        <IconButton label={`Concluir ${info.name}`} className="disc" onClick={() => completeTarget(target)}><Check size={20} /></IconButton>
      </div>
    </>
  );
}

/** Painel lateral do dia: o cronômetro do bloco (ou tarefa) em foco. */
export function FocusPanel() {
  const state = useStore();
  const session = useFocus();
  const now = useNow();
  const target = session && describe(state, session.target) ? session.target : suggestion(state, now);
  return (
    <aside className="focus" aria-label="Modo foco">
      <header>
        <a className="icon-btn disc focus-back" href="#hoje" aria-label="Voltar"><ChevronLeft size={18} /></a>
        <span className="eyebrow">Modo foco</span>
        <IconButton label="Zerar cronômetro" className="disc" disabled={!session} onClick={() => { if (session) prepareFocus(session.target, session.minutes); }}><RotateCcw size={17} /></IconButton>
      </header>
      {target ? <Session target={target} /> : (
        <><div className="dial"><Art hue="blue" /></div><h2>Tudo feito por hoje</h2><p className="sub">Para continuar, dê play em uma tarefa.</p></>
      )}
    </aside>
  );
}

/** Versão mínima no topo, para o foco seguir à vista nas outras áreas. */
export function FocusChip() {
  const state = useStore();
  const session = useFocus();
  const left = useSecondsLeft();
  const info = session && describe(state, session.target);
  if (!session || !info) return null;
  return (
    <div className="focus-chip" data-running={!!session.deadline || undefined}>
      <button type="button" aria-label={session.deadline ? 'Pausar foco' : 'Retomar foco'} onClick={() => (session.deadline ? pauseFocus() : startFocus(session.target))}>
        {session.deadline ? <Pause size={14} /> : <Play size={14} />}
      </button>
      <a href="#hoje/foco" title={info.name}><b className="num">{clock(left)}</b><span>{info.name}</span></a>
    </div>
  );
}
