// ---- Mirror Canyon
function gem(c, x, y, a, len, wide, warm) {
  c.save(); c.translate(x, y); c.rotate(a);
  const d = `M${-wide} 1L${-wide * 0.9} ${-len * 0.62}L0 ${-len}L${wide * 0.9} ${-len * 0.66}L${wide} 1Z`;
  part(c, d, warm ? lg(c, -wide, 0, wide, -len, '#E07B34', '#FFC46A', '#FFF6D2') : lg(c, -wide, 0, wide, -len, '#3E6BC8', '#8FD6F6', '#F2FFFF'), {
    ink: warm ? INK : NIGHT,
    in: (c) => { c.fillStyle = warm ? 'rgba(150,50,26,.45)' : 'rgba(30,40,140,.42)'; c.fill(P(`M${wide * 0.15} 2L${wide * 0.15} ${-len * 0.6}L0 ${-len}L${wide * 1.1} ${-len * 0.6}L${wide * 1.1} 2Z`)); line(c, 'rgba(255,255,255,.8)', 0.6, `M${-wide * 0.45} -1L${-wide * 0.45} ${-len * 0.6}`); },
  });
  c.restore();
}
CAST.shardback = (c, p) => {
  const w = p.t * 8, leg = (x, k, col, lit) => { const s = S(w + k) * 2.600, u = Math.max(0, C(w + k)) * 2; limb(c, [[x, -8], [x - 1 + s * 0.3, -4 - u * 0.5], [x + s, -1.900 - u]], 4.200, col, INK, lit); for (const t of [-1.300, 0.300, 1.900]) dot(c, '#FFE9C4', x + s + t + 0.8, -0.7 - u, 0.8, 0.6); };
  leg(-9, 2, '#5E2522'); leg(8, 4.500, '#5E2522');
  gem(c, -30, -9 + S(p.t * 3), -1.200, 8, 2.700, 1);
  part(c, `M-12 -14C-20 -15 -25 -12 -31 ${-9 + S(p.t * 3)}C-25 -5.500 -18 -4 -12 -5Z`, lg(c, -30, -14, -12, -5, '#C96B42', '#9A4232'), { lo: 'rgba(60,14,26,.25)', hi: 'rgba(255,214,160,.5)', in: (c) => line(c, 'rgba(70,20,28,.5)', 0.8, 'M-16 -16V-3M-20.500 -15V-4M-24.500 -13V-5') });
  for (const [x, y, a, l, wd] of [[-12, -15, -0.7, 10, 3], [7.500, -17.500, 0.42, 9.500, 2.900], [-6.500, -18, -0.34, 14, 3.700], [1.500, -19, 0.08, 16.500, 4.200]]) gem(c, x, y, a, l, wd, 1);
  part(c, 'M-16 -8C-17 -17 -8 -21.500 1 -21C10 -20.500 15 -16 15 -10C15 -5 9 -3.600 0 -3.600C-9 -3.600 -15.500 -4 -16 -8Z', lg(c, 0, -21, 0, -3, '#DD8450', '#A84A35', '#6A2A2C'), {
    lo: 'rgba(60,14,26,.24)', hi: 'rgba(255,224,172,.65)',
    in: (c) => { for (const x of [-11, -5, 1, 7]) { line(c, 'rgba(70,18,28,.55)', 1, `M${x} -23C${x + 4.500} -17 ${x + 4.500} -11 ${x + 1} -7`); line(c, 'rgba(255,206,150,.35)', 0.6, `M${x + 1.100} -23C${x + 5.600} -17 ${x + 5.600} -11 ${x + 2.100} -7`); } c.fillStyle = 'rgba(255,214,160,.32)'; c.fill(P('M-17 -7.500C-6 -9 6 -9 16 -7.500V0H-17Z')); },
  });
  leg(-11, 0, '#A84A35', '#EAA070'); leg(6, 2.500, '#A84A35', '#EAA070');
  const by = S(w) * 0.5;
  // the head, made for charging
  c.save(); c.translate(0, by);
  gem(c, 23, -18.500, 0.62, 11, 2.700, 1);
  part(c, 'M10 -12C10 -19 16 -22 21.500 -20.500C26.500 -19 30.500 -14.500 30.500 -10.500C30.500 -7.500 26 -5.500 20 -5.500C14 -5.500 10 -7.500 10 -12Z', BONE(c, 20, -13, 10), { lo: 'rgba(170,96,70,.22)', hi: 'rgba(255,255,255,.6)', in: (c) => { c.fillStyle = '#A84A35'; c.fill(P('M8 -22H19C15 -19 13 -13 14.500 -4H8Z')); line(c, INK, 0.9, 'M19 -22C15 -19 13 -13 14.500 -4'); } });
  sunEyes(c, p, 22, -12.800, 3.400, 2.200, { far: 1, slant: 0.34 }); line(c, 'rgba(90,40,40,.8)', 0.8, 'M28.500 -10.300l.8 .3');
  c.restore();
};
CAST.glasswing = (c, p) => {
  const f = p.asleep ? 0.2 : S(p.t * 16) * 0.3;
  const tail = (i) => [-7 - i * 4.300, 3 + i * 0.7 + Math.pow(i, 2) * 0.16 * (1 + S(p.t * 3) * 0.3)];
  const wing = (x, y, a, len, wide, back) => {
    c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha *= back ? 0.62 : 0.9;
    part(c, `M0 0L${len * 0.3} ${-wide}L${len * 0.78} ${-wide * 1.050}L${len} ${-wide * 0.2}L${len * 0.82} ${wide * 0.55}L${len * 0.35} ${wide * 0.5}Z`, lg(c, 0, 0, len, 0, 'rgba(120,150,240,.55)', 'rgba(150,226,250,.72)', 'rgba(244,255,255,.92)'), { ink: NIGHT, lw: 0.9, in: (c) => { c.fillStyle = 'rgba(255,255,255,.5)'; c.fill(P(`M0 0L${len * 0.3} ${-wide}L${len * 0.55} 0Z`)); c.fillStyle = 'rgba(60,80,190,.28)'; c.fill(P(`M${len * 0.55} 0L${len * 0.82} ${wide * 0.55}L${len * 0.35} ${wide * 0.5}L0 0Z`)); line(c, 'rgba(255,255,255,.85)', 0.6, `M0 0L${len * 0.55} 0L${len * 0.78} ${-wide}M${len * 0.55} 0L${len} ${-wide * 0.2}M${len * 0.55} 0L${len * 0.3} ${-wide}`); } });
    c.restore();
  };
  wing(1, -5, -2.050 - f, 27, 5.500, 1); wing(-3, -4, -2.700 - f * 0.7, 23, 4.800, 1);
  for (let i = 7; i >= 0; i--) { const [x, y] = tail(i); part(c, ell(x, y, 3.400 - i * 0.16, 2.900 - i * 0.2), lg(c, x, y - 3, x, y + 3, '#7E90F0', '#2F3A96'), { ink: NIGHT, hi: 'rgba(226,234,255,.6)' }); if (i % 2) dot(c, '#9FF6F2', x, y, 1 - i * 0.05); }
  { const [x, y] = tail(8); gem(c, x + 2, y - 0.2, -1.950, 7, 1.900, 0); }
  for (const [x, k] of [[1, 0], [4, 1], [7, 2]]) claw(c, [[x, 5], [x + 2.500, 9 + S(p.t * 6 + k) * 0.6], [x - 0.5, 12.500 + S(p.t * 6 + k)]], 1.500, '#2F3A96', NIGHT);
  part(c, ell(0.5, 0.5, 9.600, 7.200, 0.12), lg(c, 0, -7, 0, 8, '#8595F2', '#4450B4', '#232A78'), { ink: NIGHT, lo: 'rgba(10,10,60,.25)', hi: 'rgba(232,238,255,.7)', in: (c) => line(c, 'rgba(14,18,80,.5)', 0.9, 'M-4 -8C-1 -3 -1 3 -4 8M3 -8C0 -3 0 3 2 9') });
  wing(3, -5, -1.350 + f, 29, 6, 0); wing(-2, -4.500, -2.250 + f * 0.8, 26, 5.400, 0);
  limb(c, [[14, -9], [15, -14], [19, -16 + S(p.t * 4) * 0.7]], 0.8, '#8595F2', NIGHT); limb(c, [[11, -9], [10, -14], [12, -18 + S(p.t * 4) * 0.7]], 0.8, '#8595F2', NIGHT);
  part(c, ell(13.500, -1.500, 8.600, 8), DUSK(c, 13.500, -1.500, 8.500), { ink: NIGHT, hi: 'rgba(170,182,255,.6)' });
  moonEyes(c, p, 15, -1.800, 4, 3, { slant: -0.3, far: 1 });
};
CAST.prismsnail = (c, p) => {
  const g = p.asleep ? 0.3 : 0.7 + S(p.t * 3) * 0.3, s = S(p.t * 3) * 0.8;
  glow(c, '130,236,255', -4, -18, 30, 0.34 * g);
  part(c, `M-25 -1.200C-19 -4 -14 -9 -6 -9C2 -9 9 -9 13 -13C15 -20 24 -20.500 26 -14C27.500 -8 23 -1.200 15 -0.600H-22C-24 -.5 -26 -.7 -25 -1.200Z`, lg(c, 0, -20, 0, 0, '#5A66C8', '#333B94', '#1E2468'), { ink: NIGHT, lo: 'rgba(10,10,60,.25)', hi: 'rgba(206,216,255,.65)', in: (c) => { for (let x = -18; x < 20; x += 5) dot(c, 'rgba(150,240,250,.55)', x, -2.800, 1.300, 0.7); } });
  for (const [x, l, k] of [[17.500, 9, -1], [22.500, 8, 1]]) { limb(c, [[x, -18], [x + k, -22], [x + k * 2 + s * 0.6, -18 - l]], 1.700, '#4A54B2', NIGHT, '#98A4F0'); glow(c, '110,246,240', x + k * 2 + s * 0.6, -18 - l, 5, p.asleep ? 0.1 : 0.55); part(c, ell(x + k * 2 + s * 0.6, -18.500 - l, 2.200), p.asleep ? '#4A54B2' : '#C4FFFA', { ink: NIGHT, lw: 0.8 }); }
  // a shell of glass, cut in flat faces round a light
  const cx = -5, cy = -19, out = [[-19, -12], [-20, -23], [-12, -33], [-1, -35], [9, -28], [11, -17], [5, -9.500], [-8, -8.500]];
  const poly = (a) => 'M' + a.map((q) => q.join(' ')).join('L') + 'Z';
  const inn = out.map(([x, y]) => [cx + (x - cx) * 0.48, cy + (y - cy) * 0.48]);
  part(c, poly(out), '#5E8FE0', { ink: NIGHT, lw: 1.200, in: (c) => {
    const tone = ['#3A58BE', '#5E8FE4', '#A5DCFA', '#EDFCFF', '#9AD0F8', '#5C86DE', '#3B55B8', '#2C3F9E'];
    out.forEach((q, i) => { const n = (i + 1) % out.length; c.fillStyle = tone[i]; c.fill(P(poly([q, out[n], inn[n], inn[i]]))); });
    line(c, 'rgba(255,255,255,.65)', 0.6, out.map((q, i) => `M${q.join(' ')}L${inn[i].join(' ')}`).join('') + poly(inn));
  } });
  part(c, poly(inn), rg(c, cx, cy, 0, cx, cy, 8, '#FFFFFF', `rgba(150,250,246,1)`, '#3C9CD8'), { ink: 'rgba(20,30,110,.8)', lw: 0.8, in: (c) => line(c, 'rgba(30,60,160,.7)', 1, 'M-5 -19C-3.500 -21 -1.500 -18.500 -3 -16.500C-5.500 -14.500 -9.500 -17 -8.500 -20.500C-7.500 -24 -2.500 -24.500 .5 -21.500') });
  moonEyes(c, p, 20.500, -11.500, 2.900, 1.900, { far: 1 }); line(c, 'rgba(150,240,250,.6)', 0.8, 'M19.500 -6.800q1.800 .9 3.600 0');
};
CAST.skimmer = (c, p) => {
  const f = S(p.t * 4) * 4;
  limb(c, [[0, 8], [2 + f * 0.4, 16], [-2 - f * 0.3, 23], [2, 31]], 1.800, '#9A4232', INK, '#F0A070');
  c.save(); c.translate(2, 31); gem(c, 0, 0, Math.PI - 0.3, 7, 2, 1); c.restore();
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    part(c, `M2 -11C11 -13 22 ${-12 - f} 32 ${-7 - f * 1.700}C29 ${-3 - f} 26 ${0 - f * 0.6} 23 3C18 9 10 11 2 11Z`, lg(c, 0, 0, 32, -4, '#C2603C', '#E8935A', '#FFD79A'), {
      lo: 'rgba(70,16,28,.22)', hi: 'rgba(255,240,200,.7)',
      in: (c) => { line(c, 'rgba(110,34,34,.45)', 0.8, `M6 9C14 6 22 1 27 ${-5 - f}M5 4C12 2 20 -2 26 ${-8 - f}`); for (const [x, y, r] of [[12, -5, 2.200], [18, -4.500, 1.600], [13, 2, 1.500], [22.500, -6, 1.100], [8.500, 6, 1.100]]) { dot(c, 'rgba(120,36,36,.5)', x, y - f * x * 0.03, r); dot(c, '#FFE6B4', x, y - f * x * 0.03, r * 0.6); } },
    });
    part(c, `M5.500 -10C5 -14 7 -17.500 10 -18C10.500 -15 10 -12 8.500 -9.500Z`, lg(c, 5, -18, 9, -9, '#FFD79A', '#C2603C'), { hi: 'rgba(255,240,200,.6)' });
    c.restore();
  }
  part(c, 'M0 -13C6.500 -13 10 -9 9.500 -4C9 2 5 9 0 11C-5 9 -9 2 -9.500 -4C-10 -9 -6.500 -13 0 -13Z', BONE(c, 0, -5, 10), { lo: 'rgba(170,96,70,.25)', hi: 'rgba(255,255,255,.65)', in: (c) => line(c, 'rgba(170,96,70,.45)', 0.8, 'M-3 4.500h6M-2.400 6.700h4.800') });
  sunEyes(c, p, 0, -5, 4, 2.500, { slant: 0.34 });
};
