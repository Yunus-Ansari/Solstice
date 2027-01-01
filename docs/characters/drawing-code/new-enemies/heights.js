// ---- Aurora Heights
CAST.wooltuft = (c, p) => {
  const w = p.t * 7, leg = (x, k, col) => { const s = S(w + k) * 2.600, u = Math.max(0, C(w + k)) * 2; limb(c, [[x, -10], [x + s * 0.3, -6], [x + s, -2.600 - u]], 2.400, col, INK); part(c, `M${x + s - 2} ${-3.200 - u}H${x + s + 2}L${x + s + 2.600} ${-u}H${x + s - 2.200}Z`, '#F0B25A', { lw: 0.8 }); };
  leg(-7, 2, '#4A2A48'); leg(7, 4.500, '#4A2A48');
  // a fleece of evening cloud
  part(c, fluff(-1.500, -18, 17.500, 11.800, 11, 0.13, false, 0.2), lg(c, -6, -32, 6, -6, '#FFFDF6', '#FFDFC6', '#E39A96', '#A9698C'), {
    lo: 'rgba(120,50,110,.2)', loAt: [-2, -3.800], hi: 'rgba(255,255,255,.85)', hiAt: [0.8, 1.500],
    in: (c) => { for (const d of ['M-12 -21q3 -4.500 7 -1.500q-1.500 3.500 -4.500 2', 'M-1 -25q3 -3.500 6.500 -.5q-1.500 3 -4 1.700', 'M-9 -13q3.500 -3 6.500 .5q-2 2.500 -4 1', 'M2 -14q3 -3.500 6 -.5']) { line(c, 'rgba(190,100,120,.5)', 1, d); } },
  });
  part(c, fluff(-19, -20 + S(w) * 0.6, 4.200, 3.700, 7, 0.16), lg(c, 0, -24, 0, -16, '#FFFDF6', '#E7A9A4'), { hi: 'rgba(255,255,255,.7)' });
  leg(-9.500, 0, '#6A3E62'); leg(4.500, 2.500, '#6A3E62');
  const by = S(w) * 0.6; c.save(); c.translate(0, by);
  part(c, 'M10 -21C6 -22 4.500 -19.500 5.500 -16.500C7.500 -15.500 10 -16.500 11.500 -18Z', '#E8BFA6', {});
  part(c, 'M10 -19C10 -26 15 -29 20 -27.500C25 -26 27.500 -21 26.500 -16C25.500 -12 21.500 -9.500 17.500 -10.500C12.500 -11.500 10 -14.500 10 -19Z', BONE(c, 18, -19, 9), { lo: 'rgba(170,96,110,.22)', hi: 'rgba(255,255,255,.6)' });
  sunEyes(c, p, 19.500, -18, 3.500, 2.300, { far: 1, slant: 0.3 }); line(c, 'rgba(110,50,60,.8)', 0.8, 'M21 -13.300h1.600');
  part(c, fluff(15, -27, 6.500, 4, 8, 0.16), lg(c, 0, -31, 0, -23, '#FFFFFF', '#FFD9C4'), { hi: 'rgba(255,255,255,.8)' });
  // ram's horns, curled like the sun
  const horn = (x, y, k) => { c.save(); c.translate(x, y); c.scale(k, k); const d = 'M-3 -3.500C-10 -8 -15 -1 -11.500 4.500C-8.500 9 -2.500 7.500 -2.500 3C-2.500 0 -6 -.5 -6.500 2C-7.500 3 -9 1.500 -8.500 -.8C-8 -3.500 -4 -3 -1 -.5Z'; part(c, d, lg(c, -12, -6, 0, 8, '#FFE9A8', '#EFA544', '#B4602F'), { hi: 'rgba(255,255,230,.7)', lw: 0.9, in: (c) => line(c, 'rgba(120,50,26,.55)', 0.8, 'M-6 -7L-5.500 -2.500M-10 -5.500L-7.500 -2.500M-13 -1L-8.500 -.5M-12.500 4L-8.800 1.800M-8.500 7.500L-6.800 3.500M-4 7L-5 2.500') }); c.restore(); };
  horn(16.500, -23, 1); c.restore();
};
CAST.ribbon = (c, p) => {
  const t = p.t * 3.200, N = 40, at = (u) => [17 - u * 44, S(t - u * 7.500) * (2.500 + u * 6.500) - 2 + u * 3];
  const wide = (u) => 5.400 * Math.pow(1 - u, 0.55) + 0.3;
  glow(c, '110,240,220', -4, 0, 34, 0.24);
  const strip = (up, dn) => { const q = new Path2D(); const pts = []; for (let i = 0; i <= N; i++) { const u = i / N, [x, y] = at(u); pts.push([x, y, u]); } pts.forEach(([x, y, u], i) => (i ? q.lineTo(x, y - up(u)) : q.moveTo(x, y - up(u)))); pts.reverse().forEach(([x, y, u]) => q.lineTo(x, y + dn(u))); q.closePath(); return q; };
  // fins of northern light
  const a = (k) => (u) => wide(u) + (Math.sin(u * 3.100) ** 0.7 || 0) * (9 + S(u * 26 - t * 2 + k) * 2.200);
  const veil = lg(c, 17, 0, -28, 0, '#7CF5D8', '#62B8F4', '#A886F8', 'rgba(240,150,240,.5)');
  c.save(); c.globalAlpha *= 0.72; part(c, strip(a(0), () => 0), veil, { ink: null, in: (c) => { for (let i = 2; i < 36; i += 2) { const [x, y] = at(i / N); line(c, 'rgba(240,255,255,.5)', 0.6, `M${x.toFixed(1)} ${y.toFixed(1)}l-2.500 -15`); } } }); part(c, strip(() => 0, (u) => wide(u) + (Math.sin(u * 3.100) || 0) * 5), veil, { ink: null }); c.restore();
  line(c, 'rgba(226,255,255,.9)', 0.8, (() => { const q = new Path2D(); for (let i = 0; i <= N; i++) { const u = i / N, [x, y] = at(u); i ? q.lineTo(x, y - a(0)(u)) : q.moveTo(x, y - a(0)(u)); } return q; })());
  part(c, strip(wide, wide), lg(c, 17, 0, -28, 0, '#5A68D8', '#3E4AB4', '#6A55C8'), { ink: NIGHT, lo: 'rgba(10,10,70,.24)', hi: 'rgba(224,236,255,.8)', in: (c) => { for (let i = 3; i < 38; i += 2) { const u = i / N, [x, y] = at(u), r = wide(u); line(c, 'rgba(190,244,255,.55)', 0.7, `M${(x + 0.8).toFixed(1)} ${(y - r * 0.2).toFixed(1)}q-1.600 ${(r * 0.5).toFixed(1)} -.3 ${r.toFixed(1)}`); } } });
  const hy = at(0)[1]; c.save(); c.translate(20, hy);
  for (const [x, y, k] of [[-3, -6, 0], [2, -6.500, 1]]) { claw(c, [[x, y], [x - 4, y - 6], [x - 10, y - 9 + k]], 2, '#DDF8FF', NIGHT); claw(c, [[x - 4, y - 5.500], [x - 4, y - 9.500], [x - 6, y - 12]], 1.300, '#DDF8FF', NIGHT); }
  part(c, fluff(-5, 0.5, 6.500, 7.500, 11, 0.4, true, 0.2), lg(c, -12, 0, 0, 0, '#A886F8', '#7CF5D8'), { ink: NIGHT });
  part(c, 'M-7 -1C-7 -7 -1 -9 5 -7.500C9 -6.500 14 -2.500 14.500 .5C14.800 3.500 11 5 6.500 5.500C0 6.500 -7 5 -7 -1Z', DUSK(c, 2, -1, 10), { ink: NIGHT, hi: 'rgba(176,196,255,.65)', in: (c) => line(c, 'rgba(130,240,230,.5)', 0.8, 'M13.500 2.800C10 3.200 7.500 2.800 5.500 3.800') });
  moonEyes(c, p, 4.300, -2, 3.500, 2.300, { far: 1, slant: 0.3 }); dot(c, '#8FF0E8', 12.800, -0.7, 0.6);
  for (const s of [0, 1]) limb(c, [[12, 3], [17, 6 + s * 3], [12 - s * 3, 12 + s * 2 + S(t + s) * 1.500]], 0.7, '#8FF0E8', NIGHT); c.restore();
};
CAST.kitebird = (c, p) => {
  const f = p.asleep ? 0.2 : S(p.t * 5) * 0.28;
  const fold = (d, a, b, lines) => part(c, d, a, { hi: 'rgba(255,250,226,.7)', lo: 'rgba(120,40,60,.14)', in: (c) => { if (b) { c.fillStyle = b[1]; c.fill(P(b[0])); line(c, 'rgba(110,40,50,.45)', 0.6, b[0]); } if (lines) line(c, 'rgba(110,40,50,.35)', 0.6, lines); } });
  // the tail: a kite string with bows
  const tx = (u) => -13 - u * 21, ty = (u) => 5 + u * 9 + S(p.t * 4 - u * 5) * 4 * u; const q = new Path2D(); for (let i = 0; i <= 16; i++) { const u = i / 16; i ? q.lineTo(tx(u), ty(u)) : q.moveTo(tx(u), ty(u)); } line(c, INK, 2, q); line(c, '#F6D9A0', 0.9, q);
  for (const [u, col] of [[0.35, '#E8604A'], [0.68, '#F4B04C'], [1, '#7FA8D8']]) { c.save(); c.translate(tx(u), ty(u)); c.rotate(0.5 + S(p.t * 4 - u * 5) * 0.4); part(c, 'M0 0L-3.600 -3V3ZM0 0L3.600 -3V3Z', col, { lw: 0.8 }); c.restore(); }
  c.save(); c.translate(1, -3); c.rotate(-f * 0.9 - 0.15); fold('M4 0L-3 -24L-15 -19L-9 -3Z', lg(c, -12, -20, 4, 0, '#D88A7A', '#A84E58'), ['M4 0L-15 -19L-9 -3Z', 'rgba(110,40,70,.3)']); c.restore();
  fold('M-7 2L-21 -2L-17 4L-22 10L-7 8Z', lg(c, -22, 0, -7, 6, '#F4B04C', '#E8604A'), ['M-7 2L-17 4L-7 8Z', 'rgba(255,240,190,.45)']);
  fold('M12 -9L-3 -7L-13 4L-6 10L6 11L14 3Z', lg(c, 0, -9, 2, 11, '#FFF3DA', '#F4C79A', '#DB8A78'), ['M-3 -7L2 3L-6 10L-13 4Z', 'rgba(232,110,90,.35)'], 'M2 3L14 3M2 3L6 11');
  c.save(); c.translate(0, -1); c.rotate(f); fold('M7 -1L10 -28L-5 -27L-14 -14L-8 3Z', lg(c, -4, -28, 4, 2, '#FFE2A0', '#F08A54', '#D2524A'), ['M7 -1L-5 -27L-14 -14Z', 'rgba(255,246,206,.45)'], 'M7 -1L-9.500 -20.500M7 -1L2.500 -27.500'); c.restore();
  // the face folded from one clean sheet
  fold('M12 -14L16 -10L12.500 -6Z', '#E8604A');
  part(c, 'M4 -9L8 -15L15 -15.500L21 -10L21 -3L15 2L8 1L4 -3Z', BONE(c, 13, -7, 10), { lo: 'rgba(170,96,70,.2)', hi: 'rgba(255,255,255,.7)', in: (c) => { c.fillStyle = 'rgba(214,150,116,.28)'; c.fill(P('M4 -3L12 -4L15 2L8 1Z')); line(c, 'rgba(150,80,60,.35)', 0.6, 'M4 -9L11 -11L15 -15.500M11 -11L12 -4L15 2M12 -4L4 -3'); } });
  part(c, 'M4 -9L2.500 -19L9.500 -14.800Z', lg(c, 3, -18, 8, -10, '#F08A54', '#D2524A'), { hi: 'rgba(255,240,206,.6)' }); part(c, 'M15 -15.500L20 -21L21 -10.500Z', '#F08A54', { hi: 'rgba(255,240,206,.6)' });
  sunEyes(c, p, 14.300, -7.200, 3.500, 2.500, { far: 1, slant: 0.3 }); part(c, 'M15.500 -3.800L21.500 -2.600L16.500 .6Z', lg(c, 15, -4, 20, 0, '#FFC45A', '#E07A34'), { lw: 0.8 });
};
CAST.starhog = (c, p) => {
  const w = p.t * 8;
  glow(c, '150,190,255', -3, -14, 30, 0.3);
  for (const [x, k] of [[-10, 2], [8, 4.500]]) part(c, ell(x + S(w + k) * 2, -1.700 - Math.max(0, C(w + k)) * 1.600, 3, 1.800), '#23296E', { ink: NIGHT });
  // spines like the points of stars, in two rows
  for (const [n, r, l, wd, cols] of [[13, 11, 15, 3.400, ['#2E3A98', '#6E8EEA', '#DDF4FF']], [11, 8.500, 12.500, 3.200, ['#3C4CB4', '#8FB8F8', '#FFFFFF']]]) for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.98 + (i / (n - 1)) * 0.86), sw = S(p.t * 3 + i) * 0.03, k = 1 + (i % 2) * 0.16;
    c.save(); c.translate(-3, -9); c.rotate(a + sw); c.translate(r * 0.75, 0);
    part(c, `M0 ${-wd}L${l * k} 0L0 ${wd}Z`, lg(c, 0, 0, l * k, 0, ...cols), { ink: NIGHT, lw: 0.9, in: (c) => { c.fillStyle = 'rgba(20,24,110,.3)'; c.fill(P('M0 0L40 0L0 6Z')); } }); c.restore();
  }
  part(c, 'M-19 -4C-19 -14 -11 -19 -2 -19C9 -19 15 -14 20 -10C24 -7.500 25 -5.500 23.500 -3.800C21 -1.800 10 -1.600 0 -1.600C-9 -1.600 -19 -1 -19 -4Z', lg(c, 0, -19, 0, -1, '#6676DA', '#3A449E', '#222868'), { ink: NIGHT, lo: 'rgba(10,10,66,.24)', hi: 'rgba(220,230,255,.6)' });
  for (let i = 0; i < 7; i++) { c.save(); c.translate(-14 + i * 3.400, -11.500 - S((i / 6) * 3.140) * 4.500); c.rotate(-2.300 + i * 0.13); part(c, 'M-1 -2.300L9.500 0L-1 2.300Z', lg(c, 0, 0, 9, 0, '#4A5AC4', '#A9CCFC', '#FFFFFF'), { ink: NIGHT, lw: 0.8 }); c.restore(); }
  part(c, 'M4.500 -9C5 -15 11 -16.500 15 -14C20 -11.500 26.500 -8.500 26.500 -6C26.500 -3.300 20 -2.400 14 -2.600C8 -2.800 4 -4.500 4.500 -9Z', DUSK(c, 14, -9, 10), { ink: NIGHT, hi: 'rgba(176,190,255,.65)' });
  part(c, ell(9, -15, 2.700, 2.900, -0.4), '#4A55B4', { ink: NIGHT, hi: 'rgba(220,230,255,.6)' });
  moonEyes(c, p, 15.500, -8.300, 3.400, 2.200, { far: 1, slant: 0.24 }); part(c, ell(26.300, -6.400, 1.700, 1.500), '#BFE4FF', { ink: NIGHT, lw: 0.8 });
  for (const [x, k] of [[-7, 0], [11, 2.500]]) part(c, ell(x + S(w + k) * 2, -1.700 - Math.max(0, C(w + k)) * 1.600, 3.200, 1.900), lg(c, 0, -4, 0, 0, '#7C8AE4', '#3A449E'), { ink: NIGHT });
  if (!p.asleep) for (const [x, y, k] of [[-22, -24, 0], [5, -33, 2], [-9, -36, 4]]) { const s = 1.400 + S(p.t * 3 + k) * 0.9; c.fillStyle = '#F2FBFF'; c.fill(P(`M${x} ${(y - 2 * s).toFixed(1)}L${x + 0.5} ${y - 0.5}L${(x + 2 * s).toFixed(1)} ${y}L${x + 0.5} ${y + 0.5}L${x} ${(y + 2 * s).toFixed(1)}L${x - 0.5} ${y + 0.5}L${(x - 2 * s).toFixed(1)} ${y}L${x - 0.5} ${y - 0.5}Z`)); }
};
