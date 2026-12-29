import { beforeEach, expect, it, vi } from 'vitest';
import { toggleBlock } from '../../src/renderer/src/core/routine';
import { defaultState } from '../../src/renderer/src/core/state';
import { clock, describe as describeTarget, onFocusEnd, pauseFocus, prepareFocus, startFocus, suggestion, type FocusTarget } from '../../src/renderer/src/features/foco/focus';

const MONDAY = '2026-12-28';
const target: FocusTarget = { kind: 'block', id: 'estudo', date: MONDAY };
const saved = () => JSON.parse(localStorage.getItem('rotina_foco') ?? 'null') as { remaining: number; deadline: number | null; minutes: number };

beforeEach(() => { vi.useFakeTimers({ now: new Date(2026, 11, 28, 18, 0) }); });

it('sugere o bloco de agora e pula os já feitos', () => {
  const s = defaultState();
  expect(suggestion(s, new Date())).toEqual(target);
  toggleBlock(s, MONDAY, 'estudo');
  expect(describeTarget(s, target)).toBeUndefined();
  expect(suggestion(s, new Date())).toMatchObject({ id: 'livre' });
});

it('bloco curto usa a própria duração; bloco longo sugere 45 min', () => {
  const s = defaultState();
  expect(describeTarget(s, target)).toEqual({ name: 'Estudo', minutes: 60 });
  expect(describeTarget(s, { ...target, id: 'trabalho2' })?.minutes).toBe(45);
});

it('pausa, retoma de onde parou e avisa uma vez no fim', () => {
  const end = vi.fn();
  onFocusEnd(end);
  prepareFocus(target, 25);
  startFocus(target);
  vi.advanceTimersByTime(10 * 60_000);
  pauseFocus();
  expect(saved()).toMatchObject({ remaining: 15 * 60, deadline: null });
  vi.advanceTimersByTime(60 * 60_000);
  expect(end).not.toHaveBeenCalled();
  startFocus(target);
  vi.advanceTimersByTime(15 * 60_000);
  expect(end).toHaveBeenCalledExactlyOnceWith(target);
  expect(saved()).toMatchObject({ remaining: 0, deadline: null, minutes: 25 });
});

it('escreve o relógio com e sem horas', () => {
  expect([0, 65, 1500, 3661].map(clock)).toEqual(['00:00', '01:05', '25:00', '1:01:01']);
});
