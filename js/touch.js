'use strict';
/* Touch controls for phones and tablets. Loaded after game.js; does nothing on a desktop.
   It drives the game through the same events a keyboard and mouse would send, so the game code is unchanged:
   left thumb = move (push far forward to run), right thumb = look (tap = torch / fire), buttons for the rest. */
(function () {
  const force = /[?&]touch=1/.test(location.search);
  if (!force && !('ontouchstart' in window) && !(navigator.maxTouchPoints > 0)) return;
  const $ = id => document.getElementById(id);
  const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
  const held = {};
  function hold(code, on) { on = !!on; if (!!held[code] === on) return; held[code] = on; key(code, on); }
  const tap = code => { key(code, true); key(code, false); };
  const S = () => window.HW && HW.S;

  const css = document.createElement('style');
  css.textContent = `
  #touch { position: absolute; inset: 0; z-index: 4; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
  #touch .zone { position: absolute; top: 0; bottom: 0; }
  #touch .zl { left: 0; width: 42%; } #touch .zr { right: 0; width: 58%; }
  #touch .stick { position: absolute; width: 22vmin; height: 22vmin; margin: -11vmin 0 0 -11vmin; border: 0.4vmin solid rgba(216,210,192,0.28); border-radius: 50%; display: none; pointer-events: none; }
  #touch .stick i { position: absolute; left: 50%; top: 50%; width: 9vmin; height: 9vmin; margin: -4.5vmin; border-radius: 50%; background: rgba(216,210,192,0.3); }
  #touch .stick.run { border-color: rgba(200,60,50,0.6); }
  #touch button { position: absolute; font: inherit; font-family: "Courier New", monospace; font-size: 2.5vmin; letter-spacing: 0.1em; color: rgba(216,210,192,0.85); background: rgba(0,0,0,0.34); border: 0.35vmin solid rgba(216,210,192,0.32); border-radius: 50%; width: 13vmin; height: 13vmin; padding: 0; touch-action: none; }
  #touch button.on { background: rgba(216,210,192,0.3); color: #000; }
  #touch button.sm { width: 9.5vmin; height: 9.5vmin; font-size: 2vmin; border-radius: 1.4vmin; }
  #touch .use { right: 4vmin; bottom: 22vmin; width: 17vmin; height: 17vmin; font-size: 3.2vmin; }
  #touch .light { right: 23vmin; bottom: 8vmin; } #touch .sneak { right: 39vmin; bottom: 4vmin; }
  #touch .crank { right: 23vmin; bottom: 25vmin; } #touch .breath { right: 4vmin; bottom: 42vmin; display: none; }
  #touch .book { right: 4vmin; top: 4vmin; } #touch .menu { right: 16vmin; top: 4vmin; }
  body.touching #hud .hint { font-size: 0.8em; }`;
  document.head.appendChild(css);

  const T = document.createElement('div'); T.id = 'touch';
  T.innerHTML = '<div class="zone zl"></div><div class="zone zr"></div><div class="stick"><i></i></div>' +
    '<button class="use">USE</button><button class="light">LIGHT</button><button class="sneak">SNEAK</button><button class="crank">CRANK</button><button class="breath">HOLD<br>BREATH</button>' +
    '<button class="sm book">BOOK</button><button class="sm menu">II</button>';
  const mount = () => { const st = $('stage'); if (!st) return setTimeout(mount, 100); st.insertBefore(T, $('hud').nextSibling); document.body.classList.add('touching'); };
  mount();
  const q = s => T.querySelector(s), stick = q('.stick'), knob = stick.firstChild;

  // ---- move: floating stick on the left
  let mid = null, ox = 0, oy = 0;
  function move(t) {
    const R = Math.min(innerWidth, innerHeight) * 0.11; let dx = (t.clientX - ox) / R, dy = (t.clientY - oy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    knob.style.transform = 'translate(' + dx * R + 'px,' + dy * R + 'px)';
    hold('KeyW', dy < -0.3); hold('KeyS', dy > 0.3); hold('KeyA', dx < -0.35); hold('KeyD', dx > 0.35);
    const run = dy < -0.92 && l > 0.95; hold('ShiftLeft', run); stick.classList.toggle('run', run);
  }
  function endMove() { mid = null; stick.style.display = 'none'; for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) hold(k, false); }
  q('.zl').addEventListener('touchstart', e => { e.preventDefault(); if (mid !== null) return; const t = e.changedTouches[0]; mid = t.identifier; const r = T.getBoundingClientRect(); ox = t.clientX; oy = t.clientY; stick.style.left = (ox - r.left) + 'px'; stick.style.top = (oy - r.top) + 'px'; stick.style.display = 'block'; knob.style.transform = ''; }, { passive: false });

  // ---- look: drag on the right; a short tap is a click on the view (torch, or fire once the gun is built)
  let lid = null, lx = 0, ly = 0, moved = 0, t0 = 0;
  q('.zr').addEventListener('touchstart', e => { e.preventDefault(); if (lid !== null) return; const t = e.changedTouches[0]; lid = t.identifier; lx = t.clientX; ly = t.clientY; moved = 0; t0 = performance.now(); }, { passive: false });
  function look(t) {
    const dx = t.clientX - lx, dy = t.clientY - ly; lx = t.clientX; ly = t.clientY; moved += Math.abs(dx) + Math.abs(dy);
    const r = $('stage').getBoundingClientRect(), k = 900 / Math.max(320, r.width);      // same feel on any screen width
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: dx * k * 1.6, movementY: dy * k * 1.3, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
  }
  function endLook() { if (moved < 12 && performance.now() - t0 < 260 && S() && S().mode === 'play') $('view').dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true })); lid = null; }
  addEventListener('touchmove', e => { for (const t of e.changedTouches) { if (t.identifier === mid) move(t); else if (t.identifier === lid) look(t); } }, { passive: true });
  const up = e => { for (const t of e.changedTouches) { if (t.identifier === mid) endMove(); else if (t.identifier === lid) endLook(); } };
  addEventListener('touchend', up); addEventListener('touchcancel', up);

  // ---- buttons
  function press(sel, code, toggle) {
    const b = q(sel);
    b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); if (toggle) { const on = !held[code]; hold(code, on); b.classList.toggle('on', on); } else { hold(code, true); b.classList.add('on'); } }, { passive: false });
    if (!toggle) { const off = e => { e.preventDefault(); hold(code, false); b.classList.remove('on'); }; b.addEventListener('touchend', off); b.addEventListener('touchcancel', off); }
  }
  press('.use', 'KeyE'); press('.crank', 'KeyR'); press('.breath', 'Space'); press('.sneak', 'KeyC', true);
  const one = (sel, code) => q(sel).addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); tap(code); }, { passive: false });
  one('.light', 'KeyF'); one('.book', 'Tab'); one('.menu', 'Escape');

  // ---- screens that waited for a key: a tap does it
  const tapKey = (id, code) => { const el = $(id); if (el) el.addEventListener('touchend', e => { if (e.target.closest('button, input, a')) return; e.preventDefault(); tap(code); }, { passive: false }); };
  addEventListener('load', () => { tapKey('paper', 'KeyE'); tapKey('keypad', 'Escape'); tapKey('panel', 'Escape'); tapKey('book', 'Tab');
    for (const id of ['keypad', 'panel']) { const box = $(id) && $(id).querySelector('.box'); if (box) box.addEventListener('touchend', e => e.stopPropagation()); } });

  // ---- keep the game in "no pointer lock" mode, show only what is useful, and relabel the key hints
  setInterval(() => {
    const s = S(); if (!s) return; s.nolock = true; s.mIn = false;
    const play = s.mode === 'play' && !s.book; T.style.display = play ? 'block' : 'none'; if (!play && (mid !== null || lid !== null)) { endMove(); lid = null; }
    const P = HW.P; if (P) { q('.breath').style.display = P.hidden ? 'block' : 'none'; q('.use').textContent = P.hidden ? 'OUT' : 'USE'; }
    const k = document.querySelector('#prompt kbd'); if (k && k.textContent !== 'USE') k.textContent = 'USE';
  }, 200);
  addEventListener('load', () => {
    for (const el of document.querySelectorAll('.keys')) el.innerHTML = '<b>LEFT THUMB</b>move, push far to run<b>RIGHT THUMB</b>look, tap for torch<b>USE</b>hold for doors, mops, lockers';
    for (const el of document.querySelectorAll('.cont')) el.textContent = el.textContent.replace(/\[E\]|\[ESC\]|\[TAB\]/g, 'TAP').replace(/CLICK TO TURN THE PAGE.*/, 'TAP TO TURN THE PAGE');
  });
})();
