import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { todayISO } from '../../core/dates';
import { parseMoney } from '../../core/finance';
import { newId } from '../../core/state';
import { update, useStore } from '../../core/store';
import type { Transaction } from '../../core/types';
import { Button, closeDialog, Dialog, DialogForm, Field, Input, Segmented, Select } from '../../ui/kit';
import { act } from '../../ui/overlay';

export function TransactionDialog({ id, preset }: { id: string | null; preset?: Partial<Transaction> }) {
  const { finance } = useStore();
  const saved = finance.transacoes.find((t) => t.id === id);
  const [entry, setEntry] = useState<Transaction>(saved ?? {
    id: newId(), tipo: 'despesa', categoria: finance.categorias[0] ?? 'Outros', valor: 0, data: todayISO(), obs: '', ...preset,
  });
  const [valor, setValor] = useState(entry.valor ? String(entry.valor).replace('.', ',') : '');
  const set = (patch: Partial<Transaction>) => setEntry({ ...entry, ...patch });
  // Uma categoria já excluída continua disponível para a transação que a usa.
  const categories = [...new Set([...finance.categorias, entry.categoria])];
  return (
    <Dialog title={saved ? 'Editar transação' : 'Nova transação'}>
      <DialogForm
        submitLabel={saved ? 'Salvar' : 'Registrar'}
        onSubmit={() => {
          const amount = parseMoney(valor);
          if (amount === null) return 'Informe um valor maior que zero, como 1.250,90.';
          if (!entry.data) return 'Informe a data.';
          const next = { ...entry, valor: amount, obs: entry.obs.trim() };
          update((s) => {
            const list = s.finance.transacoes;
            const index = list.findIndex((t) => t.id === next.id);
            if (index < 0) list.push(next);
            else list[index] = next;
          });
        }}
        extra={saved && (
          <Button variant="danger" onClick={(e) => {
            act('Transação excluída', (s) => { s.finance.transacoes = s.finance.transacoes.filter((t) => t.id !== saved.id); });
            closeDialog(e.currentTarget);
          }}><Trash2 size={14} />Excluir</Button>
        )}
      >
        <div className="field field-wide">
          <Segmented label="Tipo" value={entry.tipo} onChange={(tipo) => set({ tipo })} options={[{ id: 'despesa', label: 'Despesa' }, { id: 'receita', label: 'Receita' }]} />
        </div>
        <Field label="Valor (R$)">{(fid) => <Input id={fid} autoFocus inputMode="decimal" placeholder="0,00" value={valor} onChange={(e) => setValor(e.target.value)} />}</Field>
        <Field label="Data">{(fid) => <Input id={fid} type="date" value={entry.data} onChange={(e) => set({ data: e.target.value })} />}</Field>
        <Field label="Categoria">{(fid) => (
          <Select id={fid} value={entry.categoria} onChange={(e) => set({ categoria: e.target.value })}>{categories.map((c) => <option key={c}>{c}</option>)}</Select>
        )}</Field>
        <Field label="Descrição (opcional)">{(fid) => <Input id={fid} value={entry.obs} onChange={(e) => set({ obs: e.target.value })} />}</Field>
      </DialogForm>
    </Dialog>
  );
}
