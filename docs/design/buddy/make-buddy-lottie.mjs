// Writes buddy-celebrate.json: Buddy's "Done" mood as a Lottie animation (60 fps, 1.1 s loop),
// the same shapes and motion as the SVG + CSS Buddy, with its colours fixed in the file.
import { writeFileSync } from "node:fs";

const OUT = process.argv[2] ?? "buddy-celebrate.json";
const hex = (h) => [1, 3, 5].map((i) => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4)).concat(1);
const C = { primary: hex("#527558"), face: hex("#f4f1ea"), ink: hex("#2b2a25"), warning: hex("#c99a3a"), info: hex("#457484"), red: hex("#aa4f42") };
const S = 2; // the SVG's 120-unit box drawn at 240 px
const OP = 66;
const still = (k) => ({ a: 0, k });
const ease = { o: { x: [0.3], y: [0.7] }, i: { x: [0.4], y: [1] } };
const keys = (list) => ({ a: 1, k: list.map(([t, s], n) => (n < list.length - 1 ? { t, s, ...ease } : { t, s })) });
const tr = () => ({ ty: "tr", p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100), sk: still(0), sa: still(0) });
const fill = (c, o = 100) => ({ ty: "fl", c: still(c), o: still(o), r: 1 });
const stroke = (c, w) => ({ ty: "st", c: still(c), o: still(100), w: still(w * S), lc: 2, lj: 2 });
const group = (nm, ...it) => ({ ty: "gr", nm, it: [...it, tr()] });
const ellipse = (cx, cy, rx, ry = rx) => ({ ty: "el", p: still([cx * S, cy * S]), s: still([rx * 2 * S, ry * 2 * S]) });
const rect = (x, y, w, h, r) => ({ ty: "rc", p: still([(x + w / 2) * S, (y + h / 2) * S]), s: still([w * S, h * S]), r: still(r * S) });
// A quadratic curve P0 → (Q) → P2 as Lottie's cubic path (tangents relative to their points)
const quad = ([x0, y0], [qx, qy], [x2, y2], closed = false) => {
  const v = [[x0 * S, y0 * S], [x2 * S, y2 * S]];
  const o0 = [((2 / 3) * (qx - x0)) * S, ((2 / 3) * (qy - y0)) * S];
  const i1 = [((2 / 3) * (qx - x2)) * S, ((2 / 3) * (qy - y2)) * S];
  return { ty: "sh", ks: still({ i: [[0, 0], i1], o: [o0, [0, 0]], v, c: closed }) };
};
const layer = (ind, nm, shapes, ks) => ({ ddd: 0, ind, ty: 4, nm, sr: 1, ao: 0, ip: 0, op: OP, st: 0, bm: 0, shapes, ks: { o: still(100), r: still(0), p: still([0, 0, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]), ...ks } });

// The jump: squash on the ground, stretch at the top (the CSS sb-jump keyframes)
const base = [60 * S, 102 * S, 0];
const body = layer(
  10,
  "Buddy",
  [
    group("mouth", quad([51, 72], [60, 85], [69, 72], true), fill(C.ink), stroke(C.ink, 2)),
    group("eyes", quad([47, 64], [51, 58], [55, 64]), quad([65, 64], [69, 58], [73, 64]), stroke(C.ink, 3.4)),
    group("cheeks", ellipse(45, 71, 3.6), ellipse(75, 71, 3.6), fill(C.warning, 35)),
    group("tick", rect(58.5, 40, 3, 5, 1.5), fill(C.primary, 50)),
    group("face", ellipse(60, 66, 29), fill(C.face)),
    group("body", ellipse(60, 64, 38), fill(C.primary)),
    group("crown", rect(53, 16, 14, 10, 3.5), fill(C.primary)),
  ],
  {
    a: still(base),
    p: keys([[0, base], [23, [base[0], base[1] - 22, 0]], [40, [base[0], base[1] - 12, 0]], [OP, base]]),
    s: keys([[0, [104, 96, 100]], [23, [97, 103, 100]], [40, [100, 100, 100]], [OP, [104, 96, 100]]]),
  },
);

// Confetti bursting from the crown, one piece after another
const pieces = [
  ["rect", C.warning, -38, -14, 0],
  ["dot", C.info, 36, -18, 9],
  ["bar", C.primary, 44, 10, 18],
  ["dot", C.warning, -44, 12, 27],
  ["dot", C.red, 4, -24, 36],
];
const confetti = pieces.map(([kind, color, dx, dy, d], n) => {
  const shape = kind === "rect" ? rect(-2.5, -4.5, 5, 9, 2) : kind === "bar" ? rect(-4, -2, 8, 4, 2) : ellipse(0, 0, 3.2);
  const from = [60 * S, 28 * S, 0];
  const to = [(60 + dx) * S, (28 + dy) * S, 0];
  const end = Math.min(d + 40, OP);
  return layer(n + 1, `confetti ${n + 1}`, [group("piece", shape, fill(color))], {
    p: keys([[0, from], [d, from], [end, to], [OP, to]]),
    o: keys([[0, [0]], [d, [0]], [d + 8, [100]], [end, [0]], [OP, [0]]]),
    s: keys([[0, [40, 40, 100]], [d, [40, 40, 100]], [end, [100, 100, 100]], [OP, [100, 100, 100]]]),
  });
});

const animation = { v: "5.7.4", fr: 60, ip: 0, op: OP, w: 120 * S, h: 120 * S, nm: "Buddy: Done", ddd: 0, assets: [], layers: [...confetti, body] };
writeFileSync(OUT, JSON.stringify(animation));
console.log(`${OUT}: ${JSON.stringify(animation).length} bytes, ${animation.layers.length} layers`);
