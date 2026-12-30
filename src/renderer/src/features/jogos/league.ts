import { useEffect, useSyncExternalStore } from 'react';
import type { Team } from '../../core/types';
import { crestPath, type Game } from './games';
import { COMPETITIONS, SPORTS, sportId } from './teams';

const API = 'https://site.api.espn.com/apis';
const LANG = 'region=br&lang=pt';
const CACHE_KEY = 'rotina_ligas';
const STALE_MS = 60 * 60 * 1000;
const RETRY_MS = 5 * 60 * 1000;

/* ---------- tabela ---------- */

export interface Row {
  id: string;
  name: string;
  crest: string | null;
  /** Posição dentro do grupo. */
  rank: number;
  /** Valores prontos para mostrar, pelo tipo que a ESPN usa ("wins", "gamesbehind"…). */
  stats: Record<string, string>;
  zone: { color: string; text: string } | null;
}
export interface Group { name: string; rows: Row[] }
export interface Table { season: string; groups: Group[] }

const KEPT = new Set(['gamesplayed', 'wins', 'losses', 'ties', 'points', 'pointsfor', 'pointsagainst', 'pointdifferential', 'winpercent', 'gamesbehind', 'overtimelosses', 'streak', 'home', 'road', 'lasttengames']);
/** Avisos de classificação que a ESPN não traduz. */
const ZONES: Record<string, string> = {
  Relegation: 'Rebaixamento', 'Knockout phase playoffs - seeded': 'Playoffs', 'Knockout phase playoffs - unseeded': 'Playoffs',
  'Classificados para as oitavas de final': 'Oitavas de final', 'Champions League qualifying': 'Pré-Champions',
};

const groupName = (name: string): string => name.replace(/^Group /, 'Grupo ').replace('Conferencia del Leste', 'Conferência Leste').replace('Conferencia del Oeste', 'Conferência Oeste');

interface EspnGroup {
  name?: string;
  children?: EspnGroup[];
  standings?: {
    seasonDisplayName?: string;
    entries?: {
      team: { id: string; displayName?: string; shortDisplayName?: string; logos?: { href: string }[] };
      note?: { color?: string; description?: string };
      stats?: { type?: string; displayValue?: string }[];
    }[];
  };
}

export function parseTable(data: EspnGroup): Table {
  const groups: Group[] = [];
  let season = '';
  const visit = (group: EspnGroup) => {
    group.children?.forEach(visit);
    const entries = group.standings?.entries;
    if (!entries?.length) return;
    season ||= group.standings?.seasonDisplayName ?? '';
    const rows = entries.map((entry): Row => {
      const all = Object.fromEntries((entry.stats ?? []).map((s) => [s.type ?? '', s.displayValue ?? '']));
      const zone = entry.note?.description;
      return {
        id: entry.team.id,
        name: (entry.team.shortDisplayName ?? entry.team.displayName ?? '').trim(),
        crest: crestPath(entry.team.logos?.[0]?.href),
        rank: Number(all['rank'] ?? all['playoffseed']) || 99,
        stats: Object.fromEntries(Object.entries(all).filter(([type, value]) => KEPT.has(type) && value)),
        zone: zone && zone !== 'Eliminado' ? { color: entry.note?.color ?? '#888888', text: ZONES[zone] ?? zone } : null,
      };
    });
    groups.push({ name: groupName(group.name ?? ''), rows: rows.sort((a, b) => a.rank - b.rank) });
  };
  visit(data);
  // Só o número: a competição já aparece no título.
  return { season: /\d{4}(?:[-/]\d{2,4})?/.exec(season)?.[0].replace('-', '/') ?? '', groups };
}

export const groupOf = (table: Table | undefined, team: Team): Group | undefined =>
  table?.groups.find((g) => g.rows.some((r) => r.id === team.espnId));
export const rowOf = (table: Table | undefined, team: Team): Row | undefined => groupOf(table, team)?.rows.find((r) => r.id === team.espnId);

/** "25V 8D"; os empates só aparecem onde existem. */
export const recordOf = (row: Row): string =>
  ([['wins', 'V'], ['ties', 'E'], ['losses', 'D'], ['overtimelosses', 'DP']] as const).filter(([key]) => row.stats[key] && (key === 'wins' || key === 'losses' || row.stats[key] !== '0')).map(([key, letter]) => `${row.stats[key]}${letter}`).join(' ');

/** "15-2" ou "6-1-1" da ESPN no jeito daqui. O terceiro número é empate; no hóquei, derrota na prorrogação. */
export function splitRecord(value: string, team: Team): string {
  const [wins, losses, third] = value.split('-');
  const extra = third && third !== '0';
  const overtime = sportId(team) === 'hockey';
  return [`${wins}V`, extra && !overtime && `${third}E`, `${losses}D`, extra && overtime && `${third}DP`].filter(Boolean).join(' ');
}

/** Valor de uma coluna da tabela, do jeito brasileiro. */
export function cell(row: Row, stat: string): string {
  const value = row.stats[stat] ?? '0';
  return stat === 'winpercent' ? decimal(Number(value) * 100) : value.replace('.', ',');
}

/* ---------- números ---------- */

const toNumber = (value: string | undefined): number => Number((value ?? '').replace(/,/g, ''));
const decimal = (value: number, digits = 1): string => value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const games = (row: Row): number => ['wins', 'losses', 'ties', 'overtimelosses'].reduce((sum, key) => sum + (toNumber(row.stats[key]) || 0), 0);

export interface Compared { label: string; value: string; rank: number; of: number }

/** O desempenho do time e em que lugar isso o deixa entre todos da competição. */
export function compare(table: Table, team: Team): Compared[] {
  const rows = table.groups.flatMap((g) => g.rows).filter((r) => games(r) > 0);
  const mine = rows.find((r) => r.id === team.espnId);
  if (!mine) return [];
  const sport = sportId(team);
  const unit = SPORTS[sport].unidade;
  // Onde a tabela é por pontos, aproveitamento é o que se ganhou do que estava em jogo.
  const perWin = { soccer: 3, hockey: 2 }[sport as string];
  const metrics: { label: string; of: (r: Row) => number; best: 1 | -1; show: (v: number) => string }[] = [
    { label: 'Aproveitamento', best: 1, show: (v) => `${decimal(v)}%`, of: (r) => (perWin ? toNumber(r.stats['points']) / perWin : toNumber(r.stats['wins'])) / games(r) * 100 },
    { label: `${unit} por jogo`, best: 1, show: (v) => decimal(v), of: (r) => toNumber(r.stats['pointsfor']) / games(r) },
    { label: `${unit} sofrid${unit === 'Corridas' ? 'a' : 'o'}s por jogo`, best: -1, show: (v) => decimal(v), of: (r) => toNumber(r.stats['pointsagainst']) / games(r) },
    { label: 'Saldo por jogo', best: 1, show: (v) => `${v > 0 ? '+' : ''}${decimal(v)}`, of: (r) => toNumber(r.stats['pointdifferential']) / games(r) },
  ];
  return metrics.flatMap((m) => {
    const value = m.of(mine);
    if (!Number.isFinite(value)) return [];
    const ahead = rows.filter((r) => (m.of(r) - value) * m.best > 1e-9).length;
    return [{ label: m.label, value: m.show(value), rank: ahead + 1, of: rows.length }];
  });
}

export interface Fact { label: string; value: string }
/** Estatísticas escolhidas de cada liga: categoria, nome na ESPN e rótulo. */
type Pick3 = [categoria: string, nome: string, rotulo: string];
const BASKETBALL: Pick3[] = [['offensive', 'fieldGoalPct', '% de arremessos'], ['offensive', 'threePointPct', '% de três'], ['general', 'avgRebounds', 'Rebotes por jogo'],
  ['offensive', 'avgAssists', 'Assistências por jogo'], ['defensive', 'avgSteals', 'Roubos por jogo'], ['defensive', 'avgBlocks', 'Tocos por jogo']];
const PICKED: Record<string, Pick3[]> = {
  nba: BASKETBALL,
  wnba: BASKETBALL,
  nhl: [['offensive', 'goals', 'Gols'], ['offensive', 'shootingPct', '% de chutes certos'], ['offensive', 'powerPlayGoals', 'Gols em vantagem'],
    ['defensive', 'avgGoalsAgainst', 'Gols sofridos por jogo'], ['defensive', 'savePct', 'Defesas por chute'], ['offensive', 'faceoffPercent', '% de disputas ganhas']],
  nfl: [['passing', 'yardsPerGame', 'Jardas por jogo'], ['passing', 'netPassingYardsPerGame', 'Jardas de passe'], ['rushing', 'rushingYardsPerGame', 'Jardas corridas'],
    ['defensive', 'sacks', 'Sacks'], ['defensiveInterceptions', 'interceptions', 'Interceptações'], ['miscellaneous', 'thirdDownConvPct', '% de 3ª descida']],
  mlb: [['batting', 'avg', 'Média no bastão'], ['batting', 'homeRuns', 'Home runs'], ['batting', 'OPS', 'OPS'],
    ['pitching', 'ERA', 'ERA'], ['pitching', 'strikeouts', 'Strikeouts'], ['pitching', 'WHIP', 'WHIP']],
};
interface EspnStats { results?: { stats?: { categories?: { name?: string; stats?: { name?: string; displayValue?: string }[] }[] } } }

export function parseFacts(comp: string, data: EspnStats): Fact[] {
  const categories = data.results?.stats?.categories ?? [];
  return (PICKED[comp] ?? []).flatMap(([category, name, label]) => {
    const value = categories.find((c) => c.name === category)?.stats?.find((s) => s.name === name)?.displayValue;
    return value ? [{ label, value: value.replace(/,/g, '').replace(/^\./, '0.').replace('.', ',') }] : [];
  });
}

export type Outcome = 'V' | 'E' | 'D';
export const outcome = (score: [number, number]): Outcome => (score[0] > score[1] ? 'V' : score[0] < score[1] ? 'D' : 'E');
const isOfficial = (g: Game): g is Game & { score: [number, number] } => g.score !== null && g.comp !== 'club.friendly';
/** Últimos resultados oficiais, do mais antigo para o mais novo. */
export const recentForm = (played: Game[], count = 5) => played.filter(isOfficial).slice(-count);

/** A ESPN não tem estatística de time no futebol: sai dos próprios resultados. */
export function soccerFacts(played: Game[], comp: string): Fact[] {
  const all = played.filter((g) => g.comp === comp).filter(isOfficial);
  // Uma temporada por vez: o calendário guarda também a anterior.
  const last = all.at(-1);
  const list = all.filter((g) => last && Date.parse(last.start) - Date.parse(g.start) < 330 * 86_400_000);
  if (!list.length) return [];
  const record = (some: typeof list) => (['V', 'E', 'D'] as const).map((o) => `${some.filter((g) => outcome(g.score) === o).length}${o}`).join(' ');
  const count = (n: number) => `${n} ${n === 1 ? 'jogo' : 'jogos'}`;
  const biggest = list.filter((g) => outcome(g.score) === 'V').reduce<(typeof list)[number] | null>((best, g) =>
    (!best || g.score[0] - g.score[1] > best.score[0] - best.score[1] ? g : best), null);
  return [
    { label: 'Em casa', value: record(list.filter((g) => g.home)) },
    { label: 'Fora', value: record(list.filter((g) => !g.home)) },
    { label: 'Gols marcados', value: String(list.reduce((sum, g) => sum + g.score[0], 0)) },
    { label: 'Sem sofrer gol', value: count(list.filter((g) => g.score[1] === 0).length) },
    { label: 'Passou em branco', value: count(list.filter((g) => g.score[0] === 0).length) },
    { label: 'Maior vitória', value: biggest ? `${biggest.score[0]} x ${biggest.score[1]}` : 'nenhuma' },
  ];
}

/* ---------- busca com cache ---------- */

interface Entry { data?: unknown; at: number; triedAt: number; status: 'carregando' | 'ok' | 'falhou' }
export interface Resource<T> { data: T | undefined; status: Entry['status'] }

function readCache(): Map<string, Entry> {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, { data: unknown; at: number }>;
    return new Map(Object.entries(saved).map(([key, { data, at }]) => [key, { data, at, triedAt: 0, status: 'ok' }]));
  } catch {
    return new Map();
  }
}
let entries = readCache();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); };
const LOADING: Entry = { at: 0, triedAt: 0, status: 'carregando' };

function put(key: string, entry: Entry): void {
  entries = new Map(entries).set(key, entry);
  listeners.forEach((listener) => listener());
}

type Parser<T = unknown> = (json: never) => T;
/** O que já apareceu na tela nesta sessão, para o botão Atualizar. */
const seen = new Map<string, Parser>();

export async function load(url: string, parse: Parser, { force = false, stale = STALE_MS } = {}): Promise<void> {
  const now = Date.now();
  const known = entries.get(url) ?? LOADING;
  if (!force && (now - known.at < stale || now - known.triedAt < RETRY_MS)) return;
  put(url, { ...known, triedAt: now, status: known.data ? 'ok' : 'carregando' });
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`ESPN respondeu ${response.status}`);
    put(url, { data: parse((await response.json()) as never), at: Date.now(), triedAt: now, status: 'ok' });
    const saved = [...entries].filter(([, e]) => e.data).map(([key, { data, at }]) => [key, { data, at }]);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(saved)));
  } catch {
    // Sem internet, vale o que já estava guardado.
    const current = entries.get(url) ?? known;
    if (!current.data) put(url, { ...current, status: 'falhou' });
  }
}

export const refreshLeagues = (): void => seen.forEach((parse, url) => void load(url, parse, { force: true }));

function useResource<T>(url: string | null, parse: (json: never) => T): Resource<T> {
  const entry = useSyncExternalStore(subscribe, () => (url ? entries.get(url) : undefined)) ?? LOADING;
  useEffect(() => {
    if (!url) return;
    seen.set(url, parse);
    // A tela pode ficar aberta o dia todo; load só vai à internet quando o dado venceu.
    const run = () => void load(url, parse);
    run();
    const timer = setInterval(run, 60_000);
    return () => clearInterval(timer);
  }, [url, parse]);
  return { data: entry.data as T | undefined, status: entry.status };
}

/** Vários endereços de uma vez. A lista precisa ser sempre a mesma. */
export function useResources<T>(sources: { url: string; parse: Parser<T> }[], stale: number): Resource<T>[] {
  const all = useSyncExternalStore(subscribe, () => entries);
  useEffect(() => { for (const { url, parse } of sources) void load(url, parse, { stale }); }, [sources, stale]);
  return sources.map(({ url }) => { const entry = all.get(url) ?? LOADING; return { data: entry.data as T | undefined, status: entry.status }; });
}

export const useTable = (comp: string): Resource<Table> =>
  useResource(COMPETITIONS[comp] ? `${API}/v2/sports/${COMPETITIONS[comp].path}/standings?${LANG}` : null, parseTable);

const factParsers = Object.fromEntries(Object.keys(PICKED).map((comp) => [comp, (json: never) => parseFacts(comp, json)]));
const noFacts = (): Fact[] => [];
/** Só as ligas americanas têm estatísticas de time; no futebol, ver soccerFacts. */
export function useFacts({ path, espnId, liga }: Team): Resource<Fact[]> {
  const parse = factParsers[liga];
  return useResource(parse ? `${API}/site/v2/sports/${path}/teams/${espnId}/statistics?seasontype=2&${LANG}` : null, parse ?? noFacts);
}
