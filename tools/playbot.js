/* Hanging Weight series: an input-only play bot for testing in the browser pane.
   It never teleports or calls game functions. It turns with synthetic mousemove events, walks with real
   KeyboardEvents (W, Shift, E, digits), finds its way with its own BFS over HW.aiPass, and advances time with HW.step.
   Load:  const s = document.createElement('script'); s.src = 'tools/playbot.js'; document.head.appendChild(s);
   Run:   PB.auto({ max: 600, choice: 'Digit1', threat: () => distanceToWhateverHunts })  ->  { end, t, log }            */
window.PB = (function () {
  const T = HW.T, W = HW.W, H = HW.H, M = HW.M, d = HW.dbg, S = d.S || HW.S, P = d.P || HW.P, c = HW.c;
  const held = {}, log = [];
  const kd = code => dispatchEvent(new KeyboardEvent('keydown', { code })), ku = code => dispatchEvent(new KeyboardEvent('keyup', { code }));
  function hold(code, on) { if (!!held[code] === !!on) return; held[code] = !!on; on ? kd(code) : ku(code); }
  function release() { for (const k in held) hold(k, false); }
  function tap(code) { kd(code); ku(code); }
  function norm(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function aim(yaw, pitch) {
    const dy = norm(yaw - P.tyaw), dp = (pitch === undefined ? 0 : pitch - P.tpitch), k = 0.0023 * (S.sens || 1);
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: -dy / k, movementY: -dp / k, clientX: innerWidth / 2, clientY: innerHeight / 2 }));
  }
  const tile = v => Math.floor(v / T), idx = (x, z) => z * W + x, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function field(tx, tz) { const dd = new Int16Array(W * H).fill(-1), q = [idx(tx, tz)]; dd[q[0]] = 0; for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, z = (i / W) | 0; for (const [ax, az] of N4) { const nx = x + ax, nz = z + az; if (!M.inb(nx, nz)) continue; const j = idx(nx, nz); if (dd[j] < 0 && HW.aiPass(nx, nz)) { dd[j] = dd[i] + 1; q.push(j); } } } return dd; }
  function nearPass(tx, tz) { if (HW.aiPass(tx, tz)) return [tx, tz]; for (let r = 1; r < 4; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (M.inb(tx + a, tz + b) && HW.aiPass(tx + a, tz + b)) return [tx + a, tz + b]; return [tx, tz]; }
  function frame(o) { HW.step(1 / 30); o.t += 1 / 30; }
  /* walk until standing on the goal tile, or stop() says so. Opens doors the way a player does: face it, press or hold E. */
  function walkTo(goal, o) {
    o = o || {}; o.t = o.t || 0; const max = o.t + (o.max || 60); goal = nearPass(goal[0], goal[1]); let dd = field(goal[0], goal[1]), stuck = 0, lx = P.x, lz = P.z, replan = 0;
    while (o.t < max && S.mode === 'play' && !(o.stop && o.stop())) {
      let tx = tile(P.x), tz = tile(P.z); if (o.live && (replan -= 1) <= 0) { replan = 10; const g = o.live(); goal = nearPass(g[0], g[1]); dd = field(goal[0], goal[1]); }
      if (tx === goal[0] && tz === goal[1]) break;
      let nx = tx, nz = tz, here = dd[idx(tx, tz)];
      if (here < 0) { const p = nearPass(tx, tz); nx = p[0]; nz = p[1]; }
      else for (const [ax, az] of N4) { const j = idx(tx + ax, tz + az); if (M.inb(tx + ax, tz + az) && dd[j] >= 0 && dd[j] < here) { nx = tx + ax; nz = tz + az; break; } }
      const gx = c(nx) - P.x, gz = c(nz) - P.z; aim(Math.atan2(-gx, -gz), 0);
      const dr = M.doorAt[idx(nx, nz)], cur = S.cur;
      if (dr && dr.open < 0.9 && !dr.locked) { if (cur && cur.door === dr) { if (cur.hold) hold('KeyE', true); else if (!dr.want) tap('KeyE'); hold('KeyW', dr.open > 0.5); } else { hold('KeyE', false); hold('KeyW', true); } }
      else { hold('KeyE', false); hold('KeyW', true); }
      hold('ShiftLeft', !!(o.sprint && (typeof o.sprint !== 'function' || o.sprint())));
      frame(o);
      if (Math.hypot(P.x - lx, P.z - lz) < 0.01) { if (++stuck > 45) { hold(stuck % 90 < 45 ? 'KeyA' : 'KeyD', true); if (stuck > 240) { log.push('STUCK at ' + (P.x / T).toFixed(1) + ',' + (P.z / T).toFixed(1)); break; } } } else { stuck = 0; hold('KeyA', false); hold('KeyD', false); }
      lx = P.x; lz = P.z;
    }
    release(); return o;
  }
  function standFor(it) { const tx = tile(it.x), tz = tile(it.z); let best = null, bd = 1e9; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const x = tx + a, z = tz + b; if (!M.inb(x, z) || !HW.aiPass(x, z)) continue; const dist = Math.hypot(c(x) - it.x, c(z) - it.z); if (dist < bd && dist < it.r + 0.6 && M.losTiles(c(x), c(z), it.x, it.z)) { bd = dist; best = [x, z]; } } return best || nearPass(tx, tz); }
  /* walk to an interactable, look at it, press or hold E, then put down whatever paper it shows */
  function use(it, o) {
    o = o || {}; o.t = o.t || 0; const start = o.t;
    while (it.on && S.mode === 'play' && o.t - start < (o.max || 90)) {
      walkTo(standFor(it), Object.assign(o, { max: 45, live: o.moving ? () => standFor(it) : null, stop: () => S.cur === it }));
      if (S.mode !== 'play') break;
      for (let n = 0; n < 150 && it.on && S.mode === 'play'; n++) {
        const dx = it.x - P.x, dz = it.z - P.z, dist = Math.hypot(dx, dz); aim(Math.atan2(-dx, -dz), Math.atan2(it.y - P.eye, dist + 0.01));
        if (S.cur === it) { hold('KeyW', false); if (it.hold) hold('KeyE', true); else { tap('KeyE'); frame(o); break; } } else { hold('KeyE', false); hold('KeyW', dist > 0.7); if (n > 60) break; }
        frame(o);
      }
      release(); if (S.mode !== 'play') break; frame(o);
    }
    release(); return o;
  }
  /* play the whole game from wherever it is now */
  function auto(o) {
    o = o || {}; o.t = 0; const max = o.max || 600; let idle = 0, lastSig = '';
    while (o.t < max && S.mode !== 'end') {
      const sig = S.mode + '|' + (S.night || '') + '.' + (S.step === undefined ? S.stage : S.step) + '|' + M.INT.filter(i => i.on && !i.door).map(i => i.id).join(',');
      if (sig !== lastSig) { log.push(o.t.toFixed(0) + 's ' + sig); lastSig = sig; idle = 0; }
      if (o.modes && o.modes(S.mode)) { HW.step(0.3); o.t += 0.3; continue; }
      if (S.mode === 'paper') { HW.step(0.4); o.t += 0.4; tap('KeyE'); continue; }
      if (S.mode === 'card' || S.mode === 'dead') { HW.step(0.4); o.t += 0.4; tap('KeyE'); if (S.mode === 'dead') log.push('retry'); continue; }
      if (S.mode === 'choice') { tap(o.choice || 'Digit1'); HW.step(0.2); o.t += 0.2; continue; }
      if (S.mode !== 'play') { HW.step(0.5); o.t += 0.5; if (S.mode === 'title' || S.mode === 'pause') break; continue; }
      const near = o.threat ? o.threat() : 99, sprint = () => (o.threat ? o.threat() : 99) < (o.runAt || 7);
      let its = M.INT.filter(i => i.on && !i.door); if (o.pick) its = o.pick(its);
      if (its.length) { its.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); const u = use(its[0], { t: 0, sprint, moving: its[0].id === 'dev' || its[0].id === 'hans', max: 60 }); if (u.t < 0.05) { HW.step(0.2); u.t = 0.2; } o.t += u.t; }
      else if (o.target ? o.target() : S.target) { const u = walkTo(o.target ? o.target() : S.target, { t: 0, max: 4, sprint }); if (u.t < 0.1) { HW.step(0.5); u.t = 0.5; } o.t += u.t; }
      else if (o.idle) { o.t += o.idle() || 0.5; }
      else { HW.step(0.5); o.t += 0.5; if (++idle > 120) { log.push('IDLE: nothing to do'); break; } }
      if (near < 0) break;
    }
    release(); return { end: S.mode, t: Math.round(o.t), log: log.splice(0) };
  }
  function frameSync(o) { o.t += 2; }
  return { aim, hold, tap, release, walkTo, use, auto, log };
})();
