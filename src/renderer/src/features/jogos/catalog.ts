import { fold } from '../../core/labels';
import { pickColors } from '../../core/teams';
import type { Team } from '../../core/types';
import { crestPath } from './games';
import { load, useResources } from './league';
import { COMPETITIONS, LEAGUES } from './teams';

interface EspnTeams {
  sports?: { leagues?: { teams?: { team?: {
    id: string; displayName?: string; shortDisplayName?: string; name?: string; location?: string; abbreviation?: string;
    color?: string; alternateColor?: string; logos?: { href: string }[];
  } }[] }[] }[];
}

export function parseTeams(liga: string, data: EspnTeams): Team[] {
  const league = COMPETITIONS[liga]?.path ?? '';
  const isSoccer = league.startsWith('soccer/');
  return (data.sports?.[0]?.leagues?.[0]?.teams ?? []).flatMap(({ team: t }): Team[] => {
    const nome = t?.displayName?.trim();
    if (!t || !nome) return [];
    // Nas ligas americanas a cidade vem separada do apelido; no futebol o nome é um só.
    const apelido = (isSoccer ? t.shortDisplayName : t.name)?.trim() || nome;
    return [{
      id: `${isSoccer ? 'soccer' : liga}-${t.id}`, nome, apelido, pre: isSoccer ? '' : (t.location ?? '').trim(), sigla: t.abbreviation ?? apelido, espnId: t.id,
      path: isSoccer ? 'soccer/all' : league, liga, logo: crestPath(t.logos?.[0]?.href), ...pickColors(t.color, t.alternateColor),
    }];
  });
}

export const sameTeam = (a: Pick<Team, 'path' | 'espnId'>, b: Pick<Team, 'path' | 'espnId'>): boolean => a.path === b.path && a.espnId === b.espnId;

const LISTS = LEAGUES.flatMap((g) => g.ligas).map((liga) => ({
  url: `https://site.api.espn.com/apis/site/v2/sports/${COMPETITIONS[liga]?.path}/teams?limit=400&region=br&lang=pt`,
  parse: (json: never) => parseTeams(liga, json),
}));
/** Quem sobe, desce ou estreia muda uma vez por ano: uma semana de cache basta. */
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const refreshCatalog = (): void => LISTS.forEach(({ url, parse }) => void load(url, parse, { force: true }));

export function useCatalog(): { teams: Team[]; loading: boolean; failed: boolean } {
  const lists = useResources(LISTS, WEEK_MS);
  const known = new Map<string, Team>();
  for (const team of lists.flatMap((l) => l.data ?? [])) if (!known.has(team.id)) known.set(team.id, team);
  return { teams: [...known.values()], loading: lists.some((l) => l.status === 'carregando'), failed: lists.every((l) => l.status === 'falhou') };
}

/** Procura por nome, cidade, sigla ou liga, sem ligar para acentos. Quem começa com o que foi digitado vem antes. */
export function searchTeams(teams: Team[], query: string, liga = ''): Team[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const first = words[0] ?? '';
  return teams
    .filter((t) => !liga || t.liga === liga)
    .flatMap((team) => {
      const text = fold(`${team.apelido} ${team.nome} ${team.sigla} ${COMPETITIONS[team.liga]?.nome ?? ''}`);
      return words.every((w) => text.includes(w)) ? [{ team, starts: first !== '' && (fold(team.apelido).startsWith(first) || fold(team.nome).startsWith(first)) }] : [];
    })
    .sort((a, b) => Number(b.starts) - Number(a.starts))
    .map(({ team }) => team);
}
