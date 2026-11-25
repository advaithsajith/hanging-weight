'use strict';
/* HANGING WEIGHT — the plant: tile map, geometry, baked lights, props, interactables */
(function () {
  const W = 48, H = 44, T = 1.6;
  HW.W = W; HW.H = H; HW.T = T;
  const B = HW.B, TEX = HW.TEX;
  const c = t => (t + 0.5) * T;
  HW.c = c;

  const ZD = HW.ZONES = {
    y: { name: 'yard', floor: 'floor_asph', wall: 'chainlink', h: 0, wallH: 2.6, facade: 'N', amb: [0.06, 0.075, 0.115], out: 1, step: 'conc' },
    q: { name: 'road', floor: 'floor_asph', wall: 'chainlink', h: 0, wallH: 2.6, facade: '', amb: [0.065, 0.08, 0.12], out: 1, step: 'conc' },
    p: { name: 'pens', floor: 'floor_mud', wall: 'chainlink', h: 0, wallH: 2.6, facade: 'SE', amb: [0.055, 0.07, 0.105], out: 1, step: 'mud' },
    r: { name: 'reception', floor: 'floor_lino', wall: 'wall_brick', ceil: 'ceil', h: 2.7, amb: [0.016, 0.018, 0.022], step: 'conc' },
    l: { name: 'lockers', floor: 'floor_tile', wall: 'wall_peel', ceil: 'ceil', h: 2.7, amb: [0.012, 0.014, 0.016], step: 'tile' },
    '.': { name: 'corridor', floor: 'floor_conc', wall: 'wall_block', ceil: 'ceil', h: 2.5, amb: [0.012, 0.013, 0.016], step: 'conc' },
    b: { name: 'breaker', floor: 'floor_dirty', wall: 'wall_block', ceil: 'ceil', h: 2.8, amb: [0.012, 0.013, 0.014], step: 'conc' },
    c: { name: 'cutting', floor: 'floor_tile', wall: 'wall_tile', ceil: 'ceil', h: 3.0, amb: [0.014, 0.016, 0.018], step: 'tile' },
    k: { name: 'cooler', floor: 'floor_dirty', wall: 'wall_panel', ceil: 'wall_panel', h: 3.2, amb: [0.012, 0.016, 0.022], step: 'wet', cold: 1 },
    z: { name: 'freezer', floor: 'grate', wall: 'frost', ceil: 'frost', h: 2.8, amb: [0.014, 0.02, 0.028], step: 'metal', cold: 1 },
    f: { name: 'killfloor', floor: 'floor_tile', wall: 'wall_tile', ceil: 'metal_sheet', h: 4.6, amb: [0.014, 0.014, 0.016], step: 'wet' },
    o: { name: 'office', floor: 'floor_carpet', wall: 'wall_wood', ceil: 'ceil', h: 2.6, amb: [0.016, 0.015, 0.014], step: 'soft' },
    d: { name: 'drain', floor: 'floor_dirty', wall: 'wall_factory', ceil: 'wall_factory', h: 1.05, amb: [0.006, 0.006, 0.007], step: 'wet', crawl: 1 },
    h: { name: 'chute', floor: 'floor_mud', wall: 'wall_corr', ceil: 'metal_sheet', h: 2.3, amb: [0.008, 0.008, 0.009], step: 'mud' },
    D: { name: 'door', floor: 'floor_conc', wall: 'rust', ceil: 'rust', h: 2.2, amb: [0.012, 0.012, 0.014], step: 'conc' },
    W: { name: 'window', floor: 'wood', wall: 'wall_wood', ceil: 'wood', fh: 1.0, h: 2.1, amb: [0.014, 0.014, 0.014], noWalk: 1 },
    g: { name: 'render', floor: 'floor_dirty', wall: 'wall_factory', ceil: 'metal_sheet', h: 5.0, amb: [0.016, 0.011, 0.009], step: 'metal' },
    H: { name: 'hopper', floor: 'pit', wall: 'rust', ceil: 'metal_sheet', fh: -1.4, h: 5.0, amb: [0.02, 0.008, 0.006], noWalk: 1 },
    P: { name: 'pit', floor: 'pit', wall: 'wall_tile', ceil: 'metal_sheet', fh: -0.3, h: 4.6, amb: [0.012, 0.01, 0.01], noWalk: 1 }
  };
  const zk = new Array(W * H).fill(null);
  const idx = (x, z) => z * W + x;
  const inb = (x, z) => x >= 0 && z >= 0 && x < W && z < H;
  const zat = (x, z) => inb(x, z) ? zk[idx(x, z)] : null;
  function rect(k, x0, z0, x1, z1) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) zk[idx(x, z)] = k; }
  const set = (k, x, z) => { zk[idx(x, z)] = k; };

  // ---- layout ----
  rect('y', 2, 37, 12, 42);
  rect('r', 4, 30, 10, 35);
  rect('l', 4, 24, 10, 28);
  rect('.', 12, 32, 36, 32);
  set('.', 21, 33);                      // locker alcove
  rect('b', 15, 34, 19, 37);
  rect('.', 18, 10, 18, 31);
  set('.', 17, 20);                      // locker alcove
  rect('c', 20, 21, 29, 30);
  rect('k', 20, 8, 31, 19);
  rect('z', 12, 8, 16, 13);
  rect('f', 33, 10, 43, 24);
  rect('.', 36, 26, 36, 31);
  rect('o', 38, 26, 43, 31);
  [[30, 27], [31, 27], [31, 26], [31, 25], [31, 24], [31, 23], [31, 22], [32, 22]].forEach(p => set('d', p[0], p[1]));
  set('h', 41, 8); rect('h', 37, 7, 41, 7); rect('h', 37, 5, 45, 5); rect('h', 37, 3, 45, 3);
  rect('p', 29, 1, 35, 3);
  rect('q', 24, 2, 27, 2);
  rect('P', 37, 16, 39, 18);
  [[36, 13], [40, 13], [36, 20], [40, 20]].forEach(p => set(null, p[0], p[1]));   // pillars
  rect('W', 40, 25, 42, 25);
  // rendering room (finale): open floor west, feed plate (42-43,36-37) in front of the hopper (44-45,36-37),
  // operator's ledge (42-43,35) reachable only across the plate
  rect('.', 36, 33, 36, 37);
  rect('g', 38, 33, 46, 41);
  rect(null, 41, 33, 46, 35); rect('g', 42, 35, 43, 35);
  rect(null, 44, 38, 46, 41); rect(null, 46, 36, 46, 37);
  rect('H', 44, 36, 45, 37);
  set(null, 40, 39);

  const doors = [], doorAt = {};
  function door(id, x, z, kind, locked) {
    set('D', x, z);
    const d = { id, x, z, kind: kind || 'swing', locked: locked || null, open: 0, want: 0, busy: 0, wx: c(x), wz: c(z) };
    doors.push(d); doorAt[idx(x, z)] = d; return d;
  }
  door('entry', 7, 36);
  door('lockroom', 7, 29);
  door('recep', 11, 32);
  door('breaker', 17, 33);
  door('cutW', 19, 25);
  door('cutS', 24, 31);
  door('cutN', 25, 20, 'cold', 'Padlocked. A work order hangs on it: SANITATION — CUTTING, THEN KILL FLOOR, THEN COOLER.');
  door('coolW', 19, 13, 'cold', 'Frozen shut. No power to the seal.');
  door('coolE', 32, 14, 'cold', 'Chained from the other side.');
  door('freezer', 17, 10, 'cold', 'Frozen shut. No power to the seal.');
  door('killS', 36, 25);
  door('office', 37, 29);
  door('knock', 41, 9, 'gate', 'The knock box is bolted down. Nothing comes back through here.');
  door('gate1', 37, 6, 'gate');
  door('gate2', 45, 4, 'gate');
  door('pens', 36, 3, 'gate');
  door('exit', 28, 2, 'gate', 'Padlocked. STOCK GATE — key with foreman.');
  door('render', 37, 36, 'swing', 'RENDERING. Locked — keys with foreman.');

  // ---- collision / nav data ----
  const blocked = new Uint8Array(W * H);          // props that block the Grader's pathing
  const colTile = []; for (let i = 0; i < W * H; i++) colTile.push(null);
  function addCol(col) {
    const x0 = col.r ? col.x - col.r : col.x0, x1 = col.r ? col.x + col.r : col.x1, z0 = col.r ? col.z - col.r : col.z0, z1 = col.r ? col.z + col.r : col.z1;
    for (let tz = Math.floor(z0 / T); tz <= Math.floor(z1 / T); tz++) for (let tx = Math.floor(x0 / T); tx <= Math.floor(x1 / T); tx++) {
      if (!inb(tx, tz)) continue; const i = idx(tx, tz); (colTile[i] || (colTile[i] = [])).push(col);
    }
    return col;
  }
  const aabb = (x, z, sx, sz) => addCol({ x0: x - sx / 2, z0: z - sz / 2, x1: x + sx / 2, z1: z + sz / 2 });
  const circ = (x, z, r) => addCol({ x, z, r });
  const block = (x, z) => { blocked[idx(x, z)] = 1; };
  const blockW = (wx, wz) => { const tx = Math.floor(wx / T), tz = Math.floor(wz / T); if (inb(tx, tz)) blocked[idx(tx, tz)] = 1; };

  // ---- lights ----
  const lights = [];
  function light(tx, tz, y, col, I, R, grp) { lights.push({ x: c(tx), y, z: c(tz), c: [col[0] * I, col[1] * I, col[2] * I], R, grp: grp || 'always' }); }
  const FL = [0.82, 1.0, 0.9], RED = [1.0, 0.12, 0.06], SOD = [1.0, 0.62, 0.22], COLD = [0.7, 0.9, 1.0], WARM = [1.0, 0.8, 0.5];
  function fluor(tx, tz, I, R, rot, col) {
    const k = zat(Math.floor(tx), Math.floor(tz)), y = (ZD[k] ? ZD[k].h : 2.6) - 0.06;
    light(tx, tz, y - 0.25, col || FL, I * 3.0, R * 1.15, 'power');
    const cs = Math.cos(rot || 0), sn = Math.sin(rot || 0), x = c(tx), z = c(tz), L = 0.6, w = 0.09;
    B.quad('fluor', [x - L * cs - w * sn, y, z + L * sn - w * cs], [x + L * cs - w * sn, y, z - L * sn - w * cs], [x + L * cs + w * sn, y, z - L * sn + w * cs], [x - L * cs + w * sn, y, z + L * sn + w * cs], [0, -1, 0], null, 1, 1, 2);
  }
  function deadFluor(tx, tz, rot) {
    const k = zat(Math.floor(tx), Math.floor(tz)), y = (ZD[k] ? ZD[k].h : 2.6) - 0.06, x = c(tx), z = c(tz);
    B.box('dark', x, y, z, rot ? 0.18 : 1.2, 0.05, rot ? 1.2 : 0.18);
  }
  function redLamp(tx, tz, y, I, R) { light(tx, tz, y - 0.15, RED, (I || 0.55) * 1.7, R || 5.5); const x = c(tx), z = c(tz); B.quad('redbulb', [x - 0.09, y, z + 0.09], [x + 0.09, y, z + 0.09], [x + 0.09, y, z - 0.09], [x - 0.09, y, z - 0.09], [0, -1, 0], null, 1, 1, 1); B.box('dark', x, y + 0.03, z, 0.26, 0.05, 0.26); }
  function sodium(tx, tz, y, I, R) { light(tx, tz, y - 0.2, SOD, I * 1.6, R); const x = c(tx), z = c(tz); B.quad('sodium', [x - 0.12, y, z + 0.12], [x + 0.12, y, z + 0.12], [x + 0.12, y, z - 0.12], [x - 0.12, y, z - 0.12], [0, -1, 0], null, 1, 1, 1); B.box('dark', x, y + 0.04, z, 0.34, 0.07, 0.34); }

  function losTiles(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz), n = Math.ceil(d / 0.2);
    for (let i = 1; i < n; i++) { const t = i / n; if (!zat(Math.floor((x0 + dx * t) / T), Math.floor((z0 + dz * t) / T))) return false; }
    return true;
  }
  function bake(px, py, pz, nx, ny, nz, out) {
    const qx = px + nx * 0.09, qz = pz + nz * 0.09;
    const k = zat(Math.floor(qx / T), Math.floor(qz / T)), amb = k ? ZD[k].amb : [0.008, 0.008, 0.01];
    let r0 = amb[0], g0 = amb[1], b0 = amb[2], r1 = r0 * 1.6, g1 = g0 * 1.6, b1 = b0 * 1.6;
    for (let i = 0; i < lights.length; i++) {
      const L = lights[i], dx = L.x - px, dy = L.y - py, dz = L.z - pz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > L.R * L.R) continue;
      if (!losTiles(L.x, L.z, qx, qz)) continue;
      const d = Math.sqrt(d2) + 1e-4; let a = 1 - d / L.R; a *= a;
      const v = a * (0.3 + 0.7 * Math.max(0, (nx * dx + ny * dy + nz * dz) / d));
      r1 += L.c[0] * v; g1 += L.c[1] * v; b1 += L.c[2] * v;
      if (L.grp !== 'power') { r0 += L.c[0] * v; g0 += L.c[1] * v; b0 += L.c[2] * v; }
    }
    out[0] = r0; out[1] = g0; out[2] = b0; out[3] = r1; out[4] = g1; out[5] = b1;
  }

  // ---- prop helpers ----
  let signN = 0;
  function sign(lines, bg, fg, x, y, z, w, h, rot, px, emis) { const n = 'sign' + (signN++); TEX[n] = HW.makeSign(lines, bg, fg, Math.round(w * 110), Math.round(h * 110), px); B.card(n, x, y, z, w, h, rot, null, emis); }
  function crate(x, z, n, s, rot) { s = s || 0.7; for (let i = 0; i < (n || 1); i++) B.box('box', x + (i ? (HW.srnd() - 0.5) * 0.12 : 0), s / 2 + i * s, z, s, s, s, (rot || 0) + i * 0.3); aabb(x, z, s, s); blockW(x, z); }
  function barrel(x, z, tex) { if (tex || !B.model('barrel', x, 0, z, HW.srnd() * 6.28, 1)) { B.box(tex || 'barrel', x, 0.45, z, 0.5, 0.9, 0.5, 0); B.box(tex || 'barrel', x, 0.45, z, 0.5, 0.9, 0.5, 0.785); } circ(x, z, 0.3); blockW(x, z); }
  function table(x, z, sx, sz, tex) {
    B.box(tex || 'steel', x, 0.88, z, sx, 0.06, sz); B.box('metal_sheet', x, 0.25, z, sx - 0.1, 0.04, sz - 0.1, 0, 1.6);
    for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.box('dark', x + ax * (sx / 2 - 0.05), 0.43, z + az * (sz / 2 - 0.05), 0.06, 0.86, 0.06);
    aabb(x, z, sx, sz);
  }
  function meat(x, y, z, s, rot) { B.box('flesh', x, y + s * 0.3, z, s, s * 0.6, s * 0.8, rot || 0); }
  function blood(x, z, size, k, rot) { B.decal('blood' + (k || 0), x, z, size, rot === undefined ? HW.srnd() * 6.28 : rot, 0.012 + HW.srnd() * 0.006); }
  function wallBlood(x, y, z, size, rot, k) { B.card('blood' + (k || 0), x, y, z, size, size, rot); }
  function chain(x, z, y0, y1, hook) {
    const h = y1 - y0, uv = [0, 0, 1, h / 0.5];
    B.card('chain', x, y0, z, 0.12, h, 0, uv); B.card('chain', x, y0, z, 0.12, h, 1.571, uv);
    if (hook) B.card('hook', x, y0 - 0.3, z, 0.16, 0.32, HW.srnd() * 3);
  }
  function pipe(x0, z0, x1, z1, y, r) { const dx = x1 - x0, dz = z1 - z0; B.box('rust', (x0 + x1) / 2, y, (z0 + z1) / 2, Math.abs(dx) + (r || 0.1), r || 0.1, Math.abs(dz) + (r || 0.1), 0, 0.8); }
  function wetSign(x, z, rot) { const cs = Math.cos(rot), sn = Math.sin(rot); B.card('wetsign', x + sn * 0.1, 0, z + cs * 0.1, 0.36, 0.6, rot); B.card('wetsign', x - sn * 0.1, 0, z - cs * 0.1, 0.36, 0.6, rot + Math.PI); }
  function bucket(x, z) { B.box('bucket', x, 0.2, z, 0.4, 0.4, 0.34); B.box('wood', x + 0.1, 0.75, z, 0.04, 1.3, 0.04); }
  function paperOn(x, y, z, rot) { const s = 0.14, cs = Math.cos(rot || 0), sn = Math.sin(rot || 0); const R = (dx, dz) => [x + dx * cs + dz * sn, y, z - dx * sn + dz * cs]; B.quad('paper', R(-s, s), R(s, s), R(s, -s), R(-s, -s), [0, 1, 0]); }

  // pig carcass built into the current builder; origin = top of hook, hangs down to ~0.45m above floor (hookY = rail height)
  function carcassGeo(x, hookY, z, rot, scale) {
    if (B.model('carcass', x, hookY, z, rot, scale || 1)) return;
    const s = scale || 1, cs = Math.cos(rot), sn = Math.sin(rot);
    const rings = [[1.9, 0.13], [1.62, 0.25], [1.25, 0.31], [0.85, 0.27], [0.58, 0.17], [0.46, 0.07]];   // [height above floor, radius]
    const top = hookY, drop = top - 2.5;        // shift so rings sit under the rail
    const P = (j, i) => { const a = i / 6 * 6.2832, r = rings[j][1] * s; const lx = Math.cos(a) * r, lz = Math.sin(a) * r * 0.62; return [x + lx * cs + lz * sn, rings[j][0] + drop, z - lx * sn + lz * cs]; };
    const Nn = i => { const a = (i + 0.5) / 6 * 6.2832; const lx = Math.cos(a), lz = Math.sin(a); return [lx * cs + lz * sn, 0, -lx * sn + lz * cs]; };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < 6; i++) {
      const v0 = 1 - (j / (rings.length - 1)), v1 = 1 - ((j + 1) / (rings.length - 1));
      const u0 = ((i + 4.5) % 6) / 6, u1 = u0 + 1 / 6;
      B.quad('carc', P(j + 1, i), P(j + 1, i + 1), P(j, i + 1), P(j, i), Nn(i), [u0, v1 * 0.9 + 0.05, u1, v0 * 0.9 + 0.05]);
    }
    // hind legs up to the hook + hook
    for (const sg of [-1, 1]) { const lx = sg * 0.09 * s; B.box('carc', x + lx * cs, 2.12 + drop, z - lx * sn, 0.09, 0.5, 0.09, rot, [0.02, 0.5, 0.18, 0.9]); }
    B.card('hook', x, top - 0.34, z, 0.16, 0.34, rot);
  }
  function humanGeo(x, hookY, z, rot) {
    if (B.model('body', x, hookY, z, rot, 1)) return;
    const cs = Math.cos(rot), sn = Math.sin(rot), drop = hookY - 2.5;
    const bx = (lx, y, lz, sx, sy, sz) => B.box('wrap', x + lx * cs + lz * sn, y + drop, z - lx * sn + lz * cs, sx, sy, sz, rot, 0.5);
    bx(-0.09, 1.92, 0, 0.13, 0.92, 0.14); bx(0.09, 1.92, 0, 0.13, 0.92, 0.14);      // legs (hung by ankles)
    bx(0, 1.2, 0, 0.42, 0.62, 0.24);                                              // torso
    bx(0, 0.76, 0.02, 0.2, 0.24, 0.22);                                           // head
    bx(-0.27, 0.92, 0, 0.1, 0.72, 0.11); bx(0.27, 0.86, 0, 0.1, 0.78, 0.11);        // arms dangling
    B.card('hook', x, hookY - 0.34, z, 0.16, 0.34, rot);
    B.card('tag', x + 0.12 * cs, 0.86 + drop, z - 0.12 * sn + 0.14, 0.09, 0.09, rot);
  }
  HW.carcassGeo = carcassGeo; HW.humanGeo = humanGeo;

  const M = HW.M = { zk, doors, doorAt, blocked, colTile, lights, INT: [], lockers: [], live: [], slots: [], sites: {}, eyesSpots: [] };
  M.idx = idx; M.inb = inb; M.zat = zat; M.losTiles = losTiles;
  function inter(id, x, y, z, label, hold, r) { const o = { id, x, y, z, label, hold: hold || 0, r: r || 1.7, on: true }; M.INT.push(o); return o; }
  // locker against a wall; (fx,fz) = unit direction it faces
  function locker(tx, tz, fx, fz, hide, off) {
    off = off || 0; const px = -fz, pz = fx;
    const x = c(tx) - fx * (T / 2 - 0.27) + px * off, z = c(tz) - fz * (T / 2 - 0.27) + pz * off;
    const rot = Math.atan2(fx, fz);
    B.box('metal_green', x, 0.95, z, 0.62, 1.9, 0.5, rot, 1.2, 's');
    B.card('locker', x + fx * 0.255, 0, z + fz * 0.255, 0.62, 1.9, rot);
    aabb(x, z, Math.abs(fx) ? 0.5 : 0.62, Math.abs(fx) ? 0.62 : 0.5);
    if (hide) { const L = { x, z, fx, fz, ox: x + fx * 0.75, oz: z + fz * 0.75, yaw: Math.atan2(-fx, -fz), id: 'locker' + M.lockers.length }; L.int = inter(L.id, x + fx * 0.3, 1.2, z + fz * 0.3, 'HIDE', 0, 1.5); M.lockers.push(L); }
  }

  HW.buildWorld = function () {
    // ---------- shell ----------
    const fh = k => ZD[k].fh || 0, ch = k => ZD[k].out ? ZD[k].wallH : ZD[k].h;
    const wall = (tex, ax, az, bx, bz, y0, y1, n) => {
      if (y1 - y0 < 0.02) return;
      const rep = tex === 'chainlink' ? 2 : 1;
      B.quad(tex, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], n, [0, y0 / T * rep, rep, y1 / T * rep], 2, Math.max(1, Math.ceil((y1 - y0) / 0.9)));
    };
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const k = zk[idx(x, z)]; if (!k) continue;
      const Z = ZD[k], f = fh(k), cc = ch(k), x0 = x * T, x1 = x0 + T, z0 = z * T, z1 = z0 + T;
      B.quad(Z.floor, [x0, f, z1], [x1, f, z1], [x1, f, z0], [x0, f, z0], [0, 1, 0], null, 2, 2);
      if (!Z.out) B.quad(Z.ceil, [x0, cc, z0], [x1, cc, z0], [x1, cc, z1], [x0, cc, z1], [0, -1, 0], null, 2, 2);
      const edges = [['N', 0, -1, x0, z0, x1, z0, [0, 0, 1]], ['S', 0, 1, x1, z1, x0, z1, [0, 0, -1]], ['W', -1, 0, x0, z1, x0, z0, [1, 0, 0]], ['E', 1, 0, x1, z0, x1, z1, [-1, 0, 0]]];
      for (const [nm, dx, dz, ax, az, bx, bz, n] of edges) {
        const nk = zat(x + dx, z + dz);
        if (!nk) {
          if (Z.out) { const fac = Z.facade.indexOf(nm) >= 0; wall(fac ? 'wall_factory' : 'chainlink', ax, az, bx, bz, f, fac ? 3.8 : cc, n); }
          else wall(Z.wall, ax, az, bx, bz, f, cc, n);
        } else {
          const nf = fh(nk), nc = ZD[nk].out ? 99 : ch(nk), NZ = ZD[nk];
          if (nf > f) wall(NZ.wall, ax, az, bx, bz, f, Math.min(nf, cc), n);
          if (nc < cc || (Z.out && !NZ.out)) wall(Z.out ? 'wall_factory' : Z.wall, ax, az, bx, bz, Math.max(Math.min(nc, 3.8), f), Z.out ? 3.8 : cc, n);
        }
      }
    }

    // ---------- YARD ----------
    sodium(7, 37.1, 3.3, 1.1, 10);
    B.box('dark', c(7), 3.36, c(36) + 0.75, 0.08, 0.08, 0.9);
    sign(['DUNMORE PROVISIONS'], '#d8d2c0', '#5a1410', c(7), 2.75, 37 * T + 0.03, 2.4, 0.42, 0, 22);
    sign(['STAFF', 'ONLY'], '#16140e', '#d8c020', c(8.3), 1.3, 37 * T + 0.03, 0.5, 0.42, 0);
    // van
    { const vx = c(4.5), vz = c(40); B.box('van', vx, 1.15, vz, 3.6, 1.5, 1.7, 0, [0, 0, 1, 1], 'ewtb'); B.box('steel', vx, 1.15, vz, 3.6, 1.5, 1.7, 0, 2, 'nsb');
      B.box('vanglass', vx + 1.82, 1.4, vz, 0.03, 0.6, 1.4); B.box('tire', vx - 1.15, 0.32, vz, 0.62, 0.62, 1.76); B.box('tire', vx + 1.15, 0.32, vz, 0.62, 0.62, 1.76);
      aabb(vx, vz, 3.6, 1.7); block(4, 40); block(5, 40); block(3, 40); }
    B.box('metal_green', c(11.2), 0.6, c(38), 1.4, 1.2, 1.0, 0, 1.6); aabb(c(11.2), c(38), 1.4, 1.0); block(11, 38); block(12, 38);
    crate(c(2.2), c(37.5), 2, 0.7); crate(c(2.9), c(37.4), 1, 0.7, 0.4); barrel(c(12), c(42));
    blood(c(7), c(37.2), 1.3, 2);

    // ---------- RECEPTION ----------
    fluor(7, 32.5, 0.9, 7.5, 0); redLamp(10.2, 32, 2.6, 0.45, 5);
    B.box('wood', c(5), 0.5, c(32.5), 0.8, 1.0, 2.7, 0, 1.2); aabb(c(5), c(32.5), 0.8, 2.7); block(5, 32); block(5, 33);
    B.box('crt', c(5), 1.2, c(32.2), 0.42, 0.4, 0.44, 0, 'fit'); paperOn(c(5.05), 1.012, c(33.2), 0.4);
    inter('note_memo', c(5.1), 1.05, c(33.2), 'READ', 0, 1.6);
    B.card('clock', c(9), 1.15, 30 * T + 0.04, 0.42, 0.62, 0); B.box('dark', c(9), 1.46, 30 * T + 0.03, 0.46, 0.66, 0.05);
    sign(['TIME CARDS'], '#2a2c28', '#d8d2c0', c(9), 1.9, 30 * T + 0.03, 0.7, 0.16, 0);
    inter('clock', c(9), 1.4, 30 * T + 0.25, 'CLOCK IN', 0.9, 1.7);
    sign(['DAYS WITHOUT', 'INCIDENT:   0'], '#e8e4d4', '#16140e', 4 * T + 0.03, 1.35, c(34), 0.95, 0.5, 1.571);
    B.box('vend', c(10.1), 0.95, c(35.1), 0.8, 1.9, 0.7, 0, 'fit'); aabb(c(10.1), c(35.1), 0.8, 0.7); block(10, 35);
    crate(c(4.1), c(35.1), 1, 0.6); blood(c(8), c(33.5), 0.9, 1);
    sign(['← LOCKERS', 'CUTTING →', 'KILL FLOOR →'], '#1c3a2a', '#d8d2c0', c(8.6), 1.4, 30 * T + 0.03, 0.9, 0.62, 0);

    // ---------- LOCKER ROOM ----------
    fluor(7, 26.4, 0.75, 6.5, 0);
    for (let x = 4; x <= 9; x++) { locker(x, 24, 0, 1, x === 5 || x === 9, -0.36); locker(x, 24, 0, 1, false, 0.36); block(x, 24); }
    locker(4, 28, 0, -1, true, -0.2); locker(5, 28, 0, -1, false, 0.2); locker(9, 28, 0, -1, false, 0.2); locker(10, 28, 0, -1, false, -0.2);
    block(4, 28); block(5, 28); block(9, 28); block(10, 28);
    B.box('wood', c(7), 0.42, c(26), 3.6, 0.07, 0.42, 0, 1.2); B.box('dark', c(5.6), 0.2, c(26), 0.08, 0.4, 0.36); B.box('dark', c(8.4), 0.2, c(26), 0.08, 0.4, 0.36);
    aabb(c(7), c(26), 3.6, 0.42); block(6, 26); block(7, 26); block(8, 26);
    paperOn(c(7.4), 0.462, c(26), 1.1); inter('note_locker', c(7.4), 0.5, c(26), 'READ', 0, 1.6);
    B.decal('drag', c(8.2), c(27.2), 1.5, 0.6); blood(c(9), c(25), 0.8, 0); wallBlood(4 * T + 0.03, 0.9, c(26.5), 1.0, 1.571, 1);

    // ---------- CORRIDORS ----------
    fluor(14, 32, 0.8, 6, 1.571); deadFluor(19.5, 32, 0); fluor(23, 32, 0.7, 6, 1.571); deadFluor(28, 32, 0); fluor(32, 32, 0.8, 6, 1.571);
    redLamp(27.5, 32, 2.42, 0.4, 5); redLamp(36, 32, 2.42, 0.45, 5);
    pipe(12 * T, 32 * T + 0.2, 37 * T, 32 * T + 0.2, 2.36); pipe(12 * T, 33 * T - 0.18, 37 * T, 33 * T - 0.18, 2.3, 0.07);
    sign(['CUTTING ROOM'], '#1c3a2a', '#d8d2c0', c(24), 2.24, 32 * T + 0.03, 1.0, 0.2, 0);
    sign(['MAINS / BREAKERS'], '#16140e', '#d8c020', c(17), 2.24, 33 * T - 0.03, 1.1, 0.2, Math.PI);
    locker(21, 33, 0, -1, true, 0); block(21, 33);
    wetSign(c(15.3), c(32.2), 0.4); blood(c(30), c(32), 1.0, 1); B.decal('drag', c(33), c(32), 1.5, 1.571);
    fluor(18, 28, 0.7, 6, 0); deadFluor(18, 22, 1); fluor(18, 16, 0.6, 6, 0); redLamp(18, 11, 2.42, 0.45, 5);
    pipe(18 * T + 0.2, 10 * T, 18 * T + 0.2, 32 * T, 2.36);
    locker(17, 20, 1, 0, true, 0); block(17, 20);
    for (let z = 14; z <= 19; z += 1.6) B.decal('drag', c(18.1), c(z), 1.6, (HW.srnd() - 0.5) * 0.3);
    sign(['COOLER 2'], '#d8d2c0', '#1c3a6a', 19 * T - 0.03, 2.24, c(13), 0.8, 0.2, -1.571);
    sign(['BLAST FREEZER'], '#d8d2c0', '#1c3a6a', 18 * T + 0.03, 2.24, c(10), 0.9, 0.2, 1.571);
    fluor(36, 28, 0.7, 5.5, 0); sign(['FOREMAN'], '#3a2a1a', '#d8c8a0', 37 * T - 0.03, 2.24, c(29), 0.7, 0.2, -1.571);
    sign(['KILL FLOOR'], '#5a1410', '#e8e0d0', c(36), 2.26, 26 * T + 0.03, 0.9, 0.2, 0);

    // ---------- BREAKER ROOM ----------
    B.card('breaker', c(17), 1.0, 38 * T - 0.04, 0.8, 0.8, Math.PI); inter('breaker', c(17), 1.4, 38 * T - 0.3, 'THROW MAIN BREAKER', 1.2, 1.7);
    light(17, 37.2, 1.5, [0.2, 1.0, 0.3], 0.16, 2.6);
    B.box('rust', c(15), 0.7, c(36.5), 1.2, 1.4, 2.6, 0, 1.2); aabb(c(15), c(36.5), 1.2, 2.6); block(15, 36); block(15, 37);
    B.box('wood', c(19.1), 1.0, c(35.5), 0.5, 2.0, 2.6, 0, 1.0); aabb(c(19.1), c(35.5), 0.5, 2.6); block(19, 35); block(19, 36);
    barrel(c(15.2), c(34.3)); barrel(c(15.9), c(34.2), 'rust'); crate(c(19), c(37.1), 2, 0.6);
    pipe(15 * T, 34 * T + 0.15, 20 * T, 34 * T + 0.15, 2.6); fluor(17, 35.5, 0.7, 6, 1.571);
    paperOn(c(17.9), 0.012, c(37.2), 0.3); inter('note_breaker', c(17.9), 0.3, c(37.2), 'READ', 0, 1.5);

    // ---------- CUTTING ROOM ----------
    fluor(22.5, 23.5, 0.9, 7, 0); deadFluor(27.5, 23.5, 1); deadFluor(22.5, 28.5, 1); fluor(27.5, 28, 0.8, 7, 0); redLamp(24, 29.8, 2.9, 0.5, 6);
    table(c(22), c(22.5), 0.9, 3.0); block(22, 22); block(22, 23);
    table(c(22), c(27.5), 0.9, 3.0); block(22, 27); block(22, 28);
    table(c(27), c(22.5), 0.9, 3.0); block(27, 22); block(27, 23);
    table(c(27), c(25.5), 0.9, 1.5); block(27, 25);
    meat(c(22), 0.91, c(22), 0.45, 0.3); meat(c(22.1), 0.91, c(23.2), 0.3, 1.2); meat(c(27), 0.91, c(22.8), 0.5, 0.7); meat(c(22), 0.91, c(27.9), 0.4, 2.0); meat(c(27), 0.91, c(25.5), 0.35, 0.2);
    B.box('steel', c(22.1), 0.93, c(27), 0.06, 0.02, 0.4, 0.5); B.box('steel', c(27.1), 0.93, c(22), 0.06, 0.02, 0.4, -0.4);
    // band saw
    B.box('metal_green', c(25), 0.5, c(24), 1.0, 1.0, 0.9, 0, 1.2); B.box('metal_green', c(25) - 0.35, 1.5, c(24), 0.25, 1.0, 0.5, 0, 1.2); B.box('steel', c(25) + 0.05, 1.5, c(24), 0.02, 1.0, 0.1); B.box('metal_green', c(25), 2.1, c(24), 1.0, 0.25, 0.5, 0, 1.2);
    aabb(c(25), c(24), 1.0, 0.9); block(25, 24);
    locker(20, 21, 1, 0, true, 0); block(20, 21);
    barrel(c(20.2), c(30.2)); barrel(c(21), c(30.3), 'rust'); crate(c(29.1), c(30.1), 2, 0.7); crate(c(28.3), c(30.2), 1, 0.7, 0.3); crate(c(29.1), c(21.2), 1, 0.7);
    for (const [x, z] of [[22, 22], [22, 23.2], [27, 22.4], [27, 25.6], [22, 27.4], [24.4, 26]]) chain(c(x), c(z), 1.9, 3.0, true);
    blood(c(23.4), c(23), 1.5, 0); blood(c(26), c(26.4), 1.3, 1); blood(c(28.4), c(27), 1.1, 2); blood(c(21), c(25.4), 0.9, 0); wallBlood(c(22), 1.0, 21 * T + 0.03, 1.4, 0, 1); wallBlood(30 * T - 0.03, 0.4, c(27.3), 1.0, -1.571, 0);
    B.decal('drag', c(28.2), c(27), 1.6, 1.571); B.box('hazard', 30 * T - 0.02, 1.2, c(27), 0.03, 0.22, 1.6);
    B.box('grate', c(29.3), 0.45, c(28.1), 0.05, 0.9, 1.1, 0.25, 'fit');
    sign(['WASH HANDS', 'BEFORE RETURNING', 'TO LINE'], '#e8e4d4', '#1c3a6a', 20 * T + 0.03, 1.5, c(27), 0.9, 0.55, 1.571);
    M.sites.s1 = { x: c(24.5), z: c(27.6) }; wetSign(c(23.6), c(28.3), 0.5); bucket(c(25.5), c(28.4));
    inter('site1', M.sites.s1.x, 0.2, M.sites.s1.z, 'MOP UP', 3.0, 1.8);

    // ---------- COOLER ----------
    fluor(22, 13.5, 0.6, 7, 1.571, COLD); fluor(28, 13.5, 0.55, 7, 1.571, COLD); deadFluor(24, 8.5, 0);
    redLamp(25, 18.9, 3.1, 0.75, 8); redLamp(30.9, 14, 3.1, 0.5, 6);
    const railY = 2.72;
    for (const rx of [21, 23, 25, 27, 29]) {
      B.box('rust', c(rx), railY + 0.06, c(13.5), 0.1, 0.12, 12 * T, 0, 0.8);
      for (const z of [9, 10, 11, 12, 15, 16, 17, 18]) {
        let any = false;
        for (const oz of [-0.4, 0.4]) {
          const wx = c(rx) + (HW.srnd() - 0.5) * 0.06, wz = c(z) + oz;
          if (rx === 29 && z <= 12) { M.slots.push({ x: wx, z: wz, rot: 1.571 + (HW.srnd() - 0.5) * 0.5 }); circ(wx, wz, 0.33); any = true; continue; }
          if (HW.srnd() < 0.15) continue;
          const live = (rx === 23 && z === 11 && oz > 0) || (rx === 25 && z === 16 && oz < 0) || (rx === 27 && z === 10 && oz > 0) || (rx === 21 && z === 17 && oz > 0) || (rx === 25 && z === 9 && oz < 0) || (rx === 27 && z === 17 && oz < 0);
          const rot = 1.571 + (HW.srnd() - 0.5) * 0.7;
          if (live) M.live.push({ x: wx, z: wz, rot }); else carcassGeo(wx, railY, wz, rot, 0.9 + HW.srnd() * 0.2);
          circ(wx, wz, 0.33); any = true;
        }
        if (any) block(rx, z);
      }
    }
    B.box('rust', c(26), railY + 0.2, c(13.5), 12 * T, 0.12, 0.1, 0, 0.8);
    for (let i = 0; i < 14; i++) blood(c(20.5 + HW.srnd() * 11), c(8.5 + HW.srnd() * 11), 0.6 + HW.srnd() * 0.8, i % 3);
    B.card('curtain', c(20) - 0.7, 0.1, c(13), 1.5, 2.1, 1.571); B.card('curtain', c(31) + 0.7, 0.1, c(14), 1.5, 2.1, 1.571); B.card('curtain', c(25), 0.1, c(19) + 0.7, 1.5, 2.1, 0);
    crate(c(31.1), c(8.3), 2, 0.7); crate(c(20.3), c(19.2), 1, 0.7); barrel(c(31.2), c(19.2));
    M.sites.s3 = { x: c(26), z: c(8.2) }; wetSign(c(25.1), c(8.1), -0.6); bucket(c(26.9), c(8.0));
    inter('site3', M.sites.s3.x, 0.2, M.sites.s3.z, 'MOP UP', 3.0, 1.8);
    M.tagAt = inter('tag', c(29.55), 1.0, c(9) - 0.4, 'READ TAG', 0, 1.5);
    sign(['HANGING WEIGHT', 'IS NOT LIVE WEIGHT'], '#e8e4d4', '#5a1410', c(26), 2.2, 8 * T + 0.03, 1.4, 0.4, 0);

    // ---------- BLAST FREEZER ----------
    fluor(14, 10.5, 0.6, 6, 0, COLD);
    crate(c(12.1), c(8.2), 3, 0.7); crate(c(12.9), c(8.2), 2, 0.7); crate(c(13.7), c(8.1), 1, 0.7); crate(c(12.1), c(9), 2, 0.7); crate(c(12.2), c(13), 3, 0.7); crate(c(13), c(13.1), 2, 0.7); crate(c(16), c(13.1), 2, 0.7);
    B.box('rust', c(14), 2.5, c(11.5), 0.1, 0.12, 3 * T, 0, 0.8);
    carcassGeo(c(14), 2.45, c(11), 1.3, 1); circ(c(14), c(11), 0.33); carcassGeo(c(14), 2.45, c(12), 1.9, 0.95); circ(c(14), c(12), 0.33);
    paperOn(c(12.4), 0.012, c(11), 0.8); inter('note_freezer', c(12.4), 0.3, c(11), 'READ', 0, 1.5);
    M.freezerGhost = { x: c(15.6), z: c(8.6) };

    // ---------- KILL FLOOR ----------
    fluor(35, 14.5, 1.0, 10, 0); deadFluor(41, 17, 1); fluor(38, 22, 0.9, 10, 1.571); redLamp(36, 23.8, 3.2, 0.6, 7); redLamp(41, 10.6, 2.6, 0.6, 6.5);
    B.box('rust', c(34.5), 0.7, c(11.5), 3.0, 1.4, 3.0, 0, 1.0); aabb(c(34.5), c(11.5), 3.0, 3.0); for (const p of [[34, 11], [35, 11], [34, 12], [35, 12]]) block(p[0], p[1]);
    B.box('pit', c(34.5), 1.405, c(11.5), 2.7, 0.01, 2.7);
    B.box('steel', 41 * T - 0.08, 0.9, c(10), 0.12, 1.8, T, 0, 1.2); B.box('steel', 42 * T + 0.08, 0.9, c(10), 0.12, 1.8, T, 0, 1.2); aabb(41 * T - 0.08, c(10), 0.14, T); aabb(42 * T + 0.08, c(10), 0.14, T);
    B.box('hazard', c(41), 2.3, c(10) + 0.75, 2.0, 0.2, 0.1);
    B.box('rust', c(41), 3.5, c(12.5), 0.12, 0.14, 4 * T, 0, 0.8); B.box('rust', c(36.5), 3.5, c(14), 10 * T, 0.14, 0.12, 0, 0.8);
    for (const x of [38, 34.6]) { carcassGeo(c(x), 3.44, c(14), 0.3, 1.1); circ(c(x), c(14), 0.34); block(Math.floor(x), 14); chain(c(x), c(14), 2.5, 3.44, false); }
    for (let i = 0; i < 16; i++) { const x = 33.4 + HW.srnd() * 10, z = 10.5 + HW.srnd() * 13.5; if (Math.abs(x - 41) < 0.8 && z < 13) continue; chain(c(x), c(z), 2.3 + HW.srnd() * 1.0, 4.6, HW.srnd() > 0.35); }
    // pit rails
    for (const [x, z, sx, sz] of [[38, 15.52, 3 * T, 0.06], [38, 18.48, 3 * T, 0.06], [36.52, 17, 0.06, 3 * T], [39.48, 17, 0.06, 3 * T]]) { B.box('hazard', c(x), 0.95, c(z), sx + 0.06, 0.07, sz + 0.06, 0, 0.6); B.box('hazard', c(x), 0.5, c(z), sx + 0.06, 0.05, sz + 0.06, 0, 0.6); }
    table(c(43.05), c(16.5), 0.8, 2.6); block(43, 16); block(43, 17); meat(c(43), 0.91, c(16), 0.5, 0.4); meat(c(43), 0.91, c(17.1), 0.32, 1.9);
    paperOn(c(43), 0.912, c(16.6), 0.2); inter('note_grader', c(42.9), 1.0, c(16.6), 'READ', 0, 1.7);
    barrel(c(33.2), c(16.2)); barrel(c(33.2), c(17), 'rust'); barrel(c(33.9), c(16.5)); crate(c(43.1), c(11.2), 2, 0.7); crate(c(33.2), c(24.1), 1, 0.7);
    locker(43, 24, -1, 0, true, 0); block(43, 24); locker(33, 20, 1, 0, true, 0); block(33, 20);
    for (let i = 0; i < 26; i++) blood(c(33.5 + HW.srnd() * 10), c(10.5 + HW.srnd() * 14), 0.7 + HW.srnd() * 1.3, i % 3);
    for (let z = 11; z < 16; z += 1.5) B.decal('drag', c(41 - (z - 11) * 0.5), c(z), 1.6, 0.4);
    wallBlood(c(43), 0.3, 10 * T + 0.03, 1.5, 0, 0); wallBlood(44 * T - 0.03, 0.6, c(13), 1.6, -1.571, 1); wallBlood(33 * T + 0.03, 0.2, c(18.4), 1.2, 1.571, 2);
    for (const [x, z] of [[35, 16], [35, 19], [41, 15], [41, 21], [37, 22]]) B.decal('grate', c(x), c(z), 0.8, 0, 0.011);
    sign(['STUN', 'STICK', 'BLEED'], '#d8c020', '#16140e', 44 * T - 0.03, 1.6, c(11), 0.7, 0.75, -1.571);
    B.box('hazard', 33 * T + 0.02, 1.2, c(22), 0.03, 0.22, 1.6);
    M.sites.s2 = { x: c(35), z: c(18) }; wetSign(c(34.1), c(18.9), 0.9); bucket(c(34.3), c(17.2));
    inter('site2', M.sites.s2.x, 0.2, M.sites.s2.z, 'MOP UP', 3.0, 1.8);
    M.swingLamp = { x: c(38), y: 3.3, z: c(17) }; chain(c(38), c(17), 3.4, 4.6, false);
    // window bars
    for (let x = 40; x <= 42; x++) for (const o of [-0.4, 0, 0.4]) B.box('dark', c(x) + o, 1.55, c(25), 0.04, 1.1, 0.04);

    // ---------- OFFICE ----------
    light(41.5, 28, 1.25, WARM, 0.55, 4.2); fluor(40, 29.5, 0.6, 6, 0);
    B.box('wood', c(41.5), 0.42, c(28), 2.6, 0.84, 0.85, 0, 1.2); aabb(c(41.5), c(28), 2.6, 0.85); block(41, 28); block(42, 28);
    B.box('sodium', c(42.3), 1.0, c(27.9), 0.16, 0.12, 0.16); B.box('dark', c(42.3), 0.9, c(27.9), 0.05, 0.14, 0.05);
    B.box('crt', c(40.8), 1.05, c(27.9), 0.42, 0.4, 0.44, 0.3, 'fit'); B.box('dark', c(41.6), 0.92, c(28.1), 0.34, 0.14, 0.24);
    paperOn(c(41.3), 0.852, c(28.25), 0.5);
    inter('key', c(42), 1.0, c(28.2), 'TAKE THE FOREMAN’S KEYS', 0.5, 1.8); inter('note_radio', c(41.6), 1.0, c(28.2), 'LOOK AT THE BASE STATION', 0, 1.6);
    M.keyPos = { x: c(42.05), y: 0.9, z: c(28.3) };
    B.box('metal_green', c(43.15), 0.7, c(30.5), 0.5, 1.4, 2.6, 0, 1.2); aabb(c(43.15), c(30.5), 0.5, 2.6); block(43, 30); block(43, 31);
    locker(38, 31, 0, -1, true, 0); block(38, 31);
    sign(['IN', '————', '————', '————'], '#3a3428', '#d8d2bc', c(40.3), 1.15, 32 * T - 0.03, 0.7, 0.75, Math.PI);
    inter('note_cards', c(40.3), 1.4, 32 * T - 0.3, 'LOOK AT THE CARD RACK', 0, 1.6);
    sign(['W. HALLORAN', 'FOREMAN'], '#16140e', '#d8c8a0', c(41.2), 0.86, c(28) + 0.44, 0.4, 0.12, 0);
    blood(c(39.5), c(30), 0.9, 1);

    // ---------- CHUTE ----------
    redLamp(37, 6.4, 2.1, 0.32, 4.5); redLamp(45, 4.4, 2.1, 0.32, 4.5); redLamp(41, 7.6, 2.1, 0.3, 4.5);
    for (const [x, z] of [[39, 7], [40, 5], [43, 5], [44, 3], [40, 3], [38, 3]]) { blood(c(x), c(z), 1.0 + HW.srnd() * 0.5, Math.floor(HW.srnd() * 3)); }
    for (let x = 38; x < 45; x += 2.3) { B.decal('drag', c(x), c(5), 1.5, 1.571); B.decal('drag', c(x + 0.6), c(3), 1.5, 1.571); }
    sign(['ONE WAY'], '#d8c020', '#16140e', c(41), 1.5, 7 * T + 0.03, 0.8, 0.22, 0);
    sign(['KEEP THEM MOVING'], '#d8d2c0', '#5a1410', c(41), 1.5, 6 * T - 0.03, 1.2, 0.22, Math.PI);
    wallBlood(c(43), 0.5, 5 * T + 0.03, 1.3, 0, 1); wallBlood(c(39), 0.4, 4 * T - 0.03, 1.2, Math.PI, 0);

    // ---------- PENS / ROAD ----------
    sodium(29.6, 2, 3.0, 1.0, 9);
    for (const [x, z] of [[32, 1], [32, 2], [30, 2], [30, 3]]) { B.card('gate', c(x), 0, c(z), T, 1.4, 1.571, [0, 0, 2, 1]); aabb(c(x), c(z), 0.2, T); block(x, z); }
    B.box('rust', c(34.5), 0.3, c(1.2), 2.4, 0.6, 0.5, 0, 0.8); aabb(c(34.5), c(1.2), 2.4, 0.5); barrel(c(33.3), c(1.2));
    blood(c(34), c(2.6), 1.2, 2); blood(c(31), c(1.6), 0.9, 0);
    sign(['STOCK GATE'], '#d8d2c0', '#16140e', 29 * T + 0.03, 1.7, c(1), 0.9, 0.22, 1.571);

    // ---------- RENDERING ROOM ----------
    redLamp(38.2, 36, 3.4, 0.6, 8); redLamp(41, 40.6, 3.4, 0.55, 8); redLamp(42.5, 35.2, 3.0, 0.4, 5);
    sign(['RENDERING'], '#5a1410', '#e8e0d0', 37 * T - 0.03, 2.26, c(36), 0.9, 0.2, -1.571);
    sign(['DANGER', 'KEEP CLEAR OF HOPPER'], '#d8c020', '#16140e', c(42.5), 2.4, 35 * T + 0.03, 1.5, 0.42, 0);
    sign(['FEED'], '#16140e', '#d8c020', 44 * T - 0.03, 1.75, c(35), 0.5, 0.18, -1.571);
    sign(['NOTHING LEAVES', 'THIS ROOM WHOLE'], '#e8e4d4', '#5a1410', 38 * T + 0.03, 1.5, c(34.4), 1.2, 0.4, 1.571);
    B.card('breaker', c(40), 1.0, 42 * T - 0.04, 0.8, 0.8, Math.PI); sign(['RENDER LINE'], '#16140e', '#d8c020', c(40), 1.9, 42 * T - 0.03, 0.8, 0.16, Math.PI);
    inter('rbreaker', c(40), 1.4, 42 * T - 0.3, 'START THE RENDER LINE', 1.4, 1.8);
    // guard wheel on the west wall
    B.box('rust', 38 * T + 0.1, 1.2, c(38), 0.08, 0.5, 0.5, 0, 0.6); B.box('rust', 38 * T + 0.16, 1.2, c(38), 0.05, 0.62, 0.06); B.box('rust', 38 * T + 0.16, 1.2, c(38), 0.05, 0.06, 0.62);
    sign(['HOPPER GUARD'], '#16140e', '#d8c020', 38 * T + 0.03, 1.72, c(38), 0.8, 0.16, 1.571);
    inter('wheel', 38 * T + 0.35, 1.2, c(38), 'RAISE THE HOPPER GUARD', 2.6, 1.7);
    // feed lever on the ledge
    B.box('rust', 44 * T - 0.1, 0.9, c(35), 0.14, 0.5, 0.3, 0, 0.6);
    M.lever = inter('lever', 44 * T - 0.4, 1.1, c(35), 'FEED LEVER', 0, 1.9); M.lever.wide = true;
    B.box('rust', c(41), 0.5, c(35) + 0.74, T, 0.06, 0.06); B.box('rust', c(41), 0.95, c(35) + 0.74, T, 0.06, 0.06);
    // cooker housing with the furnace mouth (lit by the dynamic furnace light)
    B.box('rust', 44 * T + 0.02, 1.3, c(39.5), 0.06, 1.5, 1.7, 0, 0.8); B.box('hazard', 44 * T + 0.03, 2.15, c(39.5), 0.05, 0.16, 1.9, 0, 0.6);
    M.furnace = { x: 44 * T - 0.02, y: 1.25, z: c(39.5) };
    for (const z of [36 * T + 0.03, 38 * T - 0.03]) B.box('hazard', c(43), 0.012, z, 2 * T, 0.02, 0.1, 0, 0.6);
    pipe(38 * T, 33 * T + 0.2, 41 * T, 33 * T + 0.2, 4.2, 0.16); pipe(38 * T + 0.2, 33 * T, 38 * T + 0.2, 42 * T, 4.4, 0.14); pipe(44 * T - 0.25, 38 * T, 44 * T - 0.25, 42 * T, 3.6, 0.2);
    barrel(c(38.2), c(41.2)); barrel(c(38.9), c(41.3), 'rust'); crate(c(38.3), c(33.4), 2, 0.7); crate(c(43.1), c(41.2), 1, 0.7);
    if (!B.model('cart', c(41.6), 0, c(38.9), 0.5, 1)) crate(c(41.6), c(38.9), 1, 0.7); aabb(c(41.6), c(38.9), 0.8, 0.6);
    for (let i = 0; i < 16; i++) blood(c(38.4 + HW.srnd() * 5.4), c(33.4 + HW.srnd() * 8.4), 0.7 + HW.srnd() * 1.2, i % 3);
    for (const [x, z] of [[39.5, 37], [41, 36.6], [42.4, 37.2]]) B.decal('drag', c(x), c(z), 1.6, 1.571);
    wallBlood(c(39), 0.4, 33 * T + 0.03, 1.5, 0, 1); for (let i = 0; i < 9; i++) chain(c(38.4 + HW.srnd() * 5), c(36.2 + HW.srnd() * 5.4), 2.6 + HW.srnd() * 1.2, 5.0, HW.srnd() > 0.4);
    B.model('scale', c(40.4), 2.5, c(36.2), 1.571, 1.1); chain(c(40.4), c(36.2), 2.5, 5.0, false);
    M.vents = [[39.5, 38.2], [39.2, 35], [42.3, 39.6]].map(p => ({ x: c(p[0]), z: c(p[1]) })); for (const v of M.vents) B.decal('grate', v.x, v.z, 0.7, 0, 0.012);
    M.shellBoxes = [{ x: c(38.9), z: c(33.9) }, { x: c(42.2), z: c(41.1) }];
    M.hopper = { x: 45 * T, z: 37 * T }; M.plate = { x0: 42 * T, z0: 36 * T, x1: 44 * T, z1: 38 * T, tiles: [[42, 36], [43, 36], [42, 37], [43, 37]] };
    redLamp(36, 35, 2.42, 0.4, 5); wetSign(c(36.2), c(34.2), 0.3); B.decal('drag', c(36), c(34.5), 1.6, 0);

    // ---------- second-pass set dressing ----------
    // the weigh station by the knock box, and one where the rail leaves the kill floor
    B.model('scale', c(39.2), 2.45, c(11.6), 0, 1.15); chain(c(39.2), c(11.6), 2.45, 4.6, false); inter('scale', c(39.2), 1.6, c(11.9), 'LOOK AT THE SCALE', 0, 1.8);
    B.model('scale', c(33.6), 2.4, c(14), 1.571, 1.0); chain(c(33.6), c(14), 2.4, 4.6, false);
    // holding cage in the blast freezer
    if (B.model('cage', c(15.4), 0, c(12.3), 0.2, 1)) { aabb(c(15.4), c(12.3), 1.0, 1.0); blockW(c(15.4), c(12.3)); }
    B.box('steel', c(15.4), 0.05, c(12.3), 0.3, 0.06, 0.3); inter('note_cage', c(15.4), 0.7, c(11.7), 'LOOK IN THE CAGE', 0, 1.6);
    // carts
    if (B.model('cart', c(28.6), 0, c(21.6), 1.2, 1)) aabb(c(28.6), c(21.6), 0.7, 0.9);
    if (B.model('cart', c(42.3), 0, c(22.6), 0.3, 1)) aabb(c(42.3), c(22.6), 0.9, 0.7);
    if (B.model('cart', c(30.6), 0, c(18.9), 0.1, 1)) aabb(c(30.6), c(18.9), 0.9, 0.6);
    meat(c(28.6), 0.45, c(21.6), 0.4, 0.6); meat(c(42.3), 0.45, c(22.6), 0.45, 1.3);
    // reception: the drawing, the clipping, the answering machine
    TEX.drawing = HW.canvasTex(64, 48, (g, w, h) => {
      g.fillStyle = '#e4dcc4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a4a1a'; g.lineWidth = 2; g.strokeRect(22, 20, 22, 20); g.beginPath(); g.moveTo(20, 20); g.lineTo(33, 8); g.lineTo(46, 20); g.stroke();
      g.fillStyle = '#c83a6a'; g.fillRect(25, 23, 4, 4); g.fillStyle = '#3a8ac8'; g.fillRect(37, 23, 4, 4); g.fillStyle = '#e0b020'; g.fillRect(30, 12, 3, 3);
      g.strokeStyle = '#2a2a6a'; g.lineWidth = 1.5; for (const x of [8, 14]) { g.beginPath(); g.arc(x, 30, 2, 0, 7); g.moveTo(x, 32); g.lineTo(x, 39); g.moveTo(x - 3, 35); g.lineTo(x + 3, 35); g.moveTo(x, 39); g.lineTo(x - 2, 44); g.moveTo(x, 39); g.lineTo(x + 2, 44); g.stroke(); }
      g.strokeStyle = '#a01010'; g.lineWidth = 2; g.beginPath(); g.moveTo(33, 40); g.lineTo(33, 26); g.stroke(); g.beginPath(); for (let i = 0; i < 14; i++) g.lineTo(29 + HW.srnd() * 8, 24 + HW.srnd() * 16); g.stroke();
      g.fillStyle = '#f4f0e0'; for (let i = 0; i < 7; i++) g.fillRect(4 + i * 2.6, 45 - (i % 2), 1, 1);
    });
    B.card('drawing', 4 * T + 0.035, 1.25, c(32.2), 0.5, 0.38, 1.571); inter('note_drawing', 4 * T + 0.3, 1.4, c(32.2), 'LOOK AT THE DRAWING', 0, 1.6);
    B.card('paper', c(6.2), 1.3, 30 * T + 0.035, 0.3, 0.36, 0); inter('note_clipping', c(6.2), 1.45, 30 * T + 0.3, 'READ THE CLIPPING', 0, 1.6);
    B.box('dark', c(5.05), 1.045, c(31.75), 0.26, 0.07, 0.2); B.box('redbulb', c(5.12), 1.085, c(31.75), 0.03, 0.02, 0.03); inter('voicemail', c(5.1), 1.1, c(31.75), 'PLAY THE MESSAGE', 0, 1.6);
    sign(['DUNMORE SWEETMEATS', '\u201CFattened right.\u201D'], '#e8d8b0', '#7a2a10', c(30), 1.25, 33 * T - 0.03, 1.5, 0.6, Math.PI);
    sign(['9'], '#d8d4c0', '#16140e', c(6) - 0.36, 1.95, 24 * T + 0.55, 0.14, 0.14, 0);
    inter('locker9', c(6) - 0.36, 1.2, 24 * T + 0.75, 'OPEN LOCKER 9', 0.6, 1.5);
    // shotgun parts
    M.partPos = { b: { x: c(13.7), y: 0.74, z: c(8.15), rot: 0.5 }, s: { x: c(40.9), y: 0.87, z: c(28.3), rot: 0 } };
    inter('part_b', c(13.7), 0.8, c(8.5), 'TAKE THE BARRELS', 0, 1.7); inter('part_s', c(40.9), 1.0, c(28.35), 'TAKE THE SHELLS', 0, 1.7);
    B.box('box', c(40.9), 0.885, c(28.3), 0.16, 0.07, 0.11, 0.2, 'fit');

    // eye spots (places the dark can look back from)
    M.eyesSpots = [[12.4, 32], [36, 26.4], [18, 10.4], [4.4, 24.5], [29.5, 21.4], [20.4, 8.4], [43.5, 10.4], [33.4, 24.4], [16.5, 8.4], [38.4, 26.4], [45, 5], [37, 3]].map(p => ({ x: c(p[0]), z: c(p[1]) }));

    M.staticMeshes = B.finalize(bake);
    // rooms for the sketch map: [label, x0, z0, x1, z1, zone name]
    M.ROOMS = [['yard', 2, 37, 12, 42, 'yard'], ['reception', 4, 30, 10, 35, 'reception'], ['lockers', 4, 24, 10, 28, 'lockers'], ['breakers', 15, 34, 19, 37, 'breaker'],
      ['cutting room', 20, 21, 29, 30, 'cutting'], ['cooler 2', 20, 8, 31, 19, 'cooler'], ['freezer', 12, 8, 16, 13, 'freezer'], ['KILL FLOOR', 33, 10, 43, 24, 'killfloor'],
      ['office', 38, 26, 43, 31, 'office'], ['rendering', 38, 33, 45, 41, 'render'], ['pens', 29, 1, 35, 3, 'pens']];
    // where the breadcrumbs lead, by stage (first reachable wins)
    M.TARGETS = [[[7, 35]], [[9, 31]], [[17, 36]], [[24, 28]], [[35, 18]], [[26, 9]], [], [[41, 29], [36, 29]], [[40, 40], [36, 36]], [], [[27, 2], [41, 10]]];

    // tile light probes for dynamic objects
    const lg = M.lightGrid = new Float32Array(W * H * 6), out = [0, 0, 0, 0, 0, 0];
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { if (!zk[idx(x, z)]) continue; bake(c(x), 1.1, c(z), 0, 1, 0, out); for (let i = 0; i < 6; i++) lg[idx(x, z) * 6 + i] = out[i]; }
  };

  // ambient at world position for the current power level → [r,g,b]
  const _a = [0, 0, 0];
  HW.ambAt = function (wx, wz) {
    const tx = Math.floor(wx / T), tz = Math.floor(wz / T);
    if (!inb(tx, tz)) { _a[0] = _a[1] = _a[2] = 0.01; return _a; }
    const i = idx(tx, tz) * 6, lg = M.lightGrid, p = HW.U.uPower.value;
    _a[0] = lg[i] + (lg[i + 3] - lg[i]) * p; _a[1] = lg[i + 1] + (lg[i + 4] - lg[i + 1]) * p; _a[2] = lg[i + 2] + (lg[i + 5] - lg[i + 2]) * p;
    return _a;
  };

  // ---- movement queries ----
  HW.walkable = function (tx, tz) {            // for the player
    const k = zat(tx, tz); if (!k || ZD[k].noWalk) return false;
    if (M.plateUp && k === 'g' && tx >= 42 && tx <= 43 && tz >= 36 && tz <= 37) return false;
    if (k === 'D') { const d = doorAt[idx(tx, tz)]; if (d && d.open < 0.6) return false; }
    return true;
  };
  HW.seeThrough = function (tx, tz) {
    const k = zat(tx, tz); if (!k) return false;
    if (k === 'D') { const d = doorAt[idx(tx, tz)]; if (d && d.open < 0.5 && d.kind !== 'gate') return false; }
    return true;
  };
  HW.los = function (x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz), n = Math.ceil(d / 0.25);
    for (let i = 1; i < n; i++) { const t = i / n; if (!HW.seeThrough(Math.floor((x0 + dx * t) / T), Math.floor((z0 + dz * t) / T))) return false; }
    return true;
  };
  // resolve a circle against tiles + prop colliders; returns corrected [x,z]
  const _r = [0, 0];
  HW.collide = function (x, z, r) {
    for (let pass = 0; pass < 2; pass++) {
      const tx = Math.floor(x / T), tz = Math.floor(z / T);
      for (let j = tz - 1; j <= tz + 1; j++) for (let i = tx - 1; i <= tx + 1; i++) {
        if (!HW.walkable(i, j)) {
          const cx = Math.max(i * T, Math.min(x, i * T + T)), cz = Math.max(j * T, Math.min(z, j * T + T));
          const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
          if (d2 < r * r) { if (d2 > 1e-8) { const d = Math.sqrt(d2); x = cx + dx / d * r; z = cz + dz / d * r; } else { x = c(tx); z = c(tz); } }
        }
        if (!inb(i, j)) continue;
        const cl = colTile[idx(i, j)]; if (!cl) continue;
        for (let n = 0; n < cl.length; n++) {
          const o = cl[n];
          if (o.r) { const dx = x - o.x, dz = z - o.z, rr = r + o.r, d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-8) { const d = Math.sqrt(d2); x = o.x + dx / d * rr; z = o.z + dz / d * rr; } }
          else {
            const cx = Math.max(o.x0, Math.min(x, o.x1)), cz = Math.max(o.z0, Math.min(z, o.z1)); const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
            if (d2 < r * r) {
              if (d2 > 1e-8) { const d = Math.sqrt(d2); x = cx + dx / d * r; z = cz + dz / d * r; }
              else { const l = x - o.x0, rr2 = o.x1 - x, u = z - o.z0, dn = o.z1 - z, m = Math.min(l, rr2, u, dn); if (m === l) x = o.x0 - r; else if (m === rr2) x = o.x1 + r; else if (m === u) z = o.z0 - r; else z = o.z1 + r; }
            }
          }
        }
      }
    }
    _r[0] = x; _r[1] = z; return _r;
  };
})();
