import type { Muscle } from './training';
import { LEVEL_NAMES, levelOf } from './training';
import body from './body.json';

interface Side { outline: string; base: string[]; muscles: Partial<Record<Muscle, string[]>> }
const SIDES: { name: string; viewBox: string; data: Side }[] = [
  { name: 'Frente', viewBox: '30 100 664 1270', data: body.front },
  { name: 'Costas', viewBox: '754 100 664 1270', data: body.back },
];

/** Mapa anatômico (react-native-body-highlighter, MIT) pintado pelas séries da semana. */
export function BodyMap({ sets, selected, onSelect }: { sets: Map<string, number>; selected: string | null; onSelect: (muscle: string | null) => void }) {
  return (
    <div className="body-map">
      {SIDES.map(({ name, viewBox, data }) => (
        <figure key={name}>
          <svg viewBox={viewBox} role="group" aria-label={name}>
            <path d={data.outline} className="body-outline" />
            {data.base.map((d) => <path key={d} d={d} className="body-base" />)}
            {Object.entries(data.muscles).map(([muscle, paths]) => {
              const total = sets.get(muscle) ?? 0;
              return (
                <g
                  key={muscle} className="muscle" data-level={levelOf(total)} data-selected={selected === muscle || undefined}
                  role="button" tabIndex={0} aria-label={`${muscle}: ${total} séries, ${LEVEL_NAMES[levelOf(total)]}`}
                  onClick={() => onSelect(selected === muscle ? null : muscle)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(selected === muscle ? null : muscle); } }}
                >
                  <title>{`${muscle}: ${total} séries`}</title>
                  {paths.map((d) => <path key={d} d={d} />)}
                </g>
              );
            })}
          </svg>
          <figcaption>{name}</figcaption>
        </figure>
      ))}
    </div>
  );
}
