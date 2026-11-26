'use strict';
/* HANGING WEIGHT — player, flashlight, sanity, story, phone + sketchbook, puzzles, shotgun, finale, UI, main loop */
(function () {
  const T = HW.T, W = HW.W, H = HW.H, c = HW.c, A = HW.A, U = HW.U, B = HW.B, G = HW.G;
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const store = { get(k) { try { return +(localStorage.getItem('hw.' + k) || 0); } catch (e) { return 0; } }, set(k, v) { try { localStorage.setItem('hw.' + k, v); } catch (e) { } }, str(k) { try { return localStorage.getItem('hw.' + k); } catch (e) { return null; } } };
  let M, PU;

  // ---------- difficulty ----------
  const DIFF = {
    easy: { name: 'EASY', spd: 0.84, see: 0.72, susp: 0.6, wind: 1.35, stun: 1.3, pit: 11, mercy: 0.9, hp: 3, drain: 0.65, crumbs: 9, batt: 0.7 },
    normal: { name: 'NORMAL', spd: 0.93, see: 0.88, susp: 0.85, wind: 1.12, stun: 1.0, pit: 8.5, mercy: 0.94, hp: 2, drain: 0.85, crumbs: 6, batt: 0.85 },
    hard: { name: 'HARD', spd: 1.02, see: 1.0, susp: 1.15, wind: 0.95, stun: 0.8, pit: 6.5, mercy: 1, hp: 2, drain: 1.1, crumbs: 0, batt: 1 }
  };
  HW.D = DIFF.normal;
  function setDiff(k) { if (!DIFF[k]) k = 'normal'; HW.D = DIFF[k]; store.set('diff', k); document.querySelectorAll('#diff button').forEach(b => b.classList.toggle('on', b.dataset.d === k)); }

  const P = HW.P = { x: 0, z: 0, yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, eye: 1.62, vx: 0, vz: 0, hp: 2, batt: 100, flash: false, flashOn: false, stam: 100, exhaust: false, regenT: 0, hidden: false, locker: null, breath: 100, holding: false, gaspT: 0, inspected: false, sneak: false, crawl: false, lit: false, dead: false, stepAcc: 0, bob: 0, boostT: 0, slowT: 0, fd: new THREE.Vector3(0, 0, -1), roll: 0, kick: 0 };
  const S = HW.S = { mode: 'load', stage: 0, cp: 0, san: 100, ins: 0, power: false, flickT: 0, key: false, F: {}, timers: [], subQ: [], subT: 0, holdT: 0, cur: null, chase: 0, chaseT: 0, nolock: false, sens: 1, fade: 0, t: 0, god: false, lamp: { a: 0, v: 0, force: 0 }, cold: 0, splats: [], whT: 8, stT: 20, eyT: 10, phT: 14, fakeSteps: 0, fakeT: 0, dieT: 0, hintT: 0, objT: 0, msgs: [], book: false, mx: 0, mIn: false, crT2: 0, toastT: 0, muzzle: 0 };
  const gun = S.gun = { r: false, b: false, s: false, built: false, loaded: 0, shells: 0, reloadT: 0, kick: 0 };
  const BS = S.boss = { powered: false, guardUp: false, plateT: 0, tilt: 0, inPit: false, done: false, grindAt: 0, vents: [0, 2, 4], kill: null };
  const K = {};
  const DLC = S.dlcS = { on: false, pick: 0, found: false, carry: false, flash: 4, flashT: 0, cp: 11, tags: [] };
  const ph = { on: false, x: 0, z: 0, yaw: 0, mode: 'stand', lit: 0, away: 0, life: 0, path: null };
  const eyes = { on: false, life: 0 };
  const night = () => 4 + store.get('deaths');
  let vis, roomSeen = {};

  // ---------- helpers ----------
  const tileOf = v => Math.floor(v / T);
  function zoneAt(x, z) { const k = M.zat(tileOf(x), tileOf(z)); return k ? HW.ZONES[k] : null; }
  function inView(x, z, cosMin) { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) + 1e-5; return (dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw)) / d > cosMin; }
  HW.beamOn = function (x, z, cosMin) { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) + 1e-5; if (d > 15) return false; const fl = Math.hypot(P.fd.x, P.fd.z) + 1e-5; return (dx * P.fd.x + dz * P.fd.z) / (d * fl) > cosMin; };
  const _pan = { pan: 0, gain: 0 };
  HW.pan = function (x, z) {
    const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz);
    _pan.pan = clamp((dx * Math.cos(P.yaw) + dz * -Math.sin(P.yaw)) / (d + 0.6), -1, 1);
    _pan.gain = clamp(1 - d / 22, 0, 1) * (d < 3 || HW.los(P.x, P.z, x, z) ? 1 : 0.6); return _pan;
  };
  const after = (sec, fn) => S.timers.push({ t: sec, fn });
  function noise(r) { if (r > 0) G.hear(P.x, P.z, r); }
  function look(yaw, pitch) { P.yaw = P.tyaw = yaw; if (pitch !== undefined) P.pitch = P.tpitch = pitch; }

  // ---------- UI: subtitles, hints, objective, toast ----------
  function say(lines, who) { (Array.isArray(lines) ? lines : [lines]).forEach(l => S.subQ.push({ who: who === undefined ? 'WES' : who, text: l })); }
  function hint(t, secs) { const h = $('hint'); h.textContent = t; h.style.opacity = 1; S.hintT = secs || 7; }
  function objective(t) { const o = $('obj'); o.children[1].textContent = t; o.style.opacity = 1; S.objT = 9; S.objText = t; optLine(); }
  function optLine() {
    let s = '';
    if (!gun.built && (gun.r || gun.b || gun.s)) s = 'Halloran’s 12-gauge: ' + (gun.r ? '■' : '□') + (gun.b ? '■' : '□') + (gun.s ? '■' : '□') + '  receiver / barrels / shells';
    else if (S.stage >= 2 && !gun.r && !S.F.l9) s = 'Your card says LOCKER 9.';
    $('opt').textContent = s;
  }
  function garble(t) { const k = Math.max(0, S.ins - 0.5) * 0.35; if (k <= 0) return t; let o = ''; for (let i = 0; i < t.length; i++) o += (t[i] !== ' ' && Math.random() < k) ? '▒▓#%/'[Math.floor(Math.random() * 5)] : t[i]; return o; }
  function updSubs(dt) {
    if (S.subT > 0) { S.subT -= dt; if (S.subT <= 0) $('sub').innerHTML = ''; else if (S.ins > 0.55 && S.subCur && Math.random() < 0.12) renderSub(); }
    else if (S.subQ.length) { S.subCur = S.subQ.shift(); S.subT = (1.9 + S.subCur.text.length * 0.05) * (S.subQ.length > 3 ? 0.5 : S.subQ.length > 1 ? 0.72 : 1); renderSub(); const n = Math.min(26, 4 + Math.floor(S.subCur.text.length / 4)); if (S.subCur.who === 'WES') A.radio(n); else if (S.subCur.who === 'GRETA') A.phone(n); }
    if (S.hintT > 0) { S.hintT -= dt; if (S.hintT <= 0) $('hint').style.opacity = 0; }
    if (S.objT > 0) { S.objT -= dt; if (S.objT <= 0) $('obj').style.opacity = 0.5; }
    if (S.toastT > 0) { S.toastT -= dt; if (S.toastT <= 0) $('toast').style.opacity = 0; }
  }
  function renderSub() { const s = S.subCur; $('sub').innerHTML = (s.who ? '<i' + (s.who === 'GRETA' ? ' style="color:#8ab4d8"' : s.who === 'HANS' ? ' style="color:#c8b070"' : '') + '>' + s.who + ':</i> ' : '') + garble(s.text).replace(/</g, '&lt;'); }
  // text message from Greta (me = true for Hans's replies)
  function text(body, me) {
    S.msgs.push({ body, me: !!me }); if (S.msgs.length > 40) S.msgs.shift(); renderMsgs();
    if (!me) { A.buzz(); const t = $('toast'); t.innerHTML = '<i>GRETA — TEXT</i>' + body; t.style.opacity = 1; S.toastT = 6.5; }
  }
  function renderMsgs() { $('msgs').innerHTML = S.msgs.slice(-7).map((m, i, a) => '<p class="' + (m.me ? 'me' : '') + (i < a.length - 3 ? ' old' : '') + '">' + m.body + '</p>').join(''); }
  function showPaper(html, isCard) { const sh = $('sheet'); sh.className = 'sheet' + (isCard ? ' card' : ''); sh.innerHTML = html; $('paper').classList.add('show'); S.mode = 'paper'; A.paper(); }
  function closePaper() { $('paper').classList.remove('show'); S.mode = 'play'; A.paper(); if (S.paperDone) { const f = S.paperDone; S.paperDone = null; f(); } }
  const NOTES = {
    note_memo: 'DUNMORE PROVISIONS — NOTICE\n\nPlant closed pending inquiry.\n\nNight sanitation contract (Brite-Nite) continues until further notice. One operative per night.\n\nNight circuit is MAINS, LIGHTS and KILL FLOOR. Nothing else.\n\nDo not sign the operative in. He clocks himself.\n\n— W. Halloran, Foreman',
    note_locker: 'To whoever has locker 9 —\n\nYour boots are still here. Your coat is still here. That is three weeks now.\nIf you are not coming back, say so.\n\n\n(underneath, in a different hand)\n\nI come back every night.',
    note_breaker: 'NIGHT CIRCUIT\n\nMAINS — on\nLIGHTS — on\nKILL FLOOR — on\nCOOLER 2 — OFF. Always off.\n\nCooler 2 runs the rail. If the rail is running, something is hanging on it.',
    note_freezer: 'GRADING — 2nd shift\n\n#0001   61.2 kg   too lean\n#0002   61.2 kg   too lean\n#0003   61.2 kg   too lean\n\nSame weight. Every one. To the tenth.\n\nI feed him. I weigh him. He does not gain.',
    note_grader: 'It gets further each time.\n\nFirst nights it never left reception. Then the cutting room. Last night it found the office.\n\nBetter grade the further it gets. I am a fair man. I grade what comes down the rail.\n\nWhen he is at weight he goes in the render line, same as all of them. Until then I send him home.',
    note_radio: 'The base station handset is off its cradle. The cable has been cut clean through — a long time ago, going by the dust.\n\nA nameplate: W. HALLORAN.\n\nYour radio crackles anyway.',
    note_cards: 'Time cards. One name on every card. The ink has run, but it is the same hand each time.\n\nIN 22:00.\nIN 22:00.\nIN 22:00.\n\nNone of them are punched OUT.',
    note_drawing: 'A child’s drawing, pinned over the safety notices.\n\nA house with sweets for windows. Two children holding hands. A trail of white dots leading up to the door.\n\nSomething tall in the doorway, drawn in red, then scribbled out so hard the paper tore.',
    note_clipping: 'THE COURIER — three weeks ago\n\nTHIRD CLEANER MISSING AT CLOSED PLANT\n\nPolice have widened the search for a contract cleaner last seen entering Dunmore Provisions. The man’s sister says he took the job “for one night.”\n\nThe photograph is water-damaged. The jacket is yours.',
    note_cage: 'A holding cage. Too small for a hog.\n\nA steel bowl, licked clean. A blanket. Scratches on the inside of the bars, in sets of five.\n\nA tag wired to the door:\n“FATTENING. Do not feed after grading.”',
    scale: 'A hanging scale. The hook is empty.\n\nThe needle sits at 61.2 kg.\n\nSomeone has scratched a line into the dial a little further round, and written beside it: AT WEIGHT.'
  };
  function timeCard(out) {
    let h = '<h3>DUNMORE PROVISIONS<br>NIGHT SANITATION — TIME CARD</h3><div class="row"><span>NAME</span><span>H▓NS ▓▒░▓</span></div><div class="row"><span>LOCKER</span><span>9</span></div>';
    const n = night(); for (let i = Math.max(1, n - 8); i < n; i++) h += '<div class="row"><span>NIGHT ' + i + '</span><span>IN 22:00</span><span>OUT ——:——</span></div>';
    h += '<div class="row now"><span>NIGHT ' + n + '</span><span>IN 22:00</span><span>OUT ' + (out ? '05:58' : '——:——') + '</span></div>';
    return h + (out ? '' : '<div style="margin-top:1em;font-size:0.8em">You do not remember the other nights.</div>');
  }

  // ---------- storybook opening ----------
  const INK = '#17110c', RED = '#8a1414';
  function tree(g, x, y, h) { g.fillStyle = INK; g.fillRect(x - 2, y - h * 0.3, 4, h * 0.3); for (let i = 0; i < 3; i++) { const w = h * (0.34 - i * 0.08), yy = y - h * 0.25 - i * h * 0.24; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - h * 0.34); g.lineTo(x + w, yy); g.fill(); } }
  function kid(g, x, y, s, skirt) { g.fillStyle = INK; g.beginPath(); g.arc(x, y - 9 * s, 2.6 * s, 0, 7); g.fill(); if (skirt) { g.beginPath(); g.moveTo(x - 1.6 * s, y - 7 * s); g.lineTo(x + 1.6 * s, y - 7 * s); g.lineTo(x + 3.4 * s, y - 1.5 * s); g.lineTo(x - 3.4 * s, y - 1.5 * s); g.fill(); g.fillRect(x - 1.6 * s, y - 2 * s, 1.1 * s, 2 * s); g.fillRect(x + 0.5 * s, y - 2 * s, 1.1 * s, 2 * s); } else { g.fillRect(x - 2 * s, y - 7 * s, 4 * s, 4.4 * s); g.fillRect(x - 2 * s, y - 3 * s, 1.5 * s, 3 * s); g.fillRect(x + 0.5 * s, y - 3 * s, 1.5 * s, 3 * s); } }
  function tall(g, x, y, s) { g.fillStyle = INK; g.fillRect(x - 3 * s, y - 26 * s, 6 * s, 15 * s); g.fillRect(x - 2.6 * s, y - 11 * s, 2.2 * s, 11 * s); g.fillRect(x + 0.4 * s, y - 11 * s, 2.2 * s, 11 * s); g.beginPath(); g.ellipse(x, y - 30 * s, 3.2 * s, 4 * s, 0, 0, 7); g.fill(); g.fillStyle = '#cfc09a'; g.fillRect(x - 2.4 * s, y - 24 * s, 4.8 * s, 15 * s); g.fillStyle = RED; g.fillRect(x - 2 * s, y - 14 * s, 2 * s, 5 * s); g.fillRect(x + 0.6 * s, y - 20 * s, 1.4 * s, 3 * s); }
  function parchment(g, dark) { g.fillStyle = dark ? '#2a2318' : '#d6c69c'; g.fillRect(0, 0, 320, 180); for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(' + (dark ? '0,0,0' : '90,70,30') + ',' + (0.04 + Math.random() * 0.08) + ')'; g.fillRect(Math.random() * 320, Math.random() * 180, 2, 2); } g.strokeStyle = dark ? '#000' : '#6a5630'; g.lineWidth = 3; g.strokeRect(5, 5, 310, 170); g.lineWidth = 1; g.strokeRect(10, 10, 300, 160); }
  function ground(g, y) { g.fillStyle = INK; g.beginPath(); g.moveTo(10, 170); g.lineTo(10, y); for (let x = 10; x <= 310; x += 20) g.lineTo(x, y + Math.sin(x * 0.05) * 4); g.lineTo(310, 170); g.fill(); }
  const PAGES = [
    { t: 'Once, at the edge of a hungry town, there were a brother and a sister. The work was thin, and the winter was long.', d(g) { parchment(g); g.fillStyle = '#efe6c4'; g.beginPath(); g.arc(250, 48, 16, 0, 7); g.fill(); ground(g, 138); for (const [x, h] of [[30, 90], [58, 70], [86, 100], [290, 96], [262, 72], [232, 60]]) tree(g, x, 142, h); kid(g, 150, 140, 1.5, false); kid(g, 166, 140, 1.4, true); g.fillStyle = INK; g.fillRect(155, 131, 6, 2); } },
    { t: 'One night the brother went into the dark to earn their bread. He left crumbs behind him, so he could find his way home. The dark ate them.', d(g) { parchment(g); ground(g, 140); for (const [x, h] of [[26, 110], [60, 130], [100, 116], [140, 124], [300, 100], [270, 118]]) tree(g, x, 144, h); kid(g, 232, 140, 1.4, false); g.fillStyle = '#f6f0d8'; for (let i = 0; i < 9; i++) { if (i === 3 || i === 4 || i === 6) continue; g.fillRect(212 - i * 21, 147 + (i % 3) * 3, 3, 3); } g.strokeStyle = INK; g.lineWidth = 2; for (const [x, y] of [[146, 132], [128, 126], [86, 136], [102, 118]]) { g.beginPath(); g.moveTo(x - 5, y - 3); g.lineTo(x, y); g.lineTo(x + 5, y - 3); g.stroke(); } } },
    { t: 'In the dark there was a house that smelled of sugar and smoke. The one who lived there was kind. He fed the boy. He weighed the boy. Every night.', d(g) { parchment(g); ground(g, 142); tree(g, 34, 146, 110); tree(g, 292, 146, 96); g.fillStyle = INK; g.fillRect(110, 86, 110, 60); g.beginPath(); g.moveTo(100, 88); g.lineTo(165, 44); g.lineTo(230, 88); g.fill(); g.fillRect(196, 44, 12, 30); g.fillStyle = '#e09a30'; g.fillRect(122, 100, 18, 18); g.fillRect(190, 100, 18, 18); g.fillStyle = '#d6c69c'; g.fillRect(154, 104, 22, 42); tall(g, 165, 146, 1.25); g.strokeStyle = 'rgba(23,17,12,0.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(202, 42); g.bezierCurveTo(212, 26, 194, 22, 208, 12); g.stroke(); g.fillStyle = '#c83a6a'; for (let x = 114; x < 218; x += 13) g.fillRect(x, 82, 5, 5); kid(g, 126, 146, 1.2, false); } },
    { t: '“Not yet,” he would say, reading the scale. “Still too lean.” And in the morning the boy would not remember the night before.', d(g) { parchment(g); g.fillStyle = INK; g.fillRect(10, 150, 300, 20); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(60, 78, 70, 72); for (let x = 70; x < 130; x += 10) { g.beginPath(); g.moveTo(x, 78); g.lineTo(x, 150); g.stroke(); } kid(g, 95, 148, 1.5, false); tall(g, 220, 150, 1.7); g.lineWidth = 2; g.beginPath(); g.moveTo(180, 20); g.lineTo(180, 58); g.stroke(); g.fillStyle = '#efe6c4'; g.beginPath(); g.arc(180, 72, 15, 0, 7); g.fill(); g.strokeStyle = INK; g.stroke(); g.strokeStyle = RED; g.beginPath(); g.moveTo(180, 72); g.lineTo(189, 64); g.stroke(); g.strokeStyle = INK; g.beginPath(); g.moveTo(180, 87); g.lineTo(180, 104); g.arc(176, 104, 4, 0, 3.4); g.stroke(); } },
    { t: 'The sister kept walking. The story says there was an oven. The story says that, in the end, somebody was pushed.', d(g) { parchment(g, true); g.fillStyle = '#0c0906'; g.fillRect(10, 150, 300, 20); g.fillStyle = '#0c0906'; g.fillRect(180, 40, 120, 112); const gr = g.createRadialGradient(240, 120, 4, 240, 110, 60); gr.addColorStop(0, '#ffd070'); gr.addColorStop(0.45, '#e0601a'); gr.addColorStop(1, '#5a1008'); g.fillStyle = gr; g.beginPath(); g.moveTo(206, 150); g.lineTo(206, 100); g.arc(240, 100, 34, Math.PI, 0); g.lineTo(274, 150); g.fill(); g.fillStyle = '#ffe9a0'; for (let i = 0; i < 6; i++) { const x = 214 + i * 10; g.beginPath(); g.moveTo(x, 150); g.lineTo(x + 5, 118 - (i % 2) * 14); g.lineTo(x + 10, 150); g.fill(); } tall(g, 168, 150, 1.6); kid(g, 118, 150, 1.6, true); g.fillStyle = INK; g.fillRect(122, 133, 16, 3); } }
  ];
  let storyI = 0;
  function showStory(i) {
    storyI = i; const cv = $('storyCv'), g = cv.getContext('2d'), tx = $('storyTxt');
    if (i < PAGES.length) { PAGES[i].d(g); tx.className = 'txt'; tx.textContent = PAGES[i].t; A.page(); if (i === 0) A.music(0); if (i === 3) A.music(1); }
    else { g.fillStyle = '#000'; g.fillRect(0, 0, 320, 180); g.fillStyle = '#b8b4a0'; g.font = '10px monospace'; g.textAlign = 'center'; g.fillText('BRITE-NITE SANITATION', 160, 80); g.fillStyle = RED; g.fillText('WORK ORDER 00' + ('0' + night()).slice(-2), 160, 100); tx.className = 'txt type'; tx.textContent = 'SITE: Dunmore Provisions (closed)\nOPERATIVE: Hans — one night, deep clean\nDISPATCH: on radio'; A.punch(); }
  }
  function startStory() { A.init(); $('title').classList.remove('show'); $('story').classList.add('show'); S.mode = 'story'; showStory(0); }
  function nextStory(skip) { if (S.mode !== 'story') return; if (skip || storyI >= PAGES.length) { $('story').classList.remove('show'); resetRun(0, true); play(); } else showStory(storyI + 1); }

  // ---------- dynamic world objects ----------
  let spills = [], keyMesh, eyesMesh, lampMesh, live = [], slots = [], crumbs = [], gunMesh, partB, shellBoxes = [], grinder, guardMesh, plateMesh, furnaceMesh, steam = [], gore = [];
  function buildDynamic() {
    const sc = HW.scene;
    for (const d of M.doors) {
      d.ns = !!(M.zat(d.x, d.z - 1) && M.zat(d.x, d.z + 1)); d.locked0 = d.locked;
      const tex = d.kind === 'gate' ? 'gate' : d.kind === 'cold' ? 'doorcold' : 'door';
      const g = HW.dynGroup(() => { if (d.ns) B.box(tex, T / 2, 1.1, 0, T - 0.04, 2.2, 0.07, 0, 'fit'); else B.box(tex, 0, 1.1, T / 2, 0.07, 2.2, T - 0.04, 0, 'fit'); });
      g.position.set(d.ns ? d.wx - T / 2 : d.wx, 0, d.ns ? d.wz : d.wz - T / 2); sc.add(g); d.mesh = g;
      d.int = { id: 'door', x: d.wx, y: 1.1, z: d.wz, r: 1.75, label: 'OPEN', hold: d.kind === 'gate' ? 0.45 : 0, on: true, door: d }; M.INT.push(d.int);
    }
    ['s1', 's2', 's3'].forEach(k => { const s = M.sites[k]; const g = HW.dynGroup(() => B.decal('spill', 0, 0, 1.7, 0.4, 0.02)); g.position.set(s.x, 0, s.z); sc.add(g); spills.push(g); });
    for (const id of ['site1', 'site2', 'site3']) M.INT.find(o => o.id === id).hold = 1.8;
    { const bi = M.INT.find(o => o.id === 'breaker'); bi.hold = 0; bi.label = 'OPEN THE MAINS PANEL'; }
    keyMesh = HW.dynGroup(() => B.decal('key', 0, 0, 0.22, 0.6, 0)); keyMesh.position.set(M.keyPos.x, 0.86, M.keyPos.z); sc.add(keyMesh);
    eyesMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), HW.dynMat('eyes', { emis: 1.4 })); eyesMesh.visible = false; eyesMesh.frustumCulled = false; sc.add(eyesMesh);
    lampMesh = HW.dynGroup(() => { B.box('sodium', 0, 0, 0, 0.2, 0.16, 0.2); B.box('dark', 0, 0.14, 0, 0.34, 0.12, 0.34); }); sc.add(lampMesh);
    const mkHang = (o, slot) => {
      const g = new THREE.Group(); g.position.set(o.x, 2.72, o.z); g.rotation.y = o.rot;
      const pig = HW.dynGroup(() => HW.carcassGeo(0, 0, 0, 0, 1)), hum = HW.dynGroup(() => HW.humanGeo(0, 0, 0, 0));
      g.add(pig); g.add(hum); sc.add(g); return { g, pig, hum, x: o.x, z: o.z, rot0: o.rot, human: false, slot, sw: 0, sv: 0 };
    };
    live = M.live.map(o => mkHang(o, false)); slots = M.slots.map(o => mkHang(o, true));
    ph.rig = HW.makeRig(0x70707c); ph.rig.root.visible = false; sc.add(ph.rig.root);
    // breadcrumbs
    for (let i = 0; i < 9; i++) { const g = HW.dynGroup(() => B.decal('crumb', 0, 0, 0.34, i * 1.3, 0.02), { emis: 0.7 }); g.visible = false; sc.add(g); crumbs.push(g); }
    // shotgun: view model on the camera, and the barrels lying in the freezer
    sc.add(HW.camera); gunMesh = HW.dynGroup(() => B.model('shotgun', 0, 0, 0, Math.PI, 1)); gunMesh.position.set(0.17, -0.2, -0.36); gunMesh.visible = false; HW.camera.add(gunMesh);
    partB = HW.dynGroup(() => B.model('shotgun', 0, 0, 0, 0, 1)); partB.position.set(M.partPos.b.x, M.partPos.b.y, M.partPos.b.z); partB.rotation.set(0, M.partPos.b.rot, 1.5); sc.add(partB);
    M.shellBoxes.forEach((p, i) => { const g = HW.dynGroup(() => B.box('box', 0, 0.06, 0, 0.2, 0.11, 0.14, 0.3 + i, 'fit')); g.position.set(p.x, 0, p.z); sc.add(g); const o = { id: 'shells' + i, x: p.x, y: 0.2, z: p.z, r: 1.6, label: 'TAKE SHELLS', hold: 0, on: false }; M.INT.push(o); shellBoxes.push({ g, o }); });
    // the render line: augers in the hopper, the guard over it, the feed plate, the furnace mouth, steam
    const hp = M.hopper; grinder = new THREE.Group(); grinder.position.set(hp.x, -1.02, hp.z); const gm = HW.dynMat('m_grinder'); grinder.userData.mats = [gm];
    for (const n of ['augerA', 'augerB', 'bed']) { const me = new THREE.Mesh(HW.partGeo('grinder', n), gm), pv = HW.MODELS.grinder.parts[n].pivot; me.position.set(pv[0], pv[1], pv[2]); me.frustumCulled = false; grinder.add(me); grinder.userData[n] = me; }
    sc.add(grinder);
    guardMesh = new THREE.Group(); guardMesh.position.set(hp.x + T, 0.05, hp.z); const gi = HW.dynGroup(() => B.box('grate', -T, 0, 0, 2 * T - 0.06, 0.05, 2 * T - 0.06, 0, 1.0)); guardMesh.add(gi); guardMesh.userData.inner = gi; sc.add(guardMesh);
    plateMesh = new THREE.Group(); plateMesh.position.set(M.plate.x1, 0.03, hp.z); const pi = HW.dynGroup(() => B.box('hazard', -T, 0, 0, 2 * T - 0.04, 0.05, 2 * T - 0.04, 0, 0.8)); plateMesh.add(pi); plateMesh.userData.inner = pi; sc.add(plateMesh);
    furnaceMesh = HW.dynGroup(() => B.card('fire', 0, -0.5, 0, 1.3, 1.0, -1.571), { emis: 0 }); furnaceMesh.position.set(M.furnace.x - 0.04, M.furnace.y, M.furnace.z); sc.add(furnaceMesh);
    M.vents.forEach(v => { const g = HW.dynGroup(() => { B.card('steam', 0, 0, 0, 0.9, 2.6, 0); B.card('steam', 0, 0, 0, 0.9, 2.6, 1.571); }, { emis: 0.25 }); g.position.set(v.x, 0, v.z); g.visible = false; sc.add(g); steam.push(g); });
    const pg = new THREE.PlaneGeometry(0.16, 0.16), pm = HW.dynMat('gore', { emis: 0.5 }); for (let i = 0; i < 36; i++) { const me = new THREE.Mesh(pg, pm); me.visible = false; me.frustumCulled = false; sc.add(me); gore.push({ me, vx: 0, vy: 0, vz: 0, life: 0 }); }
    slots.forEach((o, i) => { const t = { id: 'gtag' + i, x: o.x + 0.55, y: 1.0, z: o.z, r: 1.5, label: 'READ THE TAG', hold: 0, on: false }; M.INT.push(t); DLC.tags.push(t); });
    vis = new Uint8Array(W * H);
  }
  function setHuman(o, h) { o.human = h; o.pig.visible = !h; o.hum.visible = h; }

  // ---------- doors ----------
  function tileBusy(d) { return (tileOf(P.x) === d.x && tileOf(P.z) === d.z) || (G.active() && tileOf(G.x) === d.x && tileOf(G.z) === d.z); }
  function useDoor(d) {
    if (d.id === 'office' && d.locked) return openKeypad();
    if (d.id === 'render' && d.locked && S.key) { d.locked = null; G.dirty(); A.latch(0); say('The foreman’s key turns.', ''); }
    if (d.locked) { say(d.locked, ''); A.rattle(0); noise(3); return; }
    const pn = HW.pan(d.wx, d.wz);
    if (d.want === 0) { d.want = 1; d.spd = 2.8; d.byG = false; if (d.kind === 'gate') { A.lift(pn.pan); d.autoT = 1.7; } else { A.latch(pn.pan); A.creak(pn.pan, 0.06); } noise(d.kind === 'gate' ? 7 : 5); }
    else { if (tileBusy(d)) return; d.want = 0; d.spd = 3.2; }
    G.dirty();
  }
  function updDoors(dt) {
    for (const d of M.doors) {
      if (d.open !== d.want) {
        const dl = d.want - d.open, st = (d.spd || 2.6) * dt;
        if (d.want === 0 && d.open < 0.65 && tileBusy(d)) { d.want = 1; }
        else if (Math.abs(dl) <= st) { d.open = d.want; d.byG = false; if (d.want === 0) { const pn = HW.pan(d.wx, d.wz); if (d.kind === 'gate') A.bang(0.5 * pn.gain, pn.pan); else A.latch(pn.pan); noise(4); } }
        else d.open += Math.sign(dl) * st;
      }
      if (d.kind === 'gate' && d.autoT != null && d.open >= 1) { d.autoT -= dt; if (d.autoT <= 0 && !tileBusy(d)) { d.want = 0; d.spd = 3.5; d.autoT = null; } }
      if (d.kind === 'gate') d.mesh.position.y = d.open * 1.95; else d.mesh.rotation.y = (d.ns ? -1 : 1) * d.open * 1.72;
      d.int.label = d.id === 'office' && d.locked ? 'KEYPAD' : d.locked && !(d.id === 'render' && S.key) ? (d.id === 'exit' ? 'STOCK GATE' : 'TRY DOOR') : d.kind === 'gate' ? (d.id === 'exit' ? 'UNLOCK STOCK GATE' : 'LIFT GATE') : (d.id === 'render' && d.locked ? 'UNLOCK' : d.want ? 'CLOSE' : 'OPEN');
      d.int.on = !(d.kind === 'gate' && d.want === 1);
      const a = HW.ambAt(d.wx, d.wz); HW.setAmb(d.mesh, a[0], a[1], a[2]);
    }
  }

  // ---------- puzzles: keypad + breaker panel ----------
  let kp = '', kpTries = 0; const SW = [false, false, false, false], SWN = ['MAINS', 'LIGHTS', 'KILL FLOOR', 'COOLER 2'];
  function modal(id, on) { $(id).classList.toggle('show', on); if (on) { S.mode = id; unlockPtr(); $('stage').classList.remove('playing'); for (const k in K) K[k] = false; } else { S.mode = 'play'; $('stage').classList.add('playing'); lockPtr(); } }
  function openKeypad() { kp = ''; $('kpDisp').textContent = '····'; modal('keypad', true); }
  function kpPress(k) {
    if (S.mode !== 'keypad') return;
    if (k === 'C') { kp = ''; A.keyBeep(1); } else if (k === 'E') {
      if (kp === '0612') { A.keyBeep(2); const d = door('office'); d.locked = null; d.want = 1; d.spd = 2; G.dirty(); modal('keypad', false); say('The lock gives.', ''); return; }
      A.keyBeep(0); kp = ''; kpTries++; noise(5);
      if (kpTries === 2 && HW.D !== DIFF.hard) text('the code. dad said halloran used ONE number for everything. the weight he was waiting for');
      if (kpTries === 4 && HW.D !== DIFF.hard) text('its on the tags hans. 61.2 → 0612');
    } else if (kp.length < 4) { kp += k; A.keyBeep(1); }
    $('kpDisp').textContent = (kp + '····').slice(0, 4);
  }
  function openPanel() { for (let i = 0; i < 4; i++) SW[i] = false; drawSW(); modal('panel', true); }
  function drawSW() { [...$('swRow').children].forEach((b, i) => b.classList.toggle('on', SW[i])); }
  function throwMain() {
    if (S.mode !== 'panel') return;
    if (SW[0] && SW[1] && SW[2] && !SW[3]) { modal('panel', false); powerOn(); return; }
    A.bang(0.9, 0); PU.uFlash.value = 0.5; noise(9); for (let i = 0; i < 4; i++) SW[i] = false; drawSW();
    S.F.trip = (S.F.trip || 0) + 1;
    if (S.F.trip === 2) { modal('panel', false); say('It trips again. There was a notice about the night circuit on the reception desk. And a note on the floor here.', ''); }
  }

  // ---------- story ----------
  const OBJ = ['Go in through the staff door.', 'Clock in. Time clock, by the desk.', 'Restore power — breaker room, off the main hall.', 'Mop the spill — CUTTING ROOM (1 of 3)', 'Mop the spill — KILL FLOOR (2 of 3)', 'Mop the spill — COOLER 2 (3 of 3)', 'RUN.', 'Foreman’s keys — OFFICE, past the kill floor. The door has a keypad.', 'RENDERING ROOM, south end of the main hall. Start the render line.', 'Raise the hopper guard — wheel on the west wall.', 'Go home. Kill floor → knock box → up the chute → stock gate.'];
  OBJ[11] = 'Down the chute. He is in COOLER 2, on the rail with the others.'; OBJ[12] = 'One of them is still breathing. Read the tags.'; OBJ[13] = 'Carry him out. The way you came: kill floor, chute, stock gate.';
  const door = id => M.doors.find(d => d.id === id);
  const intr = id => M.INT.find(o => o.id === id);
  function setStage(n) { S.stage = n; objective(OBJ[n]); refreshInts(); S.crT2 = 0; }
  function refreshInts() {
    const st = S.stage;
    intr('clock').on = st === 1; intr('breaker').on = st === 2;
    intr('site1').on = st === 3; intr('site2').on = st === 4; intr('site3').on = st === 5;
    intr('key').on = st === 7; intr('note_radio').on = st !== 7;
    intr('locker9').on = st >= 2 && !gun.r && !DLC.on; intr('part_b').on = st >= 3 && !gun.b && !DLC.on; intr('part_s').on = !gun.s && !DLC.on;
    intr('tag').on = !DLC.on;
    DLC.tags.forEach((o, i) => { o.on = DLC.on && (st === 11 || st === 12) && !(DLC.found && i !== DLC.pick); o.label = DLC.found && i === DLC.pick ? 'CUT HIM DOWN' : 'READ THE TAG'; o.hold = DLC.found && i === DLC.pick ? 3 : 0; });
    intr('rbreaker').on = st === 8; intr('wheel').on = st === 9 && !BS.guardUp && !BS.done; intr('lever').on = st === 9 && BS.guardUp && !BS.done;
    shellBoxes.forEach(b => { b.o.on = gun.built && b.g.visible; });
    partB.visible = !gun.b;
  }
  function setPower(on, instant) { S.power = on; if (instant) U.uPower.value = on ? 1 : 0; }
  function unlock(id) { const d = door(id); d.locked = null; G.dirty(); }
  function enterPlant() {
    const d = door('entry'); d.want = 0; d.spd = 5; d.locked = 'Chained. From the outside.';
    after(0.5, () => { A.bang(0.9, 0); A.rattle(0); });
    after(1.6, () => say(['That door sticks. Don’t worry about it.', 'Clock in before you touch anything. They pay by the punch.']));
    after(7, () => text('the agency says they dont HAVE a night dispatcher. who are you talking to'));
    setStage(1); G.dirty();
  }
  function clockIn() {
    A.punch(); S.paperDone = () => {
      say(['Mains are off. Breaker room — down the hall, on your right.']); setStage(2); hint('F — flashlight.   Hold R to crank the battery. It is loud.   TAB — sketchbook.', 9);
      after(2.5, () => { const pn = HW.pan(c(6), c(24.5)); A.bang(0.6 * pn.gain + 0.1, pn.pan); });
    };
    showPaper(timeCard(false), true);
  }
  function powerOn() {
    A.breakerSnd(); setPower(true); S.flickT = 2.2; S.cp = 3;
    door('coolW').locked = 'COOLER 2 — DEFROST CYCLE. Seal will not release.'; unlock('freezer');
    after(2.6, () => say(['There. Three spills on the work order: cutting room, kill floor, cooler. In that order.', 'Mop them up and you can go home.']));
    after(12, () => text('im driving out there. dont be brave. dad always said never go near the render room'));
    setStage(3);
  }
  function mopped(n) {
    spills[n - 1].visible = false; A.squelch(0.5);
    if (n === 1) {
      setStage(4); after(1.2, () => { A.bang(0.5, -0.7); });
      after(2.4, () => say(['One down.', '…Did you hear that? No. Never mind. Kill floor next — end of the main hall.']));
      S.F.forcePh = true; S.phT = 6;
    } else if (n === 2) {
      setStage(5); S.cp = 5; unlock('coolW'); unlock('cutN');
      after(1.5, () => { const pn = HW.pan(c(25), c(14)); A.sample('scrape', 0.5 * pn.gain + 0.15, pn.pan, 0.8) || A.bang(0.4, pn.pan); });
      after(3.0, () => say(['Good. Cooler two has finished its defrost. Last one is in there.', 'Mind the rail. It was running earlier.']));
      after(9, () => text('hans. the photo in the paper. the missing cleaner. its YOU. same jacket. dated 3 weeks ago'));
    } else {
      S.stage = 6; S.chaseT = 0; S.subQ.length = 0; refreshInts(); setPower(false); A.powerDown(); $('obj').style.opacity = 0;
      after(1.7, () => say(['…who is that with you?']));
      after(2.6, () => { G.reveal(26, 18, 2.2, 4.2 * HW.D.wind); A.sting(true); unlock('coolE'); objective(OBJ[6]); });
      after(4.2, () => hint('SHIFT — run.   Lockers hide you.   Shut doors behind you.' + (gun.built ? '   CLICK — fire.' : ''), 8));
    }
  }
  function stage7() {
    if (S.stage !== 6) return; setStage(7); S.cp = 7;
    say(['Go back to reception and sit down. Someone will come for you in the morning.']);
    after(5, () => say(['Hans! Don’t listen to him. There is a stock gate out past the pens — Dad used it.', 'It only opens when the render line is running. The foreman’s office has the keys.', 'The office door has a code. Halloran used one number for everything.'], 'GRETA'));
    after(18, () => hint('C — sneak.   Light off: he sees less. The dark gets in instead.', 9));
  }
  function takeKey() {
    S.key = true; keyMesh.visible = false; A.latch(0); setStage(8); S.cp = 8;
    const ex = door('exit'); ex.locked = null; ex.int.hold = 1.5;
    say(['Put those back.']);
    after(3.5, () => say(['You have them? Rendering room. South end of the main hall.', 'Dad said it every night at dinner. Breaker. Guard. Lever. Breaker, guard, lever.'], 'GRETA'));
    if (G.active() && !G.hunting() && G.dist > 9) {
      after(1.4, () => { if (G.hunting()) return; G.spawn(40, 23, 'stand'); G.face(P.x, P.z); G.wait = 3.4; G.afterStand = 'investigate'; S.lamp.force = 4.5; S.lamp.v = 1.2; A.sting(false); });
    }
  }
  function takePart(k) {
    gun[k] = true; A.latch(0);
    if (gun.r && gun.b && gun.s && !gun.built) {
      gun.built = true; gun.loaded = 2; gun.shells = 2; A.reload(); gunMesh.visible = true;
      say('Barrels, receiver, shells. It goes together like it remembers your hands. It will not kill him. It will knock him down.', ''); hint('CLICK — fire.  Two barrels. It only staggers him.', 9);
    } else say(k === 'b' ? 'Sawn-off barrels, frozen to the crate.' : k === 's' ? 'A box of 12-gauge shells in the foreman’s desk.' : 'Receiver and stock.', '');
    optLine(); refreshInts();
  }
  function locker9() {
    S.F.l9 = true;
    S.paperDone = () => takePart('r');
    showPaper('Locker 9. Your coat. Your boots. A note in your own handwriting:\n\n“If you are reading this, you are me, and you have forgotten again.\n\nThis is the stock and receiver of Halloran’s shotgun. The barrels are in the blast freezer. He keeps the shells in his office.\n\nHe sets every code to the weight. You know the weight. You always weigh the same.\n\nI never got all three in one night. Do better.”');
  }
  // ---- finale ----
  function startLine() {
    BS.powered = true; A.breakerSnd(); A.grind(0.22); S.stage = 9; refreshInts(); objective(OBJ[9]);
    for (const m of furnaceMesh.userData.mats) m.uniforms.uEmis.value = 1.6;
    after(1.2, () => say(['You were nearly at weight. One more night. One more night and you would have been ready.']));
    after(0.6, () => { if (!G.active() || G.dist > 12 || !G.hunting()) { G.reveal(36, 33, 2.0, 2.5 * HW.D.wind); } G.relentless = true; A.sting(true); });
    after(5, () => say(['The guard, Hans! The wheel!'], 'GRETA'));
  }
  function guardRaised() {
    BS.guardUp = true; A.lift(0); refreshInts(); objective('Get on the ledge behind the feed plate. When he steps on the plate — pull FEED.');
    say(['Now the lever. Get him on the plate.'], 'GRETA');
  }
  function onPlate(x, z) { const p = M.plate; return x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1; }
  function pullLever() {
    if (BS.done) return;
    if (BS.inPit) { if (S.t < BS.grindAt) { hint('The augers are still spinning up…', 2); A.dry(); return; } return killGrader(); }
    if (BS.plateT > 0) return;
    if (onPlate(P.x, P.z)) { hint('You are standing on the plate.', 3); return; }
    A.bang(1, 0); BS.plateT = 4.2; setPlate(true); noise(20);
    if (G.active() && G.state !== 'pit' && onPlate(G.x, G.z)) G.enterPit(); else hint('Too early. The plate resets.', 3);
  }
  function setPlate(up) { M.plateUp = up; for (const [x, z] of M.plate.tiles) M.blocked[M.idx(x, z)] = up ? 1 : 0; G.dirty(); }
  function killGrader() {
    BS.done = true; BS.kill = { t: 0, n: 0 }; G.state = 'dead'; refreshInts(); $('obj').style.opacity = 0; S.objT = 0; A.grind(0.95); A.sample('scream2', 1, 0, 0.7) || A.scream(1, 0); S.subQ.length = 0;
  }
  function updKill(dt) {
    const k = BS.kill; k.t += dt; const r = G.rig.root, hp = M.hopper;
    r.position.set(hp.x + (Math.random() - 0.5) * 0.15, -1.05 - k.t * 0.42, hp.z + (Math.random() - 0.5) * 0.15); r.rotation.y += dt * 9; r.rotation.z = Math.sin(k.t * 31) * 0.3;
    if (k.t < 4.2 && k.t > k.n * 0.22) {
      k.n++; if (k.n % 2 === 0) A.chop(); PU.uFlash.value = 0.55; P.kick = 0.35;
      for (let i = 0; i < 5; i++) { const p = gore[(k.n * 5 + i) % gore.length]; p.me.visible = true; p.me.position.set(hp.x + (Math.random() - 0.5) * 2, 0.1, hp.z + (Math.random() - 0.5) * 1.4); p.vx = (Math.random() - 0.5) * 5; p.vz = (Math.random() - 0.5) * 5; p.vy = 4 + Math.random() * 6; p.life = 1.6; }
      if (Math.hypot(P.x - hp.x, P.z - hp.z) < 7) S.splats.push({ x: Math.random() * 213, y: Math.random() * 120, r: 4 + Math.random() * 12, life: 5, keep: false });
    }
    if (k.t > 4.4) r.visible = false;
    if (k.t > 6.2) {
      BS.kill = null; G.despawn(); G.rig.root.rotation.z = 0; A.grind(0.1); setPlate(false); BS.plateT = 0; BS.inPit = false;
      setStage(10); S.cp = 10; unlock('knock'); S.san = Math.max(S.san, 70);
      say(['…Hans…', '…same… time…']); after(5, () => say(['Hans? HANS. The line is running, the gate light just went green. I am at the stock gate.', 'Up the chute. I left you crumbs.'], 'GRETA'));
    }
  }
  function updBoss(dt) {
    const sp = BS.kill ? 16 : BS.inPit ? 6 : BS.powered ? 2.2 : 0; grinder.userData.augerA.rotation.x += sp * dt; grinder.userData.augerB.rotation.x -= sp * dt;
    const a = HW.ambAt(M.hopper.x - T * 1.5, M.hopper.z); grinder.userData.mats[0].uniforms.uAmb.value.set(a[0] + 0.02, a[1] + 0.012, a[2] + 0.01);
    HW.setAmb(guardMesh.userData.inner, a[0], a[1], a[2]); HW.setAmb(plateMesh.userData.inner, a[0], a[1], a[2]);
    guardMesh.rotation.z += ((BS.guardUp ? 1.45 : 0) - guardMesh.rotation.z) * Math.min(1, dt * 2.5);
    if (BS.plateT > 0 && !BS.inPit && !BS.kill) { BS.plateT -= dt; if (BS.plateT <= 0) { setPlate(false); A.bang(0.5, 0); } }
    BS.tilt += ((M.plateUp ? 1 : 0) - BS.tilt) * Math.min(1, dt * 7); plateMesh.rotation.z = -BS.tilt * 0.62;
    for (const p of gore) { if (!p.me.visible) continue; p.life -= dt; p.vy -= 14 * dt; p.me.position.x += p.vx * dt; p.me.position.y += p.vy * dt; p.me.position.z += p.vz * dt; p.me.rotation.x += dt * 7; p.me.rotation.y += dt * 5; if (p.life <= 0 || p.me.position.y < 0) p.me.visible = false; }
    if (BS.kill) updKill(dt);
    if (!BS.powered) return;
    for (let i = 0; i < steam.length; i++) {
      const before = BS.vents[i]; BS.vents[i] -= dt; const on = BS.vents[i] < 1.5 && BS.vents[i] > 0; steam[i].visible = on;
      if (on) { steam[i].scale.set(0.8 + Math.random() * 0.5, 0.7 + (1.5 - BS.vents[i]) * 0.5 + Math.random() * 0.2, 0.8 + Math.random() * 0.5); const v = M.vents[i]; if (Math.hypot(P.x - v.x, P.z - v.z) < 0.9 && P.slowT <= 0) { P.slowT = 1.3; A.pant(0.4, true); hint('Steam.', 2); } }
      if (before >= 1.5 && BS.vents[i] < 1.5) { const pn = HW.pan(M.vents[i].x, M.vents[i].z); A.steam(pn.pan, 0.35 * pn.gain); }
      if (BS.vents[i] <= 0) BS.vents[i] = 4.5 + Math.random() * 4;
    }
    if (S.stage === 9 && !BS.done) {
      const gp = G.active() && G.state !== 'pit' && onPlate(G.x, G.z);
      if (gp && !BS.wasOn) { const pn = HW.pan(G.x, G.z); A.bang(0.7, pn.pan); }
      BS.wasOn = gp;
      M.lever.label = BS.inPit ? 'PULL — GRIND' : gp ? 'PULL — FEED  (NOW)' : BS.plateT > 0 ? 'PLATE RESETTING' : 'FEED LEVER — wait for him';
    }
  }
  function ending() {
    S.mode = 'end'; store.set('survived', store.get('survived') + 1); G.despawn(); unlockPtr(); $('stage').classList.remove('playing'); A.grind(0); closeBook();
    const n = 3 + store.get('deaths');
    $('endTxt').innerHTML = 'NIGHT ' + night() + '. The first card in the rack with an OUT punch.<br><br>' + n + ' of you are still hanging in Cooler 2.<br><br><span style="color:#8ab4d8">GRETA: I followed the crumbs. Come on. Don’t look back at it.</span><br><br><span style="color:#9aa68a">The radio in your pocket has no battery in it. It says: Same time tomorrow.</span>';
    $('end').classList.add('show');
  }

  // ================= DLC: GRETA'S WALK =================
  function startDLC(st) {
    resetRun(0, true); S.timers = []; S.subQ = []; $('hint').style.opacity = 0;
    DLC.on = true; DLC.cp = st || 11; DLC.pick = Math.floor(Math.random() * slots.length); DLC.found = false; DLC.carry = false; DLC.flash = 4;
    setPower(false, true); spills.forEach(x => x.visible = false); keyMesh.visible = false; partB.visible = false;
    for (const id of ['knock', 'exit', 'coolW', 'coolE', 'cutN', 'freezer', 'office']) door(id).locked = null;
    door('entry').locked = 'Chained. From the outside.'; door('exit').int.hold = 0.45;
    slots.forEach(o => setHuman(o, true)); slots.forEach(o => o.g.visible = true);
    P.hp = HW.D.hp; P.flash = true; G.spawn(24, 25, 'patrol'); G.dirty();
    M.TARGETS[11] = [[30, 10]]; M.TARGETS[12] = [[30, 10]]; M.TARGETS[13] = [[27, 2]];
    roomSeen = {}; vis.fill(0); S.msgs = []; renderMsgs();
    if (DLC.cp >= 13) {                       // retry from the moment she has him on her shoulders
      DLC.found = true; DLC.carry = true; slots[DLC.pick].g.visible = false; P.x = slots[DLC.pick].x + 1.0; P.z = slots[DLC.pick].z; look(Math.PI / 2, 0); setStage(13);
      after(1.2, () => say(['\u2026Greta. Slow. I can\u2019t feel my legs.'], 'HANS'));
    } else {
      P.x = c(26); P.z = c(2); look(-Math.PI / 2, 0); setStage(11);
      after(1.0, () => text('greta dont come in. it only goes one way', true));
      after(4.0, () => say(['His phone is still on. It says he is in Cooler 2.', 'Nothing goes up the chute. So I am going down it.'], ''));
      after(11, () => hint('CLICK \u2014 camera flash. It staggers him. Four charges, they come back slowly.', 9));
    }
    S.cp = 0;
  }
  function readTag(i) {
    const no = ('000' + (i + 1)).slice(-4);
    if (i !== DLC.pick) { noise(3); return showPaper('Ear tag, stapled through the film.\n\n#' + no + ' \u2014 61.2 KG \u2014 TOO LEAN\n\n\nCold. It has his jacket on. It has his hands.\nIt is not him. It is not him. It is not him.'); }
    S.paperDone = () => { DLC.found = true; setStage(12); objective('That one. Cut him down. It will be loud.'); refreshInts(); say(['\u2026Gret\u2026?'], 'HANS'); };
    showPaper('Ear tag, stapled through the film.\n\n#' + ('000' + (3 + store.get('deaths') + 1)).slice(-4) + ' \u2014 61.2 KG \u2014 AT WEIGHT\n\n\nWarm.\n\nThe film over the mouth moves in and out.');
  }
  function cutDown() {
    DLC.carry = true; DLC.cp = 13; slots[DLC.pick].g.visible = false; A.bang(0.9, 0); A.rattle(0); G.hear(P.x, P.z, 60); setStage(13);
    say(['Put him back. He is at weight.']); after(4, () => say(['\u2026Greta. I clocked in. I think I clocked in a lot.'], 'HANS'));
    hint('You are carrying him. No running. No hiding. The flash is all you have.', 8);
  }
  function camFlash() {
    if (P.hidden) return; if (DLC.flash <= 0) { A.dry(); return; }
    DLC.flash--; S.muzzle = 0.14; S.white = 1; A.click(); A.keyBeep(2); noise(8);
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    const hit = (x, z, r) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) + 1e-5; return d < r && (dx * fx + dz * fz) / d > 0.75 && HW.los(P.x, P.z, x, z); };
    if (G.active() && hit(G.x, G.z, 9)) { G.stagger(fx, fz, 2.8); G.kb = 0.6; }
    if (ph.on && hit(ph.x, ph.z, 12)) { ph.on = false; A.whoosh(); }
  }
  function updDLC(dt) {
    const g = $('gun'); if (!DLC.on) return;
    if (DLC.flash < 4) { DLC.flashT += dt; if (DLC.flashT > 22) { DLC.flashT = 0; DLC.flash++; A.keyBeep(1); } }
    g.style.display = 'block'; g.innerHTML = 'FLASH ' + [0, 1, 2, 3].map(i => '<b class="' + (i < DLC.flash ? '' : 'off') + '"></b>').join('');
    if (S.white > 0) S.white -= dt * 3;
    if (DLC.carry && S.stage === 13) { const Z = zoneAt(P.x, P.z); if (Z && Z.name === 'road' && tileOf(P.x) <= 26) dlcEnding(); if (Z && Z.name === 'chute' && !S.F.dch) { S.F.dch = true; say(['Up. Nothing goes up. We are going up.'], ''); } }
  }
  function dlcEnding() {
    S.mode = 'end'; store.set('greta', 1); G.despawn(); unlockPtr(); $('stage').classList.remove('playing'); closeBook();
    $('endTxt').innerHTML = 'GRETA\u2019S WALK<br><br>You carried him up the chute. He weighed what he always weighs. You checked.<br><br><span style="color:#c8b070">HANS: There were more of me in there.</span><br><span style="color:#8ab4d8">GRETA: I know. I read every tag.</span><br><br><span style="color:#9aa68a">The phone in his pocket buzzes once. Unknown number: Same time tomorrow.</span>';
    $('end').classList.add('show');
  }
  HW.dbg_dlc = { DLC, startDLC, readTag, cutDown, camFlash };
  HW.game = {
    onSpotted() { if (!S.F.spotHint && S.stage >= 7) { S.F.spotHint = true; hint('HE SEES YOU. Break line of sight. Hide.' + (gun.built ? ' Or shoot.' : ''), 6); } },
    onLost() { },
    guardUp() { return BS.guardUp && !BS.done; },
    onPit() { BS.inPit = true; BS.grindAt = S.t + 1.3; BS.plateT = 99; setPlate(true); A.grind(0.5); S.subQ.length = 0; say(['He’s in! PULL IT AGAIN! NOW!'], 'GRETA'); objective('He is hanging on. PULL THE LEVER AGAIN.'); },
    onClimb() { BS.inPit = false; BS.plateT = 0.01; A.grind(0.22); A.sting(true); hint('He climbed out. Faster now. Do it again.', 5); objective('Get him back on the plate. Pull FEED.'); },
    hurt() {
      if (S.god || P.dead) return;
      A.chop(); PU.uFlash.value = 0.9; P.kick = 0.5; for (let i = 0; i < 7; i++) S.splats.push({ x: Math.random() * 213, y: Math.random() * 120, r: 5 + Math.random() * 14, life: 3 + Math.random() * 3, keep: i < 2 });
      if (P.hp > 1) { P.hp--; P.boostT = 3.2; S.san = Math.max(0, S.san - 15); hint(P.hp === 1 ? 'You are cut. One more and you hang.' : 'You are cut. Keep moving.', 5); }
      else die();
    },
    pulledOut() { if (!P.hidden) return; unhide(true); A.bang(1, 0); HW.game.hurt(); }
  };
  function die() { P.dead = true; P.hp = 0; S.mode = 'dying'; S.dieT = 0; S.dieN = 0; A.scream(1, 0); $('prompt').style.display = 'none'; $('locker').style.display = 'none'; closeBook(); }
  function updDying(dt) {
    S.dieT += dt; const t = S.dieT;
    if (G.active()) { const want = Math.atan2(-(G.x - P.x), -(G.z - P.z)); let d = want - P.yaw; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; look(P.yaw + d * Math.min(1, dt * 6)); G.update(dt); if (G.state === 'recover' || G.state === 'gloat') { G.atk = (t * 1.3) % 1; } }
    if (t > 0.6 * (S.dieN + 1) && S.dieN < 3) { S.dieN++; A.chop(); PU.uFlash.value = 1; P.kick = 0.6; for (let i = 0; i < 12; i++) S.splats.push({ x: Math.random() * 213, y: Math.random() * 120, r: 8 + Math.random() * 22, life: 99, keep: true }); }
    P.pitch += (0.5 - P.pitch) * dt * 2; P.tpitch = P.pitch; if (t > 1.2) { P.eye += (0.22 - P.eye) * dt * 3.5; P.roll += (1.25 - P.roll) * dt * 3; }
    S.fade = clamp(1 - (t - 2.3) / 1.2, 0, 1);
    if (t > 3.8) showDead();
  }
  const GRADES = ['TOO LEAN', 'TOO LEAN', 'TOO LEAN', 'CANNER', 'CANNER', 'CUTTER', 'CUTTER', 'UTILITY', 'COMMERCIAL', 'STANDARD', 'SELECT', 'TRESPASSER', 'TRESPASSER', 'A MATCHED PAIR'];
  function showDead() {
    store.set('deaths', store.get('deaths') + 1); S.mode = 'dead'; unlockPtr(); $('stage').classList.remove('playing'); A.grind(0);
    const no = 3 + store.get('deaths');
    $('deadNo').textContent = 'CARCASS #' + ('000' + no).slice(-4); $('deadGrade').textContent = 'GRADE: ' + GRADES[S.stage];
    $('deadTxt').innerHTML = ['It never even got its coat off.', 'It got as far as the time clock.', 'It got as far as the dark.', 'It got as far as the cutting room.', 'It got as far as the kill floor.', 'It got as far as the cooler.', 'It ran. They all run, by then.', 'It knew where the keys were this time.', 'It had the keys in its hand.', 'It got the line running. It has never done that before.', 'It was almost out.', 'This one came in the wrong way.', 'This one was reading the tags.', 'Two on one hook.'][S.stage] + (DLC.on ? '<br>He has never graded a sister before.' : '<br>Still 61.2. Send it home. Weigh it again tomorrow.');
    $('dead').classList.add('show');
  }

  // ---------- run / checkpoints ----------
  function resetRun(st, fresh) {
    S.F = {}; S.timers = []; S.subQ = []; S.subT = 0; $('sub').innerHTML = ''; S.key = false; S.san = 100; S.ins = 0; S.chase = 0; S.splats = []; S.fade = 0; S.holdT = 0; S.wheelP = 0; S.lamp = { a: 0, v: 0, force: 0 }; kpTries = 0;
    Object.assign(P, { hp: HW.D.hp, batt: 100, flash: st > 0, stam: 100, exhaust: false, hidden: false, locker: null, breath: 100, dead: false, vx: 0, vz: 0, roll: 0, eye: 1.62, boostT: 0, slowT: 0, inspected: false, gaspT: 0 });
    if (fresh) { vis.fill(0); roomSeen = {}; S.msgs = []; renderMsgs(); Object.assign(gun, { r: false, b: false, s: false, built: false, loaded: 0, shells: 0, reloadT: 0 }); }
    else if (gun.built) { gun.loaded = 2; gun.shells = Math.max(gun.shells, 2); gun.reloadT = 0; }
    gunMesh.visible = gun.built;
    Object.assign(DLC, { on: false, found: false, carry: false, flash: 4, flashT: 0 }); S.white = 0; slots.forEach(o => { o.g.visible = true; });
    Object.assign(BS, { powered: false, guardUp: false, plateT: 0, tilt: 0, inPit: false, done: false, kill: null, wasOn: false }); setPlate(false); guardMesh.rotation.z = 0; A.grind(0);
    for (const m of furnaceMesh.userData.mats) m.uniforms.uEmis.value = 0; steam.forEach(s => s.visible = false); gore.forEach(p => p.me.visible = false); shellBoxes.forEach(b => b.g.visible = true);
    for (const d of M.doors) { d.open = 0; d.want = 0; d.locked = d.locked0; d.autoT = null; d.int.hold = d.kind === 'gate' ? 0.45 : 0; }
    door('office').locked = 'keypad';
    G.despawn(); G.dirty(); G.rig.root.rotation.z = 0; ph.on = false; ph.rig.root.visible = false; eyes.on = false; eyesMesh.visible = false;
    spills.forEach(s => s.visible = true); keyMesh.visible = true; setPower(false, true);
    live.forEach(o => { setHuman(o, false); o.g.rotation.set(0, o.rot0, 0); });
    const nb = Math.min(3 + store.get('deaths'), slots.length); slots.forEach((o, i) => setHuman(o, i < nb));
    $('locker').style.display = 'none'; PU.uDmg.value = 0; PU.uFlash.value = 0; closeBook();
    let sp = [7, 40.3, 0];
    if (st >= 1) { door('entry').locked = 'Chained. From the outside.'; }
    if (st >= 3) { setPower(true, true); door('coolW').locked = 'COOLER 2 — DEFROST CYCLE. Seal will not release.'; door('freezer').locked = null; sp = [17, 35, 0]; }
    if (st >= 4) spills[0].visible = false;
    if (st >= 5) { spills[1].visible = false; door('coolW').locked = null; door('cutN').locked = null; sp = [18, 17, 0]; }
    if (st >= 7) { spills[2].visible = false; setPower(false, true); door('coolE').locked = null; sp = [7, 27, 3.14]; G.spawn(38, 12, 'patrol'); }
    if (st >= 8) { S.key = true; keyMesh.visible = false; const ex = door('exit'); ex.locked = null; ex.int.hold = 1.5; door('office').locked = null; sp = [36, 34.4, 3.14]; G.spawn(24, 25, 'patrol'); }
    if (st >= 10) { BS.powered = true; BS.guardUp = true; BS.done = true; guardMesh.rotation.z = 1.45; door('knock').locked = null; door('render').locked = null; G.despawn(); A.grind(0.1); for (const m of furnaceMesh.userData.mats) m.uniforms.uEmis.value = 1.6; sp = [39, 37, 1.57]; }
    P.x = c(sp[0]); P.z = c(sp[1]); look(sp[2], 0); S.cp = st; G.dirty();
    ['yard', 'reception', 'breaker', 'cutting', 'killfloor', 'cooler', 'office', 'render'].forEach((n, i) => { if (st >= [1, 1, 3, 4, 5, 7, 8, 10][i]) roomSeen[n] = 1; });
    setStage(st);
    if (st === 0) {
      after(1.2, () => text('hans?? tell me you didnt take the dunmore job'));
      after(4.5, () => say(['You on site? Good. Staff door is round the front.', 'One night. Deep clean. I’ll be on the radio the whole time.']));
      after(9, () => text('three cleaners went missing there. it was in the paper. CALL ME'));
      after(13, () => text('its one night greta. its just mopping', true));
      hint('MOUSE — look.   WASD — move.   E — use.   TAB — sketchbook and phone.', 9);
    } else if (st >= 10) after(1.5, () => say(['Up the chute, Hans. I am at the gate.'], 'GRETA'));
    else if (st >= 7) after(1.5, () => say(st === 7 ? ['You’re back. He is still in here. Office keys first — mind the keypad.'] : ['You have the keys. Rendering room. Breaker, guard, lever.'], 'GRETA'));
    else after(1.5, () => say(['You’re back. Same work order as last night.']));
  }
  function play() { for (const id of ['title', 'dead', 'end', 'pause', 'story', 'keypad', 'panel', 'paper']) $(id).classList.remove('show'); S.mode = 'play'; A.init(); lockPtr(); $('stage').classList.add('playing'); }

  // ---------- hiding ----------
  function hide(L) {
    if (G.hunting() && G.seenT < 0.9 && G.dist < 14) G.sawHide = true;
    P.hidden = true; P.locker = L; P.x = L.x; P.z = L.z; look(L.yaw, 0); P.vx = P.vz = 0; P.inspected = false; A.latch(0); A.creak(0, 0.05); noise(3.5); closeBook();
    $('locker').style.display = 'block';
  }
  function unhide(forced) {
    const L = P.locker; P.hidden = false; P.locker = null; const r = HW.collide(L.ox, L.oz, 0.27); P.x = r[0]; P.z = r[1]; $('locker').style.display = 'none'; P.inspected = false;
    if (!forced) { A.latch(0); noise(3.5); }
  }

  // ---------- shotgun ----------
  function fire() {
    if (!gun.built || P.hidden || gun.reloadT > 0) return;
    if (gun.loaded <= 0) { A.dry(); return; }
    gun.loaded--; A.shot(); gun.kick = 1; P.kick = 0.45; S.muzzle = 0.09; G.hear(P.x, P.z, 30);
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    const hit = (x, z, r) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) + 1e-5; return d < r && (dx * fx + dz * fz) / d > (d < 3 ? 0.8 : 0.92) && HW.los(P.x, P.z, x, z); };
    if (G.active() && G.state !== 'pit' && G.state !== 'dead' && hit(G.x, G.z, 13)) { G.stagger(fx, fz, 3.3); if (!S.F.shotHint) { S.F.shotHint = true; hint('It only knocks him down. Move.', 4); } }
    if (ph.on && hit(ph.x, ph.z, 14)) { ph.on = false; A.whoosh(); }
    if (gun.loaded === 0 && gun.shells > 0) { gun.reloadT = 2.3; after(0.35, () => A.reload()); }
  }
  function updGun(dt) {
    const g = $('gun'); if (!gun.built) { g.style.display = 'none'; return; }
    if (gun.reloadT > 0) { gun.reloadT -= dt; if (gun.reloadT <= 0) { const n = Math.min(2, gun.shells); gun.loaded = n; gun.shells -= n; } }
    gun.kick = Math.max(0, gun.kick - dt * 4); const rl = gun.reloadT > 0 ? Math.sin((1 - gun.reloadT / 2.3) * Math.PI) : 0;
    gunMesh.position.set(0.17, -0.2 - rl * 0.16 + Math.sin(P.bob) * 0.006, -0.36 + gun.kick * 0.09); gunMesh.rotation.set(gun.kick * 0.35 - rl * 0.7, 0.04, rl * 0.3); gunMesh.visible = !P.hidden;
    const a = HW.ambAt(P.x, P.z); HW.setAmb(gunMesh, a[0] + 0.03 + S.muzzle * 20, a[1] + 0.03 + S.muzzle * 14, a[2] + 0.03 + S.muzzle * 6);
    g.style.display = 'block'; g.innerHTML = (gun.reloadT > 0 ? 'RELOADING ' : '') + '<b class="' + (gun.loaded > 0 ? '' : 'off') + '"></b><b class="' + (gun.loaded > 1 ? '' : 'off') + '"></b> &nbsp;+' + gun.shells;
  }

  // ---------- interaction ----------
  function pickInt() {
    if (P.hidden) return null; let best = null, bs = 1e9; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    for (const o of M.INT) {
      if (!o.on) continue; const dx = o.x - P.x, dz = o.z - P.z, d = Math.hypot(dx, dz); if (d > o.r) continue;
      const dot = (dx * fx + dz * fz) / (d + 1e-4); if (!o.wide && d > 0.55 && dot < 0.5) continue;
      if (!o.door && !M.losTiles(P.x, P.z, o.x, o.z)) continue;
      const sc = d - dot * 0.9 + (o.door ? 0.35 : 0) - (o.wide ? 1 : 0); if (sc < bs) { bs = sc; best = o; }
    }
    return best;
  }
  function useInt(o) {
    if (o.door) return useDoor(o.door);
    const id = o.id;
    if (id === 'clock') return clockIn();
    if (id === 'breaker') return openPanel();
    if (id === 'site1') return mopped(1); if (id === 'site2') return mopped(2); if (id === 'site3') return mopped(3);
    if (id === 'key') return takeKey();
    if (id.indexOf('gtag') === 0) { const i = +id.slice(4); return DLC.found && i === DLC.pick ? cutDown() : readTag(i); }
    if (id === 'locker9') return locker9();
    if (id === 'part_b') return takePart('b'); if (id === 'part_s') return takePart('s');
    if (id === 'rbreaker') return startLine(); if (id === 'wheel') return guardRaised(); if (id === 'lever') return pullLever();
    if (id.indexOf('shells') === 0) { const b = shellBoxes[+id.slice(6)]; b.g.visible = false; gun.shells += 2; A.latch(0); if (gun.loaded === 0 && gun.reloadT <= 0) { gun.reloadT = 2.3; A.reload(); } refreshInts(); return; }
    if (id === 'voicemail') { A.keyBeep(1); return say(['“You have… one… saved message.”', '“This is Halloran. If you are the new cleaner — you are not new. Clock in. I will be along to weigh you.”'], 'MACHINE'); }
    if (id === 'tag') return showPaper('Ear tag, stapled through plastic film.\n\n#' + ('000' + (3 + store.get('deaths'))).slice(-4) + ' — 61.2 KG — TOO LEAN\n\n\nIt is still warm.');
    if (NOTES[id]) return showPaper(NOTES[id]);
    if (id.indexOf('locker') === 0) { if (DLC.carry) { hint('Not with him on your back.', 3); return; } const L = M.lockers.find(l => l.id === id); return hide(L); }
  }
  function updInteract(dt) {
    const pr = $('prompt');
    if (P.hidden) { pr.style.display = 'none'; S.cur = null; return; }
    const o = pickInt(); if (o !== S.cur) { S.cur = o; S.holdT = 0; S.mopT = 0; }
    if (!(o && o.id === 'wheel') && S.wheelP > 0) S.wheelP = Math.max(0, S.wheelP - dt * 0.2);
    if (!o) { pr.style.display = 'none'; return; }
    pr.style.display = 'block'; pr.children[1].textContent = (o.hold ? 'HOLD — ' : '') + o.label; const bar = pr.children[2];
    if (o.hold) {
      bar.style.display = 'block'; const wheel = o.id === 'wheel'; if (wheel) S.holdT = S.wheelP || 0;
      if (K.KeyE) { S.holdT += dt; S.mopT = (S.mopT || 0) - dt; if (S.mopT <= 0 && (o.id.indexOf('site') === 0 || wheel)) { if (wheel) A.crank(); else A.mop(); S.mopT = wheel ? 0.12 : 0.5; noise(wheel ? 6 : 3); } if (S.holdT >= o.hold) { S.holdT = 0; S.wheelP = 0; K.KeyE = false; useInt(o); return; } }
      else S.holdT = Math.max(0, S.holdT - dt * (wheel ? 0.2 : 2));
      if (wheel) S.wheelP = S.holdT;
      bar.firstChild.style.width = (100 * S.holdT / o.hold) + '%';
    } else bar.style.display = 'none';
  }

  // ---------- player ----------
  function isCrawl(x, z) { for (const [ox, oz] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) { const Z = zoneAt(x + ox, z + oz); if (Z && Z.crawl) return true; } return false; }
  function updPlayer(dt) {
    if (K.ArrowLeft) P.tyaw += dt * 2.2; if (K.ArrowRight) P.tyaw -= dt * 2.2; if (K.ArrowUp) P.tpitch = clamp(P.tpitch + dt * 1.5, -1.3, 1.3); if (K.ArrowDown) P.tpitch = clamp(P.tpitch - dt * 1.5, -1.3, 1.3);
    // no pointer lock (embedded previews): the view follows the mouse, and keeps turning at the screen edges
    if (S.nolock && S.mIn && Math.abs(S.mx) > 0.8 && document.pointerLockElement !== $('view')) P.tyaw -= Math.sign(S.mx) * (Math.abs(S.mx) - 0.8) / 0.2 * 2.6 * dt;
    if (P.hidden) { const L = P.locker; let d = P.tyaw - L.yaw; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; P.tyaw = L.yaw + clamp(d, -0.55, 0.55); P.tpitch = clamp(P.tpitch, -0.4, 0.4); }
    // a little inertia on the camera
    const k = Math.min(1, dt * 24); P.yaw += (P.tyaw - P.yaw) * k; P.pitch += (P.tpitch - P.pitch) * k;
    if (P.hidden) {
      const L = P.locker; P.gaspT -= dt; P.holding = !!K.Space && P.breath > 0 && P.gaspT <= 0;
      if (P.holding) { P.breath -= 17 * dt; if (P.breath <= 0) { P.breath = 0; P.gaspT = 2.5; A.pant(0.5, true); G.hear(L.ox, L.oz, 6); } } else P.breath = Math.min(100, P.breath + 13 * dt);
      $('breathBar').style.width = P.breath + '%'; $('breathTxt').textContent = P.inspected ? 'HE IS RIGHT THERE — HOLD [SPACE]' : 'HOLD [SPACE] TO HOLD YOUR BREATH';
      $('breathTxt').style.color = P.inspected ? '#c82020' : '';
      P.eye += (1.5 - P.eye) * Math.min(1, dt * 8); P.sneak = true; P.crawl = false; P.stam = Math.min(100, P.stam + 12 * dt); P.speed = 0; return;
    }
    let mx = 0, mz = 0; if (K.KeyW) mz += 1; if (K.KeyS) mz -= 1; if (K.KeyD) mx += 1; if (K.KeyA) mx -= 1;
    P.crawl = isCrawl(P.x, P.z); P.sneak = !!(K.KeyC || K.ControlLeft) && !P.crawl;
    const cranking = !!K.KeyR;
    const run = !!(K.ShiftLeft || K.ShiftRight) && mz > 0 && !P.crawl && !P.sneak && !P.exhaust && !cranking && !DLC.carry;
    let sp = P.crawl ? 1.6 : P.sneak ? 1.5 : run ? (P.hp < HW.D.hp ? 4.95 : 5.15) : cranking ? 2.1 : 3.15; if (P.boostT > 0) { P.boostT -= dt; sp *= 1.14; } if (P.slowT > 0) { P.slowT -= dt; sp *= 0.55; } if (DLC.carry) sp = Math.min(sp, 2.45);
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    let tx = fx * mz + rx * mx, tz = fz * mz + rz * mx; const tl = Math.hypot(tx, tz); if (tl > 0) { tx = tx / tl * sp; tz = tz / tl * sp; }
    P.vx += (tx - P.vx) * Math.min(1, dt * 11); P.vz += (tz - P.vz) * Math.min(1, dt * 11);
    const ox = P.x, oz = P.z, r = HW.collide(P.x + P.vx * dt, P.z + P.vz * dt, 0.27); P.x = r[0]; P.z = r[1];
    const moved = Math.hypot(P.x - ox, P.z - oz), spd = moved / dt; P.speed = spd;
    if (run && spd > 2) { P.stam -= 14 * dt; P.regenT = 1.0; if (P.stam <= 0) { P.stam = 0; P.exhaust = true; } }
    else { P.regenT -= dt; if (P.regenT <= 0) P.stam = Math.min(100, P.stam + 14 * dt); if (P.stam > 30) P.exhaust = false; }
    P.running = run && spd > 2;
    P.stepAcc += moved; const stride = P.running ? 1.05 : P.crawl ? 0.55 : P.sneak ? 0.62 : 0.8;
    if (P.stepAcc > stride) { P.stepAcc = 0; const Z = zoneAt(P.x, P.z); A.step(Z ? Z.step : 'conc', P.running ? 0.3 : P.sneak ? 0.04 : P.crawl ? 0.1 : 0.15, (Math.random() - 0.5) * 0.3); noise(P.running ? 10 : P.sneak ? 0 : P.crawl ? 2.4 : 4.4); }
    P.bob += moved * (P.running ? 5.4 : 6.6);
    P.eye += ((P.crawl ? 0.7 : P.sneak ? 1.25 : 1.62) - P.eye) * Math.min(1, dt * 8);
    if (cranking) { P.batt = Math.min(100, P.batt + 17 * dt); S.crT = (S.crT || 0) - dt; if (S.crT <= 0) { A.crank(); S.crT = 0.085; } S.crN = (S.crN || 0) - dt; if (S.crN <= 0) { noise(11); S.crN = 0.45; } }
    if (P.flash && P.batt > 0) P.batt = Math.max(0, P.batt - 0.82 * HW.D.batt * dt);
    // remember where we have been (for the sketchbook)
    const ptx = tileOf(P.x), ptz = tileOf(P.z); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (M.inb(ptx + i, ptz + j)) vis[M.idx(ptx + i, ptz + j)] = 1;
    const Zc = zoneAt(P.x, P.z); if (Zc) roomSeen[Zc.name] = 1;
  }
  function updLight(dt) {
    P.flashOn = P.flash && P.batt > 0 && !P.hidden && !P.dead;
    let I = P.flashOn ? 1 : 0;
    if (P.flashOn) { if (P.batt < 20) I *= (Math.random() < 0.1 ? 0.15 : 0.55 + 0.4 * P.batt / 20); if (S.ins > 0.8 && Math.sin(S.t * 13) > 0.92) I *= 0.2; if (S.F.flick > 0) I *= Math.random() < 0.5 ? 0.1 : 1; }
    if (S.F.flick > 0) S.F.flick -= dt;
    U.uFlI.value += (I - U.uFlI.value) * Math.min(1, dt * 30);
    const cam = HW.camera, cp = Math.cos(P.pitch), dx = -Math.sin(P.yaw) * cp, dy = Math.sin(P.pitch), dz = -Math.cos(P.yaw) * cp;
    const sway = P.speed > 0.3 ? 0.02 : 0.006; P.fd.x += (dx + Math.sin(S.t * 2.1) * sway - P.fd.x) * Math.min(1, dt * 11); P.fd.y += (dy + Math.cos(S.t * 2.7) * sway - P.fd.y) * Math.min(1, dt * 11); P.fd.z += (dz - P.fd.z) * Math.min(1, dt * 11);
    U.uFlDir.value.copy(P.fd).normalize(); U.uFlPos.value.set(cam.position.x + Math.cos(P.yaw) * 0.14, cam.position.y - 0.13, cam.position.z - Math.sin(P.yaw) * 0.14);
    U.uEye.value = P.flashOn ? 0.35 : 1;
    const a = HW.ambAt(P.x, P.z), Zr = zoneAt(P.x, P.z); P.lit = P.flashOn || (0.3 * a[0] + 0.59 * a[1] + 0.11 * a[2]) > 0.1 || !!(BS.powered && Zr && Zr.name === 'render');
    const segs = $('batt').children, n = Math.ceil(P.batt / 20); for (let i = 0; i < 5; i++) segs[i].className = i < n ? '' : 'off';
    $('batt').style.opacity = P.flash || K.KeyR ? 0.9 : 0.35;
    const st = $('stam'); st.style.opacity = P.stam < 99 ? 0.8 : 0; st.firstChild.style.width = P.stam + '%'; st.firstChild.style.background = P.exhaust ? '#a82020' : '#b8b4a0';
  }

  // ---------- breadcrumbs ----------
  const cdist = new Int16Array(W * H), cq = new Int32Array(W * H), N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function crumbPass(x, z) { const k = M.zat(x, z); if (!k || HW.ZONES[k].noWalk) return false; if (k === 'D') { const d = M.doorAt[M.idx(x, z)]; if (d && d.locked && !(d.id === 'render' && S.key)) return false; } return true; }
  function updCrumbs(dt) {
    S.crT2 -= dt; const n = HW.D.crumbs;
    if (S.crT2 <= 0) {
      S.crT2 = 0.5; S.trail = [];
      const tg = M.TARGETS[S.stage] || [], pi = M.idx(tileOf(P.x), tileOf(P.z));
      for (const [gx, gz] of tg) {
        cdist.fill(-1); let qh = 0, qt = 0; const gi = M.idx(gx, gz); cdist[gi] = 0; cq[qt++] = gi;
        while (qh < qt) { const i = cq[qh++], x = i % W, z = (i / W) | 0, d = cdist[i] + 1; for (const [dx, dz] of N4) { const ax = x + dx, az = z + dz; if (!M.inb(ax, az)) continue; const j = az * W + ax; if (cdist[j] < 0 && crumbPass(ax, az)) { cdist[j] = d; cq[qt++] = j; } } }
        if (cdist[pi] > 0) { let i = pi; for (let s = 0; s < n + 1 && cdist[i] > 0; s++) { const x = i % W, z = (i / W) | 0; for (const [dx, dz] of N4) { const j = (z + dz) * W + x + dx; if (M.inb(x + dx, z + dz) && cdist[j] === cdist[i] - 1) { i = j; break; } } if (s > 0) S.trail.push(i); } break; }
      }
    }
    for (let i = 0; i < crumbs.length; i++) {
      const g = crumbs[i], t = S.trail && S.trail[i];
      if (t === undefined || i >= n || (S.ins > 0.55 && i > 1) || (S.ins > 0.35 && Math.sin(S.t * 3 + i * 2.1) > 0.75)) { g.visible = false; continue; }
      const x = t % W, z = (t / W) | 0, h = ((x * 73856093) ^ (z * 19349663)) >>> 0; g.visible = true;
      g.position.set(c(x) + ((h % 100) / 100 - 0.5) * 0.5, 0, c(z) + (((h >> 8) % 100) / 100 - 0.5) * 0.5);
      for (const m of g.userData.mats) { m.uniforms.uEmis.value = 0.55 + 0.25 * Math.sin(S.t * 2 + i); m.uniforms.uAmb.value.set(0.1, 0.1, 0.09); }
    }
  }

  // ---------- sketchbook map ----------
  function openBook() { if (S.mode !== 'play' || P.hidden) return; S.book = true; $('book').style.display = 'block'; A.paper(); drawSketch(); }
  function closeBook() { if (!S.book) return; S.book = false; $('book').style.display = 'none'; }
  function drawSketch() {
    const cv = $('sketch'), g = cv.getContext('2d'), s = 10; let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 - 0.5; };
    g.fillStyle = '#d8cdb0'; g.fillRect(0, 0, 480, 440); g.strokeStyle = 'rgba(70,90,130,0.16)'; g.lineWidth = 1; for (let y = 20; y < 440; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(480, y); g.stroke(); }
    g.fillStyle = 'rgba(40,34,28,0.22)';
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { if (!vis[z * W + x]) continue; const k = M.zat(x, z); if (!k) continue; const nm = HW.ZONES[k].name; if (nm === 'corridor' || nm === 'door' || nm === 'drain' || nm === 'chute' || nm === 'road') g.fillRect(x * s + 1.5 + rnd(), z * s + 1.5 + rnd(), s - 3, s - 3); }
    g.strokeStyle = '#2a2420'; g.lineCap = 'round'; g.font = '13px "Segoe Print","Bradley Hand","Comic Sans MS",cursive'; g.textAlign = 'center';
    for (const R of M.ROOMS) {
      const x0 = R[1] * s, y0 = R[2] * s, x1 = (R[3] + 1) * s, y1 = (R[4] + 1) * s;
      if (!roomSeen[R[5]]) { if (S.stage >= 2) { g.setLineDash([3, 5]); g.lineWidth = 0.9; g.strokeStyle = 'rgba(42,36,32,0.45)'; g.strokeRect(x0 + rnd() * 3, y0 + rnd() * 3, x1 - x0, y1 - y0); g.setLineDash([]); g.strokeStyle = '#2a2420'; g.fillStyle = 'rgba(42,36,32,0.4)'; g.fillText('?', (x0 + x1) / 2, (y0 + y1) / 2 + 4); } continue; }
      for (let pass = 0; pass < 2; pass++) { g.lineWidth = pass ? 0.8 : 1.6; g.beginPath(); g.moveTo(x0 + rnd() * 5, y0 + rnd() * 5); g.lineTo(x1 + rnd() * 5, y0 + rnd() * 5); g.lineTo(x1 + rnd() * 5, y1 + rnd() * 5); g.lineTo(x0 + rnd() * 5, y1 + rnd() * 5); g.closePath(); g.stroke(); }
      g.fillStyle = '#2a2420'; g.fillText(R[0], (x0 + x1) / 2, (y0 + y1) / 2 + 4);
    }
    g.fillStyle = '#5a5044'; g.font = '12px "Segoe Print","Comic Sans MS",cursive'; g.textAlign = 'left'; g.fillText('Dunmore — as far as I got', 12, 428);
    const tg = (M.TARGETS[S.stage] || [])[0];
    if (tg) { const x = tg[0] * s + 5, y = tg[1] * s + 5; g.strokeStyle = '#a01818'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke(); }
    const px = P.x / T * s, py = P.z / T * s; g.save(); g.translate(px, py); g.rotate(-P.yaw); g.fillStyle = '#a01818'; g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(0, 3); g.lineTo(-5, 6); g.fill(); g.restore();
    if (S.ins > 0.6) { g.fillStyle = 'rgba(120,10,10,0.5)'; g.font = '15px "Segoe Print","Comic Sans MS",cursive'; g.fillText('still too lean', 300 + rnd() * 60, 60 + rnd() * 40); }
  }

  // ---------- sanity + hallucinations ----------
  function updSanity(dt) {
    const seeG = G.active() && G.dist < 14 && inView(G.x, G.z, 0.55) && HW.los(P.x, P.z, G.x, G.z);
    let dr = P.lit ? -3.4 : 1.75 * HW.D.drain; if (P.hidden) dr = 0.7; if (S.stage < 3 && dr > 0) dr *= 0.45; if (seeG) dr += P.hidden ? 1.0 : 3.0 * HW.D.drain; if (G.hunting()) dr = Math.max(dr, 0.6);
    S.san = clamp(S.san - dr * dt, 0, 100); S.ins += ((1 - S.san / 100) - S.ins) * Math.min(1, dt * 1.5);
    if (S.san <= 0) { S.san = 32; A.pant(0.6, true); after(0.4, () => A.pant(0.6, false)); A.sting(false); PU.uFlash.value = 0.5; noise(12); S.F.flick = 1.2; hint('You made a noise. You could not help it.', 4); }
    const ins = S.ins;
    S.whT -= dt; if (S.whT <= 0) { if (ins > 0.25) A.whisper(Math.random() * 2 - 1, 0.1 + 0.3 * ins); S.whT = (5 + Math.random() * 9) * (1.25 - ins); }
    S.stT -= dt; if (S.stT <= 0) { if (ins > 0.45 && !G.hunting()) { S.fakeSteps = 3 + Math.floor(Math.random() * 3); S.fakePan = Math.random() < 0.5 ? -0.85 : 0.85; } S.stT = 12 + Math.random() * 16; }
    if (S.fakeSteps > 0) { S.fakeT -= dt; if (S.fakeT <= 0) { S.fakeSteps--; S.fakeT = 0.5; A.step('conc', 0.16, S.fakePan, true); } }
    if (eyes.on) {
      eyes.life -= dt; const d = Math.hypot(eyes.x - P.x, eyes.z - P.z);
      if (eyes.life <= 0 || d < 4 || (P.flashOn && HW.beamOn(eyes.x, eyes.z, 0.95))) { eyes.on = false; eyesMesh.visible = false; }
      else { eyesMesh.position.set(eyes.x, 1.72, eyes.z); eyesMesh.rotation.y = Math.atan2(P.x - eyes.x, P.z - eyes.z); eyesMesh.visible = Math.sin(S.t * 0.9 + 1) > -0.92; }
    } else {
      S.eyT -= dt; if (S.eyT <= 0) {
        S.eyT = 6 + Math.random() * 10;
        if (ins > 0.22) for (let i = 0; i < 6; i++) { const e = M.eyesSpots[Math.floor(Math.random() * M.eyesSpots.length)], d = Math.hypot(e.x - P.x, e.z - P.z); if (d > 6 && d < 18 && inView(e.x, e.z, 0.4) && HW.los(P.x, P.z, e.x, e.z)) { const a = HW.ambAt(e.x, e.z); if (a[0] + a[1] + a[2] > 0.2) continue; eyes.on = true; eyes.x = e.x; eyes.z = e.z; eyes.life = 7; break; } }
      }
    }
    // the phantom
    if (ph.on) {
      const dx = P.x - ph.x, dz = P.z - ph.z, d = Math.hypot(dx, dz); ph.life -= dt; let spd = 0, pm = 'idle';
      if (ph.mode === 'walk') {          // scripted: something crossing the hall ahead
        const w = ph.path[0]; if (!w) ph.on = false; else { const wx = c(w[0]) - ph.x, wz = c(w[1]) - ph.z, wl = Math.hypot(wx, wz); spd = 1.7; pm = 'walk'; if (wl < 0.15) ph.path.shift(); else { ph.x += wx / wl * spd * dt; ph.z += wz / wl * spd * dt; ph.yaw = Math.atan2(wx, wz); } if (d < 4.5) ph.on = false; }
      } else if (ph.mode === 'rush') { ph.yaw = Math.atan2(dx, dz); spd = 6.4; pm = 'chase'; ph.x += dx / d * spd * dt; ph.z += dz / d * spd * dt; if (d < 1.2) { ph.on = false; A.sting(true); A.scream(0.6, 0); PU.uFlash.value = 0.85; noise(13); S.san = Math.min(100, S.san + 25); } }
      else {
        ph.yaw = Math.atan2(dx, dz);
        if (P.flashOn && HW.beamOn(ph.x, ph.z, 0.945) && HW.los(P.x, P.z, ph.x, ph.z)) ph.lit += dt; if (!inView(ph.x, ph.z, 0.3)) ph.away += dt; else ph.away = 0;
        if (ph.lit > 0.4 || d < 3.8) { ph.on = false; A.whoosh(); S.san = Math.max(0, S.san - 5); } else if (ph.away > 1.3 || ph.life <= 0) ph.on = false;
      }
      const r = ph.rig; r.root.visible = ph.on; r.root.position.set(ph.x, 0, ph.z); r.root.rotation.y = ph.yaw; const stp = r.pose(dt, spd, pm, -1, S.t);
      if (stp && ph.mode === 'walk') { const pn = HW.pan(ph.x, ph.z); A.step('conc', 0.2 * pn.gain, pn.pan, true); }
      const a = HW.ambAt(ph.x, ph.z); for (const m of r.mats) { m.uniforms.uAmb.value.set(a[0] * 0.6 + 0.006, a[1] * 0.6 + 0.006, a[2] * 0.6 + 0.008); m.uniforms.uEmis.value = 0.1; }
    } else {
      ph.rig.root.visible = false; S.phT -= dt;
      if (S.phT <= 0 && (ins > 0.42 || S.F.forcePh) && !G.hunting() && S.stage >= 3 && S.stage !== 9 && !P.hidden) {
        S.phT = 3; let best = null, bd = 0;
        for (let i = 0; i < 16; i++) {
          const an = P.yaw + (Math.random() - 0.5) * 1.3, d = 6 + Math.random() * 7, x = P.x - Math.sin(an) * d, z = P.z - Math.cos(an) * d;
          if (!HW.aiPass(tileOf(x), tileOf(z)) || !HW.los(P.x, P.z, x, z)) continue;
          if (G.active() && Math.hypot(G.x - x, G.z - z) < 6) continue;
          if (d > bd) { bd = d; best = [c(tileOf(x)), c(tileOf(z))]; }
        }
        if (best) { ph.on = true; ph.x = best[0]; ph.z = best[1]; ph.lit = 0; ph.away = 0; ph.life = 8; ph.mode = (ins > 0.7 && Math.random() < 0.4) ? 'rush' : 'stand'; S.phT = S.F.forcePh ? 25 : 14 + Math.random() * 18; S.F.forcePh = false; if (ph.mode === 'stand') A.sting(false); }
      }
    }
    // the meat
    for (let i = 0; i < live.length + slots.length; i++) {
      const o = i < live.length ? live[i] : slots[i - live.length], dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz);
      if (d > 26) continue; const seen = d < 16 && inView(o.x, o.z, 0.25);
      if (!o.slot && !seen) { if (!o.human && ins > 0.45 && Math.random() < dt * 0.25) setHuman(o, true); else if (o.human && ins < 0.25 && Math.random() < dt * 0.5) setHuman(o, false); }
      if (!seen && ins > 0.55 && d < 12) { let t = Math.atan2(dx, dz) - o.g.rotation.y; while (t > Math.PI) t -= 6.2832; while (t < -Math.PI) t += 6.2832; o.g.rotation.y += clamp(t, -dt * 0.9, dt * 0.9); }
      if (d < 0.85 && P.speed > 0.5) o.sv += (Math.random() - 0.3) * P.speed * dt * 3;
      o.sv += (-o.sw * 9 - o.sv * 0.9) * dt; o.sw += o.sv * dt; o.g.rotation.z = o.sw; o.g.rotation.x = o.sw * 0.4;
      if ((S.frame + i) % 8 === 0) { const a = HW.ambAt(o.x, o.z); HW.setAmb(o.pig, a[0], a[1], a[2]); HW.setAmb(o.hum, a[0], a[1], a[2]); }
    }
  }

  // ---------- triggers ----------
  function updTriggers(dt) {
    const tx = tileOf(P.x), tz = tileOf(P.z), Z = zoneAt(P.x, P.z), zn = Z ? Z.name : '';
    if (S.stage === 0 && zn === 'reception') enterPlant();
    // first walk down the main hall in the dark: something crosses at the junction
    if (S.stage === 2 && !S.F.cross && zn === 'corridor' && tz === 32 && tx >= 12 && tx <= 14) { S.F.cross = true; ph.on = true; ph.mode = 'walk'; ph.x = c(20.4); ph.z = c(32); ph.path = [[18, 32], [18, 26]]; ph.life = 20; ph.lit = 0; S.phT = 30; after(0.6, () => A.sting(false)); }
    if (S.stage >= 3 && !S.F.frz && zn === 'freezer' && tx <= 14) {
      S.F.frz = true; const d = door('freezer'); d.want = 0; d.spd = 6; d.locked = 'It will not move.'; S.F.frzOff = true; A.bang(1, 0.6); S.F.flick = 0.8; G.dirty();
      after(0.9, () => { ph.on = true; ph.x = M.freezerGhost.x; ph.z = M.freezerGhost.z; ph.lit = 0; ph.away = -6; ph.life = 5.5; ph.mode = 'stand'; });
      after(6.2, () => { S.F.frzOff = false; d.locked = null; d.want = 1; d.spd = 1; A.creak(0.5, 0.12); G.dirty(); });
    }
    if (S.stage >= 4 && !S.F.kf && zn === 'killfloor') { S.F.kf = true; S.lamp.v = 1.5; S.flickT = 1.4; A.sting(false); }
    if (S.stage === 6) { S.chaseT += dt; if (S.chaseT > 7 && (G.state === 'patrol' || (S.chaseT > 80 && !G.hunting()))) stage7(); }
    if (S.stage === 8 && zn === 'render' && !S.F.rr) { S.F.rr = true; say(['That is it. The big breaker, far wall. Start the line.'], 'GRETA'); }
    if (S.stage === 10 && zn === 'chute' && !S.F.ch) { S.F.ch = true; text('i can hear you in the chute. keep coming'); }
    if (S.stage === 10 && zn === 'pens' && !S.F.pens) { S.F.pens = true; say(['I see you! The gate — use the key!'], 'GRETA'); }
    if (S.stage === 10 && zn === 'road' && tx <= 26) ending();
  }

  // ---------- frame ----------
  function update(dt) {
    S.t += dt; S.frame = (S.frame || 0) + 1;
    for (let i = S.timers.length - 1; i >= 0; i--) { const t = S.timers[i]; t.t -= dt; if (t.t <= 0) { S.timers.splice(i, 1); t.fn(); } }
    updPlayer(dt); updDoors(dt); updInteract(dt); G.update(dt); updTriggers(dt); updSanity(dt); updSubs(dt); updCrumbs(dt); updGun(dt); updBoss(dt); updDLC(dt);
    if (S.book) { S.bkT = (S.bkT || 0) - dt; if (S.bkT <= 0) { S.bkT = 0.3; drawSketch(); } }
    let pw = S.power ? 1 : 0; if (S.power) { if (S.flickT > 0) { S.flickT -= dt; pw = Math.random() < 0.45 ? 0.1 : 1; } else if (Math.sin(S.t * 0.83) * Math.sin(S.t * 2.17) > 0.93) pw = Math.random() < 0.5 ? 0.35 : 1; if (S.F.frzOff) pw = 0; }
    U.uPower.value += (pw - U.uPower.value) * Math.min(1, dt * 26);
    S.fade = Math.min(1, S.fade + dt * 0.5);
    S.chase += ((G.hunting() ? 1 : 0) - S.chase) * Math.min(1, dt * (G.hunting() ? 4 : 0.6));
    if (PU.uDmg.value > (P.hp < HW.D.hp ? 0.2 : 0)) PU.uDmg.value -= dt * 0.5;
    S.muzzle = Math.max(0, S.muzzle - dt);
  }
  function common(dt) {
    U.uTime.value += dt;
    const cam = HW.camera, bobY = Math.sin(P.bob) * 0.035 * clamp((P.speed || 0) / 3, 0, 1), sh = S.chase * 0.012 + P.kick * 0.1; P.kick = Math.max(0, P.kick - dt * 2);
    cam.position.set(P.x + (Math.random() - 0.5) * sh, P.eye + bobY + (Math.random() - 0.5) * sh, P.z);
    cam.rotation.set(P.pitch + P.kick * 0.25, P.yaw, P.roll + Math.sin(P.bob * 0.5) * 0.008 + Math.sin(S.t * 0.7) * 0.02 * Math.max(0, S.ins - 0.5));
    const fov = 68 + (P.running ? 6 : 0) + S.chase * 4; if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 5); cam.updateProjectionMatrix(); }
    if (S.mode === 'play' || S.mode === 'dying') updLight(dt);
    const Z = zoneAt(P.x, P.z), out = Z && Z.out, cold = Z && Z.cold; S.cold += ((cold ? 1 : 0) - S.cold) * Math.min(1, dt * 1.5);
    const fc = U.uFogCol.value, hot = BS.powered && Z && Z.name === 'render', tr = out ? 0.012 : cold ? 0.012 : hot ? 0.03 : 0, tg = out ? 0.016 : cold ? 0.018 : hot ? 0.012 : 0, tb = out ? 0.03 : cold ? 0.026 : hot ? 0.006 : 0;
    fc.r += (tr - fc.r) * dt * 2; fc.g += (tg - fc.g) * dt * 2; fc.b += (tb - fc.b) * dt * 2; U.uFogFar.value += ((out ? 30 : cold ? 15 : 23) - U.uFogFar.value) * dt * 2;
    U.uWarp.value = Math.max(0, S.ins - 0.5) * 1.5;
    const L = S.lamp, ls = M.swingLamp; L.v += (-L.a * 3.2 - L.v * 0.12) * dt; L.a += L.v * dt; if (L.force > 0) L.force -= dt;
    const lx = ls.x + Math.sin(L.a) * 1.3, ly = ls.y + (1 - Math.cos(L.a)) * 0.6, lz = ls.z + Math.sin(L.a * 0.6) * 0.5, lp = Math.max(U.uPower.value, L.force > 0 ? (Math.random() < 0.12 ? 0.3 : 1) : 0);
    U.uDynPos.value[0].set(lx, ly - 0.2, lz); U.uDynCol.value[0].set(1.25 * lp, 0.95 * lp, 0.6 * lp); lampMesh.position.set(lx, ly, lz); for (const m of lampMesh.userData.mats) { m.uniforms.uEmis.value = lp * 1.5; m.uniforms.uAmb.value.set(0.02, 0.02, 0.02); }
    // second dynamic light: muzzle flash > furnace > the lamp that picks him out when he first shows himself
    const d1 = U.uDynPos.value[1], c1 = U.uDynCol.value[1];
    if (S.muzzle > 0) { d1.set(P.x - Math.sin(P.yaw) * 0.8, P.eye, P.z - Math.cos(P.yaw) * 0.8); c1.set(3.2, 2.4, 1.2); }
    else if (BS.powered) { const f = BS.kill ? (Math.sin(S.t * 30) > 0 ? 2.6 : 0.8) : 1.3 + Math.sin(S.t * 11) * 0.2 + Math.sin(S.t * 27) * 0.12; d1.set(M.hopper.x - 1.4, 1.5, M.hopper.z + 0.6); c1.set(f * 1.5, f * (BS.kill ? 0.15 : 0.6), f * 0.12); }
    else { const rv = G.state === 'stand' && G.active() ? (Math.sin(S.t * 23) > -0.3 ? 1 : 0.2) : 0, rd = Math.hypot(P.x - G.x, P.z - G.z) + 1e-4; d1.set(G.x + (P.x - G.x) / rd * 0.9, 2.3, G.z + (P.z - G.z) / rd * 0.9); c1.set(2.2 * rv, 0.16 * rv, 0.1 * rv); }
    const fear = clamp(Math.max(S.chase, S.ins * 0.75, G.active() && G.dist < 10 ? 1 - G.dist / 12 : 0, P.hp < HW.D.hp ? 0.3 : 0), 0, 1);
    PU.uIns.value = S.ins; PU.uChase.value = S.chase; PU.uFade.value = S.fade * (1 + Math.max(0, S.white || 0) * 2.2); PU.uCold.value = S.cold * 0.7; PU.uFlash.value = Math.max(0, PU.uFlash.value - dt * 2.2); PU.uPulse.value = 0.5 + 0.5 * Math.sin(S.t * (5 + 6 * fear));
    const scr = G.active() && (G.state === 'patrol' || G.state === 'investigate' || G.state === 'search') && G.speed > 0.2 ? clamp(1 - G.dist / 17, 0, 1) : 0, pn = G.active() ? HW.pan(G.x, G.z) : _pan;
    A.update(dt, { power: U.uPower.value, outdoor: out, cold, ins: S.ins, fear, chase: S.chase, scrape: scr * (G.active() ? pn.gain + 0.2 : 0), scrapePan: pn.pan, tired: clamp(1 - P.stam / 70, 0, 1), dead: S.mode === 'dead' || S.mode === 'title' || S.mode === 'end' || S.mode === 'story' });
    updFx(dt);
  }
  let fxDirty = false;
  function updFx(dt) {
    const cv = $('fx'), g = cv.getContext('2d'); if (!S.splats.length) { if (fxDirty) { g.clearRect(0, 0, 213, 120); fxDirty = false; } return; }
    g.clearRect(0, 0, 213, 120); fxDirty = true;
    for (let i = S.splats.length - 1; i >= 0; i--) {
      const s = S.splats[i]; if (!s.keep || S.mode === 'play') s.life -= dt * (s.keep ? 0.15 : 1); if (s.life <= 0) { S.splats.splice(i, 1); continue; }
      g.globalAlpha = clamp(s.life / 2, 0, 0.85); g.fillStyle = '#5a0608'; g.beginPath(); g.arc(Math.round(s.x), Math.round(s.y), s.r, 0, 7); g.fill(); g.fillRect(Math.round(s.x - s.r * 0.3), Math.round(s.y), Math.max(1, s.r * 0.35), s.r * (2 + (i % 3)));
    }
    g.globalAlpha = 1;
  }
  function tick(dt) {
    if (S.mode === 'play') update(dt); else if (S.mode === 'dying') { S.t += dt; updDying(dt); }
    if (S.mode !== 'load') common(dt);
  }
  let last = 0;
  function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; tick(dt); HW.render(); }
  HW.step = function (sec, h) { h = h || 1 / 30; for (let t = 0; t < sec; t += h) tick(h); HW.render(); return S.mode; };

  // ---------- input ----------
  function lockPtr() { const cv = $('view'); try { const p = cv.requestPointerLock && cv.requestPointerLock(); if (p && p.catch) p.catch(() => { S.nolock = true; }); } catch (e) { S.nolock = true; } }
  function unlockPtr() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { } }
  function pause(on) {
    if (on && S.mode === 'play') { S.mode = 'pause'; $('pauseT').textContent = S.ins > 0.6 ? 'HE IS STILL MOVING' : 'PAUSED'; $('pause').classList.add('show'); $('stage').classList.remove('playing'); unlockPtr(); }
    else if (!on && S.mode === 'pause') { $('pause').classList.remove('show'); S.mode = 'play'; $('stage').classList.add('playing'); lockPtr(); }
  }
  function bindUI() {
    addEventListener('keydown', e => {
      if (e.code === 'Tab' || e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault();
      if (e.repeat) return; K[e.code] = true;
      if (S.mode === 'story') { if (e.code === 'Escape') nextStory(true); else if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') nextStory(); return; }
      if (S.mode === 'paper') { if (e.code === 'KeyE' || e.code === 'Escape' || e.code === 'Space') { K.KeyE = false; closePaper(); } return; }
      if (S.mode === 'keypad') { if (e.code === 'Escape') modal('keypad', false); else if (/^(Digit|Numpad)\d$/.test(e.code)) kpPress(e.code.slice(-1)); else if (e.code === 'Enter' || e.code === 'NumpadEnter') kpPress('E'); else if (e.code === 'Backspace') kpPress('C'); return; }
      if (S.mode === 'panel') { if (e.code === 'Escape') modal('panel', false); return; }
      if (e.code === 'Escape') { if (S.book) return closeBook(); return pause(S.mode === 'play'); }
      if (S.mode !== 'play') return;
      if (e.code === 'Tab' || e.code === 'KeyM') { if (S.book) closeBook(); else openBook(); return; }
      if (e.code === 'KeyF' && !P.hidden) { P.flash = !P.flash; A.click(); }
      if (e.code === 'KeyX') { if (DLC.on) camFlash(); else fire(); }
      if (e.code === 'KeyE') { if (P.hidden) unhide(); else if (S.cur && !S.cur.hold) useInt(S.cur); }
    });
    addEventListener('keyup', e => { K[e.code] = false; });
    addEventListener('blur', () => { for (const k in K) K[k] = false; });
    document.addEventListener('mousemove', e => {
      const r = $('stage').getBoundingClientRect(); S.mx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); S.mIn = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (S.mode !== 'play') return; const locked = document.pointerLockElement === $('view');
      if (!locked && !S.nolock) return;
      P.tyaw -= e.movementX * 0.0023 * S.sens; P.tpitch = clamp(P.tpitch - e.movementY * 0.0023 * S.sens, -1.35, 1.35);
    });
    document.addEventListener('mouseleave', () => { S.mIn = false; });
    $('view').addEventListener('mousedown', e => {
      if (S.mode !== 'play' || e.button !== 0) return;
      if (document.pointerLockElement !== $('view') && !S.nolock) { lockPtr(); return; }
      if (P.hidden) return; if (DLC.on) camFlash(); else if (gun.built) fire(); else { P.flash = !P.flash; A.click(); }
    });
    $('story').addEventListener('mousedown', () => nextStory());
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== $('view') && S.mode === 'play' && !S.nolock) pause(true); });
    document.addEventListener('pointerlockerror', () => { S.nolock = true; });
    $('start').onclick = () => startStory();
    $('again').onclick = () => { if (DLC.on) { const cp = DLC.cp, pk = DLC.pick; startDLC(cp); if (cp >= 13) { slots[DLC.pick].g.visible = true; DLC.pick = pk; slots[pk].g.visible = false; P.x = slots[pk].x + 1.0; P.z = slots[pk].z; } } else resetRun(S.cp); play(); };
    $('dlc').onclick = () => { A.init(); startDLC(11); play(); };
    $('resume').onclick = () => pause(false);
    const toTitle = () => { for (const id of ['pause', 'end', 'dead']) $(id).classList.remove('show'); $('nightTxt').textContent = 'NIGHT ' + night(); $('title').classList.add('show'); $('stage').classList.remove('playing'); S.mode = 'title'; A.grind(0); };
    $('restart').onclick = toTitle; $('endBtn').onclick = toTitle;
    const setSens = v => { S.sens = +v; store.set('sens', S.sens); $('sens').value = S.sens; $('sens0').value = S.sens; };
    $('sens').oninput = e => setSens(e.target.value); $('sens0').oninput = e => setSens(e.target.value);
    $('vol').oninput = e => { A.setVol(+e.target.value); store.set('vol', +e.target.value); };
    if (store.get('sens')) setSens(store.get('sens'));
    document.querySelectorAll('#diff button').forEach(b => { b.onclick = () => setDiff(b.dataset.d); }); setDiff(store.str('diff') || 'normal');
    const kk = $('kpKeys'); ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'E'].forEach(k => { const b = document.createElement('button'); b.textContent = k === 'C' ? 'CLR' : k === 'E' ? 'ENT' : k; b.onclick = () => kpPress(k); kk.appendChild(b); });
    const sr = $('swRow'); SWN.forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { SW[i] = !SW[i]; A.sw(); drawSW(); }; sr.appendChild(b); });
    $('throw').onclick = throwMain;
    $('nightTxt').textContent = 'NIGHT ' + night();
  }

  // ---------- boot ----------
  addEventListener('load', () => {
    HW.initGfx($('view')); PU = HW.PU;
    HW.loadTextures(() => HW.loadModels(['grader', 'carcass', 'body', 'barrel', 'shotgun', 'grinder', 'cage', 'scale', 'cart'], () => {
      HW.buildWorld(); M = HW.M; buildDynamic(); G.init(); bindUI(); resetRun(0, true); S.mode = 'title';
      $('load').style.display = 'none'; requestAnimationFrame(frame);
    }));
  });
  // test hooks
  HW.dbg = { ph, eyes, gun, BS, DIFF, DLC, startDLC(st) { startDLC(st || 11); play(); }, start(st, diff) { if (diff) setDiff(diff); resetRun(st || 0, true); play(); }, tp(tx, tz, yaw) { P.x = c(tx); P.z = c(tz); if (yaw !== undefined) look(yaw); }, look, give() { gun.r = gun.b = gun.s = gun.built = false; takePart('r'); takePart('b'); takePart('s'); }, K, kp: kpPress, sw(i) { SW[i] = !SW[i]; drawSW(); }, throwMain, fire, story: nextStory,
    state() { return { mode: S.mode, stage: S.stage, x: +(P.x / T).toFixed(2), z: +(P.z / T).toFixed(2), hp: P.hp, san: Math.round(S.san), batt: Math.round(P.batt), g: G.state, gx: +(G.x / T).toFixed(1), gz: +(G.z / T).toFixed(1), gd: G.dist && +G.dist.toFixed(1), gun: gun.built ? gun.loaded + '+' + gun.shells : (gun.r ? 'r' : '') + (gun.b ? 'b' : '') + (gun.s ? 's' : ''), boss: (BS.powered ? 'P' : '') + (BS.guardUp ? 'G' : '') + (BS.inPit ? 'I' : '') + (BS.done ? 'D' : '') }; } };
})();
