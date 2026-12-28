import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { label, STATUSES, TIER_NAMES } from '../../core/labels';
import { parseMoney } from '../../core/finance';
import { update, useStore } from '../../core/store';
import { itemLists, itemsAt, setStatus, tasksAt, type Ref } from '../../core/tasks';
import type { Item, Status, Task, Tier } from '../../core/types';
import { Button, closeDialog, Dialog, DialogForm, Field, Input, Select, Toggle } from '../../ui/kit';
import { act, type Overlay } from '../../ui/overlay';
import { addTask } from './TaskSpace';

function StatusField({ value, onChange }: { value: Status; onChange: (value: Status) => void }) {
  const state = useStore();
  return (
    <Field label="Status">{(id) => (
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value as Status)}>
        {STATUSES.map((s) => <option key={s.id} value={s.id}>{label(state, s.key)}</option>)}
      </Select>
    )}</Field>
  );
}

function TaskForm({ title, initial, submitLabel, onSave, onDelete }: {
  title: string; initial: Task; submitLabel: string; onSave: (task: Task) => void; onDelete?: () => void;
}) {
  const [task, setTask] = useState(initial);
  const set = (patch: Partial<Task>) => setTask({ ...task, ...patch });
  return (
    <Dialog title={title}>
      <DialogForm
        submitLabel={submitLabel}
        onSubmit={() => {
          const titulo = task.titulo.trim();
          if (!titulo) return 'Dê um nome para a tarefa.';
          if (task.inicio && task.prazo && task.inicio > task.prazo) return 'O início precisa ser antes do prazo.';
          onSave({ ...task, titulo });
        }}
        extra={onDelete && <Button variant="danger" onClick={(e) => { onDelete(); closeDialog(e.currentTarget); }}><Trash2 size={14} />Excluir</Button>}
      >
        <Field label="Nome" wide>{(id) => <Input id={id} autoFocus value={task.titulo} onChange={(e) => set({ titulo: e.target.value })} />}</Field>
        <StatusField value={task.status} onChange={(status) => set({ status })} />
        <Field label="Prioridade">{(id) => (
          <Select id={id} value={task.tier} onChange={(e) => set({ tier: e.target.value as Tier })}>
            {Object.entries(TIER_NAMES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </Select>
        )}</Field>
        <Field label="Início (opcional)">{(id) => <Input id={id} type="date" value={task.inicio ?? ''} onChange={(e) => set({ inicio: e.target.value || null })} />}</Field>
        <Field label="Prazo">{(id) => <Input id={id} type="date" value={task.prazo ?? ''} onChange={(e) => set({ prazo: e.target.value || null })} />}</Field>
        <Field label="Notas" wide>{(id) => <textarea id={id} className="input" rows={4} value={task.notas} onChange={(e) => set({ notas: e.target.value })} />}</Field>
        <Toggle checked={task.compartilhada} onChange={(compartilhada) => set({ compartilhada })}>Compartilhada (aparece no Quadro Conjunto)</Toggle>
      </DialogForm>
    </Dialog>
  );
}

export function EditTaskDialog({ taskRef }: { taskRef: Exclude<Ref, { kind: 'item' }> }) {
  const task = tasksAt(useStore(), taskRef).find((t) => t.id === taskRef.id);
  if (!task) return null;
  return (
    <TaskForm
      title="Editar tarefa" submitLabel="Salvar" initial={task}
      onSave={(next) => update((s) => { const t = tasksAt(s, taskRef).find((x) => x.id === taskRef.id); if (t) Object.assign(t, next); })}
      onDelete={() => act(`“${task.titulo}” excluída`, (s) => { const list = tasksAt(s, taskRef); list.splice(list.findIndex((t) => t.id === taskRef.id), 1); })}
    />
  );
}

export function NewTaskDialog({ at, status = 'a_fazer', prazo = null }: Omit<Extract<Overlay, { type: 'newTask' }>, 'type'>) {
  return (
    <TaskForm
      title="Nova tarefa" submitLabel="Criar tarefa"
      initial={{ id: '', titulo: '', inicio: null, prazo, status, tier: 'normal', compartilhada: false, notas: '' }}
      onSave={(task) => update((s) => addTask(s, at, task))}
    />
  );
}

export function EditItemDialog({ itemRef }: { itemRef: Extract<Ref, { kind: 'item' }> }) {
  const state = useStore();
  const list = itemLists(state).find((l) => l.path === itemRef.path);
  const saved = list?.items.find((i) => i.id === itemRef.id);
  const [item, setItem] = useState<Item | undefined>(saved);
  const [valor, setValor] = useState(saved?.valor ? String(saved.valor).replace('.', ',') : '');
  if (!item || !list) return null;
  const set = (patch: Partial<Item>) => setItem({ ...item, ...patch });
  const isBill = itemRef.path === 'contas';
  return (
    <Dialog title={isBill ? 'Editar conta' : `Editar item de ${list.name}`}>
      <DialogForm
        onSubmit={() => {
          const texto = item.texto.trim();
          if (!texto) return 'Escreva uma descrição.';
          const amount = valor.trim() ? parseMoney(valor) : null;
          if (valor.trim() && amount === null) return 'O valor precisa ser um número maior que zero, como 1.250,90.';
          update((s) => { const i = itemsAt(s, itemRef.path).find((x) => x.id === itemRef.id); if (i) Object.assign(i, item, { texto, valor: amount, status: i.status }); setStatus(s, itemRef, item.status); });
        }}
        extra={(
          <Button variant="danger" onClick={(e) => {
            act(`“${item.texto}” excluído`, (s) => { const items = itemsAt(s, itemRef.path); items.splice(items.findIndex((x) => x.id === itemRef.id), 1); });
            closeDialog(e.currentTarget);
          }}><Trash2 size={14} />Excluir</Button>
        )}
      >
        <Field label="Descrição" wide>{(id) => <Input id={id} autoFocus value={item.texto} onChange={(e) => set({ texto: e.target.value })} />}</Field>
        <Field label="Valor (R$)">{(id) => <Input id={id} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />}</Field>
        <Field label={isBill ? 'Vencimento' : 'Data'}>{(id) => <Input id={id} type="date" value={item.data ?? ''} onChange={(e) => set({ data: e.target.value || null })} />}</Field>
        <StatusField value={item.status} onChange={(status) => set({ status })} />
        {isBill && <Toggle checked={item.mensal} onChange={(mensal) => set({ mensal })}>Repete todo mês</Toggle>}
        <Toggle checked={item.compartilhada} onChange={(compartilhada) => set({ compartilhada })}>Compartilhado (aparece no Quadro Conjunto)</Toggle>
      </DialogForm>
    </Dialog>
  );
}
