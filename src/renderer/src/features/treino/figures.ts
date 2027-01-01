/** Poses do app de calistenia, mais as dos treinos de casa: começo (A) e fim (B) de cada movimento, em um quadro de 220 x 222. */
type Point = readonly [number, number];
interface Pose {
  /** ombro, mão, quadril e pé; `h` é a cabeça em relação ao ombro e `c`, a curva da coluna. */
  s: Point; w: Point; p: Point; f: Point; h: Point;
  w2?: Point; f2?: Point; c?: number;
  /** Ponta do pé, quando o movimento é do tornozelo. */
  t?: Point;
}
interface Motion {
  A: Pose; B: Pose;
  /** Cenário: barra, paralelas, chão, parede ou caixa. */
  pr: string;
  /** Para que lado dobram joelhos e cotovelos. */
  kb: number; kb2?: number; eb?: number; eb2?: number;
  /** Braço sem dobra, movimento rápido, descida lenta e pose de frente. */
  st?: number; fast?: number; neg?: number; sym?: number;
}
const HEAD: Point = [4, -19];
const POSES = {
  pullup: { pr: 'bar 110 20', A: { s: [108, 72], w: [110, 20], p: [104, 124], f: [74, 180], h: HEAD }, B: { s: [98, 36], w: [110, 20], p: [92, 88], f: [62, 144], h: HEAD }, kb: -1 },
  explo: { pr: 'bar 116 30', A: { s: [112, 82], w: [116, 30], p: [108, 134], f: [78, 188], h: HEAD }, B: { s: [94, 34], w: [116, 30], p: [84, 85], f: [58, 144], h: [3, -20] }, kb: -1, fast: 1 },
  hang: { st: 1, pr: 'bar 110 20', A: { s: [108, 73], w: [110, 20], p: [106, 125], f: [88, 196], h: [4, -10] }, B: { s: [108, 66], w: [110, 20], p: [106, 118], f: [88, 189], h: [5, -20] }, kb: -1 },
  dips: { pr: 'par 104', A: { s: [108, 50], w: [108, 104], p: [104, 102], f: [72, 160], h: HEAD }, B: { s: [118, 86], w: [108, 104], p: [98, 134], f: [60, 182], h: [8, -18] }, kb: -1 },
  trans: { pr: 'bar 122 84;floor', A: { s: [104, 108], w: [122, 84], p: [84, 154], f: [110, 186], h: [2, -20] }, B: { s: [124, 36], w: [122, 84], p: [102, 84], f: [80, 156], h: [7, -19] }, kb: -1 },
  mu: { pr: 'bar 118 62', A: { s: [108, 112], w: [118, 62], p: [102, 164], f: [66, 186], h: HEAD }, B: { s: [122, 14], w: [118, 62], p: [104, 63], f: [82, 136], h: HEAD }, kb: -1 },
  pike: { pr: 'floor;box 14 62 134', A: { s: [142, 132], w: [150, 184], p: [110, 90], f: [44, 128], h: [12, 15] }, B: { s: [146, 158], w: [150, 184], p: [116, 115], f: [44, 128], h: [17, 11] }, kb: 1 },
  pikes: { pr: 'floor', A: { s: [142, 136], w: [156, 184], p: [104, 102], f: [64, 182], h: [10, 16] }, B: { s: [150, 160], w: [156, 184], p: [110, 122], f: [64, 182], h: [17, 10] }, kb: 1 },
  row: { pr: 'floor;bar 148 88', A: { s: [146, 142], w: [148, 88], p: [97, 158], f: [22, 180], h: [18, -8] }, B: { s: [132, 106], w: [148, 88], p: [86, 136], f: [22, 180], h: [16, -11] }, kb: 1 },
  face: { pr: 'floor;bar 116 72', A: { s: [64, 86], w: [116, 72], p: [94, 128], f: [140, 186], h: [-3, -19] }, B: { s: [92, 66], w: [116, 72], p: [108, 115], f: [140, 186], h: [2, -20] }, kb: 1, eb: -1 },
  lsit: { st: 1, pr: 'par 112', A: { s: [100, 60], w: [102, 112], p: [94, 111], f: [126, 136], h: HEAD }, B: { s: [100, 57], w: [102, 112], p: [94, 108], f: [126, 130], h: HEAD }, kb: -1 },
  lsit1: { st: 1, pr: 'par 112', A: { s: [100, 60], w: [102, 112], p: [94, 111], f: [126, 136], f2: [168, 112], h: HEAD }, B: { s: [100, 57], w: [102, 112], p: [94, 108], f: [126, 130], f2: [169, 102], h: HEAD }, kb: -1 },
  lfull: { st: 1, pr: 'par 112', A: { s: [100, 60], w: [102, 112], p: [94, 111], f: [169, 112], h: HEAD }, B: { s: [100, 57], w: [102, 112], p: [94, 108], f: [169, 102], h: HEAD }, kb: -1 },
  lchao: { st: 1, pr: 'floor', A: { s: [96, 132], w: [102, 184], p: [88, 178], f: [126, 182], h: HEAD }, B: { s: [96, 128], w: [102, 184], p: [88, 172], f: [122, 172], h: HEAD }, kb: -1 },
  comp: { st: 1, pr: 'floor', A: { s: [92, 128], w: [122, 180], p: [80, 178], f: [156, 180], h: [6, -18] }, B: { s: [92, 128], w: [122, 180], p: [80, 178], f: [150, 148], h: [6, -18] }, kb: 1 },
  hs: { st: 1, pr: 'floor;wall 150', A: { s: [124, 132], w: [122, 184], p: [129, 80], f: [143, 6], h: [-1, 19] }, B: { s: [124, 130], w: [122, 184], p: [129, 78], f: [143, 4], h: [-1, 19] }, kb: 1 },
  hsoff: { st: 1, pr: 'floor;wall 160', A: { s: [124, 131], w: [122, 184], p: [130, 79], f: [152, 8], h: [-1, 19] }, B: { s: [123, 130], w: [122, 184], p: [122, 78], f: [122, 3], h: [-1, 19] }, kb: 1 },
  hsfree: { st: 1, pr: 'floor', A: { s: [111, 130], w: [110, 184], p: [109, 78], f: [107, 3], h: [-1, 19] }, B: { s: [110, 130], w: [110, 184], p: [112, 78], f: [115, 3], h: [-1, 19] }, kb: 1 },
  lean: { st: 1, pr: 'floor', A: { s: [146, 131], w: [146, 184], p: [96, 146], f: [24, 176], h: [18, -5] }, B: { s: [164, 135], w: [146, 184], p: [114, 149], f: [42, 178], h: [18, -4] }, kb: 1 },
  pppu: { pr: 'floor', A: { s: [150, 134], w: [134, 184], p: [100, 149], f: [27, 178], h: [18, -4] }, B: { s: [156, 166], w: [134, 184], p: [105, 170], f: [30, 180], h: [18, 0] }, kb: 1 },
  tuckup: { st: 1, pr: 'bar 118 20', A: { s: [114, 72], w: [118, 20], p: [108, 124], f: [84, 192], h: HEAD }, B: { s: [84, 60], w: [118, 20], p: [126, 90], f: [160, 86], h: [-17, -10] }, kb: -1 },
  hollow: { pr: 'floor', A: { s: [66, 168], w: [14, 154], p: [116, 178], f: [190, 166], h: [-17, -9] }, B: { s: [66, 164], w: [14, 146], p: [116, 178], f: [189, 158], h: [-17, -9] }, kb: 1 },
  leg: { st: 1, pr: 'bar 100 20', A: { s: [98, 72], w: [100, 20], p: [96, 124], f: [92, 199], h: HEAD }, B: { s: [94, 72], w: [100, 20], p: [96, 123], f: [170, 112], h: HEAD }, kb: 1 },
  scap: { st: 1, pr: 'floor', A: { s: [146, 138], w: [146, 184], p: [96, 146], f: [24, 176], h: [18, -3] }, B: { s: [146, 128], w: [146, 184], p: [96, 144], f: [24, 176], h: [18, -3], c: -6 }, kb: 1 },
  cat: { st: 1, pr: 'floor', A: { s: [140, 134], w: [142, 184], p: [88, 146], f: [52, 184], h: [12, 14], c: -15 }, B: { s: [140, 134], w: [142, 184], p: [88, 144], f: [52, 184], h: [15, -13], c: 12 }, kb: -1 },
  wrist: { st: 1, pr: 'floor', A: { s: [132, 134], w: [140, 184], p: [82, 146], f: [48, 184], h: [18, -6] }, B: { s: [152, 136], w: [140, 184], p: [100, 146], f: [60, 184], h: [18, -6] }, kb: -1 },
  arms: { pr: 'floor', A: { s: [110, 62], w: [128, 112], p: [110, 114], f: [104, 186], h: [2, -20] }, B: { s: [110, 62], w: [116, 8], p: [110, 114], f: [104, 186], h: [2, -20] }, kb: -1 },
  thor: { st: 1, pr: 'floor', A: { s: [138, 134], w: [142, 184], w2: [128, 182], p: [88, 146], f: [52, 184], h: [17, 2] }, B: { s: [138, 132], w: [142, 184], w2: [132, 80], p: [88, 146], f: [52, 184], h: [17, -8] }, kb: -1 },
  book: { pr: 'floor', A: { s: [84, 172], w: [134, 168], w2: [132, 156], p: [136, 176], f: [150, 180], h: [-19, -2] }, B: { s: [84, 172], w: [134, 168], w2: [52, 132], p: [136, 176], f: [150, 180], h: [-19, -4] }, kb: -1 },
  hip: { pr: 'floor', A: { s: [98, 64], w: [112, 106], p: [98, 116], f: [136, 184], f2: [42, 184], h: [2, -20] }, B: { s: [106, 68], w: [122, 108], p: [108, 120], f: [136, 184], f2: [42, 184], h: [2, -20] }, kb: -1, kb2: -1 },
  chest: { pr: 'floor;wall 78', A: { s: [108, 62], w: [78, 36], p: [106, 114], f: [100, 186], h: [4, -20] }, B: { s: [116, 64], w: [78, 36], p: [112, 115], f: [100, 186], h: [4, -20] }, kb: -1, eb: 1 },
  angel: { sym: 1, pr: 'floor', A: { s: [110, 64], w: [70, 46], w2: [150, 46], p: [110, 116], f: [102, 186], f2: [118, 186], h: [0, -20] }, B: { s: [110, 64], w: [88, 16], w2: [132, 16], p: [110, 116], f: [102, 186], f2: [118, 186], h: [0, -20] }, kb: 1, kb2: -1, eb: 1, eb2: -1 },
  child: { pr: 'floor', A: { s: [116, 166], w: [168, 184], p: [70, 156], f: [50, 184], h: [16, 8], c: -7 }, B: { s: [118, 169], w: [170, 184], p: [70, 158], f: [50, 184], h: [16, 8], c: -5 }, kb: -1 },
  pushup: { pr: 'floor', A: { s: [146, 131], w: [146, 184], p: [96, 146], f: [24, 176], h: [18, -5] }, B: { s: [150, 166], w: [146, 184], p: [99, 171], f: [24, 180], h: [18, -2] }, kb: 1 },
  squat: { pr: 'floor', A: { s: [104, 61], w: [118, 111], p: [104, 113], f: [104, 186], h: [2, -20] }, B: { s: [104, 107], w: [156, 100], p: [78, 152], f: [104, 186], h: [8, -18] }, kb: -1 },
  bridge: { st: 1, pr: 'floor', A: { s: [62, 182], w: [114, 186], p: [114, 181], f: [150, 186], h: [-19, -1] }, B: { s: [62, 182], w: [114, 186], p: [107, 156], f: [150, 186], h: [-19, -1] }, kb: -1 },
  plank: { pr: 'floor', A: { s: [146, 158], w: [173, 185], p: [95, 168], f: [21, 183], h: [19, -5] }, B: { s: [146, 156], w: [173, 183], p: [95, 164], f: [21, 183], h: [19, -6] }, kb: 1 },
  lunge: { pr: 'floor', A: { s: [101, 70], w: [106, 118], p: [101, 122], f: [140, 186], f2: [62, 186], h: [2, -20] }, B: { s: [101, 96], w: [106, 144], p: [101, 148], f: [140, 186], f2: [62, 186], h: [2, -20] }, kb: -1, kb2: -1 },
  calf: { pr: 'floor', A: { s: [104, 58], w: [110, 109], p: [104, 110], f: [100, 183], t: [118, 187], h: [2, -20] }, B: { s: [107, 46], w: [113, 97], p: [107, 98], f: [103, 171], t: [118, 187], h: [2, -20] }, kb: -1 },
  side: { st: 1, sym: 1, pr: 'floor', A: { s: [146, 157], w: [146, 185], w2: [150, 105], p: [96, 173], f: [21, 184], h: [19, -5] }, B: { s: [146, 157], w: [146, 185], w2: [150, 105], p: [96, 165], f: [21, 184], h: [19, -6] }, kb: 1 },
} satisfies Record<string, Motion>;
export type FigureId = keyof typeof POSES | 'neg';
const MOTIONS: Record<FigureId, Motion> = { ...POSES, neg: { ...POSES.pullup, neg: 1 } };

const LEG = 38;
const ARM = 27;
const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Junta do meio (joelho ou cotovelo) entre dois pontos, com dois ossos do mesmo tamanho. */
function joint(a: Point, b: Point, bone: number, side: number): Point {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dx, dy) || 1;
  const height = Math.sqrt(Math.max(0, bone * bone - (length * length) / 4)) * side;
  return [(a[0] + b[0]) / 2 - (dy / length) * height, (a[1] + b[1]) / 2 + (dx / length) * height];
}
const n = (value: number) => value.toFixed(1);
const line = (kind: string, ...points: Point[]) => `<polyline class="${kind}" points="${points.map((p) => `${n(p[0])},${n(p[1])}`).join(' ')}"/>`;

/** O corpo no instante `t` do movimento, de 0 a 1. */
export function drawBody(id: FigureId, t: number): string {
  const { A, B, pr, kb, kb2, eb = 1, eb2 = 1, st, sym } = MOTIONS[id];
  const [s, w, p, f, h] = (['s', 'w', 'p', 'f', 'h'] as const).map((key) => mix(A[key], B[key], t)) as [Point, Point, Point, Point, Point];
  const f2 = A.f2 && B.f2 && mix(A.f2, B.f2, t);
  const w2 = A.w2 && B.w2 && mix(A.w2, B.w2, t);
  const toe = A.t && B.t && mix(A.t, B.t, t);
  const curve = (A.c ?? 0) + ((B.c ?? 0) - (A.c ?? 0)) * t;
  const far = sym ? ['leg', 'arm'] as const : ['far', 'far'] as const;
  const bar = /bar (\d+) (\d+)/.exec(pr);
  return [
    f2 && line(far[0], p, joint(p, f2, LEG, kb2 ?? kb), f2),
    w2 && line(far[1], s, joint(s, w2, ARM, eb2), w2),
    line('leg', p, joint(p, f, LEG, kb), f, ...(toe ? [toe] : [])),
    `<path class="leg" d="M${n(s[0])} ${n(s[1])}Q${n((s[0] + p[0]) / 2)} ${n((s[1] + p[1]) / 2 + curve * 2)} ${n(p[0])} ${n(p[1])}"/>`,
    `<circle class="head" cx="${n(s[0] + h[0])}" cy="${n(s[1] + h[1])}" r="10.5"/>`,
    bar && `<path class="prop" d="M${Number(bar[1]) - 34} ${bar[2]}H${Number(bar[1]) + 34}"/><circle class="prop-fill" cx="${bar[1]}" cy="${bar[2]}" r="7"/>`,
    st ? line('arm', s, w) : line('arm', s, joint(s, w, ARM, eb), w),
  ].filter(Boolean).join('');
}

export function drawProps(id: FigureId): string {
  return MOTIONS[id].pr.split(';').map((prop) => {
    const [kind, x = 0, y = 0, z = 0] = prop.split(' ').map((v, i) => (i ? Number(v) : v)) as [string, number?, number?, number?];
    if (kind === 'floor') return '<path class="prop" d="M-60 192H280"/>';
    if (kind === 'wall') return `<path class="prop" d="M${x} -20V192"/>`;
    if (kind === 'box') return `<rect class="prop-fill" x="${x}" y="${z}" width="${y - x}" height="58" rx="3"/>`;
    return kind === 'par' ? `<path class="prop" d="M58 ${x}H166M70 ${x}V210M154 ${x}V210"/>` : '';
  }).join('');
}

const ease = (v: number) => v * v * (3 - 2 * v);
/** Em que ponto do movimento a figura está: sobe, segura em cima e volta. */
export function motionAt(id: FigureId, ms: number): number {
  const { fast, neg } = MOTIONS[id];
  const period = fast ? 1900 : neg ? 6500 : 3600;
  const x = (ms % period) / period;
  if (neg) return x < 0.1 ? 1 : x < 0.8 ? 1 - (x - 0.1) / 0.7 : x < 0.9 ? 0 : ease((x - 0.9) / 0.1);
  const up = fast ? 0.16 : 0.32;
  return x < 0.1 ? 0 : x < 0.1 + up ? ease((x - 0.1) / up) : x < 0.62 ? 1 : ease(1 - (x - 0.62) / 0.38);
}
