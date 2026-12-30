import { useMemo, useSyncExternalStore } from 'react';
import { toISO, toMinutes } from '../../core/dates';
import { blockRange, blocksOn } from '../../core/routine';
import { useStore } from '../../core/store';
import { DEFAULT_TEAMS } from '../../core/teams';
import type { ISODate, RoutineBlock, State, Team } from '../../core/types';
import seed from './seed.json';
import { COMPETITIONS } from './teams';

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
  team: string;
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

export function parseSchedule(team: Team, data: EspnSchedule): Game[] {
  return (data.events ?? []).flatMap((event): Game[] => {
    const match = event.competitions?.[0];
    const us = match?.competitors?.find((c) => c.id === team.espnId);
    const them = match?.competitors?.find((c) => c.id !== team.espnId);
    if (!us || !them?.team?.displayName || Number.isNaN(Date.parse(event.date))) return [];
    const ended = match?.status?.type?.completed === true && us.score?.value !== undefined && them.score?.value !== undefined;
    // Só o futebol tem várias competições; nas ligas americanas a fase vem no tipo da temporada (2 = temporada regular).
    const comp = event.league?.slug ?? team.liga;
    const name = COMPETITIONS[comp]?.nome ?? event.league?.name ?? '';
    const phase = event.league || !event.seasonType || String(event.seasonType.type) === '2' ? undefined : event.seasonType.name;
    return [{
      id: event.id,
      team: team.id,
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

interface Cache {
  /** Quando cada time foi buscado: um time novo não espera o prazo dos outros. */
  fetched: Record<string, number>;
  games: Game[];
  status: 'ok' | 'carregando' | 'falhou';
}

/** A versão anterior (e os jogos que vêm com o programa) tinha uma data só, para os times de fábrica. */
const readSaved = (saved: Partial<Cache> & { games: Game[]; fetchedAt?: number }): Cache =>
  ({ games: saved.games, fetched: saved.fetched ?? Object.fromEntries(DEFAULT_TEAMS.map((t) => [t.id, saved.fetchedAt ?? 0])), status: 'ok' });
function readCache(): Cache {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '') as Cache;
    if (Array.isArray(saved.games)) return readSaved(saved);
  } catch { /* sem cache: usa os jogos que vieram com o programa */ }
  return readSaved(seed as unknown as Cache);
}

let cache = readCache();
const attempts = new Map<string, number>();
const inFlight = new Set<string>();
const listeners = new Set<() => void>();
function setCache(next: Cache): void {
  cache = next;
  listeners.forEach((listener) => listener());
}
const ofTeams = (games: Game[], teams: Team[]): Game[] => { const ids = new Set(teams.map((t) => t.id)); return games.filter((g) => ids.has(g.team)); };

export const getGames = (state: State): Game[] => ofTeams(cache.games, state.times);
/** Jogos dos times acompanhados. `fetchedAt` é o do dado mais antigo na tela. */
export function useGames(): { games: Game[]; fetchedAt: number; status: Cache['status'] } {
  const { times } = useStore();
  const current = useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, () => cache);
  return useMemo(() => {
    const dates = times.map((t) => current.fetched[t.id]).filter((at) => at !== undefined);
    return { games: ofTeams(current.games, times), fetchedAt: dates.length ? Math.min(...dates) : 0, status: current.status };
  }, [current, times]);
}

async function fetchPage(team: Team, query: string): Promise<Game[]> {
  const response = await fetch(`${API}/${team.path}/teams/${team.espnId}/schedule?${query}&${LANG}`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`ESPN respondeu ${response.status} para ${team.nome}`);
  return parseSchedule(team, (await response.json()) as EspnSchedule);
}

async function fetchTeam(team: Team): Promise<Game[]> {
  // No futebol, os próximos jogos vêm em uma página separada dos resultados.
  const pages = await Promise.all((team.path === 'soccer/all' ? ['', 'fixture=true'] : ['']).map((q) => fetchPage(team, q)));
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
export function mergeGames(known: Game[], updates: { team: string; fresh: Game[] | null }[]): Game[] {
  const byId = new Map(known.map((g) => [`${g.team}-${g.id}`, g]));
  for (const { team, fresh } of updates) {
    if (!fresh) continue;
    for (const [key, g] of byId) if (g.team === team && !g.score) byId.delete(key);
    for (const g of fresh) byId.set(`${g.team}-${g.id}`, g);
  }
  return [...byId.values()].sort((a, b) => a.start.localeCompare(b.start));
}

/** Busca os calendários públicos da ESPN que venceram. Um time que falhar mantém os jogos que já tinha. */
export async function refreshGames(teams: Team[], { force = false } = {}): Promise<void> {
  const now = Date.now();
  const due = teams.filter((t) => !inFlight.has(t.id) && (force || (now - (cache.fetched[t.id] ?? 0) >= STALE_MS && now - (attempts.get(t.id) ?? 0) >= RETRY_MS)));
  if (!due.length) return;
  for (const t of due) { inFlight.add(t.id); attempts.set(t.id, now); }
  // Quem saiu da lista leva junto a data: se voltar, é buscado de novo.
  const oldest = new Date(now - KEEP_MS).toISOString();
  setCache({
    games: ofTeams(cache.games, teams).filter((g) => g.start > oldest),
    fetched: Object.fromEntries(teams.flatMap((t) => (cache.fetched[t.id] === undefined ? [] : [[t.id, cache.fetched[t.id] ?? 0]]))),
    status: 'carregando',
  });
  const results = await Promise.allSettled(due.map(fetchTeam));
  due.forEach((t) => inFlight.delete(t.id));
  const updates = due.map((t, i) => { const r = results[i]; return { team: t.id, fresh: r?.status === 'fulfilled' ? r.value : null }; });
  const done = updates.filter((u) => u.fresh);
  setCache({
    games: mergeGames(cache.games, updates),
    fetched: { ...cache.fetched, ...Object.fromEntries(done.map((u) => [u.team, Date.now()])) },
    status: inFlight.size ? 'carregando' : done.length ? 'ok' : 'falhou',
  });
  if (!done.length) return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ fetched: cache.fetched, games: cache.games }));
  } catch { /* sem espaço para o cache: busca de novo na próxima vez */ }
}

/* ---------- consultas ---------- */

export const gameDay = (game: Game): ISODate => toISO(new Date(game.start));
const clock = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const gameTime = (game: Game): string | null => (game.timeKnown ? clock.format(new Date(game.start)) : null);
export const versus = (state: State, game: Game): string => `${state.times.find((t) => t.id === game.team)?.nome ?? ''} ${game.home ? 'x' : '@'} ${game.opponent}`;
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
