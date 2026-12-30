import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ThemeChoice } from '../../../shared/bridge';

const onHash = (listener: () => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

/** Endereço atual no formato "area/subpágina". */
export function useRoute(): { area: string; sub: string } {
  const hash = useSyncExternalStore(onHash, () => location.hash);
  const [area = '', ...rest] = decodeURIComponent(hash.slice(1)).split('/');
  return { area: area || 'hoje', sub: rest.join('/') };
}
export const go = (route: string): void => { location.hash = route; };
/** Troca de página com os elementos de mesmo view-transition-name deslizando de um lugar ao outro. */
export function glideTo(route: string): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('startViewTransition' in document)) { go(route); return; }
  document.startViewTransition(() => new Promise<void>((done) => {
    // A tela nova é desenhada no próprio evento; o respiro garante que ela já está no documento.
    window.addEventListener('hashchange', () => setTimeout(done), { once: true });
    go(route);
    // Clique repetido no mesmo endereço não dispara o evento: a tela não pode ficar esperando.
    setTimeout(done, 400);
  }));
}

/** Hora atual, renovada a cada 20 s: vira o dia e move o marcador de "agora" sem recarregar. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** O que foi escolhido nesta sessão vale mesmo se não couber no armazenamento. */
const sessionPrefs = new Map<string, string>();
const prefListeners = new Set<() => void>();
const onPref = (listener: () => void) => { prefListeners.add(listener); return () => prefListeners.delete(listener); };
const prefKey = (key: string) => `rotina_pref_${key}`;
export function setPref(key: string, value: string | number | boolean): void {
  const json = JSON.stringify(value);
  sessionPrefs.set(key, json);
  try { localStorage.setItem(prefKey(key), json); } catch { /* sem espaço: vale só nesta sessão */ }
  prefListeners.forEach((listener) => listener());
}
/** Preferência de exibição (visão, filtro, período): fica no aparelho, fora dos dados do usuário. */
export function usePref<T extends string | number | boolean>(key: string, initial: T): [T, (value: T) => void] {
  const saved = useSyncExternalStore(onPref, () => sessionPrefs.get(key) ?? localStorage.getItem(prefKey(key)));
  let value: unknown = null;
  try { value = JSON.parse(saved ?? 'null'); } catch { /* valor ilegível: fica o padrão */ }
  return [typeof value === typeof initial ? (value as T) : initial, (next) => setPref(key, next)];
}

const THEME_KEY = 'rotina2026_theme';
const systemDark = matchMedia('(prefers-color-scheme: dark)');

export const themeChoice = (): ThemeChoice => {
  const saved = localStorage.getItem(THEME_KEY);
  // O visual nasceu escuro: é o padrão de quem não escolheu.
  return saved === 'light' || saved === 'system' ? saved : 'dark';
};
export function applyTheme(choice: ThemeChoice = themeChoice()): void {
  localStorage.setItem(THEME_KEY, choice);
  document.documentElement.dataset['theme'] = choice === 'system' ? (systemDark.matches ? 'dark' : 'light') : choice;
  void window.rotina?.setTheme(choice);
}
systemDark.addEventListener('change', () => { if (themeChoice() === 'system') applyTheme(); });
