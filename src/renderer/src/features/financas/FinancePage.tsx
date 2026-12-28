import { ArrowDownRight, ArrowUpRight, Plus, TriangleAlert, X } from 'lucide-react';
import { useState } from 'react';
import { addDays, addMonths, formatDay, formatMonth, monthOf, relativeDay, todayISO } from '../../core/dates';
import { balance, balanceHistory, money, monthTotals, parseMoney, percentChange, renameCategory, spentByCategory } from '../../core/finance';
import { usePref } from '../../core/hooks';
import { update, useStore } from '../../core/store';
import { isOpen } from '../../core/tasks';
import type { Item, State } from '../../core/types';
import { Blocks, Labeled } from '../../ui/Blocks';
import { Donut, LineChart, Meter, PERIODS } from '../../ui/charts';
import { Button, cx, EditableText, Empty, IconButton, InlineAdd, Input, Limited, Segmented } from '../../ui/kit';
import { act, open, toast } from '../../ui/overlay';
import { Page } from '../../ui/Page';
import { AddItem, ItemRow } from '../pessoal/ItemPanel';

const HUES = ['green', 'blue', 'amber', 'purple', 'orange', 'pink', 'red', 'plain'];
export const categoryColor = (state: State, name: string): string => {
  const index = state.finance.categorias.indexOf(name);
  return `var(--${HUES[(index < 0 ? HUES.length - 1 : index) % HUES.length] ?? 'plain'}-solid)`;
};

function Stat({ value, change, goodWhenUp, tone }: { value: number; change?: number | null; goodWhenUp?: boolean; tone?: string }) {
  const up = (change ?? 0) > 0;
  return (
    <div className="stat" data-tone={tone}>
      <strong>{money(value)}</strong>
      {change != null && change !== 0 && (
        <span className={cx('delta', up === goodWhenUp ? 'is-good' : 'is-bad')}>
          {up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(change)}% vs mês passado
        </span>
      )}
    </div>
  );
}

function Overview() {
  const state = useStore();
  const [period, setPeriod] = usePref<number>('financas_periodo', 90);
  const [search, setSearch] = useState('');
  const today = todayISO();
  const now = monthTotals(state, monthOf(today));
  const before = monthTotals(state, monthOf(addMonths(today, -1)));
  const spent = [...spentByCategory(state, monthOf(today))];
  const term = search.trim().toLowerCase();
  const found = [...state.finance.transacoes].reverse().sort((a, b) => b.data.localeCompare(a.data))
    .filter((t) => !term || `${t.categoria} ${t.obs}`.toLowerCase().includes(term));
  const nextBill = state.finance.contas.filter((c) => isOpen(c) && c.data).sort((a, b) => (a.data ?? '').localeCompare(b.data ?? ''))[0];
  const late = nextBill?.data && nextBill.data < today;

  return (
    <Page area="financas" sub={formatMonth(today)} actions={<Button variant="primary" onClick={() => open({ type: 'transaction', id: null })}><Plus size={15} />Nova transação</Button>}>
      {(editing) => (
        <>
          {nextBill?.data && !editing && (
            <a className={cx('notice', late && 'is-alert')} href="#financas/contas">
              <TriangleAlert size={16} />
              <span><b>{late ? 'Conta atrasada' : 'Próxima conta'}:</b> {nextBill.texto}{nextBill.valor !== null && `, ${money(nextBill.valor)}`}, {relativeDay(nextBill.data)}</span>
            </a>
          )}
          <Blocks ctx="financas.overview" editing={editing} blocks={{
            saldoTotal: { body: <Stat value={balance(state)} /> },
            receitasMes: { body: <Stat value={now.income} change={percentChange(now.income, before.income)} goodWhenUp tone="green" /> },
            despesasMes: { body: <Stat value={now.expenses} change={percentChange(now.expenses, before.expenses)} goodWhenUp={false} tone="red" /> },
            economiaMes: { body: <Stat value={now.saved} tone={now.saved < 0 ? 'red' : 'green'} /> },
            evolucaoSaldo: {
              aside: <Segmented label="Período" value={period} options={PERIODS} onChange={setPeriod} />,
              body: <LineChart label="Saldo" days={period} points={balanceHistory(state)} format={money} formatAxis={(v) => Intl.NumberFormat('pt-BR', { notation: 'compact' }).format(v)} />,
            },
            gastosCategoria: {
              body: spent.length === 0 ? <Empty>Nenhuma despesa neste mês.</Empty> : (
                <div className="spending">
                  <Donut label="Despesas do mês por categoria" center={money(now.expenses).replace(/,\d\d$/, '')} parts={spent.map(([name, value]) => ({ name, value, color: categoryColor(state, name) }))} />
                  <ul>{spent.map(([name, value]) => (
                    <li key={name}><i style={{ background: categoryColor(state, name) }} /><span>{name}</span><b>{money(value)}</b></li>
                  ))}</ul>
                </div>
              ),
            },
            historicoTransacoes: {
              aside: state.finance.transacoes.length > 5 && <Input className="input-small" type="search" placeholder="Filtrar" aria-label="Filtrar transações" value={search} onChange={(e) => setSearch(e.target.value)} />,
              body: found.length === 0 ? <Empty>{term ? 'Nada encontrado.' : 'Registre a primeira receita ou despesa em “Nova transação”.'}</Empty> : (
                <Limited key={term} items={found} limit={10}>{(t) => (
                  <button key={t.id} type="button" className="row row-button" onClick={() => open({ type: 'transaction', id: t.id })}>
                    <i className="swatch" style={{ background: categoryColor(state, t.categoria) }} />
                    <span className="row-title">{t.obs || t.categoria}{t.obs && <small>{t.categoria}</small>}</span>
                    <time dateTime={t.data}>{formatDay(t.data)}</time>
                    <span className={cx('amount', t.tipo === 'receita' ? 'is-in' : 'is-out')}>{t.tipo === 'receita' ? '+' : '−'} {money(t.valor)}</span>
                  </button>
                )}</Limited>
              ),
            },
          }} />
        </>
      )}
    </Page>
  );
}

function BillGroup({ title, bills }: { title: string; bills: Item[] }) {
  if (!bills.length) return null;
  const total = bills.reduce((sum, b) => sum + (b.valor ?? 0), 0);
  return (
    <section className="bill-group">
      <header><h3>{title}</h3><span className="sub">{money(total)}</span></header>
      {bills.map((b) => <ItemRow key={b.id} item={b} path="contas" />)}
    </section>
  );
}

function Bills() {
  const { finance } = useStore();
  const today = todayISO();
  const open = finance.contas.filter(isOpen).sort((a, b) => (a.data ?? '9').localeCompare(b.data ?? '9'));
  const paid = finance.contas.filter((c) => !isOpen(c)).sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''));
  return (
    <Page area="financas" title={<Labeled name="cardContasPagar" />} sub="Ao marcar uma conta mensal como paga, a do mês seguinte é criada.">
      <div className="card">
        <AddItem path="contas" withValue withDate monthly placeholder="Nova conta" />
        <BillGroup title="Atrasadas" bills={open.filter((c) => c.data && c.data < today)} />
        <BillGroup title="Próximos 7 dias" bills={open.filter((c) => c.data && c.data >= today && c.data <= addDays(today, 7))} />
        <BillGroup title="Depois" bills={open.filter((c) => !c.data || c.data > addDays(today, 7))} />
        {finance.contas.length === 0 && <Empty>Nenhuma conta cadastrada.</Empty>}
        {paid.length > 0 && <details className="done-group"><summary>Pagas ({paid.length})</summary><Limited items={paid} limit={12}>{(c) => <ItemRow key={c.id} item={c} path="contas" />}</Limited></details>}
      </div>
    </Page>
  );
}

function BudgetRow({ name, spent }: { name: string; spent: number }) {
  const state = useStore();
  const limit = state.finance.orcamentos[name];
  const used = limit ? (spent / limit) * 100 : 0;
  const saveLimit = (input: HTMLInputElement) => {
    const value = input.value.trim() ? parseMoney(input.value) : null;
    if (input.value.trim() && value === null) { toast('O limite precisa ser um número maior que zero.', { tone: 'error' }); return; }
    if ((value ?? undefined) === limit) return;
    update((s) => { if (value === null) delete s.finance.orcamentos[name]; else s.finance.orcamentos[name] = value; });
  };
  return (
    <div className="budget">
      <i className="swatch" style={{ background: categoryColor(state, name) }} />
      <h3><EditableText value={name} onSave={(to) => {
        if (state.finance.categorias.includes(to)) toast(`Já existe uma categoria “${to}”.`, { tone: 'error' });
        else update((s) => renameCategory(s, name, to));
      }} /></h3>
      <span className="amount">{money(spent)}</span>
      <label className="budget-limit">
        <span>de R$</span>
        <Input
          key={limit} className="input-money input-small" inputMode="decimal" placeholder="sem limite" aria-label={`Limite mensal de ${name}`}
          defaultValue={limit?.toLocaleString('pt-BR', { minimumFractionDigits: limit % 1 ? 2 : 0 })}
          onBlur={(e) => saveLimit(e.target)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        />
      </label>
      <IconButton label={`Excluir categoria ${name}`} onClick={() => act(`Categoria “${name}” excluída. As transações dela continuam.`, (s) => {
        s.finance.categorias = s.finance.categorias.filter((c) => c !== name);
        delete s.finance.orcamentos[name];
      })}><X size={14} /></IconButton>
      {limit !== undefined && (
        <div className="budget-meter">
          <Meter value={used} tone={used > 100 ? 'red' : used > 80 ? 'amber' : 'green'} label={`${Math.round(used)}% do limite de ${name}`} />
          <small className={cx(used > 100 && 'is-late')}>{used > 100 ? `Passou ${money(spent - limit)}` : `Restam ${money(limit - spent)}`}</small>
        </div>
      )}
    </div>
  );
}

function Budget() {
  const state = useStore();
  const spent = spentByCategory(state, monthOf(todayISO()));
  return (
    <Page area="financas" title={<Labeled name="cardOrcamento" />} sub={`Gasto de ${formatMonth(todayISO())} contra o limite de cada categoria.`}>
      <div className="card">
        {state.finance.categorias.map((name) => <BudgetRow key={name} name={name} spent={spent.get(name) ?? 0} />)}
        <InlineAdd label="Nova categoria" placeholder="Nome da categoria" onAdd={(name) => {
          if (state.finance.categorias.includes(name)) toast(`Já existe uma categoria “${name}”.`, { tone: 'error' });
          else update((s) => { s.finance.categorias.push(name); });
        }} />
      </div>
    </Page>
  );
}

export function FinancePage({ sub }: { sub: string }) {
  if (sub === 'contas') return <Bills />;
  if (sub === 'orcamento') return <Budget />;
  return <Overview />;
}

