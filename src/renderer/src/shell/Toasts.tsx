import { X } from 'lucide-react';
import { IconButton } from '../ui/kit';
import { dismissToast, useToasts } from '../ui/overlay';

export function Toasts() {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {useToasts().map((t) => (
        <div key={t.id} className="toast" data-tone={t.tone}>
          <span>{t.text}</span>
          {t.action && <button type="button" onClick={() => { t.action?.run(); dismissToast(t.id); }}>{t.action.label}</button>}
          <IconButton label="Dispensar" onClick={() => dismissToast(t.id)}><X size={14} /></IconButton>
        </div>
      ))}
    </div>
  );
}
