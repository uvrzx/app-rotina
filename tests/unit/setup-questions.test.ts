import { expect, it } from 'vitest';
import { blocksOn, conflictFor, currentAndNext } from '../../src/renderer/src/core/routine';
import { answersFrom, applyAnswers, buildRoutine, commitmentProblem, nextDue, startingWeek, type Answers, type Commitment } from '../../src/renderer/src/core/setup';
import { defaultState, oldDefaults, readState } from '../../src/renderer/src/core/state';
import { planFrom, TEMPLATES } from '../../src/renderer/src/features/treino/templates';
import v1 from '../fixtures/v1.json';

const TODAY = '2027-01-04'; // segunda
const [SUN, MON, SAT] = [0, 1, 6];
const times = (day: number, week = startingWeek()) => buildRoutine(week)[day]?.map((b) => `${b.hora_inicio} ${b.nome}${b.hora_fim ? ` ${b.hora_fim}` : ''}`);
const extra = (patch: Partial<Commitment>): Commitment => ({ id: 'extra', nome: 'Extra', tag: null, dias: [1], inicio: '20:00', fim: '21:00', ativo: true, ...patch });
const answers = (patch: Partial<Answers> = {}): Answers => ({ ...answersFrom(defaultState(), true), ...patch });

it('quem começa não recebe nada de outra pessoa', () => {
  const text = JSON.stringify(defaultState());
  for (const personal of ['Vôlei', 'Futsal', 'Projeto', 'Imobili', 'Prospec', 'Lakers', 'Santos', 'com os Gatos']) expect(text).not.toContain(personal);
  expect(defaultState()).toMatchObject({ nome: '', habits: [], workTasks: [], times: [] });
  // Os arquivos antigos continuam recebendo os padrões que tinham.
  expect(readState(v1).routine).toEqual(oldDefaults().routine);
  expect(readState(v1).habits.map((h) => h.id)).toContain('sem-tela-cama');
});

it('monta a semana: o almoço divide o trabalho e o resto vira tempo livre', () => {
  expect(times(MON)).toEqual(['07:00 Acordar 07:30', '07:30 Tempo livre 09:00', '09:00 Trabalho 12:00', '12:00 Almoço 13:00', '13:00 Trabalho 18:00', '18:00 Tempo livre 23:00', '23:00 Dormir']);
  expect(times(SAT)).toEqual(['09:00 Acordar 09:30', '09:30 Tempo livre 12:00', '12:00 Almoço 13:00', '13:00 Tempo livre 23:00', '23:00 Dormir']);
});

it('o mesmo horário tem o mesmo id em todos os dias, e nada se sobrepõe', () => {
  const week = startingWeek();
  week.compromissos.forEach((c) => { c.ativo = true; });
  week.compromissos.push(extra({ inicio: '17:30', fim: '18:45', dias: [1, 2] }));
  const routine = buildRoutine(week);
  const lunch = new Set(routine.map((d) => d.find((b) => b.nome === 'Almoço')?.id));
  expect(lunch.size).toBe(1);
  for (const [day, blocks] of routine.entries()) {
    expect(new Set(blocks.map((b) => b.id)).size).toBe(blocks.length);
    for (const b of blocks) expect(conflictFor({ ...defaultState(), routine }, b, [day])).toBeUndefined();
  }
});

it('aceita madrugada, turno da noite e compromisso antes de acordar', () => {
  expect(times(SUN, { ...startingWeek(), dorme: '01:30', compromissos: [] })).toEqual(['09:00 Acordar 09:30', '09:30 Tempo livre 23:59', '23:59 Dormir']);
  const night = { ...startingWeek(), acorda: '14:00', compromissos: [extra({ nome: 'Plantão', inicio: '22:00', fim: '06:00' })] };
  expect(times(MON, night)).toEqual(['14:00 Acordar 14:30', '14:30 Tempo livre 22:00', '22:00 Plantão 06:00']);
  expect(times(MON, { ...startingWeek(), compromissos: [extra({ nome: 'Corrida', inicio: '06:00', fim: '07:15' })] })?.slice(0, 2)).toEqual(['06:00 Corrida 07:15', '07:15 Tempo livre 23:00']);
});

it('diz o que falta em um compromisso', () => {
  expect(commitmentProblem(extra({ nome: ' ' }))).toContain('nome');
  expect(commitmentProblem(extra({ fim: '20:00' }))).toContain('horário');
  expect(commitmentProblem(extra({ dias: [] }))).toContain('dias');
  expect([commitmentProblem(extra({})), commitmentProblem(extra({ dias: [], ativo: false }))]).toEqual([null, null]);
});

it('calcula o próximo vencimento, inclusive no fim do mês e na virada do ano', () => {
  expect(nextDue(4, TODAY)).toBe('2027-01-04');
  expect(nextDue(3, TODAY)).toBe('2027-02-03');
  expect(nextDue(31, '2027-02-10')).toBe('2027-02-28');
  expect(nextDue(5, '2026-12-20')).toBe('2027-01-05');
});

it('transforma as respostas em dados que o programa lê de volta iguais', () => {
  const s = defaultState();
  applyAnswers(s, answers({
    nome: ' Ana ', areas: ['hoje', 'rotina', 'financas'], novasAreas: ['Igreja'], quadros: [{ id: 'q', nome: 'Faculdade' }], diario: ['hidratacao'], casa: [],
    objetivos: ['Ler 12 livros', ' '], contas: [{ id: 'c', nome: 'Aluguel', valor: 1200.5, dia: 10 }], peso: 70.5, lembretes: false,
  }), TODAY);
  expect(s).toMatchObject({ nome: 'Ana', workBoards: [{ nome: 'Faculdade' }], notif: { enabled: false } });
  expect(s.navConfig.filter((n) => n.visible).map((n) => n.id)).toEqual(['hoje', 'rotina', 'financas']);
  expect(Object.values(s.customTabs)).toMatchObject([{ label: 'Igreja', lists: [{ nome: 'Geral' }] }]);
  expect(s.personal.objetivos.map((o) => o.texto)).toEqual(['Ler 12 livros']);
  expect(s.finance.contas).toMatchObject([{ texto: 'Aluguel', valor: 1200.5, data: '2027-01-10', mensal: true, status: 'a_fazer' }]);
  expect(s.blockLayout).toMatchObject({ 'pessoal.diario': ['hidratacao'], 'pessoal.residencial': [] });
  expect(s.fitness.medidas).toMatchObject([{ data: TODAY, peso: 70.5 }]);
  expect(currentAndNext(blocksOn(s, TODAY), 10 * 60).current?.nome).toBe('Trabalho');
  expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s);
});

it('refazer não apaga registros nem a rotina', () => {
  const s = readState(v1);
  const before = structuredClone(s);
  const a = answersFrom(s, false);
  expect(a.semana).toBeNull();
  applyAnswers(s, a, TODAY);
  expect(s).toEqual(before);
  // Tirar um quadro que tem tarefas não some com ele.
  applyAnswers(s, { ...a, quadros: [] }, TODAY);
  expect(s.workTasks).toEqual(before.workTasks);
  expect(s.workTasks.every((t) => s.workBoards.some((b) => b.id === t.board))).toBe(true);
});

it('treino guiado entra nos dias escolhidos, e refazer só mexe no que mudou', () => {
  const s = defaultState();
  const guided = (plano: string[]) => TEMPLATES.map((t) => planFrom({ ...t, dias: plano.flatMap((p, d) => (p === t.nome ? [d] : [])) })).filter((t) => t.dias.length);
  const days = () => s.fitness.planos.map((p) => [p.nome, p.dias]);
  const first = ['Descanso', 'Rápido', 'Natação', 'Rápido', 'Descanso', 'Descanso', 'Descanso'];
  applyAnswers(s, answers({ plano: first, treinos: guided(first) }), TODAY);
  expect(days()).toEqual([['Rápido', [1, 3]]]);
  expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  // A pessoa mudou os dias por conta própria: aplicar as mesmas respostas não desfaz isso.
  s.fitness.planos[0]!.dias = [1, 3, 6];
  applyAnswers(s, answers({ plano: first, treinos: guided(first) }), TODAY);
  expect(days()).toEqual([['Rápido', [1, 3, 6]]]);
  const second = ['Descanso', 'Pernas e abdômen', 'Rápido', 'Rápido', 'Descanso', 'Descanso', 'Descanso'];
  applyAnswers(s, answers({ plano: second, treinos: guided(second) }), TODAY);
  expect(days()).toEqual([['Rápido', [2, 3, 6]], ['Pernas e abdômen', [1]]]);
});
