import blue from '../arte/blue.webp';
import gold from '../arte/gold.webp';
import rose from '../arte/rose.webp';
import violet from '../arte/violet.webp';

const ART = { gold, violet, blue, rose };
export type ArtHue = keyof typeof ART;

export const Art = ({ hue }: { hue: ArtHue }) => <img className="art" src={ART[hue]} alt="" draggable={false} />;

const spin = (count: number) => Array.from({ length: count }, (_, i) => (360 / count) * i);

export const Logo = () => (
  <svg className="logo" width="30" height="30" viewBox="-22 -22 44 44" fill="currentColor" aria-hidden>
    {spin(12).map((a) => <ellipse key={a} cy="-11" rx="3.15" ry="10.5" transform={`rotate(${a})`} />)}
  </svg>
);

/** Flor de linhas do cartão dourado. */
export const Ornament = () => (
  <svg className="ornament" viewBox="-100 -100 200 200" fill="none" stroke="currentColor" strokeWidth=".7" aria-hidden>
    {spin(25).map((a) => <ellipse key={a} cy="-40" rx="24" ry="57" transform={`rotate(${a})`} />)}
  </svg>
);
