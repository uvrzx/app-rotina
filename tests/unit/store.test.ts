import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultState } from '../../src/renderer/src/core/state';
import v1 from '../fixtures/v1.json';

const KEY = 'rotina2026_v1';
const CURRENT = defaultState().version;
const COPY = `${KEY}_antes_da_v${CURRENT}`;
let saved: Map<string, string>;
let setItem: (key: string, value: string) => void;

/** Abre o app do zero, como uma página recarregada. */
async function open() {
  vi.resetModules();
  const store = await import('../../src/renderer/src/core/store');
  const notice = await store.loadStore(() => undefined);
  return { notice, state: store.getState() };
}

beforeEach(() => {
  saved = new Map();
  setItem = (key, value) => void saved.set(key, value);
  vi.stubGlobal('window', { addEventListener: () => undefined });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => setItem(key, value),
  });
});

describe('cópia de antes da migração na versão web', () => {
  it('continua igual ao original depois de abrir de novo já migrado', async () => {
    const original = JSON.stringify(v1, null, 2);
    saved.set(KEY, original);
    saved.set(`${KEY}_antes_da_v2`, 'cópia mais antiga');
    const { state } = await open();
    saved.set(KEY, JSON.stringify(state));
    await open();
    expect(saved.get(COPY)).toBe(original);
    expect(saved.get(`${KEY}_antes_da_v2`)).toBe('cópia mais antiga');
  });

  it('não substitui uma cópia que já existe', async () => {
    saved.set(KEY, JSON.stringify({ ...v1, version: CURRENT - 1 }));
    saved.set(COPY, 'primeira cópia');
    saved.set(`${KEY}_antes_da_v2`, 'cópia da versão 1');
    await open();
    expect(saved.get(COPY)).toBe('primeira cópia');
    expect(saved.get(`${KEY}_antes_da_v2`)).toBe('cópia da versão 1');
  });

  it('abre com os dados da pessoa mesmo sem espaço para a cópia', async () => {
    saved.set(KEY, JSON.stringify(v1));
    setItem = () => { throw new Error('QuotaExceededError'); };
    const { notice, state } = await open();
    expect(state.workTasks).toHaveLength(v1.workTasks.length);
    expect(notice).toContain('Exporte seus dados');
  });

  it.each([['sem número de versão', undefined, 1], ['da versão anterior', CURRENT - 1, 1], ['com versão em texto, lido como versão 1', String(CURRENT), 1], ['da versão atual', CURRENT, 0]])('dado %s', async (_name, version, copies) => {
    saved.set(KEY, JSON.stringify({ ...v1, version }));
    expect((await open()).notice).toBeNull();
    expect([...saved.keys()].filter((key) => key === COPY)).toHaveLength(copies);
  });

  it('dado de versão mais nova impede abrir e fica intacto', async () => {
    const newer = JSON.stringify({ ...v1, version: CURRENT + 1 });
    saved.set(KEY, newer);
    await expect(open()).rejects.toThrow('versão mais nova');
    expect([...saved]).toEqual([[KEY, newer]]);
  });

  it.each(['{quebrado', `{"version":${CURRENT + 1},"outro":true}`])('dado que não é do Rotina ganha cópia e aviso: %s', async (content) => {
    saved.set(KEY, content);
    expect((await open()).notice).toContain('não puderam ser lidos');
    expect([...saved].filter(([key]) => key.includes('_ilegivel_')).map(([, value]) => value)).toEqual([content]);
  });
});
