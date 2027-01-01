import { Check as CheckIcon, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import type { Hue } from '../core/types';
import { closeAfterExit, currentOverlay } from './overlay';

export const cx = (...names: (string | false | null | undefined)[]): string => names.filter(Boolean).join(' ');

export function Button({ variant = 'ghost', className, ...props }: ComponentProps<'button'> & { variant?: 'primary' | 'violet' | 'ink' | 'ghost' | 'quiet' | 'danger' }) {
  return <button type="button" className={cx('btn', `btn-${variant}`, className)} {...props} />;
}

export function IconButton({ label, className, ...props }: ComponentProps<'button'> & { label: string }) {
  return <button type="button" className={cx('icon-btn', className)} aria-label={label} title={label} {...props} />;
}

export function Check({ checked, label, onChange }: { checked: boolean; label: string; onChange: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} className="check" onClick={onChange}>
      <CheckIcon size={12} strokeWidth={3.5} />
    </button>
  );
}

export function Pill({ hue = 'plain', children }: { hue?: Hue; children: ReactNode }) {
  return <span className="pill" data-hue={hue}>{children}</span>;
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

export function Segmented<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly { id: T; label: ReactNode }[]; onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

/** Lista comprida começa curta e abre inteira a pedido. */
export function Limited<T>({ items, limit, children }: { items: T[]; limit: number; children: (item: T) => ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <>
      {(all ? items : items.slice(0, limit)).map(children)}
      {items.length > limit && <Button variant="quiet" className="more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : `Mostrar todos (${items.length})`}</Button>}
    </>
  );
}

/** Texto que vira campo ao clicar no lápis ou com duplo clique. Enter salva, Esc desiste. */
export function EditableText({ value, onSave, label = 'Renomear', placeholder }: { value: string; onSave: (value: string) => void; label?: string; placeholder?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <span className="editable">
        {!value && placeholder && <button type="button" onClick={() => setDraft('')}>{placeholder}</button>}
        <span onDoubleClick={() => setDraft(value)}>{value}</span>
        <IconButton label={`${label}: ${value}`} className="editable-pencil" onClick={() => setDraft(value)}><Pencil size={12} /></IconButton>
      </span>
    );
  }
  const finish = (save: boolean) => {
    const text = draft.trim();
    if (save && text && text !== value) onSave(text);
    setDraft(null);
  };
  return (
    <input
      className="editable-input" aria-label={label} value={draft} autoFocus
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(true);
        if (e.key === 'Escape') { e.stopPropagation(); finish(false); }
      }}
    />
  );
}

/** Botão "+ …" que vira um campo de texto. */
export function InlineAdd({ label, placeholder, onAdd, compact }: { label: string; placeholder: string; onAdd: (text: string) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!open && compact) return <IconButton label={label} onClick={() => setOpen(true)}><Plus size={17} /></IconButton>;
  if (!open) return <Button variant="quiet" className="inline-add" onClick={() => setOpen(true)}><Plus size={14} />{label}</Button>;
  return (
    <input
      className="input" autoFocus placeholder={placeholder} aria-label={placeholder}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
        if (e.key !== 'Enter') return;
        // Dentro de um formulário, Enter aqui só adiciona.
        e.preventDefault();
        const text = e.currentTarget.value.trim();
        if (text) { onAdd(text); setOpen(false); }
      }}
    />
  );
}

export function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={cx('field', wide && 'field-wide')}>
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <small>{hint}</small>}
    </div>
  );
}

export const Input = ({ className, ...props }: ComponentProps<'input'>) => <input className={cx('input', className)} {...props} />;
export const Select = ({ className, ...props }: ComponentProps<'select'>) => <select className={cx('input', className)} {...props} />;

export function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export function Dialog({ title, className, children, bare }: { title: string; className?: string; bare?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [self] = useState(currentOverlay);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref} className={cx('dialog', className)} aria-label={title}
      onClose={() => closeAfterExit(self)}
      onMouseDown={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
    >
      <div className="dialog-body">
        {!bare && (
          <header className="dialog-head">
            <h2>{title}</h2>
            <IconButton label="Fechar" onClick={() => ref.current?.close()}><X size={16} /></IconButton>
          </header>
        )}
        {children}
      </div>
    </dialog>
  );
}
export const closeDialog = (from: Element): void => from.closest('dialog')?.close();

/** Formulário de diálogo: valida pelo navegador, salva e fecha. */
export function DialogForm({ onSubmit, submitLabel = 'Salvar', onDelete, deleteLabel = 'Excluir', children }: {
  onSubmit: () => string | void; submitLabel?: string; onDelete?: () => void; deleteLabel?: string; children: ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = onSubmit();
    if (problem) setError(problem);
    else closeDialog(event.currentTarget);
  };
  return (
    <form onSubmit={submit}>
      <div className="form-grid">{children}</div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="dialog-foot">
        {onDelete && <Button variant="danger" onClick={(e) => { onDelete(); closeDialog(e.currentTarget); }}><Trash2 size={14} />{deleteLabel}</Button>}
        <span className="spacer" />
        <Button onClick={(e) => closeDialog(e.currentTarget)}>Cancelar</Button>
        <Button variant="primary" type="submit">{submitLabel}</Button>
      </footer>
    </form>
  );
}
