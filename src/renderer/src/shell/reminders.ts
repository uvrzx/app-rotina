import { channelsFor, gameTime, getGames, versus } from '../features/jogos/games';
import { nowMinutes, toISO, toMinutes } from '../core/dates';
import { blocksOn } from '../core/routine';
import { getState } from '../core/store';
import { allEntries, isOpen } from '../core/tasks';
import type { State } from '../core/types';

/** Um lembrete ainda vale até 5 minutos depois da hora (o computador pode ter acabado de acordar). */
const GRACE_MIN = 5;
/** O que já foi avisado hoje. É registro do aparelho, não dado da pessoa: fica fora de desfazer e de backups. */
const SENT_KEY = 'rotina_avisados';

function readSent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

interface Reminder { key: string; title: string; body: string }

export function dueReminders(state: State, now: Date, sent: string[] = [], games = getGames(state)): Reminder[] {
  const today = toISO(now);
  const minutes = nowMinutes(now);
  const found: Reminder[] = [];

  for (const block of blocksOn(state, today)) {
    const start = toMinutes(block.hora_inicio);
    if (minutes >= start && minutes < start + GRACE_MIN) {
      found.push({ key: `${today} bloco ${block.id}`, title: block.nome, body: `Começando agora${block.hora_fim ? `, até ${block.hora_fim}` : ''}` });
    }
  }
  const due = allEntries(state).filter((e) => e.due === today && isOpen(e));
  if (due.length) {
    found.push({
      key: `${today} prazos`,
      title: due.length === 1 ? 'Vence hoje' : `${due.length} prazos vencem hoje`,
      body: due.map((e) => e.title).join(', '),
    });
  }
  for (const game of games) {
    // Instantes, não dia e hora: o aviso de um jogo à 00:00 sai na véspera.
    const wait = Date.parse(game.start) - now.getTime();
    const time = wait > 0 && wait <= state.notif.leadMinutes * 60_000 && gameTime(game);
    if (time) {
      found.push({ key: `${today} jogo ${game.id}`, title: 'Jogo em breve', body: [`${versus(state, game)} às ${time}`, channelsFor(state, game).slice(0, 3).join(', ')].filter(Boolean).join(' · ') });
    }
  }
  return found.filter((r) => !sent.includes(r.key));
}

const allowed = (state: State) => state.notif.enabled && 'Notification' in window && Notification.permission === 'granted';

export async function notify({ title, body }: Omit<Reminder, 'key'>): Promise<void> {
  if (!allowed(getState())) return;
  const options = { body, icon: './icon.svg' };
  const worker = window.rotina ? undefined : await navigator.serviceWorker?.getRegistration();
  if (worker) return worker.showNotification(title, options);
  const notification = new Notification(title, options);
  notification.onclick = () => { if (window.rotina) void window.rotina.showWindow(); else window.focus(); };
}

export async function runReminders(state: State, now: Date): Promise<void> {
  if (!allowed(state)) return;
  const sent = readSent();
  const reminders = dueReminders(state, now, sent);
  if (!reminders.length) return;
  const today = toISO(now);
  // Marca antes de mostrar: um segundo disparo no mesmo minuto não repete o aviso.
  localStorage.setItem(SENT_KEY, JSON.stringify([...sent.filter((k) => k.startsWith(today)), ...reminders.map((r) => r.key)]));
  await Promise.all(reminders.map(notify));
}
