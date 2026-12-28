import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export interface DropTarget { id: string; container: string; before: string | null }

const INTERACTIVE = 'button, input, select, textarea, a, label, [contenteditable]';
const START_DISTANCE = 5;
const TOUCH_HOLD_MS = 260;
const EASE = 'cubic-bezier(.2, .8, .2, 1)';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const animationMs = (ms: number) => (reducedMotion.matches ? 0 : ms);

/** Anima os itens [data-drag] da posição antiga para a nova sempre que o layout muda (técnica FLIP). */
function useFlip(root: RefObject<HTMLElement | null>): void {
  const last = useRef(new Map<string, DOMRect>());
  const lastWidth = useRef(0);
  useLayoutEffect(() => {
    const container = root.current;
    if (!container) return;
    const origin = container.getBoundingClientRect();
    // Janela redimensionada não é reordenação: nesse caso nada desliza.
    const resized = Math.abs(origin.width - lastWidth.current) > 1;
    lastWidth.current = origin.width;
    const relative = (el: Element) => {
      const r = el.getBoundingClientRect();
      return new DOMRect(r.x - origin.x, r.y - origin.y, r.width, r.height);
    };
    const next = new Map<string, DOMRect>();
    for (const el of container.querySelectorAll<HTMLElement>('[data-drag]')) {
      const id = el.dataset['drag'] ?? '';
      const visual = relative(el);
      for (const animation of el.getAnimations()) if (animation.id === 'flip') animation.cancel();
      const layout = relative(el);
      next.set(id, layout);
      const before = last.current.get(id);
      if (!before || resized) continue;
      const dx = before.x - layout.x + (visual.x - layout.x);
      const dy = before.y - layout.y + (visual.y - layout.y);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { id: 'flip', duration: animationMs(220), easing: EASE });
    }
    last.current = next;
  });
}

/**
 * Arrastar e soltar por ponteiro (mouse, toque e caneta) entre listas ou numa grade.
 * A página desenha a prévia com `preview`; nada é salvo antes de soltar.
 */
export function useDragSort({ root, layout, enabled = true, onDrop }: {
  root: RefObject<HTMLElement | null>;
  layout: 'list' | 'grid';
  enabled?: boolean;
  onDrop: (target: DropTarget) => void;
}) {
  const [preview, setPreview] = useState<DropTarget | null>(null);
  const drop = useRef(onDrop);
  useEffect(() => { drop.current = onDrop; });
  useFlip(root);

  useEffect(() => {
    const container = root.current;
    if (!container || !enabled) return;
    let stop: (() => void) | null = null;

    const onPointerDown = (down: PointerEvent) => {
      const pressed = down.target as Element;
      const item = pressed.closest<HTMLElement>('[data-drag]');
      if (stop || !item || !down.isPrimary || down.button !== 0) return;
      if (pressed.closest(INTERACTIVE) && !pressed.closest('[data-drag-handle]')) return;
      const id = item.dataset['drag'] ?? '';
      const touch = down.pointerType === 'touch';
      let ghost: HTMLElement | null = null;
      let target: DropTarget | null = null;
      let point = { x: down.clientX, y: down.clientY };
      let frame = 0;
      let moved = false;
      const grab = item.getBoundingClientRect();

      /** Posição final no layout, sem o deslocamento da animação em curso. */
      const settledRect = (el: HTMLElement) => {
        const base = container.getBoundingClientRect();
        return new DOMRect(base.left + el.offsetLeft - container.offsetLeft, base.top + el.offsetTop - container.offsetTop, el.offsetWidth, el.offsetHeight);
      };

      const locate = () => {
        // Com o ponteiro parado nada muda: senão itens de tamanhos diferentes ficariam trocando de lugar.
        if (!moved) return;
        moved = false;
        const { x, y } = point;
        const zone = document.elementsFromPoint(x, y).find((el) => el.closest('[data-drop]') && container.contains(el))?.closest<HTMLElement>('[data-drop]');
        if (!zone) return;
        const others = [...zone.querySelectorAll<HTMLElement>('[data-drag]')].filter((el) => el.dataset['drag'] !== id);
        let next: HTMLElement | undefined;
        if (layout === 'list') {
          next = others.find((el) => { const r = settledRect(el); return y < r.top + r.height / 2; });
        } else {
          const over = others.findIndex((el) => { const r = settledRect(el); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
          const hovered = others[over];
          if (!hovered) return;
          const r = settledRect(hovered);
          // Bloco que ocupa a linha inteira só tem "antes" e "depois" na vertical.
          const firstHalf = r.width > container.offsetWidth * 0.9 ? y < r.top + r.height / 2 : x < r.left + r.width / 2;
          next = firstHalf ? hovered : others[over + 1];
        }
        const found: DropTarget = { id, container: zone.dataset['drop'] ?? '', before: next?.dataset['drag'] ?? null };
        if (target?.container === found.container && target.before === found.before) return;
        target = found;
        setPreview(found);
      };

      const tick = () => {
        const scroller = container.closest('[data-scroll]');
        if (scroller) {
          const box = scroller.getBoundingClientRect();
          const before = scroller.scrollTop;
          if (point.y < box.top + 60) scroller.scrollBy(0, -10);
          else if (point.y > box.bottom - 60) scroller.scrollBy(0, 10);
          if (scroller.scrollTop !== before) moved = true;
        }
        locate();
        frame = requestAnimationFrame(tick);
      };

      const lift = () => {
        ghost = item.cloneNode(true) as HTMLElement;
        ghost.removeAttribute('data-drag');
        ghost.inert = true;
        ghost.classList.add('drag-ghost');
        Object.assign(ghost.style, { left: `${grab.left}px`, top: `${grab.top}px`, width: `${grab.width}px`, height: `${grab.height}px` });
        // Uma janela modal cobre tudo que está fora dela.
        (item.closest('dialog') ?? document.body).append(ghost);
        document.documentElement.classList.add('is-dragging');
        const home = item.closest<HTMLElement>('[data-drop]');
        const siblings = [...(home?.querySelectorAll<HTMLElement>('[data-drag]') ?? [])];
        target = { id, container: home?.dataset['drop'] ?? '', before: siblings[siblings.indexOf(item) + 1]?.dataset['drag'] ?? null };
        setPreview(target);
        frame = requestAnimationFrame(tick);
      };

      const hold = touch ? setTimeout(lift, TOUCH_HOLD_MS) : undefined;

      const onMove = (move: PointerEvent) => {
        if (move.pointerId !== down.pointerId) return;
        point = { x: move.clientX, y: move.clientY };
        moved = true;
        const dx = point.x - down.clientX;
        const dy = point.y - down.clientY;
        if (!ghost) {
          if (Math.hypot(dx, dy) < START_DISTANCE) return;
          // No toque, mover antes de segurar é rolagem da página.
          if (touch) { finish(false); return; }
          lift();
        }
        if (ghost) ghost.style.translate = `${dx}px ${dy}px`;
      };

      const finish = (commit: boolean) => {
        clearTimeout(hold);
        cancelAnimationFrame(frame);
        controller.abort();
        stop = null;
        document.documentElement.classList.remove('is-dragging');
        const flying = ghost;
        if (!flying) return;
        const place = container.querySelector(`[data-drag="${CSS.escape(id)}"]`)?.getBoundingClientRect();
        if (place) {
          flying.classList.add('is-landing');
          flying.style.translate = `${place.left - grab.left}px ${place.top - grab.top}px`;
        }
        setTimeout(() => flying.remove(), animationMs(200));
        // Soltar também dispara um clique; ele não pode abrir o cartão.
        window.addEventListener('click', (click) => { click.stopPropagation(); click.preventDefault(); }, { capture: true, once: true, signal: AbortSignal.timeout(50) });
        if (commit && target) drop.current(target);
        setPreview(null);
      };

      const controller = new AbortController();
      const { signal } = controller;
      window.addEventListener('pointermove', onMove, { signal });
      window.addEventListener('pointerup', (up) => { if (up.pointerId !== down.pointerId) return; if (ghost) locate(); finish(true); }, { signal });
      window.addEventListener('pointercancel', () => finish(false), { signal });
      window.addEventListener('blur', () => finish(false), { signal });
      window.addEventListener('keydown', (key) => { if (key.key === 'Escape') { key.stopPropagation(); finish(false); } }, { signal, capture: true });
      // Com o cartão já levantado pelo toque, a página não pode rolar junto.
      window.addEventListener('touchmove', (move) => { if (ghost) move.preventDefault(); }, { signal, passive: false });
      stop = () => finish(false);
    };

    container.addEventListener('pointerdown', onPointerDown);
    return () => {
      stop?.();
      container.removeEventListener('pointerdown', onPointerDown);
    };
  }, [root, layout, enabled]);

  return preview;
}

/** Aplica a prévia do arraste a uma lista ordenada. */
export function withPreview<T>(items: T[], preview: DropTarget | null, idOf: (item: T) => string): T[] {
  const moved = preview && items.find((item) => idOf(item) === preview.id);
  if (!moved) return items;
  const rest = items.filter((item) => item !== moved);
  const index = preview.before === null ? rest.length : rest.findIndex((item) => idOf(item) === preview.before);
  return rest.toSpliced(index < 0 ? rest.length : index, 0, moved);
}
