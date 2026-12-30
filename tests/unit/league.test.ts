import { expect, it } from 'vitest';
import { defaultState, readState } from '../../src/renderer/src/core/state';
import { channelsFor, type Game } from '../../src/renderer/src/features/jogos/games';
import { cell, compare, groupOf, parseFacts, parseTable, recentForm, recordOf, rowOf, soccerFacts, splitRecord } from '../../src/renderer/src/features/jogos/league';
import { searchTeams, parseTeams, sameTeam } from '../../src/renderer/src/features/jogos/catalog';
import { COMPETITIONS, LEAGUES, tablesOf } from '../../src/renderer/src/features/jogos/teams';
import { DEFAULT_TEAMS, luminance, pickColors, readTeam, teamStyle } from '../../src/renderer/src/core/teams';
import espn from '../fixtures/espn.json';

const team = (id: string) => DEFAULT_TEAMS.find((t) => t.id === id)!;
const bruins = { ...team('lakers'), id: 'nhl-1', path: 'hockey/nhl', liga: 'nhl', espnId: '1' };
const nba = parseTable(espn.nba);
const eng = parseTable(espn.eng);
const game = (id: number, patch: Partial<Game>): Game => ({
  id: String(id), team: 'santos', start: new Date(Date.UTC(2026, 5, id)).toISOString(), timeKnown: true, home: id % 2 === 0, opponent: 'Rival', crest: null, venue: null,
  comp: 'bra.1', competition: 'Brasileirão', score: [1, 0], ...patch,
});

it('lê a tabela, ordena pela posição e acha o grupo do time', () => {
  expect(nba.season).toBe('2026/27');
  expect(groupOf(nba, team('lakers'))?.name).toBe('Conferência Oeste');
  expect(groupOf(nba, team('lakers'))?.rows.map((r) => r.rank)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  const lakers = rowOf(nba, team('lakers'));
  expect(lakers).toMatchObject({ name: 'Lakers', rank: 2, crest: 'nba/500/lal' });
  expect(lakers && [recordOf(lakers), cell(lakers, 'winpercent')]).toEqual(['25V 8D', '75,8']);
  expect([splitRecord('15-2', team('lakers')), splitRecord('6-1-0', team('bengals')), splitRecord('6-1-1', team('bengals')), splitRecord('15-2-2', bruins)]).toEqual(['15V 2D', '6V 1D', '6V 1E 1D', '15V 2D 2DP']);
  const united = rowOf(eng, team('man-utd'));
  expect(united && [united.rank, recordOf(united)]).toEqual([17, '3V 5E 9D']);
  expect(eng.groups[0]?.rows.at(-1)?.zone?.text).toBe('Rebaixamento');
  expect(rowOf(eng, team('santos'))).toBeUndefined();
  expect(parseTable({})).toEqual({ season: '', groups: [] });
});

it('compara com todos os times da competição, não só com o grupo', () => {
  const [pct, scored, conceded, diff] = compare(nba, team('lakers'));
  expect(pct).toEqual({ label: 'Aproveitamento', value: '75,8%', rank: 2, of: 30 });
  expect(scored?.label).toBe('Pontos por jogo');
  expect(conceded).toMatchObject({ label: 'Pontos sofridos por jogo', of: 30 });
  expect(diff?.value).toBe('+4,5');
  expect(compare(eng, team('man-utd'))[0]).toMatchObject({ value: '27,5%', of: 20 });
  expect(compare(eng, team('santos'))).toEqual([]);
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

it('no hóquei, conta pontos e derrotas na prorrogação', () => {
  const nhl = parseTable({ children: [{ name: 'Conferência Leste', standings: { entries: [
    { team: { id: '1', displayName: 'Boston Bruins' }, stats: [['wins', '30'], ['losses', '6'], ['overtimelosses', '3'], ['points', '63'], ['pointsfor', '164'], ['pointsagainst', '85'], ['pointdifferential', '+79'], ['playoffseed', '1']].map(([type, displayValue]) => ({ type, displayValue })) },
  ] } }] });
  const row = rowOf(nhl, bruins);
  expect(row && recordOf(row)).toBe('30V 6D 3DP');
  expect(compare(nhl, bruins).slice(0, 2)).toEqual([{ label: 'Aproveitamento', value: '80,8%', rank: 1, of: 1 }, { label: 'Gols por jogo', value: '4,2', rank: 1, of: 1 }]);
});

it('monta times a partir das listas da ESPN e procura sem ligar para acentos', () => {
  const brasil = parseTeams('bra.1', espn.brTeams);
  const west = parseTeams('nba', espn.nbaTeams);
  const all = [...brasil, ...west];
  expect(brasil.find((t) => t.nome === 'Flamengo')).toEqual({ id: 'soccer-819', nome: 'Flamengo', apelido: 'Flamengo', pre: '', sigla: 'FLA', espnId: '819', path: 'soccer/all', liga: 'bra.1', logo: 'soccer/500/819', color: '#C60000', accent: '#ffffff' });
  expect(west.find((t) => t.apelido === 'Warriors')).toMatchObject({ id: 'nba-9', nome: 'Golden State Warriors', pre: 'Golden State', path: 'basketball/nba', logo: 'nba/500/gs' });
  expect(searchTeams(all, 'gremio').map((t) => t.nome)).toEqual(['Grêmio']);
  expect(searchTeams(all, 'brasileirao fla')[0]?.nome).toBe('Flamengo');
  expect(searchTeams(all, '', 'nba')).toHaveLength(west.length);
  expect(searchTeams(all, 'nao existe')).toEqual([]);
  // O Lakers de fábrica tem outro id, mas é o mesmo time.
  expect(west.filter((t) => sameTeam(t, team('lakers'))).map((t) => t.apelido)).toEqual(['Lakers']);
  expect(parseTeams('bra.1', {})).toEqual([]);
});

it('escolhe cores que deixam o texto legível', () => {
  expect(pickColors('000000', 'fafafc')).toEqual({ color: '#4a4b55', accent: '#fafafc' });
  expect(pickColors('ffffff', '1B4D3E').color).toBe('#1B4D3E');
  expect(pickColors('fdb927', '1d428a')).toEqual({ color: '#1d428a', accent: '#fdb927' });
  expect(pickColors('f28800', 'ffffff').color).toBe('#f28800');
  expect(pickColors(undefined, undefined)).toEqual({ color: '#4a4b55', accent: '#ffffff' });
  for (const color of ['#ffffff', '#000000', '#ffff00', '#0093EC']) {
    const style = teamStyle({ color, accent: color });
    expect(1.05 / (luminance(style['--team']) + 0.05)).toBeGreaterThan(4.5);
    expect((luminance(style['--accent']) + 0.05) / (luminance('#14110a') + 0.05)).toBeGreaterThan(4.5);
  }
  // As cores de fábrica já cabem: nada muda nelas.
  for (const t of DEFAULT_TEAMS) expect(teamStyle(t)).toEqual({ '--team': t.color, '--accent': t.accent });
});

it('guarda os times escolhidos e recusa dados fora do formato', () => {
  const s = defaultState();
  const old = readState({ ...s, version: 4, times: undefined });
  expect(old.times.map((t) => t.id)).toEqual(['lakers', 'bengals', 'santos', 'man-utd', 'dodgers']);
  expect(readState({ ...s, times: [] }).times).toEqual([]);
  expect(readState({ ...s, times: [team('santos'), team('santos')] }).times).toHaveLength(1);
  expect(readTeam({ ...team('santos') })).toEqual(team('santos'));
  expect(readTeam({ ...team('santos'), path: '../../x' })).toBeNull();
  expect(readTeam({ ...team('santos'), color: 'red;}', logo: 'https://x/y.png' })).toMatchObject({ color: '#4a4b55', logo: null });
});

it('mostra a tabela da liga e das outras competições do calendário', () => {
  expect(tablesOf(team('santos'), [game(1, {}), game(2, { comp: 'bra.camp.paulista' }), game(3, { comp: 'bra.copa_do_brazil' }), game(4, { team: 'lakers', comp: 'nba' })])).toEqual(['bra.1', 'bra.camp.paulista']);
  expect([...DEFAULT_TEAMS.map((t) => t.liga), ...LEAGUES.flatMap((g) => g.ligas)].filter((c) => !COMPETITIONS[c]?.tabela)).toEqual([]);
});
