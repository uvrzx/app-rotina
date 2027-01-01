import { describe, expect, it } from 'vitest';
import { defaultState, readState } from '../../src/renderer/src/core/state';
import v1 from '../fixtures/v1.json';

describe('leitura de dados salvos', () => {
  it('migra a versão 1 sem perder nada que a pessoa criou', () => {
    const s = readState(v1);
    expect(s.workTasks).toHaveLength(v1.workTasks.length);
    expect(s.finance.transacoes).toHaveLength(v1.finance.transacoes.length);
    expect(s.finance.orcamentos).toEqual(v1.finance.orcamentos);
    expect(s.fitness.workouts).toHaveLength(v1.fitness.workouts.length);
    expect(s.fitness.medidas).toHaveLength(6);
    expect(s.habitLog).toEqual(v1.habitLog);
    expect(s.routineCompletion).toEqual(v1.routineCompletion);
    expect(Object.values(s.customTabs)[0]?.lists[0]?.tasks[0]?.titulo).toBe('Pintar parede');
    expect(s.navConfig.find((n) => n.id === 'pessoal')?.label).toBe('Vida');
  });

  it('guarda só os títulos que foram renomeados', () => {
    expect(readState(v1).uiLabels).toEqual({ cardTimeline: 'Minha linha do dia' });
  });

  it('mantém a ordem dos blocos da versão 1 e acrescenta os novos', () => {
    expect(readState(v1).blockLayout['hoje']).toEqual(['agora', 'jogosHoje', 'progresso', 'timeline', 'habitosRapidos', 'atalhos']);
  });

  it('da versão 2, renova a ordem de Hoje só de quem não mexeu nela', () => {
    const v2 = (hoje: string[]) => ({ ...defaultState(), version: 2, nome: undefined, blockLayout: { hoje, 'fitness.treinos': ['volumeSemanal'] } });
    const untouched = readState(v2(['agora', 'progresso', 'prazosHoje', 'jogosHoje', 'timeline', 'habitosRapidos', 'atalhos']));
    expect(untouched.blockLayout).toMatchObject({ hoje: defaultState().blockLayout['hoje'], 'fitness.treinos': ['treinoHoje', 'meusTreinos', 'caminhos', 'volumeSemanal'] });
    expect(untouched.nome).toBe('');
    expect(readState(v2(['timeline', 'agora'])).blockLayout['hoje']).toEqual(['timeline', 'agora']);
  });

  it('Jogos vira Esportes, a não ser que a pessoa tenha dado outro nome', () => {
    const v3 = (label: string) => readState({ ...defaultState(), version: 3, navConfig: [{ id: 'jogos', label, visible: true, order: 6 }] }).navConfig.find((n) => n.id === 'jogos')?.label;
    expect([v3('Jogos'), v3('Meus times')]).toEqual(['Esportes', 'Meus times']);
  });

  it('usa o grupo antigo quando o treino não tinha músculos', () => {
    expect(readState(v1).fitness.workouts.find((w) => w.exercicio === 'Supino reto')?.primary).toEqual(['Peito']);
  });

  it('ler o que acabou de gravar não muda nada', () => {
    const s = readState(v1);
    expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s);
    const fresh = defaultState();
    expect(readState(JSON.parse(JSON.stringify(fresh)))).toEqual(fresh);
  });

  it('descarta valores estragados e fica com o resto', () => {
    const s = readState({
      workTasks: [null, 7, { titulo: '  ' }, { titulo: 'ok', prazo: '2026-02-31', status: 'xx', tier: 9, board: 'sumiu' }],
      habitLog: { '2026-01-01': { agua: 'done', b: 'nope' }, x: null },
      finance: { transacoes: [{ tipo: 'despesa', valor: 'abc', data: '2026-01-01' }, { tipo: 'despesa', valor: 10, data: '2026-01-01' }], orcamentos: { A: -5, B: 20 } },
      routine: 'quebrado', customTabs: [], blockSizes: { hoje: { agora: 99, timeline: 5 } },
    });
    expect(s.workTasks).toMatchObject([{ titulo: 'ok', prazo: null, status: 'a_fazer', tier: 'normal', board: s.workBoards[0]?.id }]);
    expect(s.habitLog['2026-01-01']).toEqual({ agua: 'done' });
    expect(s.finance.transacoes).toHaveLength(1);
    expect(s.finance.orcamentos).toEqual({ B: 20 });
    expect(s.routine).toHaveLength(7);
    expect(s.blockSizes).toEqual({ hoje: { timeline: 5 } });
  });

  it('recusa arquivos de outra coisa e de versões futuras', () => {
    for (const other of [null, [], 'x', {}, { nome: 'outro app' }]) expect(() => readState(other)).toThrow('não é um backup');
    expect(() => readState({ ...defaultState(), version: 7 })).toThrow('versão mais nova');
  });
});
