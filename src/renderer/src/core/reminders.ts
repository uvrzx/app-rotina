import { gameTime, getGames, TEAMS } from '../features/jogos/games';
import { nowMinutes, toISO, toMinutes } from './dates';
import { blocksOn } from './routine';
import { update } from './store';
import { allEntries, isOpen } from './tasks';
import type { State } from './types';

/** Um lembrete ainda vale até 5 minutos depois da hora (o computador pode ter acabado de acordar). */
const GRACE_MIN = 5;

interface Reminder { key: string; title: string; body: string }

export function dueReminders(state: State, now: Date, games = getGames()): Reminder[] {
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
    const time = gameTime(game);
    // Instantes, não dia e hora: o aviso de um jogo à 00:00 sai na véspera.
    const wait = Date.parse(game.start) - now.getTime();
    if (time && wait > 0 && wait <= state.notif.leadMinutes * 60_000) {
      found.push({ key: `${today} jogo ${game.id}`, title: 'Jogo em breve', body: `${TEAMS[game.team].nome} x ${game.opponent} às ${time}` });
    }
  }
  return found.filter((r) => !state.notif.sent.includes(r.key));
}

async function show({ title, body }: Reminder): Promise<void> {
  const options = { body, icon: './icon.svg' };
  const worker = window.rotina ? undefined : await navigator.serviceWorker?.getRegistration();
  if (worker) return worker.showNotification(title, options);
  const notification = new Notification(title, options);
  notification.onclick = () => { if (window.rotina) void window.rotina.showWindow(); else window.focus(); };
}

export async function runReminders(state: State, now: Date): Promise<void> {
  if (!state.notif.enabled || !('Notification' in window) || Notification.permission !== 'granted') return;
  const reminders = dueReminders(state, now);
  if (!reminders.length) return;
  const today = toISO(now);
  // Marca antes de mostrar: um segundo disparo no mesmo minuto não repete o aviso.
  update((s) => { s.notif.sent = [...s.notif.sent.filter((k) => k.startsWith(today)), ...reminders.map((r) => r.key)]; }, { undoable: false });
  await Promise.all(reminders.map(show));
}
