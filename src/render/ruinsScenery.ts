/**
 * The city behind the Dawn Ruins, and the shaft behind the Old Well. These only paint one strip
 * each, once; biomeBackdrop slides the finished pictures sideways.
 */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

const rand = (i: number, k: number): number => {
  const v = Math.sin(i * 78.3 + k * 191.9) * 43758.5453;
  return v - Math.floor(v);
};

export interface CityTone {
  /** Colour at the roofs, and lower down where the haze lies */
  top: string;
  low: string;
  /** Edge that catches the sky */
  rim: string;
  /** Lines carved into the walls */
  line: string;
  /** Lit windows and lanterns, as r,g,b */
  lamp: string;
}

/** A pointed arch, closed at the foot */
function pointed(p: Path2D | Ctx, x: number, foot: number, w: number, h: number): void {
  // The curved part is a little taller than it is wide, however tall the opening
  const rise = Math.min(h * 0.62, w * 1.75);
  const spring = foot - h + rise;
  p.moveTo(x - w, foot);
  p.lineTo(x - w, spring);
  p.quadraticCurveTo(x - w * 0.92, spring - rise * 0.66, x, foot - h);
  p.quadraticCurveTo(x + w * 0.92, spring - rise * 0.66, x + w, spring);
  p.lineTo(x + w, foot);
  p.closePath();
}

function onion(p: Path2D, x: number, y: number, w: number, h: number): void {
  p.moveTo(x - w * 0.86, y);
  p.bezierCurveTo(x - w * 1.24, y - h * 0.34, x - w * 0.66, y - h * 0.66, x - w * 0.12, y - h * 0.88);
  p.lineTo(x, y - h * 1.12);
  p.lineTo(x + w * 0.12, y - h * 0.88);
  p.bezierCurveTo(x + w * 0.66, y - h * 0.66, x + w * 1.24, y - h * 0.34, x + w * 0.86, y);
  p.closePath();
}

function box(p: Path2D, x0: number, y0: number, x1: number, y1: number): void {
  p.moveTo(x0, y0);
  p.lineTo(x1, y0);
  p.lineTo(x1, y1);
  p.lineTo(x0, y1);
  p.closePath();
}

/** What has to be cut out of the walls, and what glows in them, once everything is painted */
interface Holes {
  arches: Path2D;
  lamps: Array<[number, number, number]>;
  lines: Path2D;
  /** Deep shade that the sky does not show through */
  dark: Path2D;
}

function minaret(p: Path2D, o: Holes, x: number, base: number, h: number, w: number, seed: number, broken: boolean): void {
  const top = base - h;
  p.moveTo(x - w, base + 200);
  p.lineTo(x - w * 0.94, base);
  p.lineTo(x - w * 0.7, top);
  if (broken) {
    p.lineTo(x - w * 0.3, top - h * 0.05);
    p.lineTo(x - w * 0.1, top + h * 0.02);
    p.lineTo(x + w * 0.36, top - h * 0.03);
    p.lineTo(x + w * 0.72, top + h * 0.06);
  } else p.lineTo(x + w * 0.7, top);
  p.lineTo(x + w * 0.94, base);
  p.lineTo(x + w, base + 200);
  p.closePath();
  // Balconies, carried on a widening foot
  for (const t of broken ? [0.42] : [0.36, 0.72]) {
    const y = base - h * t;
    const b = w * (1.42 - t * 0.16);
    p.moveTo(x - b, y);
    p.lineTo(x + b, y);
    p.lineTo(x + b, y + w * 0.34);
    p.lineTo(x + w * 0.8, y + w * 1.05);
    p.lineTo(x - w * 0.8, y + w * 1.05);
    p.lineTo(x - b, y + w * 0.34);
    p.closePath();
    if (rand(seed, 3 + t * 10) > 0.25) o.lamps.push([x, y - w * 0.75, w * 0.24]);
  }
  if (!broken) {
    box(p, x - w * 1.02, top - w * 0.3, x + w * 1.02, top + w * 0.3);
    box(p, x - w * 0.62, top - w * 1.7, x + w * 0.62, top);
    onion(p, x, top - w * 1.6, w * 0.86, w * 2.3);
    p.moveTo(x - w * 0.07, top - w * 4);
    p.lineTo(x + w * 0.07, top - w * 4);
    p.lineTo(x + w * 0.07, top - w * 5.2);
    p.lineTo(x - w * 0.07, top - w * 5.2);
    p.closePath();
    p.moveTo(x + w * 0.34, top - w * 5.3);
    p.arc(x, top - w * 5.3, w * 0.34, 0, TAU);
    pointed(o.arches, x, top - w * 0.36, w * 0.24, w * 1.05);
  }
}

function temple(p: Path2D, o: Holes, x: number, base: number, w: number, h: number, seed: number, broken: boolean): void {
  const wall = base - h * 0.5;
  box(p, x - w, wall, x + w, base + 220);
  box(p, x - w * 1.05, wall - 5, x + w * 1.05, wall + 4);
  // Worn battlements
  const teeth = Math.round(w / 9);
  for (let i = 0; i < teeth; i++) {
    if (rand(i, seed + 4) < 0.22) continue;
    const tx = x - w + ((i + 0.5) / teeth) * w * 2;
    box(p, tx - 3.6, wall - 11 - rand(i, seed) * 2, tx + 3.6, wall);
  }
  // Drum and dome
  const dw = w * 0.56;
  const drum = wall - h * 0.13;
  box(p, x - dw * 0.94, drum, x + dw * 0.94, wall);
  if (broken) {
    p.moveTo(x - dw * 0.94, drum);
    p.bezierCurveTo(x - dw * 1.3, drum - h * 0.2, x - dw * 0.8, drum - h * 0.34, x - dw * 0.3, drum - h * 0.43);
    p.lineTo(x - dw * 0.16, drum - h * 0.35);
    p.lineTo(x + dw * 0.02, drum - h * 0.37);
    p.lineTo(x + dw * 0.1, drum - h * 0.24);
    p.lineTo(x + dw * 0.42, drum - h * 0.2);
    p.lineTo(x + dw * 0.5, drum - h * 0.09);
    p.lineTo(x + dw * 0.94, drum - h * 0.05);
    p.lineTo(x + dw * 0.94, drum);
    p.closePath();
  } else {
    onion(p, x, drum, dw, h * 0.46);
    box(p, x - 1.2, drum - h * 0.68, x + 1.2, drum - h * 0.48);
    p.moveTo(x + 5, drum - h * 0.69);
    p.arc(x, drum - h * 0.69, 5, 0, TAU);
    // Ribs over the dome
    for (const s of [-0.62, -0.3, 0, 0.3, 0.62]) {
      o.lines.moveTo(x + dw * s, drum - 2);
      o.lines.quadraticCurveTo(x + dw * s * 1.3, drum - h * 0.26, x + dw * s * 0.12, drum - h * 0.44);
    }
  }
  // The great door, and windows in rows
  pointed(o.arches, x, base + 4, w * 0.2, h * 0.4);
  for (const s of [-1, 1]) {
    for (const k of [0.42, 0.7]) {
      const wx = x + s * w * k;
      if (rand(wx, seed) > 0.4) {
        o.lamps.push([wx, base - h * 0.2, w * 0.035]);
        pointed(o.lines, wx, base - h * 0.13, w * 0.07, h * 0.18);
      } else pointed(o.arches, wx, base - h * 0.13, w * 0.07, h * 0.18);
    }
  }
  o.lines.moveTo(x - w, wall + 12);
  o.lines.lineTo(x + w, wall + 12);
  pointed(o.lines, x, base + 4, w * 0.27, h * 0.47);
}

/** A bridge of water on tall arches. Some have fallen */
function aqueduct(p: Path2D, o: Holes, x0: number, n: number, span: number, base: number, h: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const x = x0 + i * span;
    const fallen = rand(i, seed) < 0.24;
    if (fallen) {
      // Only the pier is left
      p.moveTo(x - 9, base + 200);
      p.lineTo(x - 8, base - h * (0.4 + rand(i, seed + 2) * 0.3));
      p.lineTo(x - 2, base - h * (0.5 + rand(i, seed + 3) * 0.3));
      p.lineTo(x + 7, base - h * 0.42);
      p.lineTo(x + 9, base + 200);
      p.closePath();
      continue;
    }
    box(p, x - 1, base - h, x + span + 1, base + 200);
    box(p, x - 1, base - h - 7, x + span + 1, base - h);
    pointed(o.arches, x + span / 2, base + 210, span * 0.39, h * 0.72 + 210);
    pointed(o.arches, x + span * 0.25, base - h * 0.78, span * 0.1, h * 0.17);
    pointed(o.arches, x + span * 0.75, base - h * 0.78, span * 0.1, h * 0.17);
    o.lines.moveTo(x, base - h * 0.76);
    o.lines.lineTo(x + span, base - h * 0.76);
  }
}

/** Someone in a round hood, carved as tall as a tower, holding a lantern out over the city */
function colossus(p: Path2D, o: Holes, x: number, base: number, h: number, face: number, headless: boolean): void {
  const u = h / 100;
  const at = (a: number, b: number): [number, number] => [x + a * u * face, base - b * u];
  const line = (q: Path2D, ...v: number[]) => {
    q.moveTo(...at(v[0], v[1]));
    for (let i = 2; i < v.length; i += 4) q.quadraticCurveTo(...at(v[i], v[i + 1]), ...at(v[i + 2], v[i + 3]));
  };
  line(p, -27, -40, -26, 20, -20, 50, -20, 64, -15, 72, -5, 75, 7, 75, 14, 71, 17, 62, 19, 30, 24, -40);
  p.closePath();
  // The arm that carries the lantern
  line(p, 6, 72, 20, 68, 35, 63, 38, 61, 36.5, 57, 24, 57, 9, 54, 6, 62, 6, 72);
  p.closePath();
  if (headless) {
    line(p, -8, 72, -7, 79, -4, 78, 0, 82, 2, 77, 6, 78, 8, 72);
    p.closePath();
  } else {
    line(p, -9, 70, -14, 74, -11, 84, -10, 98, 1, 98, 11, 97, 11, 86, 11, 77, 7, 72);
    p.closePath();
  }
  box(p, ...at(-31, 3), ...at(31, -60));
  box(p, ...at(-34, 5), ...at(34, 1));
  const [lx, ly] = at(36, 48);
  p.moveTo(lx + 0.8 * u, ly - 10 * u);
  p.lineTo(lx + 0.8 * u, ly);
  p.lineTo(lx - 0.8 * u, ly);
  p.lineTo(lx - 0.8 * u, ly - 10 * u);
  p.closePath();
  box(p, lx - 3 * u, ly - 1 * u, lx + 3 * u, ly + 0.6 * u);
  box(p, lx - 3 * u, ly + 8 * u, lx + 3 * u, ly + 9.6 * u);
  o.lamps.push([lx, ly + 4.4 * u, 2.6 * u]);
  // Folds of the robe
  line(o.lines, -8, 66, -12, 36, -13, 4);
  line(o.lines, -1, 66, -3, 34, -2, 4);
  line(o.lines, 7, 54, 9, 30, 10, 4);
  if (!headless) {
    o.dark.ellipse(...at(4.4, 85.5), 5.4 * u, 6.8 * u, 0, 0, TAU);
    // Something still burns behind its eyes
    o.lamps.push([...at(2.6, 86), 0.85 * u], [...at(6.6, 86), 0.85 * u]);
    // The scarf over its shoulders
    line(o.lines, -14, 70, 0, 64, 13, 70);
  }
}

/** Fills everything as one body with a lit upper edge, then cuts the openings and lights the lamps */
function build(g: Ctx, p: Path2D, o: Holes, tone: CityTone, y0: number, y1: number, rim: number): void {
  const body = g.createLinearGradient(0, y0, 0, y1);
  body.addColorStop(0, tone.top);
  body.addColorStop(1, tone.low);
  g.fillStyle = tone.rim;
  g.fill(p);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.translate(-rim, rim * 1.1);
  g.fillStyle = body;
  g.fill(p);
  g.translate(rim, -rim * 1.1);
  g.strokeStyle = tone.line;
  g.lineWidth = 1.2;
  g.globalAlpha = 0.5;
  g.stroke(o.lines);
  g.globalAlpha = 0.85;
  g.fillStyle = tone.line;
  g.fill(o.dark);
  g.restore();
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = 0.82;
  g.fill(o.arches);
  g.restore();
  for (const [x, y, r] of o.lamps) {
    const l = g.createRadialGradient(x, y, 0, x, y, r * 7);
    l.addColorStop(0, `rgba(${tone.lamp},0.75)`);
    l.addColorStop(0.3, `rgba(${tone.lamp},0.22)`);
    l.addColorStop(1, `rgba(${tone.lamp},0)`);
    g.fillStyle = l;
    g.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
    g.fillStyle = `rgba(${tone.lamp},0.95)`;
    g.beginPath();
    g.ellipse(x, y, r * 0.8, r * 1.3, 0, 0, TAU);
    g.fill();
  }
}

const empty = (): Holes => ({ arches: new Path2D(), lamps: [], lines: new Path2D(), dark: new Path2D() });

/** Far away: the whole city in the haze */
export function farCity(g: Ctx, tone: CityTone): void {
  const p = new Path2D();
  const o = empty();
  const base = 440;
  for (let i = 0; i < 26; i++) {
    const x = i * 58 + rand(i, 1) * 30;
    const h = 24 + rand(i, 2) * 62;
    box(p, x - 26, base - h, x + 26 + rand(i, 3) * 14, 700);
    if (rand(i, 4) > 0.55) {
      p.moveTo(x + 14, base - h);
      p.arc(x, base - h, 14, 0, Math.PI, true);
      p.closePath();
    }
    if (rand(i, 5) > 0.6) o.lamps.push([x + 8, base - h * 0.5, 1.5]);
  }
  [[110, 170, 7], [350, 230, 9], [405, 190, 7], [700, 150, 6], [905, 250, 9], [1190, 180, 7], [1330, 215, 8]].forEach(([x, h, w], i) =>
    minaret(p, o, x, base, h, w, i + 3, i === 3)
  );
  temple(p, o, 560, base, 84, 190, 5, false);
  temple(p, o, 1050, base, 70, 160, 9, false);
  build(g, p, o, tone, 200, 560, 1.2);
}

/** Closer: the water bridge, a broken temple, and the two who hold their lanterns out */
export function middleCity(g: Ctx, tone: CityTone): void {
  const p = new Path2D();
  const o = empty();
  const base = 500;
  aqueduct(p, o, 20, 6, 82, base, 150, 41);
  aqueduct(p, o, 1080, 4, 82, base, 150, 44);
  temple(p, o, 800, base, 112, 250, 13, true);
  minaret(p, o, 655, base, 300, 13, 21, false);
  minaret(p, o, 968, base, 210, 13, 22, true);
  colossus(p, o, 555, base, 250, 1, false);
  colossus(p, o, 1455, base, 205, -1, true);
  build(g, p, o, tone, 220, 640, 1.7);
}

/** Nearest: columns that hold nothing up any more */
export function nearColumns(g: Ctx, tone: CityTone): void {
  const p = new Path2D();
  const o = empty();
  const base = 590;
  p.moveTo(-20, 720);
  p.lineTo(-20, base - 28);
  for (let i = 0; i <= 20; i++) p.lineTo(i * 76, base - 20 - rand(i % 20, 7) * 34);
  p.lineTo(1540, 720);
  p.closePath();
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 168 + rand(i, 8) * 60;
    const whole = rand(i, 9) > 0.5;
    const h = whole ? 170 + rand(i, 10) * 40 : 50 + rand(i, 10) * 80;
    const w = 12 + rand(i, 11) * 4;
    p.moveTo(x - w, base + 20);
    p.lineTo(x - w * 0.84, base - h);
    if (!whole) {
      p.lineTo(x - w * 0.2, base - h - 13);
      p.lineTo(x + w * 0.2, base - h + 3);
      p.lineTo(x + w * 0.84, base - h - 5);
    } else p.lineTo(x + w * 0.84, base - h);
    p.lineTo(x + w, base + 20);
    p.closePath();
    box(p, x - w * 1.5, base - 26, x + w * 1.5, base);
    if (whole) {
      // A capital with a curl on both sides
      p.moveTo(x - w * 0.9, base - h);
      p.quadraticCurveTo(x - w * 1.1, base - h - 12, x - w * 1.8, base - h - 16);
      p.lineTo(x + w * 1.8, base - h - 16);
      p.quadraticCurveTo(x + w * 1.1, base - h - 12, x + w * 0.9, base - h);
      p.closePath();
      box(p, x - w * 1.95, base - h - 23, x + w * 1.95, base - h - 16);
      // What is left of the arch it carried, broken off in the air
      const s = rand(i, 12) > 0.5 ? 1 : -1;
      p.moveTo(x - s * w * 0.9, base - h - 23);
      p.quadraticCurveTo(x - s * w * 0.7, base - h - 52, x + s * w * 1.2, base - h - 74);
      p.lineTo(x + s * w * 1.5, base - h - 66);
      p.lineTo(x + s * w * 2.1, base - h - 68);
      p.lineTo(x + s * w * 2.2, base - h - 60);
      p.quadraticCurveTo(x + s * w * 0.9, base - h - 46, x + s * w * 0.8, base - h - 23);
      p.closePath();
    }
    for (const s of [-0.42, 0, 0.42]) {
      o.lines.moveTo(x + w * s, base - 30);
      o.lines.lineTo(x + w * s * 0.86, base - h + 6);
    }
  }
  build(g, p, o, tone, 330, 690, 1.6);
}

/** The inside of the well: rings of stone going round, with niches where lamps were left burning */
export function wellWall(g: Ctx, tone: CityTone): void {
  const course = 28;
  for (let r = 0; r < 26; r++) {
    const y = r * course;
    for (let c = 0; c < 20; c++) {
      const w = 1500 / 20;
      const x = c * w + (r % 2 ? w / 2 : 0);
      g.globalAlpha = 0.12 + rand(r * 20 + c, 3) * 0.3;
      g.fillStyle = rand(r * 20 + c, 4) > 0.5 ? tone.top : tone.low;
      g.beginPath();
      g.roundRect(x + 1.5, y + 1.5, w - 3, course - 3, 3);
      g.fill();
      if (rand(r * 20 + c, 5) > 0.72) {
        g.globalAlpha = 0.14;
        g.fillStyle = tone.rim;
        g.fillRect(x + 4, y + 2, w - 12, 1.3);
      }
    }
  }
  g.globalAlpha = 1;
  for (const y of [92, 372, 652]) {
    // A stone ring, and the niches standing on it
    g.fillStyle = tone.low;
    g.fillRect(-2, y, 1504, 15);
    g.fillStyle = tone.rim;
    g.globalAlpha = 0.4;
    g.fillRect(-2, y, 1504, 1.6);
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(-2, y + 15, 1504, 7);
    for (let i = 0; i < 6; i++) {
      const x = 125 + i * 250 + (y === 372 ? 125 : 0);
      const lit = rand(i + y, 6) > 0.42;
      g.fillStyle = tone.line;
      g.beginPath();
      pointed(g, x, y, 34, 112);
      g.fill();
      if (lit) {
        const l = g.createRadialGradient(x, y - 26, 0, x, y - 26, 105);
        l.addColorStop(0, `rgba(${tone.lamp},0.5)`);
        l.addColorStop(0.35, `rgba(${tone.lamp},0.16)`);
        l.addColorStop(1, `rgba(${tone.lamp},0)`);
        g.fillStyle = l;
        g.fillRect(x - 105, y - 131, 210, 210);
      }
      g.strokeStyle = tone.rim;
      g.globalAlpha = lit ? 0.6 : 0.24;
      g.lineWidth = 1.8;
      g.beginPath();
      pointed(g, x, y, 34, 112);
      g.stroke();
      g.globalAlpha = 1;
      if (lit) {
        // Candles burnt down to different heights
        for (const [dx, h] of [[-10, 12], [0, 21], [9, 15]]) {
          g.fillStyle = tone.rim;
          g.globalAlpha = 0.65;
          g.fillRect(x + dx - 2.4, y - h, 4.8, h);
          g.globalAlpha = 1;
          g.fillStyle = `rgb(${tone.lamp})`;
          g.beginPath();
          g.ellipse(x + dx, y - h - 4.5, 1.8, 4.2, 0, 0, TAU);
          g.fill();
        }
      } else if (rand(i + y, 8) > 0.5) {
        // Someone stood here once: a small hooded figure, worn smooth
        g.fillStyle = tone.low;
        g.beginPath();
        g.moveTo(x - 15, y);
        g.quadraticCurveTo(x - 12, y - 42, x - 9, y - 52);
        g.quadraticCurveTo(x - 9, y - 72, x, y - 72);
        g.quadraticCurveTo(x + 9, y - 72, x + 9, y - 52);
        g.quadraticCurveTo(x + 12, y - 42, x + 15, y);
        g.fill();
      }
    }
  }
}

/** In front of the wall: chains, and roots that have found their way down */
export function wellChains(g: Ctx, tone: CityTone): void {
  for (let i = 0; i < 9; i++) {
    const x = 90 + i * 160 + rand(i, 1) * 70;
    if (i % 3 === 1) {
      const end = 220 + rand(i, 2) * 300;
      g.strokeStyle = tone.top;
      g.lineWidth = 2.2;
      for (let y = 0; y < end; y += 13) {
        g.beginPath();
        g.ellipse(x, y + 6.5, y % 26 ? 3.6 : 1.4, 6.6, 0, 0, TAU);
        g.stroke();
      }
      g.fillStyle = tone.top;
      g.beginPath();
      g.moveTo(x - 17, end + 10);
      g.lineTo(x + 17, end + 10);
      g.lineTo(x + 13, end + 40);
      g.quadraticCurveTo(x, end + 46, x - 13, end + 40);
      g.fill();
      g.strokeStyle = tone.rim;
      g.lineWidth = 1.4;
      g.globalAlpha = 0.5;
      g.beginPath();
      g.moveTo(x - 17, end + 10);
      g.lineTo(x + 17, end + 10);
      g.moveTo(x - 15, end + 24);
      g.lineTo(x + 15, end + 24);
      g.stroke();
      g.globalAlpha = 1;
      g.strokeStyle = tone.top;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, end + 10, 16, Math.PI, 0);
      g.stroke();
    } else {
      g.strokeStyle = tone.top;
      for (let k = 0; k < 4; k++) {
        const l = 60 + rand(i * 4 + k, 3) * 230;
        const x0 = x + (k - 1.5) * 13;
        const bend = (rand(i * 4 + k, 4) - 0.5) * 60;
        g.lineWidth = 3.4 - k * 0.5;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x0, -10);
        g.bezierCurveTo(x0 + bend, l * 0.3, x0 - bend * 0.7, l * 0.7, x0 + bend * 0.4, l);
        g.stroke();
      }
    }
  }
}
