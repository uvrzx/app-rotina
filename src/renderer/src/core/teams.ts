import type { Team } from './types';

/** Os times que vêm com o programa. `pre` é a linha pequena acima do apelido nas telas grandes. */
export const DEFAULT_TEAMS: Team[] = [
  { id: 'lakers', nome: 'LA Lakers', pre: 'Los Angeles', apelido: 'Lakers', sigla: 'LAL', espnId: '13', path: 'basketball/nba', liga: 'nba', logo: 'nba/500/lal', color: '#552583', accent: '#fdb927' },
  { id: 'bengals', nome: 'Cincinnati Bengals', pre: 'Cincinnati', apelido: 'Bengals', sigla: 'CIN', espnId: '4', path: 'football/nfl', liga: 'nfl', logo: 'nfl/500/cin', color: '#d43c06', accent: '#ffffff' },
  { id: 'santos', nome: 'Santos FC', pre: 'O Peixe', apelido: 'Santos', sigla: 'SAN', espnId: '2674', path: 'soccer/all', liga: 'bra.1', logo: 'soccer/500/2674', color: '#4a4b55', accent: '#ffffff' },
  { id: 'man-utd', nome: 'Manchester United', pre: 'Manchester', apelido: 'United', sigla: 'MUN', espnId: '360', path: 'soccer/all', liga: 'eng.1', logo: 'soccer/500/360', color: '#c70101', accent: '#fbe122' },
  { id: 'dodgers', nome: 'LA Dodgers', pre: 'Los Angeles', apelido: 'Dodgers', sigla: 'LAD', espnId: '19', path: 'baseball/mlb', liga: 'mlb', logo: 'mlb/500/lad', color: '#005a9c', accent: '#ffffff' },
];

const isColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

/** Lê um time salvo ou importado. Endereço e cor entram em URLs e no CSS: o que foge do formato é recusado. */
export function readTeam(raw: Record<string, unknown>): Team | null {
  const text = (key: string) => (typeof raw[key] === 'string' ? raw[key].trim() : '');
  const team: Team = {
    id: text('id'), nome: text('nome'), pre: text('pre'), apelido: text('apelido') || text('nome'), sigla: text('sigla'), espnId: text('espnId'), path: text('path'), liga: text('liga'),
    logo: /^[\w-]+\/500\/[\w-]+$/.test(text('logo')) ? text('logo') : null,
    color: isColor(raw['color']) ? raw['color'] : '#4a4b55', accent: isColor(raw['accent']) ? raw['accent'] : '#ffffff',
  };
  return /^[\w-]+$/.test(team.id) && /^\d+$/.test(team.espnId) && /^[a-z]+\/[a-z.-]+$/.test(team.path) && team.liga && team.nome ? team : null;
}

/* ---------- cores ---------- */

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Luminância relativa da WCAG: 0 é preto, 1 é branco. */
export function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = channels(hex).map((c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Clareia ou escurece só o necessário para a luminância caber entre os limites. */
function fit(hex: string, min: number, max: number): string {
  const target = luminance(hex) < min ? 255 : 0;
  let color = hex;
  for (let step = 1; step <= 50 && (luminance(color) < min || luminance(color) > max); step++) {
    color = `#${channels(hex).map((c) => Math.round(c + (target - c) * step / 50).toString(16).padStart(2, '0')).join('')}`;
  }
  return color;
}
/** Cores prontas para a tela: texto branco sempre legível sobre a do time, e texto escuro sobre a de destaque. */
export const teamStyle = (team: Pick<Team, 'color' | 'accent'>) => ({ '--team': fit(team.color, 0.03, 0.18), '--accent': fit(team.accent, 0.25, 1) });

/** Escolhe palco e destaque entre as duas cores que a ESPN informa, com ou sem #. */
export function pickColors(...given: (string | undefined)[]): Pick<Team, 'color' | 'accent'> {
  const colors = given.map((c) => `#${c}`).filter(isColor);
  // Preto e branco não pintam um palco, e amarelo escurecido vira marrom: vale a cor que já nasce escura, ou o grafite.
  const between = (min: number, max: number) => colors.find((c) => luminance(c) > min && luminance(c) < max);
  const color = between(0.004, 0.3) ?? between(0.3, 0.55) ?? '#4a4b55';
  return { color, accent: colors.find((c) => c !== color && luminance(c) > 0.3) ?? '#ffffff' };
}
