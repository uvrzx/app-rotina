import { Repeat, Share2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { money, parseMoney } from '../../core/finance';
import { newId } from '../../core/state';
import { update, useStore } from '../../core/store';
import { isOpen, itemsAt, setStatus } from '../../core/tasks';
import type { Item } from '../../core/types';
import { Button, Check, cx, Empty, IconButton, Input } from '../../ui/kit';
import { act, open, toast } from '../../ui/overlay';
import { Due } from '../tarefas/views';

export function ItemRow({ item, path }: { item: Item; path: string }) {
  const done = !isOpen(item);
  const toggle = () => {
    update((s) => setStatus(s, { kind: 'item', path, id: item.id }, done ? 'a_fazer' : 'concluido'));
    if (path !== 'contas' || done) return;
    toast(`“${item.texto}” paga${item.mensal ? '. A do próximo mês já está na lista' : ''}`, {
      action: item.valor === null ? undefined : {
        label: 'Lançar como despesa',
        run: () => open({ type: 'transaction', id: null, preset: { valor: item.valor ?? 0, obs: item.texto } }),
      },
    });
  };
  return (
    <div className={cx('row', done && 'is-done')}>
      <Check checked={done} label={`Concluir ${item.texto}`} onChange={toggle} />
      <button type="button" className="row-title" onClick={() => open({ type: 'item', ref: { kind: 'item', path, id: item.id } })}>{item.texto}</button>
      {item.mensal && <Repeat size={13} aria-label="Repete todo mês" />}
      {item.valor !== null && <span className="amount">{money(item.valor)}</span>}
      <Due card={{ due: item.data, status: item.status }} />
      <IconButton
        label={item.compartilhada ? 'Parar de compartilhar' : 'Compartilhar no Quadro Conjunto'} aria-pressed={item.compartilhada} className="row-share"
        onClick={() => update((s) => { const i = itemsAt(s, path).find((x) => x.id === item.id); if (i) i.compartilhada = !i.compartilhada; })}
      ><Share2 size={13} /></IconButton>
    </div>
  );
}

export function AddItem({ path, withValue, withDate, monthly, placeholder = 'Adicionar item' }: {
  path: string; withValue?: boolean; withDate?: boolean; monthly?: boolean; placeholder?: string;
}) {
  const [texto, setTexto] = useState('');
  const [valor, setValor] = useState('');
  const [data, setData] = useState('');
  const [mensal, setMensal] = useState(false);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!texto.trim()) return;
    const amount = valor.trim() ? parseMoney(valor) : null;
    if (valor.trim() && amount === null) { toast('O valor precisa ser um número maior que zero, como 1.250,90.', { tone: 'error' }); return; }
    update((s) => {
      itemsAt(s, path).push({ id: newId(), texto: texto.trim(), valor: amount, data: data || null, status: 'a_fazer', compartilhada: false, mensal });
    });
    setTexto(''); setValor(''); setData(''); setMensal(false);
  };
  return (
    <form className="quick-add" onSubmit={onSubmit}>
      <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {withValue && <Input className="input-money" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="R$ 0,00" aria-label="Valor" />}
      {withDate && <Input type="date" value={data} onChange={(e) => setData(e.target.value)} aria-label="Data" />}
      {monthly && <label className="toggle"><input type="checkbox" role="switch" checked={mensal} onChange={(e) => setMensal(e.target.checked)} /><span>Mensal</span></label>}
      <Button type="submit" variant={withValue || withDate ? 'primary' : 'ghost'} disabled={!texto.trim()}>Adicionar</Button>
    </form>
  );
}

export function ItemPanel({ path, ...fields }: { path: string; withValue?: boolean; withDate?: boolean }) {
  const items = itemsAt(useStore(), path);
  const done = items.filter((i) => !isOpen(i));
  return (
    <>
      <AddItem path={path} {...fields} />
      {items.filter(isOpen).map((i) => <ItemRow key={i.id} item={i} path={path} />)}
      {items.length === 0 && <Empty>Lista vazia.</Empty>}
      {done.length > 0 && (
        <details className="done-group">
          <summary>
            Concluídos ({done.length})
            <button type="button" className="link" onClick={(e) => {
              e.preventDefault();
              act(`${done.length} concluído(s) removido(s)`, (s) => { const list = itemsAt(s, path); list.splice(0, list.length, ...list.filter(isOpen)); });
            }}>Limpar</button>
          </summary>
          {done.map((i) => <ItemRow key={i.id} item={i} path={path} />)}
        </details>
      )}
    </>
  );
}
