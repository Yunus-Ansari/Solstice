// Tools shared by every creature
const TAU = Math.PI * 2, S = Math.sin, C = Math.cos;
const INK = '#2B1018', NIGHT = '#0A0B2A';
const pc = new Map();
const P = (d) => pc.get(d) || (pc.set(d, new Path2D(d)), pc.get(d));
const lg = (c, x0, y0, x1, y1, ...s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((k, i) => g.addColorStop(i / (s.length - 1), k)); return g; };
const rg = (c, x0, y0, r0, x1, y1, r1, ...s) => { const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1); s.forEach((k, i) => g.addColorStop(i / (s.length - 1), k)); return g; };
function rimOf(c, p, color, dx, dy) { c.save(); c.translate(dx, dy); const q = new Path2D(); q.rect(-300, -300, 600, 600); q.addPath(p); c.fillStyle = color; c.fill(q, 'evenodd'); c.restore(); }
/** One piece of a body: paint, detail, soft shadow below, light along the top, and a clean outline */
function part(c, d, paint, o = {}) {
  const p = typeof d === 'string' ? P(d) : d;
  c.fillStyle = paint; c.fill(p);
  c.save(); c.clip(p);
  if (o.in) o.in(c);
  if (o.lo) { const [x, y] = o.loAt || [-1.4, -3]; for (const k of [1, 0.66, 0.33]) rimOf(c, p, o.lo, x * k, y * k); }
  if (o.hi) { const [x, y] = o.hiAt || [0.6, 1.2]; rimOf(c, p, o.hi, x, y); rimOf(c, p, o.hi, x * 0.5, y * 0.5); }
  c.restore();
  if (o.ink !== null) { c.strokeStyle = o.ink || INK; c.lineWidth = o.lw || 0.95; c.lineJoin = c.lineCap = 'round'; c.stroke(p); }
}
const ell = (x, y, rx, ry = rx, a = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, a, 0, TAU); return p; };
function dot(c, paint, x, y, rx, ry = rx, a = 0) { c.fillStyle = paint; c.fill(ell(x, y, rx, ry, a)); }
function line(c, color, w, d) { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(typeof d === 'string' ? P(d) : d); }
function limb(c, pts, w, color, ink, lit) {
  const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) { const e = i === pts.length - 2 ? pts[i + 1] : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; p.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]); }
  if (pts.length === 2) p.lineTo(pts[1][0], pts[1][1]);
  line(c, ink, w + 1.8, p); line(c, color, w, p);
  if (lit) { c.save(); c.translate(-w * 0.18, -w * 0.18); line(c, lit, w * 0.34, p); c.restore(); }
}
/** A round shape with a soft (lobes) or pointed (tufts) edge */
function fluff(cx, cy, rx, ry, n, depth, pointed, turn = 0, sway = 0) {
  const p = new Path2D(); const at = (a, k) => [cx + C(a) * rx * k, cy + S(a) * ry * k];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU + turn; const [x, y] = pointed ? at(a, 1 - depth * 0.5) : at(a, 1);
    if (!i) { p.moveTo(x, y); continue; }
    const m = a - TAU / n / 2;
    if (pointed) { const [tx, ty] = at(m + 0.12 + sway, 1 + depth * (i % 2 ? 1 : 0.55)); const [q1, q2] = at(m - 0.08, 1); p.quadraticCurveTo(q1, q2, tx, ty); p.quadraticCurveTo(...at(m + 0.1, 1), x, y); }
    else p.quadraticCurveTo(...at(m, 1 + depth * 2), x, y);
  }
  p.closePath(); return p;
}
function glow(c, rgb, x, y, r, a = 0.6) { dot(c, rg(c, x, y, 0, x, y, r, `rgba(${rgb},${a})`, `rgba(${rgb},${a * 0.35})`, `rgba(${rgb},0)`), x, y, r); }
const shut = (c, x, y, r, color) => { c.strokeStyle = color; c.lineWidth = 1.1; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - r * 0.5, r, 0.4, Math.PI - 0.4); c.stroke(); };
/** Sun creatures: big dark eyes on a pale face, the upper lid a little lowered */
function sunEyes(c, p, x, y, gap, s, o = {}) {
  for (const k of [-1, 1]) {
    const r = k === (o.far || 0) ? s * 0.86 : s, ex = x + k * gap;
    if (p.asleep) { shut(c, ex, y, r, '#4A2230'); continue; }
    c.save(); c.translate(ex, y); c.rotate(k * (o.slant ?? 0.2));
    dot(c, '#25091A', 0, 0, r * 0.86, r * 1.3); dot(c, 'rgba(160,70,70,.55)', 0, r * 0.62, r * 0.5, r * 0.45);
    c.restore(); dot(c, '#FFF', ex + r * 0.26, y - r * 0.52, r * 0.27);
  }
}
/** Moon creatures: eyes of light in a dark face */
function moonEyes(c, p, x, y, gap, s, o = {}) {
  const rgb = o.rgb || '110,246,240';
  for (const k of [-1, 1]) {
    const r = k === (o.far || 0) ? s * 0.86 : s, ex = x + k * gap;
    if (p.asleep) { shut(c, ex, y, r, `rgba(${rgb},.9)`); continue; }
    glow(c, rgb, ex, y, r * 2.8, 0.5);
    c.save(); c.translate(ex, y); c.rotate(k * (o.slant ?? 0.22));
    dot(c, rg(c, 0, -r * 0.3, 0, 0, 0, r * 1.35, '#FFFFFF', `rgba(${rgb},1)`, o.deep || '#2E9CC8'), 0, 0, r * 0.88, r * 1.28);
    c.restore();
  }
}
/** A jointed insect leg that ends in a point */
function claw(c, pts, w, color, ink, lit) { const q = new Path2D(); const n = pts.length - 1; const L = [], R = []; pts.forEach(([x, y], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, r = i === n ? 0.15 : w * (1 - i * 0.3 / n) / 2, nx = -(b[1] - a[1]) / d * r, ny = (b[0] - a[0]) / d * r; L.push([x + nx, y + ny]); R.unshift([x - nx, y - ny]); }); [...L, ...R].forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); line(c, ink, 1.8, q); c.fillStyle = color; c.fill(q); if (lit) { c.save(); c.clip(q); rimOf(c, q, lit, 0.4, 0.7); c.restore(); } }
const BONE = (c, x, y, r) => rg(c, x - r * 0.3, y - r * 0.5, r * 0.1, x, y, r * 1.25, '#FFFCF0', '#F8E9CF', '#DDBB99');
const DUSK = (c, x, y, r) => rg(c, x - r * 0.2, y - r * 0.5, r * 0.1, x, y, r * 1.3, '#3A3F86', '#1E2158', '#0E1034');
const CAST = {};
