import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, formatDuration, isISODate, mondayOf, monthGrid, relativeDay } from '../../src/renderer/src/core/dates';
import { balance, balanceHistory, monthTotals, parseMoney, payBill, percentChange, renameCategory, spentByCategory } from '../../src/renderer/src/core/finance';
import { blockRange, blocksOn, conflictFor, currentAndNext, cycleHabit, habitStreak, periodDates, progressOn, timeByCategory, toggleBlock } from '../../src/renderer/src/core/routine';
import { oldDefaults } from '../../src/renderer/src/core/state';
import { allEntries, effectiveTier, itemsAt, moveTask, setStatus } from '../../src/renderer/src/core/tasks';
import type { Item, State, Task, Transaction } from '../../src/renderer/src/core/types';
import { EXERCISES, findExercise } from '../../src/renderer/src/features/fitness/exercises';
import { lastWorkout, levelOf, MUSCLES, progress, weeklySets } from '../../src/renderer/src/features/fitness/training';

let s: State;
beforeEach(() => { s = oldDefaults(); });
const task = (id: string, patch: Partial<Task> = {}): Task =>
  ({ id, titulo: id, inicio: null, prazo: null, status: 'a_fazer', tier: 'normal', compartilhada: false, notas: '', ...patch });
const item = (id: string, patch: Partial<Item> = {}): Item =>
  ({ id, texto: id, valor: null, data: null, status: 'a_fazer', compartilhada: false, mensal: false, ...patch });
const entry = (tipo: Transaction['tipo'], valor: number, data: string, categoria = 'Lazer'): Transaction => ({ id: `${valor}${data}`, tipo, valor, data, categoria, obs: '' });

describe('datas', () => {
  it('atravessa mês, ano e horário de verão', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
    expect(isISODate('2026-02-30')).toBe(false);
  });
  it('a semana começa na segunda, inclusive no domingo', () => {
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
    expect(mondayOf('2026-12-28')).toBe('2026-12-28');
    expect(monthGrid('2026-12')[0]).toBe('2026-11-29');
  });
  it('escreve prazos e durações como gente', () => {
    expect(relativeDay('2026-12-27', '2026-12-28')).toBe('ontem');
    expect(relativeDay('2027-01-02', '2026-12-28')).toBe('em 5 dias');
    expect([5, 60, 95].map(formatDuration)).toEqual(['5 min', '1h', '1h35']);
  });
});

describe('rotina', () => {
  it('acha o bloco atual e o próximo', () => {
    const { current, next } = currentAndNext(blocksOn(s, '2026-12-28'), 11 * 60);
    expect([current?.nome, next?.nome]).toEqual(['Trabalho', 'Almoço']);
    expect(currentAndNext(blocksOn(s, '2026-12-28'), 10 * 60 + 15).current).toBeUndefined();
  });
  it('bloco que cruza a meia-noite termina no dia seguinte', () => {
    expect(blockRange({ id: 'x', nome: 'x', hora_inicio: '23:00', hora_fim: '01:00', tag: null })).toEqual({ start: 1380, end: 1500 });
  });
  it('avisa conflito de horário, menos com tempo livre e com ele mesmo', () => {
    const at = (hora_inicio: string, hora_fim: string | null, id = 'novo') => ({ id, nome: 'Novo', hora_inicio, hora_fim, tag: null });
    expect(conflictFor(s, at('11:30', '12:30'), [1])?.nome).toBe('Trabalho');
    expect(conflictFor(s, at('10:00', '10:30'), [1])).toBeUndefined();
    expect(conflictFor(s, at('20:00', '21:00'), [1])).toBeUndefined();
    expect(conflictFor(s, at('20:00', '21:00'), [1, 3])?.nome).toBe('Vôlei');
    expect(conflictFor(s, at('08:15', '08:45', 'acordar'), [1])).toBeUndefined();
    expect(conflictFor(s, at('11:00', null), [1])).toBeUndefined();
  });
  it('bloco criado dentro do tempo livre passa a ser o atual', () => {
    s.routine[1]?.push({ id: 'cinema', nome: 'Cinema', hora_inicio: '20:00', hora_fim: '22:00', tag: null });
    const now = (h: number) => currentAndNext(blocksOn(s, '2026-12-28'), h * 60).current?.nome;
    expect([now(19), now(21), now(22)]).toEqual(['Livre', 'Cinema', 'Livre']);
  });
  it('soma progresso e tempo por categoria, contando a partir do primeiro registro', () => {
    expect(periodDates(s, 'ano', '2026-12-29')).toEqual(['2026-12-29']);
    toggleBlock(s, '2026-12-28', 'trabalho1');
    expect(periodDates(s, 'semana', '2026-12-29')).toEqual(['2026-12-28', '2026-12-29']);
    expect(periodDates(s, 'dia', '2026-12-29')).toEqual(['2026-12-29']);
    expect(progressOn(s, ['2026-12-28'])).toEqual({ done: 1, total: 8, percent: 13 });
    expect(timeByCategory(s, ['2026-12-28']).get('gold')).toEqual({ done: 90, total: 360 });
  });
  it('hoje em aberto não zera a sequência; pular zera', () => {
    s.habitLog = { '2026-12-26': { agua: 'done' }, '2026-12-27': { agua: 'done' } };
    expect(habitStreak(s, 'agua', '2026-12-28')).toBe(2);
    cycleHabit(s, '2026-12-28', 'agua');
    expect(habitStreak(s, 'agua', '2026-12-28')).toBe(3);
    cycleHabit(s, '2026-12-28', 'agua');
    expect(habitStreak(s, 'agua', '2026-12-28')).toBe(0);
    cycleHabit(s, '2026-12-28', 'agua');
    expect(s.habitLog['2026-12-28']).toEqual({});
  });
});

describe('tarefas', () => {
  it('atraso sobe a prioridade só na exibição', () => {
    const t = task('a', { prazo: '2026-12-27' });
    expect(effectiveTier(t, '2026-12-27')).toBe('normal');
    expect(effectiveTier(t, '2026-12-28')).toBe('alta');
    expect(effectiveTier(t, '2026-12-30')).toBe('urgente');
    expect(effectiveTier({ ...t, status: 'concluido' }, '2026-12-30')).toBe('normal');
    expect(t.tier).toBe('normal');
  });
  it('move entre colunas na posição pedida', () => {
    const tasks = [task('a'), task('b'), task('c')];
    moveTask(tasks, 'c', 'em_andamento', 'a');
    expect(tasks.map((t) => t.id)).toEqual(['c', 'a', 'b']);
    moveTask(tasks, 'c', 'a_fazer', null);
    expect(tasks.map((t) => t.id)).toEqual(['a', 'b', 'c']);
    moveTask(tasks, 'a', 'a_fazer', 'a');
    expect(tasks.map((t) => t.id)).toEqual(['a', 'b', 'c']);
    moveTask(tasks, 'nao-existe', 'a_fazer', null);
    expect(tasks).toHaveLength(3);
  });
  it('junta tarefas e itens de todas as áreas', () => {
    s.workTasks.push({ ...task('w'), board: s.workBoards[0]?.id ?? '' });
    s.customTabs['t'] = { id: 't', label: 'Estúdio', order: 9, lists: [{ id: 'l', nome: 'Lista', tasks: [task('c')] }] };
    itemsAt(s, 'residencial.gatos').push(item('g'));
    itemsAt(s, 'contas').push(item('f'));
    expect(allEntries(s).map((e) => [e.title, e.route])).toEqual([
      ['w', `trabalho/${s.workBoards[0]?.id}`], ['c', 't/l'], ['g', 'pessoal/residencial'], ['f', 'financas/contas'],
    ]);
  });
});

describe('finanças', () => {
  it('lê valores como o brasileiro digita', () => {
    expect(['1.234,56', '1234,5', '1234.56', '1.500', 'R$ 42', '0', '', 'abc', '1,2,3'].map(parseMoney))
      .toEqual([1234.56, 1234.5, 1234.56, 1500, 42, null, null, null, null]);
  });
  it('soma centavos sem erro de arredondamento', () => {
    s.finance.transacoes = [entry('receita', 0.1, '2026-12-01'), entry('receita', 0.2, '2026-12-02'), entry('despesa', 0.3, '2026-11-30')];
    expect(balance(s)).toBe(0);
    expect(monthTotals(s, '2026-12')).toEqual({ income: 0.3, expenses: 0, saved: 0.3 });
    expect(balanceHistory(s)).toEqual([{ x: '2026-11-30', y: -0.3 }, { x: '2026-12-01', y: -0.2 }, { x: '2026-12-02', y: 0 }]);
    expect(percentChange(50, 0)).toBeNull();
  });
  it('conta mensal paga gera uma única próxima, mesmo se for reaberta', () => {
    s.finance.contas = [item('aluguel', { data: '2027-01-31', mensal: true, valor: 1800 })];
    setStatus(s, { kind: 'item', path: 'contas', id: 'aluguel' }, 'concluido');
    expect(s.finance.contas[1]).toMatchObject({ data: '2027-02-28', status: 'a_fazer', mensal: true, valor: 1800 });
    setStatus(s, { kind: 'item', path: 'contas', id: 'aluguel' }, 'a_fazer');
    payBill(s, 'aluguel');
    expect(s.finance.contas).toHaveLength(2);
  });
  it('renomear categoria leva transações e limite junto', () => {
    s.finance.transacoes = [entry('despesa', 30, '2026-12-01')];
    s.finance.orcamentos = { Lazer: 100 };
    renameCategory(s, 'Lazer', 'Diversão');
    expect([...spentByCategory(s, '2026-12')]).toEqual([['Diversão', 30]]);
    expect(s.finance.orcamentos).toEqual({ Diversão: 100 });
  });
});

describe('treino', () => {
  const workout = (data: string, exercicio = 'Flexão de braço', carga: number | null = null, reps = 10) => {
    const known = findExercise(exercicio);
    return { id: data + reps, exercicio, series: 4, reps, carga, valores: null, sessao: null, data, primary: known?.primary ?? [], secondary: known?.secondary ?? [] };
  };
  it('conta séries da semana: principal inteiro, secundário metade', () => {
    s.fitness.workouts = [workout('2026-12-28'), workout('2026-12-27')];
    const sets = weeklySets(s, '2026-12-28');
    expect([sets.get('Peito'), sets.get('Tríceps')]).toEqual([4, 2]);
    expect([0, 3, 7, 10, 15].map(levelOf)).toEqual(['nada', 'pouco', 'quase', 'ideal', 'acima']);
  });
  it('sem carga, a evolução é em repetições; com carga, em kg', () => {
    s.fitness.workouts = [workout('2026-12-01'), workout('2026-12-01', undefined, null, 14)];
    expect(progress(s, 'Flexão de braço')).toEqual({ unit: 'reps', points: [{ x: '2026-12-01', y: 14 }] });
    s.fitness.workouts.push(workout('2026-12-08', undefined, 20));
    expect(progress(s, 'Flexão de braço')).toEqual({ unit: 'kg', points: [{ x: '2026-12-08', y: 20 }] });
    expect(lastWorkout(s, ' flexão de braço ')?.data).toBe('2026-12-08');
  });
  it('todo exercício da biblioteca aponta para músculos do mapa', () => {
    const known = new Set<string>(MUSCLES);
    expect(EXERCISES.flatMap((e) => [...e.primary, ...e.secondary]).filter((m) => !known.has(m))).toEqual([]);
  });
});
