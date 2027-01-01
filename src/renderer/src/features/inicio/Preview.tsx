import { Check as CheckIcon, Folder } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatEyebrow, todayISO, toMinutes, WEEK_ORDER, WEEKDAYS, WEEKDAYS_SHORT } from '../../core/dates';
import { money, sum } from '../../core/finance';
import { CATEGORIES, hueOf } from '../../core/labels';
import { blockRange } from '../../core/routine';
import { buildRoutine, type Answers, type Bill } from '../../core/setup';
import { teamStyle } from '../../core/teams';
import type { RoutineBlock, State } from '../../core/types';
import { AREA_ICONS } from '../../shell/nav';
import { Art, type ArtHue } from '../../ui/art';
import { greeting } from '../hoje/greeting';
import { TeamCrest } from '../jogos/Crest';
import { templateMinutes, templateNamed } from '../treino/templates';

const DAY = 1440;

/** A semana em sete colunas, com a cor de cada categoria. */
function Week({ routine }: { routine: RoutineBlock[][] }) {
  const all = routine.flat();
  const from = Math.min(...all.map((b) => toMinutes(b.hora_inicio)), 9 * 60);
  const at = (minutes: number) => `${((Math.min(minutes, DAY) - from) / (DAY - from)) * 100}%`;
  return (
    <>
      <div className="setup-week">
        {WEEK_ORDER.map((d) => (
          <div key={d}>
            <small>{WEEKDAYS_SHORT[d]}</small>
            <div>{routine[d]?.filter((b) => b.hora_fim).map((b) => {
              const { start, end } = blockRange(b);
              return <i key={b.id} data-hue={hueOf(b.tag)} style={{ top: at(start), height: `calc(${at(end)} - ${at(start)} - 2px)` }} title={`${b.nome}, ${b.hora_inicio} às ${b.hora_fim}`}>{b.tag !== 'livre' && end - start >= 50 && b.nome}</i>;
            })}</div>
          </div>
        ))}
      </div>
      <div className="setup-legend">{Object.entries(CATEGORIES).map(([hue, name]) => <span key={hue} data-hue={hue}>{name}</span>)}</div>
    </>
  );
}

const Row = ({ done, children }: { done?: boolean; children: ReactNode }) => <p className="setup-row"><i data-done={done || undefined}>{done && <CheckIcon size={12} strokeWidth={3.5} />}</i>{children}</p>;

export type StepId = 'nome' | 'areas' | 'semana' | 'habitos' | 'quadros' | 'pessoal' | 'contas' | 'treino' | 'times' | 'fim';

/** O programa se montando ao lado das perguntas. */
export function Preview({ step, hue, a, state, bills }: { step: StepId; hue: ArtHue; a: Answers; state: State; bills: Bill[] }) {
  const routine = a.semana ? buildRoutine(a.semana) : state.routine;
  const areas = [...state.navConfig.filter((n) => a.areas.includes(n.id)).map((n) => ({ ...n, icon: AREA_ICONS[n.id] })), ...a.novasAreas.map((label, i) => ({ id: `nova-${i}`, label, icon: Folder }))];
  const goals = a.objetivos.filter((g) => g.trim());
  const total = money(sum(bills.map((b) => b.valor)));
  const content = {
    nome: <div className="setup-hello"><p className="eyebrow">{formatEyebrow(todayISO())}</p><p>{greeting(new Date().getHours())}<span className="hand">{a.nome.trim() || 'seu nome'}</span></p></div>,
    areas: <div className="setup-rail">{areas.map((n) => <span key={n.id}><n.icon size={20} />{n.label}</span>)}</div>,
    semana: <Week routine={routine} />,
    habitos: a.habitos.length ? <><b>Hábitos de hoje</b>{a.habitos.slice(0, 7).map((h, i) => <Row key={h.id} done={i < 2}>{h.nome}</Row>)}{a.habitos.length > 7 && <small>e mais {a.habitos.length - 7}</small>}</> : null,
    quadros: a.quadros.length ? <div className="setup-boards">{a.quadros.slice(0, 5).map((q, i) => <span key={q.id} data-front={i === 0 || undefined}>{q.nome}</span>)}<div>{['A fazer', 'Em andamento', 'Concluído'].map((c, i) => <div key={c}><small>{c}</small>{Array.from({ length: 3 - i }, (_, n) => <i key={n} />)}</div>)}</div></div> : null,
    pessoal: goals.length ? <><b>Objetivos</b>{goals.map((g, i) => <Row key={i}>{g}</Row>)}</> : null,
    contas: bills.length ? <><b>Todo mês</b><p className="setup-total">{total}</p>{bills.toSorted((x, y) => x.dia - y.dia).slice(0, 6).map((b) => <p key={b.id} className="setup-line"><span>{b.nome}<small>vence dia {b.dia}</small></span>{money(b.valor)}</p>)}</> : null,
    treino: <><b>Plano da semana</b>{WEEK_ORDER.map((d) => { const guided = templateNamed(a.plano[d] ?? ''); return <p key={d} className="setup-line"><span>{WEEKDAYS[d]}</span><em data-off={a.plano[d] === 'Descanso' || undefined}>{a.plano[d]}{guided && <small>guiado, {templateMinutes(guided)} min</small>}</em></p>; })}</>,
    times: a.times.length ? <div className="setup-teams">{a.times.slice(0, 6).map((t) => <span key={t.id} style={teamStyle(t)}><TeamCrest team={t} size={70} onDark />{t.apelido}</span>)}</div> : null,
    fim: (
      <>
        <b>Seu Rotina</b>
        <p className="setup-line"><span>Áreas</span>{areas.length}</p>
        <p className="setup-line"><span>Blocos na semana</span>{routine.flat().length}</p>
        <p className="setup-line"><span>Hábitos</span>{a.habitos.length}</p>
        {a.areas.includes('trabalho') && <p className="setup-line"><span>Quadros</span>{Math.max(a.quadros.length, 1)}</p>}
        {a.areas.includes('fitness') && a.plano.some(templateNamed) && <p className="setup-line"><span>Treinos guiados na semana</span>{a.plano.filter(templateNamed).length}</p>}
        {bills.length > 0 && <p className="setup-line"><span>Contas do mês</span>{total}</p>}
        {a.times.length > 0 && <p className="setup-line"><span>Times</span>{a.times.length}</p>}
      </>
    ),
  }[step];
  return (
    <aside className="setup-show" data-step={step} data-hue={hue} aria-hidden>
      <Art key={hue} hue={hue} />
      {content && <div key={step} className="setup-card">{content}</div>}
    </aside>
  );
}
