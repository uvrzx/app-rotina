import { expect, it } from 'vitest';
import { defaultState, readState } from '../../src/renderer/src/core/state';
import { channelsFor, type Game } from '../../src/renderer/src/features/jogos/games';
import { cell, compare, groupOf, parseFacts, parseTable, recentForm, recordOf, rowOf, soccerFacts, splitRecord } from '../../src/renderer/src/features/jogos/league';
import { COMPETITIONS, TEAMS } from '../../src/renderer/src/features/jogos/teams';
import espn from '../fixtures/espn.json';

const nba = parseTable(espn.nba);
const eng = parseTable(espn.eng);
const game = (id: number, patch: Partial<Game>): Game => ({
  id: String(id), team: 'santos', start: new Date(Date.UTC(2026, 5, id)).toISOString(), timeKnown: true, home: id % 2 === 0, opponent: 'Rival', crest: null, venue: null,
  comp: 'bra.1', competition: 'Brasileirão', score: [1, 0], ...patch,
});

it('lê a tabela, ordena pela posição e acha o grupo do time', () => {
  expect(nba.season).toBe('2026/27');
  expect(groupOf(nba, 'lakers')?.name).toBe('Conferência Oeste');
  expect(groupOf(nba, 'lakers')?.rows.map((r) => r.rank)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  const lakers = rowOf(nba, 'lakers');
  expect(lakers).toMatchObject({ name: 'Lakers', rank: 2, crest: 'nba/500/lal' });
  expect(lakers && [recordOf(lakers), cell(lakers, 'winpercent')]).toEqual(['25V 8D', '75,8']);
  expect([splitRecord('15-2'), splitRecord('6-1-0'), splitRecord('6-1-1')]).toEqual(['15V 2D', '6V 1D', '6V 1E 1D']);
  const united = rowOf(eng, 'man-utd');
  expect(united && [united.rank, recordOf(united)]).toEqual([17, '3V 5E 9D']);
  expect(eng.groups[0]?.rows.at(-1)?.zone?.text).toBe('Rebaixamento');
  expect(rowOf(eng, 'santos')).toBeUndefined();
  expect(parseTable({})).toEqual({ season: '', groups: [] });
});

it('compara com todos os times da competição, não só com o grupo', () => {
  const [pct, scored, conceded, diff] = compare(nba, 'lakers');
  expect(pct).toEqual({ label: 'Aproveitamento', value: '75,8%', rank: 2, of: 30 });
  expect(scored?.label).toBe('Pontos por jogo');
  expect(conceded).toMatchObject({ label: 'Pontos sofridos por jogo', of: 30 });
  expect(diff?.value).toBe('+4,5');
  expect(compare(eng, 'man-utd')[0]).toMatchObject({ value: '27,5%', of: 20 });
  expect(compare(eng, 'santos')).toEqual([]);
});

it('escolhe as estatísticas da liga e escreve à brasileira', () => {
  expect(parseFacts('nba', espn.nbaStats).slice(0, 2)).toEqual([{ label: '% de arremessos', value: '47,9' }, { label: '% de três', value: '36,3' }]);
  expect(parseFacts('mlb', { results: { stats: { categories: [{ name: 'batting', stats: [{ name: 'avg', displayValue: '.257' }] }, { name: 'pitching', stats: [{ name: 'strikeouts', displayValue: '1,521' }] }] } } }))
    .toEqual([{ label: 'Média no bastão', value: '0,257' }, { label: 'Strikeouts', value: '1521' }]);
  expect(parseFacts('nba', {})).toEqual([]);
});

it('no futebol, tira os números dos resultados da última temporada', () => {
  const games = [game(-500, { score: [9, 0] }), game(1, { score: [0, 2] }), game(2, { score: [3, 0] }), game(3, { score: [1, 1] }), game(4, { comp: 'club.friendly', score: [8, 0] }), game(5, { score: null })];
  expect(Object.fromEntries(soccerFacts(games, 'bra.1').map((f) => [f.label, f.value]))).toEqual({
    'Em casa': '1V 0E 0D', Fora: '0V 1E 1D', 'Gols marcados': '4', 'Sem sofrer gol': '1 jogo', 'Passou em branco': '1 jogo', 'Maior vitória': '3 x 0',
  });
  expect(recentForm(games, 2).map((g) => g.id)).toEqual(['2', '3']);
  expect(soccerFacts([], 'bra.1')).toEqual([]);
});

it('diz onde costuma passar: por competição, pelo dia na NFL e pelo que a pessoa escreveu', () => {
  const s = defaultState();
  expect(channelsFor(s, { comp: 'eng.1', start: '2026-12-30T19:30Z' })).toEqual(['Disney+', 'ESPN', 'CazéTV']);
  expect(channelsFor(s, { comp: 'nfl', start: '2027-01-01T01:15Z' })[0]).toBe('sportv'); // quinta à noite
  expect(channelsFor(s, { comp: 'nfl', start: '2026-12-29T01:15Z' })[0]).toBe('ESPN'); // segunda à noite
  expect(channelsFor(s, { comp: 'nfl', start: '2026-12-27T18:00Z' })[0]).toBe('NFL Game Pass (DAZN)'); // domingo à tarde
  expect(channelsFor(s, { comp: 'desconhecida', start: '2026-12-27T18:00Z' })).toEqual([]);
  s.canais['eng.1'] = 'Canal A,  Canal B, ';
  expect(channelsFor(readState(JSON.parse(JSON.stringify(s))), { comp: 'eng.1', start: '' })).toEqual(['Canal A', 'Canal B']);
});

it('toda tabela de time existe na lista de competições', () => {
  expect(Object.values(TEAMS).flatMap((t) => [...t.tables]).filter((c) => !(c in COMPETITIONS))).toEqual([]);
});
