import { useSyncExternalStore } from 'react';
import { toISO, toMinutes } from '../../core/dates';
import { blockRange, blocksOn } from '../../core/routine';
import type { ISODate, RoutineBlock, State } from '../../core/types';
import seed from './seed.json';
import { COMPETITIONS, TEAM_IDS, teamName, TEAMS, type TeamId } from './teams';

const API = 'https://site.api.espn.com/apis/site/v2/sports';
/** Pede nomes em português. */
const LANG = 'region=br&lang=pt';
const CACHE_KEY = 'rotina_jogos_2';
const STALE_MS = 6 * 60 * 60 * 1000;
const RETRY_MS = 10 * 60 * 1000;
/** Resultados mais velhos que isso saem do cache. */
const KEEP_MS = 400 * 24 * 60 * 60 * 1000;
const DURATION_MIN = 120;
const CLASH_TAGS = new Set(['trabalho', 'estudo', 'volei', 'futsal']);

export interface Game {
  id: string;
  team: TeamId;
  /** Instante de início em UTC; a tela converte para o fuso do computador. */
  start: string;
  timeKnown: boolean;
  home: boolean;
  opponent: string;
  /** Escudo do adversário no servidor da ESPN, como "nba/500/chi". */
  crest: string | null;
  venue: string | null;
  /** Código da competição (ver COMPETITIONS). */
  comp: string;
  competition: string;
  /** [nosso, deles] quando o jogo terminou */
  score: [number, number] | null;
}

interface EspnSchedule {
  events?: {
    id: string;
    date: string;
    timeValid?: boolean;
    league?: { name?: string; slug?: string };
    seasonType?: { type?: string | number; name?: string };
    competitions?: {
      status?: { type?: { completed?: boolean } };
      venue?: { fullName?: string };
      competitors?: { id: string; homeAway: string; team?: { displayName?: string; logos?: { href: string }[] }; score?: { value?: number } }[];
    }[];
  }[];
}

/** "https://…/i/teamlogos/nba/500/chi.png" vira "nba/500/chi". */
export const crestPath = (href: string | undefined): string | null => /teamlogos\/(.+)\.png/.exec(href ?? '')?.[1] ?? null;

export function parseSchedule(team: TeamId, data: EspnSchedule): Game[] {
  return (data.events ?? []).flatMap((event): Game[] => {
    const match = event.competitions?.[0];
    const us = match?.competitors?.find((c) => c.id === TEAMS[team].espnId);
    const them = match?.competitors?.find((c) => c.id !== TEAMS[team].espnId);
    if (!us || !them?.team?.displayName || Number.isNaN(Date.parse(event.date))) return [];
    const ended = match?.status?.type?.completed === true && us.score?.value !== undefined && them.score?.value !== undefined;
    // Só o futebol tem várias competições; nas ligas americanas a fase vem no tipo da temporada (2 = temporada regular).
    const comp = event.league?.slug ?? TEAMS[team].tables[0];
    const name = COMPETITIONS[comp]?.nome ?? event.league?.name ?? '';
    const phase = event.league || !event.seasonType || String(event.seasonType.type) === '2' ? undefined : event.seasonType.name;
    return [{
      id: event.id,
      team,
      start: event.date,
      timeKnown: event.timeValid !== false,
      home: us.homeAway === 'home',
      opponent: them.team.displayName,
      crest: crestPath(them.team.logos?.[0]?.href),
      venue: match?.venue?.fullName ?? null,
      comp,
      competition: phase ? `${name} · ${phase}` : name,
      score: ended ? [us.score?.value ?? 0, them.score?.value ?? 0] : null,
    }];
  });
}

/* ---------- cache e atualização ---------- */

interface Cache { fetchedAt: number; games: Game[]; status: 'ok' | 'carregando' | 'falhou' }

function readCache(): Cache {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '') as Cache;
    if (Array.isArray(saved.games)) return { ...saved, status: 'ok' };
  } catch { /* sem cache: usa os jogos que vieram com o programa */ }
  return { ...(seed as unknown as Omit<Cache, 'status'>), status: 'ok' };
}

let cache = readCache();
let lastAttempt = 0;
const listeners = new Set<() => void>();
function setCache(next: Cache): void {
  cache = next;
  listeners.forEach((listener) => listener());
}
export const useGames = (): Cache =>
  useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, () => cache);
export const getGames = (): Game[] => cache.games;

async function fetchPage(team: TeamId, query: string): Promise<Game[]> {
  const { path, espnId } = TEAMS[team];
  const response = await fetch(`${API}/${path}/teams/${espnId}/schedule?${query}&${LANG}`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`ESPN respondeu ${response.status} para ${team}`);
  return parseSchedule(team, (await response.json()) as EspnSchedule);
}

async function fetchTeam(team: TeamId): Promise<Game[]> {
  // No futebol, os próximos jogos vêm em uma página separada dos resultados.
  const pages = await Promise.all((TEAMS[team].path === 'soccer/all' ? ['', 'fixture=true'] : ['']).map((q) => fetchPage(team, q)));
  const games = pages.flat();
  // Na virada da temporada a página atual ainda não tem resultados: busca os da anterior.
  const year = new Date().getFullYear();
  for (const season of games.some((g) => g.score) ? [] : [year, year - 1]) {
    const past = await fetchPage(team, `season=${season}`);
    if (past.some((g) => g.score)) return [...past, ...games];
  }
  return games;
}

/** Junta o que chegou ao que já havia. Jogo futuro que sumiu do calendário do time foi remarcado ou cancelado. */
export function mergeGames(known: Game[], updates: { team: TeamId; fresh: Game[] | null }[]): Game[] {
  const byId = new Map(known.map((g) => [`${g.team}-${g.id}`, g]));
  for (const { team, fresh } of updates) {
    if (!fresh) continue;
    for (const [key, g] of byId) if (g.team === team && !g.score) byId.delete(key);
    for (const g of fresh) byId.set(`${g.team}-${g.id}`, g);
  }
  return [...byId.values()].sort((a, b) => a.start.localeCompare(b.start));
}

/** Busca os calendários públicos da ESPN. Um time que falhar mantém os jogos que já tinha. */
export async function refreshGames({ force = false } = {}): Promise<void> {
  if (cache.status === 'carregando') return;
  const now = Date.now();
  if (!force && (now - cache.fetchedAt < STALE_MS || now - lastAttempt < RETRY_MS)) return;
  lastAttempt = now;
  setCache({ ...cache, status: 'carregando' });
  const results = await Promise.allSettled(TEAM_IDS.map(fetchTeam));
  if (results.every((r) => r.status === 'rejected')) {
    setCache({ ...cache, status: 'falhou' });
    return;
  }
  const oldest = new Date(now - KEEP_MS).toISOString();
  const games = mergeGames(cache.games.filter((g) => g.start > oldest), TEAM_IDS.map((team, i) => { const r = results[i]; return { team, fresh: r?.status === 'fulfilled' ? r.value : null }; }));
  setCache({ fetchedAt: Date.now(), games, status: 'ok' });
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: cache.fetchedAt, games }));
  } catch { /* sem espaço para o cache: busca de novo na próxima vez */ }
}

/* ---------- consultas ---------- */

export const gameDay = (game: Game): ISODate => toISO(new Date(game.start));
const clock = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const gameTime = (game: Game): string | null => (game.timeKnown ? clock.format(new Date(game.start)) : null);
export const versus = (game: Game): string => `${teamName(game.team)} ${game.home ? 'x' : '@'} ${game.opponent}`;
export const gamesOn = (games: Game[], date: ISODate): Game[] => games.filter((g) => gameDay(g) === date);
export const isUpcoming = (game: Game, now = Date.now()): boolean =>
  !game.score && Date.parse(game.start) + DURATION_MIN * 60_000 > now;

/** Compromisso da rotina que bate com o horário do jogo. */
export function clash(state: State, game: Game): RoutineBlock | undefined {
  const time = gameTime(game);
  if (!time) return undefined;
  const start = toMinutes(time);
  return blocksOn(state, gameDay(game)).find((b) => {
    if (!b.tag || !CLASH_TAGS.has(b.tag)) return false;
    const range = blockRange(b);
    return start < range.end && start + DURATION_MIN > range.start;
  });
}

/** Quem costuma transmitir no Brasil. O que a pessoa escreveu vale mais que a lista do programa. */
export function channelsFor(state: State, game: Pick<Game, 'comp' | 'start'>): string[] {
  const own = state.canais[game.comp];
  if (!own && game.comp === 'nfl') {
    // Direitos por dia: sportv tem quinta e domingo à noite; a ESPN, segunda à noite.
    const start = new Date(game.start);
    const day = start.getDay();
    if (day === 4 || (day === 0 && start.getHours() >= 20)) return ['sportv', 'Globoplay', 'NFL Game Pass (DAZN)'];
    if (day === 1) return ['ESPN', 'Disney+', 'NFL Game Pass (DAZN)'];
  }
  return (own ?? COMPETITIONS[game.comp]?.canais ?? '').split(',').map((c) => c.trim()).filter(Boolean);
}
