import { useSyncExternalStore } from 'react';
import { toISO, toMinutes } from '../../core/dates';
import { blockRange, blocksOn } from '../../core/routine';
import type { ISODate, RoutineBlock, State } from '../../core/types';
import seed from './seed.json';

const API = 'https://site.api.espn.com/apis/site/v2/sports';
const CACHE_KEY = 'rotina_jogos';
const STALE_MS = 6 * 60 * 60 * 1000;
const RETRY_MS = 10 * 60 * 1000;
const DURATION_MIN = 120;
const CLASH_TAGS = new Set(['trabalho', 'estudo', 'volei', 'futsal']);

export const TEAMS = {
  lakers: { nome: 'LA Lakers', sigla: 'LAL', liga: 'NBA', espnId: '13', paths: ['basketball/nba/teams/13/schedule'] },
  bengals: { nome: 'Cincinnati Bengals', sigla: 'CIN', liga: 'NFL', espnId: '4', paths: ['football/nfl/teams/4/schedule'] },
  santos: {
    nome: 'Santos FC', sigla: 'SAN', liga: 'Futebol', espnId: '2674',
    paths: ['soccer/all/teams/2674/schedule', 'soccer/all/teams/2674/schedule?fixture=true'],
  },
  'man-utd': {
    nome: 'Manchester United', sigla: 'MUN', liga: 'Futebol', espnId: '360',
    paths: ['soccer/all/teams/360/schedule', 'soccer/all/teams/360/schedule?fixture=true'],
  },
  dodgers: { nome: 'LA Dodgers', sigla: 'LAD', liga: 'MLB', espnId: '19', paths: ['baseball/mlb/teams/19/schedule'] },
} as const;
export type TeamId = keyof typeof TEAMS;
export const TEAM_IDS = Object.keys(TEAMS) as TeamId[];

export interface Game {
  id: string;
  team: TeamId;
  /** Instante de início em UTC; a tela converte para o fuso do computador. */
  start: string;
  timeKnown: boolean;
  home: boolean;
  opponent: string;
  competition: string;
  /** [nosso, deles] quando o jogo terminou */
  score: [number, number] | null;
}

interface EspnSchedule {
  events?: {
    id: string;
    date: string;
    timeValid?: boolean;
    league?: { name?: string };
    seasonType?: { name?: string };
    competitions?: {
      status?: { type?: { completed?: boolean } };
      competitors?: { id: string; homeAway: string; team?: { displayName?: string }; score?: { value?: number } }[];
    }[];
  }[];
}

export function parseSchedule(team: TeamId, data: EspnSchedule): Game[] {
  return (data.events ?? []).flatMap((event): Game[] => {
    const match = event.competitions?.[0];
    const us = match?.competitors?.find((c) => c.id === TEAMS[team].espnId);
    const them = match?.competitors?.find((c) => c.id !== TEAMS[team].espnId);
    if (!us || !them?.team?.displayName || Number.isNaN(Date.parse(event.date))) return [];
    const ended = match?.status?.type?.completed === true && us.score?.value !== undefined && them.score?.value !== undefined;
    const phase = event.seasonType?.name;
    return [{
      id: event.id,
      team,
      start: event.date,
      timeKnown: event.timeValid !== false,
      home: us.homeAway === 'home',
      opponent: them.team.displayName,
      competition: event.league?.name ?? (phase && phase !== 'Regular Season' ? `${TEAMS[team].liga} · ${phase}` : TEAMS[team].liga),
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

async function fetchTeam(team: TeamId): Promise<Game[]> {
  const pages = await Promise.all(TEAMS[team].paths.map(async (path) => {
    const response = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`ESPN respondeu ${response.status} para ${team}`);
    return parseSchedule(team, (await response.json()) as EspnSchedule);
  }));
  return pages.flat();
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
  const games = mergeGames(cache.games, TEAM_IDS.map((team, i) => { const r = results[i]; return { team, fresh: r?.status === 'fulfilled' ? r.value : null }; }));
  setCache({ fetchedAt: Date.now(), games, status: 'ok' });
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: cache.fetchedAt, games }));
  } catch { /* sem espaço para o cache: busca de novo na próxima vez */ }
}

/* ---------- consultas ---------- */

export const gameDay = (game: Game): ISODate => toISO(new Date(game.start));
const clock = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const gameTime = (game: Game): string | null => (game.timeKnown ? clock.format(new Date(game.start)) : null);
export const versus = (game: Game): string => `${TEAMS[game.team].nome} ${game.home ? 'x' : '@'} ${game.opponent}`;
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
