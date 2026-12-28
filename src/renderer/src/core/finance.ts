import { addMonths, monthOf, todayISO } from './dates';
import { newId } from './state';
import type { ISODate, Item, State, Transaction } from './types';

/** Somas em centavos inteiros: 0,1 + 0,2 precisa dar 0,3. */
export const cents = (value: number): number => Math.round(value * 100);
export const sum = (values: number[]): number => values.reduce((total, v) => total + cents(v), 0) / 100;

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const money = (value: number): string => brl.format(value);
/** Número como a pessoa digitaria, para preencher um campo. */
export const toInput = (value: number | null | undefined): string => (value ? String(value).replace('.', ',') : '');

/** Aceita "1.234,56", "1234,56" e "1234.56". */
export function parseMoney(input: string): number | null {
  const clean = input.replace(/[^\d.,]/g, '');
  const normalized = clean.includes(',')
    ? clean.replace(/\./g, '').replace(',', '.')
    : clean.replace(/\.(?=\d{3}(\D|$))/g, '');
  const value = Number(normalized);
  return normalized && Number.isFinite(value) && value > 0 ? cents(value) / 100 : null;
}

const signed = (t: Transaction): number => (t.tipo === 'receita' ? t.valor : -t.valor);
export const balance = (state: State): number => sum(state.finance.transacoes.map(signed));

export function monthTotals(state: State, month: string) {
  const inMonth = state.finance.transacoes.filter((t) => monthOf(t.data) === month);
  const income = sum(inMonth.filter((t) => t.tipo === 'receita').map((t) => t.valor));
  const expenses = sum(inMonth.filter((t) => t.tipo === 'despesa').map((t) => t.valor));
  return { income, expenses, saved: (cents(income) - cents(expenses)) / 100 };
}

export function spentByCategory(state: State, month: string): Map<string, number> {
  const totals = new Map<string, number>();
  for (const t of state.finance.transacoes) {
    if (t.tipo === 'despesa' && monthOf(t.data) === month) totals.set(t.categoria, (totals.get(t.categoria) ?? 0) + cents(t.valor));
  }
  return new Map([...totals].map(([name, total]) => [name, total / 100] as const).sort((a, b) => b[1] - a[1]));
}

export const percentChange = (current: number, previous: number): number | null =>
  (previous ? Math.round(((current - previous) / Math.abs(previous)) * 100) : null);

/** Saldo ao fim de cada dia com movimento. */
export function balanceHistory(state: State): { x: ISODate; y: number }[] {
  const byDay = new Map<ISODate, number>();
  for (const t of state.finance.transacoes) byDay.set(t.data, (byDay.get(t.data) ?? 0) + cents(signed(t)));
  let running = 0;
  return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([x, change]) => ({ x, y: (running += change) / 100 }));
}

/** O que aconteceu ao pagar uma conta. `next` é a do mês seguinte, quando ela se repete. */
export interface Payment { bill: Item; next: Item | null }

/** Marca a conta como paga; se for mensal, cria a do mês seguinte. */
export function payBill(state: State, id: string): Payment | undefined {
  const bill = state.finance.contas.find((c) => c.id === id);
  if (!bill || bill.status === 'concluido') return undefined;
  bill.status = 'concluido';
  if (!bill.mensal) return { bill, next: null };
  // A repetição passa para a próxima: reabrir e pagar de novo não pode criar duas.
  bill.mensal = false;
  const next: Item = { ...bill, id: newId(), status: 'a_fazer', mensal: true, data: addMonths(bill.data ?? todayISO(), 1) };
  state.finance.contas.push(next);
  return { bill, next };
}

export const hasCategory = (state: State, name: string): boolean => state.finance.categorias.includes(name);

export function renameCategory(state: State, from: string, to: string): void {
  const { finance } = state;
  finance.categorias = finance.categorias.map((c) => (c === from ? to : c));
  for (const t of finance.transacoes) if (t.categoria === from) t.categoria = to;
  const limit = finance.orcamentos[from];
  if (limit !== undefined) {
    delete finance.orcamentos[from];
    finance.orcamentos[to] = limit;
  }
}
