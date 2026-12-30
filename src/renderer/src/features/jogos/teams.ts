import type { Team } from '../../core/types';

/** O que muda de um esporte para outro, pela primeira parte do endereço na ESPN. */
export const SPORTS = {
  soccer: { nome: 'Futebol', unidade: 'Gols' },
  basketball: { nome: 'Basquete', unidade: 'Pontos' },
  football: { nome: 'Futebol americano', unidade: 'Pontos' },
  baseball: { nome: 'Beisebol', unidade: 'Corridas' },
  hockey: { nome: 'Hóquei', unidade: 'Gols' },
} as const;
export type SportId = keyof typeof SPORTS;
export const sportId = (team: Pick<Team, 'path'>): SportId => {
  const id = team.path.split('/')[0] ?? '';
  return id in SPORTS ? (id as SportId) : 'soccer';
};

interface Competition {
  nome: string;
  path: string;
  /** Quem costuma transmitir no Brasil; vazio quando nenhum guia confirma. */
  canais: string;
  /** Tem tabela de classificação (mata-matas não têm). */
  tabela?: true;
}
const cup = (slug: string, nome: string, canais = ''): [string, Competition] => [slug, { nome, path: `soccer/${slug}`, canais }];
const soccer = (...league: Parameters<typeof cup>): [string, Competition] => [league[0], { ...cup(...league)[1], tabela: true }];

/**
 * Competições: nome em português e quem costuma transmitir no Brasil.
 * A ESPN só informa canais dos Estados Unidos, então a lista vem de guias brasileiros (dez/2026) e pode ser editada na tela do time.
 */
export const COMPETITIONS: Record<string, Competition> = {
  nba: { nome: 'NBA', path: 'basketball/nba', canais: 'NBA League Pass, ESPN, Disney+, Prime Video', tabela: true },
  wnba: { nome: 'WNBA', path: 'basketball/wnba', canais: '', tabela: true },
  nfl: { nome: 'NFL', path: 'football/nfl', canais: 'NFL Game Pass (DAZN), ESPN, Disney+, sportv, ge tv', tabela: true },
  mlb: { nome: 'MLB', path: 'baseball/mlb', canais: 'MLB.TV, ESPN, Disney+', tabela: true },
  nhl: { nome: 'NHL', path: 'hockey/nhl', canais: '', tabela: true },
  ...Object.fromEntries([
    soccer('bra.1', 'Brasileirão', 'Premiere, Globo, sportv, ge tv, Record, CazéTV, Prime Video'),
    soccer('bra.2', 'Série B', 'ESPN, Disney+, RedeTV!, SportyNet'),
    soccer('bra.camp.paulista', 'Paulistão', 'HBO Max, Record, CazéTV, TNT'),
    soccer('bra.camp.carioca', 'Carioca', 'Premiere, Globo, sportv, ge tv'),
    soccer('bra.camp.mineiro', 'Mineiro', 'Premiere, Globo, ge tv'),
    soccer('bra.camp.gaucho', 'Gaúcho', 'Premiere, Globo, sportv'),
    soccer('bra.copa_do_nordeste', 'Copa do Nordeste', 'SportyNet'),
    cup('bra.copa_do_brazil', 'Copa do Brasil', 'Globo, sportv, ESPN, Prime Video'),
    cup('bra.supercopa_do_brazil', 'Supercopa do Brasil'),
    soccer('conmebol.libertadores', 'Libertadores', 'Disney+, ESPN, Globo, ge tv, Paramount+'),
    soccer('conmebol.sudamericana', 'Sul-Americana', 'Disney+, ESPN, TNT Sports'),
    soccer('eng.1', 'Premier League', 'Disney+, ESPN, CazéTV'),
    soccer('eng.2', 'Championship'),
    cup('eng.fa', 'Copa da Inglaterra', 'Disney+, ESPN'),
    cup('eng.league_cup', 'Copa da Liga Inglesa', 'Disney+, ESPN'),
    soccer('esp.1', 'LaLiga', 'CazéTV'),
    cup('esp.copa_del_rey', 'Copa do Rei'),
    soccer('ita.1', 'Série A italiana', 'SportyNet, ESPN, Disney+'),
    soccer('ger.1', 'Bundesliga', 'SportyNet, Xsports, Jovem Pan'),
    soccer('fra.1', 'Ligue 1', 'CazéTV, Xsports'),
    soccer('por.1', 'Campeonato Português'),
    soccer('ned.1', 'Campeonato Holandês'),
    soccer('tur.1', 'Campeonato Turco'),
    soccer('sco.1', 'Campeonato Escocês'),
    soccer('bel.1', 'Campeonato Belga'),
    soccer('arg.1', 'Campeonato Argentino'),
    soccer('uru.1', 'Campeonato Uruguaio'),
    soccer('chi.1', 'Campeonato Chileno'),
    soccer('usa.1', 'MLS'),
    soccer('mex.1', 'Campeonato Mexicano'),
    soccer('ksa.1', 'Campeonato Saudita'),
    soccer('uefa.champions', 'Champions League', 'HBO Max, TNT, Space, SBT'),
    soccer('uefa.europa', 'Europa League'),
    soccer('uefa.europa.conf', 'Conference League'),
    soccer('uefa.nations', 'Liga das Nações'),
    soccer('fifa.world', 'Copa do Mundo', 'CazéTV, Globo, sportv, SBT'),
    soccer('fifa.worldq.conmebol', 'Eliminatórias'),
    soccer('conmebol.america', 'Copa América'),
  ]),
};

/** Ligas em que se pode procurar um time. Quem aparece em mais de uma fica com a primeira. */
export const LEAGUES: { grupo: string; ligas: string[] }[] = [
  { grupo: 'Futebol no Brasil', ligas: ['bra.1', 'bra.2', 'bra.camp.paulista', 'bra.camp.carioca', 'bra.camp.mineiro', 'bra.camp.gaucho', 'bra.copa_do_nordeste'] },
  { grupo: 'Futebol na Europa', ligas: ['eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'por.1', 'ned.1', 'eng.2', 'tur.1', 'sco.1', 'bel.1'] },
  { grupo: 'Futebol no resto do mundo', ligas: ['fifa.world', 'arg.1', 'uru.1', 'chi.1', 'usa.1', 'mex.1', 'ksa.1'] },
  { grupo: 'Ligas americanas', ligas: ['nba', 'nfl', 'mlb', 'nhl', 'wnba'] },
];

/** As competições com tabela que o time disputa: a liga dele e as que aparecem no calendário. */
export const tablesOf = (team: Team, games: { team: string; comp: string }[]): string[] =>
  [...new Set([team.liga, ...games.filter((g) => g.team === team.id && COMPETITIONS[g.comp]?.tabela).map((g) => g.comp)])];
