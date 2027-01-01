import { useEffect, useRef } from 'react';
import { cx } from '../../ui/kit';
import { drawBody, drawProps, motionAt, type FigureId } from './figures';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Meio do movimento: a pose que melhor o identifica parado. */
const STILL = 0.55;

/** Boneco que mostra o movimento. Parado nas listas, animado quando é a vez dele. */
export function Figure({ id, live, className }: { id: FigureId; live?: boolean; className?: string }) {
  const body = useRef<SVGGElement>(null);
  useEffect(() => {
    if (!live || calm.matches) return;
    let frame = requestAnimationFrame(function draw(ms) {
      if (body.current) body.current.innerHTML = drawBody(id, motionAt(id, ms));
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [id, live]);
  return (
    <svg className={cx('figure', className)} viewBox="0 -14 220 222" aria-hidden>
      <g dangerouslySetInnerHTML={{ __html: drawProps(id) }} />
      <g ref={body} dangerouslySetInnerHTML={{ __html: drawBody(id, STILL) }} />
    </svg>
  );
}
