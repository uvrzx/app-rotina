import { beforeEach, expect, it } from 'vitest';
import { oldDefaults, readState } from '../../src/renderer/src/core/state';
import type { State, TrainingPlan } from '../../src/renderer/src/core/types';
import { PATHS } from '../../src/renderer/src/features/fitness/calistenia';
import { EXERCISES, findExercise } from '../../src/renderer/src/features/fitness/exercises';
import { drawBody, drawProps, motionAt } from '../../src/renderer/src/features/treino/figures';
import { buildSteps, cycleWeek, goalsFor, historyOf, paceOf, planExercise, prepare, presetFor, readyFor, type Options } from '../../src/renderer/src/features/treino/plan';
import {
  activeMinutes, begin, completeSet, correctLast, count, counterOf, exerciseAt, finish, jumpTo, pause, release, resume, save, secondsLeft, skipExercises, startTimed, stepAt,
  stretchRest, swap, tick, undoSet, valuesOf, type Active,
} from '../../src/renderer/src/features/treino/session';
import { planFrom, PROGRAM, TEMPLATES } from '../../src/renderer/src/features/treino/templates';

const T0 = new Date(2027, 0, 6, 19, 0).getTime(); // quarta, 19h
const FULL: Options = { leve: false, aquecimento: true, alternar: false, minutos: null };
const sec = (n: number) => T0 + n * 1000;
let s: State;
let forca: TrainingPlan;
const plan = (nome: string) => { const t = PROGRAM.treinos.find((p) => p.nome === nome); if (!t) throw new Error(nome); return planFrom(t); };
beforeEach(() => { s = oldDefaults(); forca = plan('Força de barra e dips'); s.fitness.planos = [forca]; });

/** Faz o treino inteiro, respondendo cada série com `value`. */
function play(a: Active, value: (a: Active) => number): Active {
  let now = a.inicio;
  let run = a;
  for (let guard = 0; run.fase !== 'fim' && guard < 500; guard++) {
    now += 1000 * (run.fase === 'fazer' ? 20 : run.duracao);
    run = run.fase === 'fazer' ? completeSet(run, value(run), now) : tick(run, now);
  }
  return run;
}

it('o programa do arquivo está inteiro: exercícios, instruções e figuras', () => {
  const names = [...new Set([...PROGRAM.treinos, ...TEMPLATES].flatMap((t) => [...(t.aquecimento ?? []), ...t.exercicios.map((e) => (typeof e === 'string' ? e : e[0]))]))];
  expect(names.filter((n) => !findExercise(n))).toEqual([]);
  for (const t of PROGRAM.treinos) expect(planFrom(t).exercicios.filter((e) => !findExercise(e.nome)?.dica || !findExercise(e.nome)?.figura)).toEqual([]);
  expect(TEMPLATES.filter((t) => t.foco && !planFrom(t).foco)).toEqual([]);
  expect(new Set(EXERCISES.map((e) => e.nome.toLowerCase())).size).toBe(EXERCISES.length);
  // Toda figura desenha em qualquer instante, sem número quebrado.
  for (const id of new Set([...EXERCISES.flatMap((e) => e.figura ?? []), ...PATHS.flatMap((p) => p.etapas.map((e) => e[2]))])) {
    for (const ms of [0, 700, 2500, 6400]) expect(drawBody(id, motionAt(id, ms))).not.toMatch(/NaN|undefined/);
    expect(drawProps(id)).not.toMatch(/NaN|undefined/);
  }
});

it('lê a dose da biblioteca para começar com números que fazem sentido', () => {
  expect(presetFor('Flexão de braço')).toEqual({ tipo: 'reps', series: 3, min: 10, max: 15, descanso: 60, lados: false });
  expect(presetFor('Prancha')).toMatchObject({ tipo: 'isometria', series: 3, min: 30, max: 60, descanso: 45 });
  expect(presetFor('Prancha lateral')).toMatchObject({ tipo: 'isometria', lados: true });
  expect(presetFor('Afundo')).toMatchObject({ lados: true, descanso: 60 });
  expect(presetFor('Jump squat')).toMatchObject({ descanso: 120 });
  expect(presetFor('Supino com barra')).toMatchObject({ tipo: 'reps', series: 3, min: 8, max: 12 });
});

it('monta os passos com lados, e a semana leve tira uma série e testa o máximo', () => {
  const lsit = prepare(plan('Handstand e L-sit'), { ...FULL, aquecimento: false });
  expect(lsit.passos.filter((p) => lsit.exercicios[p.ex]?.nome === 'L-sit com 1 perna').slice(0, 3)).toMatchObject([{ serie: 0, lado: 0, descanso: 10 }, { serie: 0, lado: 1, descanso: 75 }, { serie: 1, lado: 0 }]);
  const light = prepare(forca, { ...FULL, leve: true }).exercicios;
  expect(light.find((e) => e.nome === 'Barra fixa')).toMatchObject({ series: 1, maximo: true });
  expect(light.find((e) => e.nome === 'Pike com pés elevados')).toMatchObject({ series: 2, maximo: false });
});

it('conta as quatro semanas do ciclo como no arquivo', () => {
  s.fitness.ciclo = '2027-01-02';
  expect(['2027-01-01', '2027-01-02', '2027-01-09', '2027-01-22', '2027-01-23', '2027-01-27', '2027-01-30'].map((d) => cycleWeek(s, d))).toEqual([null, 1, 2, 3, 4, 4, 1]);
});

it('alternar economiza tempo sem juntar músculos iguais nem mexer no foco', () => {
  const normal = prepare(forca, FULL);
  const mixed = prepare(forca, { ...FULL, alternar: true });
  expect(mixed.passos).toHaveLength(normal.passos.length);
  expect(normal.segundos - mixed.segundos).toBeGreaterThan(5 * 60);
  const names = mixed.passos.map((p) => mixed.exercicios[p.ex]?.nome);
  expect(names.join('|')).toContain('Dips|Elevação de pernas na barra|Dips|Elevação de pernas na barra');
  expect(names.join('|')).toContain('Pike com pés elevados|Remada na barra baixa|Pike com pés elevados');
  expect(names.filter((n) => n === 'Barra fixa')).toHaveLength(4);
  expect(names.join('|')).toContain('Barra fixa|Barra fixa|Barra fixa|Barra fixa');
  // O handstand vem antes do foco e fica sozinho: não puxa a remada para antes da barra.
  expect(names.slice(6, 10)).toEqual(['Handstand na parede', 'Handstand na parede', 'Handstand na parede', 'Barra fixa']);
  // Cada exercício ainda descansa o que pediu, contando a série do outro.
  const dips = mixed.passos.findIndex((p) => mixed.exercicios[p.ex]?.nome === 'Dips');
  expect((mixed.passos[dips]?.descanso ?? 0) * 2 + 32).toBeGreaterThanOrEqual(118);
  expect(buildSteps([], null, true)).toEqual([]);
});

it('encaixa o treino no tempo disponível e protege o foco', () => {
  const full = prepare(forca, FULL);
  for (const minutos of [30, 20, 10]) {
    const short = prepare(forca, { ...FULL, minutos });
    expect(short.segundos).toBeLessThanOrEqual(minutos * 60);
    expect(short.segundos).toBeLessThan(full.segundos);
    expect(short.exercicios.some((e) => e.nome === 'Barra fixa')).toBe(true);
  }
  // Tempo impossível: entrega o menor treino que ainda é um treino.
  expect(prepare(forca, { ...FULL, minutos: 1 }).exercicios.map((e) => e.nome)).toEqual(['Barra fixa']);
  expect(prepare({ ...forca, exercicios: [] }, { ...FULL, minutos: 10 })).toEqual({ exercicios: [], passos: [], segundos: 0 });
});

it('conduz: alongamento emenda sozinho, série abre descanso e o descanso termina', () => {
  let a = begin(s, forca, FULL, T0);
  expect([exerciseAt(a).nome, a.fase]).toEqual(['Mobilidade de punhos', 'fazer']);
  a = startTimed(a, T0);
  expect([a.fase, secondsLeft(a, T0), tick(a, sec(2))]).toEqual(['preparar', 3, a]);
  a = tick(a, sec(3));
  expect([a.fase, a.duracao]).toEqual(['correr', 50]);
  a = tick(a, sec(53));
  expect([exerciseAt(a).nome, a.fase, a.ultimo]).toEqual(['Círculos de ombro', 'preparar', null]);

  a = skipExercises(a, (e) => e.aquecimento, sec(60));
  expect([exerciseAt(a).nome, a.fase]).toEqual(['Handstand na parede', 'fazer']);
  a = tick(startTimed(a, sec(60)), sec(65));
  a = release(a, sec(87));
  expect([a.fase, a.duracao, a.valores[a.ultimo ?? -1]]).toEqual(['descansar', 60, 22]);
  expect(secondsLeft(stretchRest(a, 15, sec(90)), sec(90))).toBe(72);
  // Tirar mais do que falta não deixa o relógio negativo.
  expect(secondsLeft(stretchRest(a, -300, sec(90)), sec(90))).toBe(1);
  a = correctLast(a, -2);
  expect(a.valores[a.ultimo ?? -1]).toBe(20);
  a = tick(a, sec(147));
  expect([a.fase, stepAt(a).serie]).toEqual(['fazer', 1]);
  // Segurou até o máximo: para sozinho.
  expect(valuesOf(tick(tick(startTimed(a, sec(150)), sec(155)), sec(185)), stepAt(a).ex)).toEqual([20, 30]);
});

it('pausa de verdade: relógio e duração param, e a isometria recomeça', () => {
  let a = skipExercises(begin(s, forca, FULL, T0), (e) => e.aquecimento, T0);
  a = completeSet(a, 20, sec(30));
  a = pause(a, sec(40));
  expect(tick(a, sec(4000))).toBe(a);
  a = resume(a, sec(4000));
  expect([a.fase, secondsLeft(a, sec(4000))]).toEqual(['descansar', 50]);
  expect(activeMinutes(finish(a, sec(4050)), sec(9999))).toBe(2);
  const holding = tick(startTimed(tick(a, sec(4050)), sec(4060)), sec(4065));
  expect(resume(pause(holding, sec(4070)), sec(4100)).fase).toBe('fazer');
});

it('volta, pula, vai para outro e troca pela alternativa', () => {
  let a = skipExercises(begin(s, forca, FULL, T0), (e) => e.aquecimento, T0);
  const first = stepAt(a).ex;
  a = completeSet(a, 25, sec(30));
  expect(stepAt(undoSet(a, sec(31)))).toMatchObject({ ex: first, serie: 0 });
  const pike = a.exercicios.findIndex((e) => e.nome === 'Pike com pés elevados');
  a = jumpTo(a, pike, sec(40));
  a = completeSet(a, 7, sec(60));
  a = swap(s, { ...a, fase: 'fazer' }, sec(61));
  expect([exerciseAt(a).nome, exerciseAt(a).min, valuesOf(a, pike)]).toEqual(['Pike no solo', 10, []]);
  a = skipExercises(a, (_, i) => i === pike, sec(70));
  expect(a.pulados).toContain(pike);
  // O que ficou para trás volta no fim, sem repetir o pulado.
  const done = play({ ...a, inicio: sec(70) }, () => 6);
  expect([valuesOf(done, first).length, valuesOf(done, pike).length]).toEqual([3, 0]);
  // Aquecimento já feito não vira pulado quando se pula o resto.
  const warm = completeSet(begin(s, forca, FULL, T0), 50, sec(50));
  expect(skipExercises(warm, (e) => e.aquecimento, sec(51)).pulados).toEqual([1, 2, 3, 4, 5]);
  // Voltar ao pulado desfaz o pulo.
  expect(jumpTo(done, pike, sec(9000)).pulados).not.toContain(pike);
});

it('a meta linear sobe uma por vez; o contador já vem pronto', () => {
  const e = { ...planExercise('Dips', { series: 3, linear: true }), maximo: false };
  const log = (data: string, valores: number[], id: string) => {
    s.fitness.sessoes.push({ id, plano: 'p', nome: 'x', data, minutos: 40, previsto: 40, sensacao: null, dores: [], nota: '' });
    s.fitness.workouts.push({ id, exercicio: 'Dips', series: valores.length, reps: Math.max(...valores), carga: null, valores, sessao: id, data, primary: [], secondary: [] });
  };
  expect(goalsFor(s, e, 'p')).toEqual([5, 5, 5]);
  log('2027-01-02', [5, 5, 5], 'a');
  expect(goalsFor(s, e, 'p')).toEqual([6, 5, 5]);
  log('2027-01-04', [6, 5, 5], 'b');
  expect(goalsFor(s, e, 'p')).toEqual([6, 6, 5]);
  log('2027-01-06', [6, 4, 5], 'c');
  expect(goalsFor(s, e, 'p')).toEqual([6, 5, 5]);
  // Outro treino com o mesmo exercício tem a própria conta.
  expect(goalsFor(s, e, 'outro')).toEqual([5, 5, 5]);
  log('2027-01-08', [6, 6, 6], 'd');
  expect(readyFor(s, e)).toBeNull();
  log('2027-01-10', [6, 6, 6], 'e');
  expect(readyFor(s, e)).toBe('Séries de 8 completos');
  const a = { ...begin(s, forca, FULL, T0) };
  expect(counterOf(count(count(a, 1), 1)) - counterOf(a)).toBe(2);
});

it('salva tudo de uma vez: histórico, volume, duração e o bloco da rotina', () => {
  const done = play(begin(s, forca, FULL, new Date(2027, 0, 6, 9, 5).getTime()), (a) => counterOf(a));
  save(s, done, { sensacao: 'no ponto', dores: ['Ombro'], nota: ' bom ' }, done.fim ?? 0);
  expect(s.fitness.sessoes).toMatchObject([{ nome: 'Força de barra e dips', data: '2027-01-06', sensacao: 'no ponto', dores: ['Ombro'], nota: 'bom' }]);
  const pullups = historyOf(s, 'Barra fixa')[0];
  expect(pullups).toMatchObject({ series: 4, reps: 5, valores: [5, 5, 5, 5], primary: ['Costas'], sessao: done.id });
  // Aquecimento não vira registro.
  expect(s.fitness.workouts.map((w) => w.exercicio)).not.toContain('Mobilidade de punhos');
  expect(s.fitness.workouts).toHaveLength(7);
  expect(s.routineCompletion['2027-01-06']).toEqual({ treino: true });
  expect(paceOf(s, forca.id)).toBeGreaterThan(0.6);
  expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s);
});

it('guarda os treinos e recusa números sem sentido', () => {
  const raw = { ...s, fitness: { ...s.fitness, planos: [{ nome: 'X', dias: [1, 9, 1], foco: 'sumiu', exercicios: [{ nome: 'Dips', series: 999, min: 10, max: 2, descanso: -5, tipo: 'xx' }, { nome: ' ' }] }, { nome: '' }], ciclo: 'ontem', caminho: ['mu0', 'mu0', 3] } };
  expect(readState(raw).fitness).toMatchObject({ planos: [{ nome: 'X', dias: [1], foco: null, exercicios: [{ series: 20, min: 10, max: 10, descanso: 0, tipo: 'reps' }] }], ciclo: null, caminho: ['mu0'] });
  // Quem já tinha um layout recebe os blocos novos; quem os tirou depois não recebe de volta.
  const layout = (version: number, blocks: string[]) => readState({ ...s, version, blockLayout: { 'fitness.treinos': blocks } }).blockLayout['fitness.treinos'];
  expect(layout(5, ['treinoHoje', 'planoSemana'])).toEqual(['treinoHoje', 'meusTreinos', 'caminhos', 'planoSemana']);
  expect(layout(5, ['planoSemana'])).toEqual(['meusTreinos', 'caminhos', 'planoSemana']);
  expect(layout(6, ['planoSemana'])).toEqual(['planoSemana']);
});

it('todo exercício dos modelos tem instrução e figura', () => {
  const names = TEMPLATES.flatMap((t) => planFrom(t).exercicios.map((e) => e.nome));
  expect(names.filter((nome) => { const e = findExercise(nome); return !e?.dica || !e.figura; })).toEqual([]);
});
