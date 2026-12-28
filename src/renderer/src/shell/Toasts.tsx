import { X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { IconButton } from '../ui/kit';
import { dismissToast, useOverlay, useToasts } from '../ui/overlay';

/** Com uma janela modal aberta, os avisos moram dentro dela: fora, ninguém consegue clicar. */
export function Toasts() {
  useOverlay();
  return createPortal(
    <div className="toasts" role="status" aria-live="polite">
      {useToasts().map((t) => (
        <div key={t.id} className="toast" data-tone={t.tone}>
          <span>{t.text}</span>
          {t.action && <button type="button" onClick={() => { t.action?.run(); dismissToast(t.id); }}>{t.action.label}</button>}
          <IconButton label="Dispensar" onClick={() => dismissToast(t.id)}><X size={14} /></IconButton>
        </div>
      ))}
    </div>,
    document.querySelector('dialog[open]') ?? document.body,
  );
}
