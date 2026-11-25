'use strict';
/* HANGING WEIGHT — the Grader: rig (Blender parts), pathfinding, senses, state machine */
(function () {
  const T = HW.T, W = HW.W, H = HW.H, c = HW.c;

  // ---------- rig ----------
  HW.makeRig = function (tint) {
    const md = HW.MODELS.grader, mat = HW.dynMat('m_grader', { tint: tint || 0xffffff }), root = new THREE.Group(), P = {};
    const pv = n => md.parts[n].pivot;
    const mk = n => { const m = new THREE.Mesh(HW.partGeo('grader', n), mat); m.frustumCulled = false; return m; };
    function add(n, parent) { const o = mk(n), a = pv(n), b = parent ? pv(parent) : [0, 0, 0]; o.position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); (parent ? P[parent] : root).add(o); P[n] = o; }
    add('hips'); add('torso', 'hips'); add('head', 'torso');
    for (const s of ['R', 'L']) { add('uarm' + s, 'torso'); add('farm' + s, 'uarm' + s); add('thigh' + s, 'hips'); add('shin' + s, 'thigh' + s); }
    P.cleaver = mk('cleaver'); P.cleaver.position.set(0, -0.4, 0.03); P.farmR.add(P.cleaver);
    P.hook = mk('hook'); P.hook.position.set(0, -0.42, 0); P.farmL.add(P.hook);
    // weight sticker on the wrapped face
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.065), HW.dynMat(HW.makeSign(['61.2 KG'], '#ece8dc', '#16140e', 64, 32, 15)));
    st.position.set(0.015, 0.075, 0.168); st.rotation.x = -0.12; st.frustumCulled = false; P.head.add(st);
    const rig = { root, P, mat, mats: [mat, st.material], ph: 0, stepSide: 1 };
    // mode: 'idle' | 'walk' | 'chase' ; atk: -1 or 0..1 attack progress
    rig.pose = function (dt, speed, mode, atk, t) {
      const sw = Math.min(1, speed / 1.6), prev = Math.sin(rig.ph);
      rig.ph += dt * (1.6 + speed * 1.55); const s = Math.sin(rig.ph), co = Math.cos(rig.ph);
      let stepped = false; if (sw > 0.1 && ((prev < 0 && s >= 0) || (prev > 0 && s <= 0))) stepped = true;
      P.thighR.rotation.x = -s * 0.6 * sw; P.thighL.rotation.x = s * 0.6 * sw;
      P.shinR.rotation.x = Math.max(0, co) * 0.8 * sw; P.shinL.rotation.x = Math.max(0, -co) * 0.8 * sw;
      P.hips.position.y = 1.0 + Math.abs(co) * 0.045 * sw - 0.03 * sw;
      const run = mode === 'chase';
      P.torso.rotation.x = 0.14 + (run ? 0.2 : 0) + Math.sin(t * 1.3) * 0.015; P.torso.rotation.z = s * 0.05 * sw; P.torso.rotation.y = s * 0.09 * sw;
      const tw = Math.sin(t * 9.1) > 0.992 ? 0.35 : 0;
      P.head.rotation.z = 0.3 + Math.sin(t * 0.7) * 0.06 + tw; P.head.rotation.x = 0.12 - (run ? 0.18 : 0); P.head.rotation.y = Math.sin(t * 0.43) * 0.12;
      P.uarmL.rotation.x = -s * 0.16 * sw + 0.05; P.uarmL.rotation.z = 0.07; P.farmL.rotation.x = -0.12;
      P.hook.rotation.x = -P.uarmL.rotation.x + 0.1 + s * 0.2 * sw;
      let ua = run ? -2.45 + s * 0.12 : s * 0.22 * sw - 0.05, fa = run ? -0.7 : -0.3;
      if (atk >= 0) { if (atk < 0.5) { const k = atk / 0.5; ua = -2.45 - 0.75 * k; fa = -0.9; } else if (atk < 0.68) { const k = (atk - 0.5) / 0.18; ua = -3.2 + 2.9 * k; fa = -0.9 + 0.7 * k; } else { ua = -0.3; fa = -0.2; } }
      P.uarmR.rotation.x = ua; P.uarmR.rotation.z = -0.07; P.farmR.rotation.x = fa; P.cleaver.rotation.x = run || atk >= 0 ? 1.2 : 0.5;
      return stepped;
    };
    return rig;
  };

  // ---------- nav ----------
  const G = HW.G = { x: 0, z: 0, yaw: 0, state: 'off', t: 0, susp: 0, seenT: 99, lastX: 0, lastZ: 0, wait: 0, atk: -1, speed: 0, relentless: false, sawHide: false, sinceSeen: 0, wp: -1, searchList: [], hitDone: false, knows: 0 };
  const dist = new Int16Array(W * H), queue = new Int32Array(W * H); let fieldGoal = -1, fieldVer = 0, builtVer = -1;
  G.dirty = () => { fieldVer++; };
  function aiPass(tx, tz) {
    const M = HW.M, k = M.zat(tx, tz); if (!k) return false; const Z = HW.ZONES[k];
    if (Z.noWalk || Z.crawl) return false; const i = M.idx(tx, tz); if (M.blocked[i]) return false;
    if (k === 'D') { const d = M.doorAt[i]; if (d && d.locked) return false; }
    return true;
  }
  HW.aiPass = aiPass;
  function doorShut(tx, tz) { const M = HW.M; if (M.zat(tx, tz) !== 'D') return null; const d = M.doorAt[M.idx(tx, tz)]; return d && d.open < 0.85 ? d : null; }
  function field(gx, gz) {
    const gi = gz * W + gx; if (gi === fieldGoal && builtVer === fieldVer) return;
    fieldGoal = gi; builtVer = fieldVer; dist.fill(-1); let qh = 0, qt = 0; dist[gi] = 0; queue[qt++] = gi;
    while (qh < qt) {
      const i = queue[qh++], x = i % W, z = (i / W) | 0, d = dist[i] + 1;
      if (x > 0 && dist[i - 1] < 0 && aiPass(x - 1, z)) { dist[i - 1] = d; queue[qt++] = i - 1; }
      if (x < W - 1 && dist[i + 1] < 0 && aiPass(x + 1, z)) { dist[i + 1] = d; queue[qt++] = i + 1; }
      if (z > 0 && dist[i - W] < 0 && aiPass(x, z - 1)) { dist[i - W] = d; queue[qt++] = i - W; }
      if (z < H - 1 && dist[i + W] < 0 && aiPass(x, z + 1)) { dist[i + W] = d; queue[qt++] = i + W; }
    }
  }
  function walkLine(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz); if (d < 0.01) return true;
    const n = Math.ceil(d / 0.3), px = -dz / d * 0.3, pz = dx / d * 0.3;
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = x0 + dx * t, z = z0 + dz * t;
      for (let s = -1; s <= 1; s++) { const tx = Math.floor((x + px * s) / T), tz = Math.floor((z + pz * s) / T); if (!aiPass(tx, tz) || doorShut(tx, tz)) return false; }
    }
    return true;
  }
  function nearestPass(tx, tz) {
    if (aiPass(tx, tz)) return [tx, tz];
    for (let r = 1; r <= 4; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; if (aiPass(tx + dx, tz + dz)) return [tx + dx, tz + dz]; }
    return null;
  }
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // move toward world goal; returns remaining distance, or -1 if unreachable; sets G.blockedDoor when waiting on a door
  function moveTo(gx, gz, speed, dt) {
    const g = nearestPass(Math.floor(gx / T), Math.floor(gz / T)); if (!g) return -1;
    if (!aiPass(Math.floor(gx / T), Math.floor(gz / T))) { gx = c(g[0]); gz = c(g[1]); }
    field(g[0], g[1]);
    let tx = Math.floor(G.x / T), tz = Math.floor(G.z / T), d0 = dist[tz * W + tx];
    if (d0 < 0) { const n = nearestPass(tx, tz); if (!n) return -1; if (dist[n[1] * W + n[0]] < 0) return -1; tx = n[0]; tz = n[1]; d0 = dist[tz * W + tx]; G.x += (c(tx) - G.x) * 0.2; G.z += (c(tz) - G.z) * 0.2; }
    let wx, wz, first = null;
    if (d0 === 0) { wx = gx; wz = gz; }
    else {
      let cx = tx, cz = tz, best = null;
      for (let step = 0; step < 4; step++) {
        const cd = dist[cz * W + cx]; let nx = -1, nz = -1;
        for (const [dx, dz] of DIRS) { const ax = cx + dx, az = cz + dz; if (ax < 0 || az < 0 || ax >= W || az >= H) continue; if (dist[az * W + ax] === cd - 1) { nx = ax; nz = az; break; } }
        if (nx < 0) break; cx = nx; cz = nz; if (!first) first = [cx, cz];
        if (step === 0 || walkLine(G.x, G.z, c(cx), c(cz))) best = [cx, cz]; else break;
        if (cd - 1 === 0) break;
      }
      wx = c(best[0]); wz = c(best[1]);
      const d = doorShut(first[0], first[1]);
      if (d) {
        const dd = Math.hypot(d.wx - G.x, d.wz - G.z);
        if (dd < 1.75) {
          if (d.want !== 1 || !d.byG) { d.want = 1; d.byG = true; const chase = G.state === 'chase'; d.spd = d.kind === 'gate' ? 0.85 : (chase ? 2.6 : 1.3); const pn = HW.pan(d.wx, d.wz); if (d.kind === 'gate') HW.A.lift(pn.pan); else if (chase) HW.A.bang(0.9 * pn.gain + 0.1, pn.pan); else HW.A.creak(pn.pan, 0.1 * pn.gain); }
          G.yaw = turn(G.yaw, Math.atan2(d.wx - G.x, d.wz - G.z), dt * 6); G.speed = 0; return Math.hypot(gx - G.x, gz - G.z);
        }
      }
    }
    const dx = wx - G.x, dz = wz - G.z, dl = Math.hypot(dx, dz);
    if (dl > 0.03) { const st = Math.min(dl, speed * dt); G.x += dx / dl * st; G.z += dz / dl * st; G.yaw = turn(G.yaw, Math.atan2(dx, dz), dt * (speed > 3 ? 9 : 5)); G.speed = speed; } else G.speed = 0;
    return Math.hypot(gx - G.x, gz - G.z);
  }
  function turn(a, b, k) { let d = b - a; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return a + d * Math.min(1, k); }

  const WPS = [[7, 33], [7, 27], [14, 32], [24, 32], [34, 32], [17, 35], [18, 26], [18, 16], [18, 11], [24, 25], [28, 24], [20, 13], [26, 19], [30, 14], [24, 8], [34, 15], [38, 12], [42, 20], [36, 23], [36, 28], [40, 29], [15, 10]];

  // ---------- public ----------
  G.init = function () { G.rig = HW.makeRig(); G.rig.root.visible = false; HW.scene.add(G.rig.root); };
  G.spawn = function (tx, tz, state) { G.x = c(tx); G.z = c(tz); G.state = state || 'patrol'; G.susp = 0; G.seenT = 99; G.atk = -1; G.wait = 0; G.wp = -1; G.relentless = false; G.sawHide = false; G.sinceSeen = 0; G.searchList = []; G.searchStep = 0; G.atLocker = null; G.dist = 99; G.y = 0; G.kb = 0; G.rage = false; G.slowT = 0; G.rig.root.visible = true; };
  G.despawn = function () { G.state = 'off'; G.rig.root.visible = false; };
  G.face = function (x, z) { G.yaw = Math.atan2(x - G.x, z - G.z); };
  G.reveal = function (tx, tz, secs, slow) { G.spawn(tx, tz, 'stand'); G.face(HW.P.x, HW.P.z); G.wait = secs; G.afterStand = 'chase'; G.slowT = (slow || 0) + secs; };
  G.active = () => G.state !== 'off';
  G.hunting = () => G.state === 'chase' || G.state === 'attack' || G.state === 'recover' || G.state === 'rip';
  G.startChase = function (quiet) {
    if (G.state === 'chase') return; G.state = 'chase'; G.seenT = 0; G.knows = 2.5; G.lastX = HW.P.x; G.lastZ = HW.P.z; G.sinceSeen = 0;
    if (!quiet) { HW.A.sting(true); const pn = HW.pan(G.x, G.z); HW.A.grunt(pn.pan, 0.5); } HW.game.onSpotted();
  };
  G.hear = function (x, z, r) {
    if (G.state !== 'patrol' && G.state !== 'investigate' && G.state !== 'search') return;
    const d = Math.hypot(x - G.x, z - G.z); if (d > r) return;
    G.state = 'investigate'; G.lastX = x + (Math.random() - 0.5) * 1.5; G.lastZ = z + (Math.random() - 0.5) * 1.5; G.wait = 0;
    if (!aiPass(Math.floor(G.lastX / T), Math.floor(G.lastZ / T))) { G.lastX = x; G.lastZ = z; }
    if (Math.random() < 0.5) { const pn = HW.pan(G.x, G.z); HW.A.grunt(pn.pan, 0.25 * pn.gain); }
  };
  function sees() {
    const P = HW.P; if (P.dead) return 0; if (P.hidden) return 0;
    const dx = P.x - G.x, dz = P.z - G.z, d = Math.hypot(dx, dz);
    let range = P.flashOn ? 17 : (P.lit ? 9.5 : 4.4); if (P.sneak) range *= 0.72; if (P.crawl) range *= 0.6; if (G.state === 'chase') range = Math.max(range, 9) * 1.25;
    range *= HW.D.see; if (d > range) return 0;
    const dot = (dx * Math.sin(G.yaw) + dz * Math.cos(G.yaw)) / (d + 1e-5);
    if (dot < 0.15 && d > 2.0 && G.state !== 'chase') { if (!(P.flashOn && HW.beamOn(G.x, G.z, 0.9))) return 0; }
    if (!HW.los(G.x, G.z, P.x, P.z)) return 0;
    return 1.15 - d / range * 0.8;
  }
  function pickWP() {
    const P = HW.P; let best = -1, bw = -1;
    for (let i = 0; i < WPS.length; i++) {
      if (i === G.wp) continue; const d = Math.hypot(c(WPS[i][0]) - P.x, c(WPS[i][1]) - P.z) / T;
      const pref = G.sinceSeen > 50 ? 4 : 10; const w = (1 / (1 + Math.abs(d - pref) / 3)) * (0.4 + Math.random());
      if (w > bw && aiPass(WPS[i][0], WPS[i][1])) { bw = w; best = i; }
    }
    G.wp = best;
  }
  G.update = function (dt) {
    if (G.state === 'off') return;
    const P = HW.P, A = HW.A; G.t += dt; G.sinceSeen += dt;
    const pd = Math.hypot(P.x - G.x, P.z - G.z);
    let mode = 'walk'; G.speed = 0;
    const see = sees();
    if (G.state === 'stand') {
      G.face(P.x, P.z); G.wait -= dt; mode = 'idle';
      if (G.wait <= 0) { if (G.afterStand === 'chase') G.startChase(true); else { G.state = 'investigate'; G.lastX = P.x; G.lastZ = P.z; } }
    } else if (G.state === 'patrol' || G.state === 'investigate' || G.state === 'search') {
      if (see > 0) { G.susp += see * dt * (G.state === 'patrol' ? 1.9 : 2.8) * HW.D.susp; if (G.susp > 0.35) G.yaw = turn(G.yaw, Math.atan2(P.x - G.x, P.z - G.z), dt * 3); } else G.susp = Math.max(0, G.susp - dt * 0.35);
      if (G.susp >= 1) { G.susp = 0; G.startChase(); }
      else if (G.state === 'patrol') {
        if (G.wp < 0) pickWP();
        if (G.wait > 0) { G.wait -= dt; mode = 'idle'; G.yaw += Math.sin(G.t * 0.8) * dt * 0.9; if (G.wait <= 0) pickWP(); }
        else { const r = moveTo(c(WPS[G.wp][0]), c(WPS[G.wp][1]), 1.4, dt); if (r < 0) pickWP(); else if (r < 0.5) G.wait = 1.5 + Math.random() * 2.5; }
      } else if (G.state === 'investigate') {
        if (G.wait > 0) { G.wait -= dt; mode = 'idle'; G.yaw += Math.sin(G.t * 1.7) * dt * 1.6; if (G.wait <= 0) { G.state = 'patrol'; G.wp = -1; } }
        else { const r = moveTo(G.lastX, G.lastZ, 2.5, dt); if (r < 0 || r < 0.8) G.wait = 3.2; }
      } else {       // search: last known spot, then nearby lockers
        if (G.wait > 0) {
          G.wait -= dt; mode = 'idle';
          if (G.atLocker) {
            G.yaw = turn(G.yaw, Math.atan2(G.atLocker.x - G.x, G.atLocker.z - G.z), dt * 5);
            if (P.hidden && P.locker === G.atLocker) { P.inspected = true; if (!P.holding && G.wait < 2.2) { G.state = 'rip'; G.wait = 0.5; A.sting(true); } }
          } else G.yaw += Math.sin(G.t * 1.5) * dt * 1.5;
          if (G.wait <= 0 && G.state === 'search') { P.inspected = false; G.atLocker = null; G.searchStep++; }
        } else if (G.searchStep === 0) { const r = moveTo(G.lastX, G.lastZ, 2.4, dt); if (r < 0 || r < 0.9) G.wait = 2.2; }
        else {
          const L = G.searchList[G.searchStep - 1];
          if (!L) { G.state = 'patrol'; G.wp = -1; HW.game.onLost(); }
          else { const r = moveTo(L.ox, L.oz, 2.0, dt); if (r < 0) G.searchStep++; else if (r < 0.45) { G.atLocker = L; G.wait = 3.0; const pn = HW.pan(G.x, G.z); A.grunt(pn.pan, 0.3 * pn.gain); } }
        }
      }
    } else if (G.state === 'chase') {
      mode = 'chase';
      if (see > 0 || G.relentless) { G.seenT = 0; G.knows = 1.6; G.sinceSeen = 0; } else { G.seenT += dt; G.knows -= dt; }
      if (G.knows > 0 && !P.hidden) { G.lastX = P.x; G.lastZ = P.z; }
      if (G.slowT > 0) G.slowT -= dt;
      const sp = G.slowT > 0 ? 1.75 : (G.relentless ? 4.0 : 4.3) * HW.D.spd * (G.rage ? 1.08 : 1) * (P.hp < 2 ? HW.D.mercy : 1);
      if (P.hidden) {
        if (G.sawHide) { const r = moveTo(P.locker.ox, P.locker.oz, sp, dt); if (r >= 0 && r < 0.6) { G.state = 'rip'; G.wait = 0.45; } }
        else beginSearch();
      } else {
        const r = moveTo(G.lastX, G.lastZ, sp, dt);
        if (pd < 1.6 && see > 0) { G.state = 'attack'; G.atk = 0; G.hitDone = false; const pn = HW.pan(G.x, G.z); A.grunt(pn.pan, 0.6); }
        else if (r < 0 && G.relentless) { mode = 'idle'; G.yaw = turn(G.yaw, Math.atan2(P.x - G.x, P.z - G.z), dt * 4); }
        else if (G.knows <= 0 && (r < 0 || r < 0.9 || G.seenT > 6)) beginSearch();
      }
    } else if (G.state === 'attack') {
      mode = 'chase'; G.atk += dt / (0.8 * HW.D.wind); G.yaw = turn(G.yaw, Math.atan2(P.x - G.x, P.z - G.z), dt * 7);
      if (G.atk < 0.6 && pd > 1.0) moveTo(P.x, P.z, 2.6, dt);
      if (!G.hitDone && G.atk >= 0.6) {
        G.hitDone = true; const dot = ((P.x - G.x) * Math.sin(G.yaw) + (P.z - G.z) * Math.cos(G.yaw)) / (pd + 1e-5);
        if (pd < 1.95 && dot > 0.35 && !P.hidden && HW.los(G.x, G.z, P.x, P.z)) { G.landed = true; HW.game.hurt(); } else { G.landed = false; A.whoosh(); }
      }
      if (G.atk >= 1) { G.atk = -1; G.state = 'recover'; G.wait = G.landed ? 2.3 : 0.75; }
    } else if (G.state === 'recover') {
      mode = 'idle'; G.wait -= dt; if (G.wait <= 0) { if (P.dead) G.state = 'gloat'; else { G.state = 'chase'; G.knows = 1.5; } }
    } else if (G.state === 'rip') {
      mode = 'chase'; G.wait -= dt; if (P.locker) G.yaw = turn(G.yaw, Math.atan2(P.locker.x - G.x, P.locker.z - G.z), dt * 8);
      if (G.wait <= 0) { HW.game.pulledOut(); G.state = 'recover'; G.wait = 2.3; G.sawHide = false; }
    } else if (G.state === 'gloat') { mode = 'idle'; G.yaw = turn(G.yaw, Math.atan2(P.x - G.x, P.z - G.z), dt * 3); }
    else if (G.state === 'stun') { mode = 'idle'; G.wait -= dt; if (G.kb > 0) { const st = Math.min(G.kb, dt * 7); G.kb -= st; knock(st); } if (G.wait <= 0 && G.state === 'stun') { G.state = 'chase'; G.knows = 3; G.seenT = 0; } }
    else if (G.state === 'pit') { mode = 'idle'; G.pitT -= dt; G.y += ((G.pitT < 2.2 ? -0.35 : -1.05) - G.y) * Math.min(1, dt * 3); G.yaw = turn(G.yaw, Math.atan2(P.x - G.x, P.z - G.z), dt * 3); if (G.pitT <= 0) { G.y = 0; G.x = c(43); G.z = c(36.5); G.state = 'chase'; G.knows = 4; G.rage = true; HW.game.onClimb(); } }
    else if (G.state === 'dead') { return; }

    // rig + audio
    const rig = G.rig; rig.root.position.set(G.x, G.y || 0, G.z); rig.root.rotation.y = G.yaw;
    const stepped = rig.pose(dt, G.speed, mode, G.atk, G.t);
    if (G.state === 'stun') { rig.P.torso.rotation.x = -0.45 + Math.sin(G.t * 9) * 0.05; rig.P.head.rotation.x = -0.5; rig.P.uarmR.rotation.x = 0.6; rig.P.uarmL.rotation.x = 0.5; }
    if (G.state === 'pit') { rig.P.uarmR.rotation.x = -2.9 + Math.sin(G.t * 7) * 0.2; rig.P.uarmL.rotation.x = -2.9 + Math.cos(G.t * 6) * 0.2; rig.P.farmR.rotation.x = -0.3; rig.P.head.rotation.x = -0.4; }
    const a = HW.ambAt(G.x, G.z); for (const m of rig.mats) m.uniforms.uAmb.value.set(a[0] + 0.012, a[1] + 0.012, a[2] + 0.014);
    if (stepped) { const pn = HW.pan(G.x, G.z); const k = HW.M.zat(Math.floor(G.x / T), Math.floor(G.z / T)); A.step(k ? HW.ZONES[k].step : 'conc', (mode === 'chase' ? 0.3 : 0.2) * pn.gain * pn.gain, pn.pan, true); }
    G.dist = pd;
  };
  // shotgun: shoved back along (dx,dz) and dazed. If the shove carries him over the open hopper, he goes in.
  function knock(st) {
    const nx = G.x + G.kx * st, nz = G.z + G.kz * st, tx = Math.floor(nx / T), tz = Math.floor(nz / T);
    if (HW.M.zat(tx, tz) === 'H' && HW.game.guardUp()) { G.x = nx; G.z = nz; G.kb = 0; G.enterPit(); return; }
    if (aiPass(tx, tz) && !doorShut(tx, tz)) { G.x = nx; G.z = nz; } else G.kb = 0;
  }
  G.stagger = function (dx, dz, dur) {
    if (G.state === 'off' || G.state === 'pit' || G.state === 'dead') return false;
    const l = Math.hypot(dx, dz) + 1e-5; G.kx = dx / l; G.kz = dz / l; G.kb = 2.3; G.state = 'stun'; G.wait = dur * HW.D.stun; G.atk = -1; G.susp = 0;
    const pn = HW.pan(G.x, G.z); HW.A.grunt(pn.pan, 0.7); return true;
  };
  G.enterPit = function () {
    const h = HW.M.hopper; G.x = h.x; G.z = h.z; G.y = -0.3; G.state = 'pit'; G.pitT = HW.D.pit; G.atk = -1; G.kb = 0;
    HW.A.bang(1, HW.pan(G.x, G.z).pan); HW.game.onPit();
  };
  function beginSearch() {
    const P = HW.P; G.state = 'search'; G.searchStep = 0; G.wait = 0; G.atLocker = null; G.sawHide = false;
    const ls = HW.M.lockers.map(L => ({ L, d: Math.hypot(L.x - G.lastX, L.z - G.lastZ) })).filter(o => o.d < 9.5).sort((a, b) => a.d - b.d).slice(0, 3);
    // he checks one or two of the nearest lockers — not always the right one
    G.searchList = ls.filter((o, i) => Math.random() < (i === 0 ? 0.75 : 0.45)).slice(0, 2).map(o => o.L);
  }
  G.beginSearch = beginSearch;
})();
