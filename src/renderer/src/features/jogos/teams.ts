/** Times acompanhados. As cores são as oficiais; `accent` é a que aparece sobre elas.
 * `pre` é a linha pequena acima do apelido nas telas grandes. */
export const TEAMS = {
  lakers: { pre: 'Los Angeles', apelido: 'Lakers', sigla: 'LAL', esporte: 'Basquete', espnId: '13', path: 'basketball/nba', logo: 'nba/500/lal', color: '#552583', accent: '#fdb927', tables: ['nba'] },
  bengals: { pre: 'Cincinnati', apelido: 'Bengals', sigla: 'CIN', esporte: 'Futebol americano', espnId: '4', path: 'football/nfl', logo: 'nfl/500/cin', color: '#d43c06', accent: '#ffffff', tables: ['nfl'] },
  santos: { pre: 'O Peixe', apelido: 'Santos', sigla: 'SAN', esporte: 'Futebol', espnId: '2674', path: 'soccer/all', logo: 'soccer/500/2674', color: '#4a4b55', accent: '#ffffff', tables: ['bra.1', 'bra.camp.paulista'] },
  'man-utd': { pre: 'Manchester', apelido: 'United', sigla: 'MUN', esporte: 'Futebol', espnId: '360', path: 'soccer/all', logo: 'soccer/500/360', color: '#c70101', accent: '#fbe122', tables: ['eng.1', 'uefa.champions'] },
  dodgers: { pre: 'Los Angeles', apelido: 'Dodgers', sigla: 'LAD', esporte: 'Beisebol', espnId: '19', path: 'baseball/mlb', logo: 'mlb/500/lad', color: '#005a9c', accent: '#ffffff', tables: ['mlb'] },
} as const;
export type TeamId = keyof typeof TEAMS;
export const TEAM_IDS = Object.keys(TEAMS) as TeamId[];
export const isTeam = (id: string): id is TeamId => id in TEAMS;

const FULL_NAMES: Record<TeamId, string> = { lakers: 'LA Lakers', bengals: 'Cincinnati Bengals', santos: 'Santos FC', 'man-utd': 'Manchester United', dodgers: 'LA Dodgers' };
export const teamName = (id: TeamId): string => FULL_NAMES[id];

/**
 * Competições: nome em português e quem costuma transmitir no Brasil.
 * A ESPN só informa canais dos Estados Unidos, então a lista vem de guias brasileiros (dez/2026) e pode ser editada na tela do time.
 */
export const COMPETITIONS: Record<string, { nome: string; path: string; canais: string }> = {
  nba: { nome: 'NBA', path: 'basketball/nba', canais: 'NBA League Pass, ESPN, Disney+, Prime Video' },
  nfl: { nome: 'NFL', path: 'football/nfl', canais: 'NFL Game Pass (DAZN), ESPN, Disney+, sportv, ge tv' },
  mlb: { nome: 'MLB', path: 'baseball/mlb', canais: 'MLB.TV, ESPN, Disney+' },
  'eng.1': { nome: 'Premier League', path: 'soccer/eng.1', canais: 'Disney+, ESPN, CazéTV' },
  'eng.fa': { nome: 'Copa da Inglaterra', path: 'soccer/eng.fa', canais: 'Disney+, ESPN' },
  'eng.league_cup': { nome: 'Copa da Liga Inglesa', path: 'soccer/eng.league_cup', canais: 'Disney+, ESPN' },
  'uefa.champions': { nome: 'Champions League', path: 'soccer/uefa.champions', canais: 'HBO Max, TNT, Space' },
  'bra.1': { nome: 'Brasileirão', path: 'soccer/bra.1', canais: 'Premiere, Globo, sportv, ge tv, Record, CazéTV, Prime Video' },
  'bra.camp.paulista': { nome: 'Paulistão', path: 'soccer/bra.camp.paulista', canais: 'HBO Max, Record, CazéTV, TNT' },
  'bra.copa_do_brazil': { nome: 'Copa do Brasil', path: 'soccer/bra.copa_do_brazil', canais: 'Globo, sportv, ESPN, Prime Video' },
  'conmebol.libertadores': { nome: 'Libertadores', path: 'soccer/conmebol.libertadores', canais: 'Disney+, ESPN, Globo, ge tv, Paramount+' },
  'conmebol.sudamericana': { nome: 'Sul-Americana', path: 'soccer/conmebol.sudamericana', canais: 'Disney+, ESPN, TNT Sports' },
};
