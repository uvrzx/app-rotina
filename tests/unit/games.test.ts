import { expect, it } from 'vitest';
import { dueReminders } from '../../src/renderer/src/shell/reminders';
import { DEFAULT_TEAMS } from '../../src/renderer/src/core/teams';
import { defaultState } from '../../src/renderer/src/core/state';
import { clash, gameDay, gameTime, isUpcoming, mergeGames, parseSchedule, type Game } from '../../src/renderer/src/features/jogos/games';

const bengals = DEFAULT_TEAMS.find((t) => t.id === 'bengals')!;
const espn = (id: string, date: string, extra = {}) => ({
  id, date, competitions: [{ status: { type: { completed: false } }, competitors: [
    { id: '4', homeAway: 'home', team: { displayName: 'Cincinnati Bengals' } }, { id: '33', homeAway: 'away', team: { displayName: 'Baltimore Ravens' } },
  ] }], ...extra,
});
const game = (id: string, start: string, patch: Partial<Game> = {}): Game =>
  ({ id, team: 'bengals', start, timeKnown: true, home: true, opponent: 'Ravens', crest: null, venue: null, comp: 'nfl', competition: 'NFL', score: null, ...patch });

it('converte o calendário da ESPN para o fuso do computador', () => {
  const [g] = parseSchedule(bengals, { events: [espn('1', '2027-01-01T01:15Z')] });
  expect(g && [gameDay(g), gameTime(g), g.home, g.opponent]).toEqual(['2026-12-31', '21:15', true, 'Baltimore Ravens']);
  expect(parseSchedule(bengals, { events: [espn('1', 'sem data'), { id: '2', date: '2027-01-01T01:15Z' }] })).toEqual([]);
  expect(parseSchedule(bengals, {})).toEqual([]);
});

it('troca jogos remarcados, guarda resultados e não mexe em time que falhou', () => {
  const known = [game('velho', '2027-01-10T18:00Z'), game('fim', '2026-12-01T18:00Z', { score: [20, 10] }), game('x', '2027-01-02T18:00Z', { team: 'lakers' })];
  const merged = mergeGames(known, [{ team: 'bengals', fresh: [game('novo', '2027-01-11T18:00Z')] }, { team: 'lakers', fresh: null }]);
  expect(merged.map((g) => g.id)).toEqual(['fim', 'x', 'novo']);
});

it('avisa conflito com trabalho, mas não com horário livre', () => {
  const s = defaultState();
  expect(clash(s, game('a', '2026-12-28T19:00Z'))?.nome).toBe('Trabalho');
  expect(clash(s, game('b', '2026-12-29T00:00Z'))).toBeUndefined();
  expect(clash(s, game('c', '2026-12-28T19:00Z', { timeKnown: false }))).toBeUndefined();
  expect(isUpcoming(game('a', '2026-12-28T19:00Z'), Date.parse('2026-12-28T20:00Z'))).toBe(true);
});

it('lembra uma vez de blocos, prazos e jogos', () => {
  const s = defaultState();
  s.personal.objetivos.push({ id: 'o', texto: 'Matrícula', valor: null, data: '2026-12-28', status: 'a_fazer', compartilhada: false, mensal: false });
  const at = new Date(2026, 11, 28, 12, 2);
  const found = dueReminders(s, at, [], [game('a', '2026-12-28T16:10Z')]);
  expect(found.map((r) => r.title)).toEqual(['Almoço', 'Vence hoje', 'Jogo em breve']);
  expect(dueReminders(s, at, found.map((r) => r.key), [])).toEqual([]);
  const midnight = game('m', '2026-12-29T04:00Z');
  expect(dueReminders(s, new Date(2026, 11, 28, 23, 50), [], [midnight]).map((r) => r.title)).toContain('Jogo em breve');
  expect(dueReminders(s, new Date(2026, 11, 29, 0, 0), [], [midnight]).map((r) => r.title)).not.toContain('Jogo em breve');
  expect(dueReminders(s, new Date(2026, 11, 28, 12, 6), [], []).map((r) => r.title)).toEqual(['Vence hoje']);
});
