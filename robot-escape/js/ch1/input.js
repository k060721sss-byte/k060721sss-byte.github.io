// 손가락과 자판. 왼쪽을 밀면 움직이고, 오른쪽을 밀면 둘러본다
import { G, $ } from '../core.js';
import * as AU from '../audio.js';
import * as UI from './talk.js';

export function input({ cam, play }) {
  const I = G.input,
    keys = {},
    KM = {
      ArrowUp: 'u',
      KeyW: 'u',
      ArrowDown: 'd',
      KeyS: 'd',
      ArrowLeft: 'l',
      KeyA: 'l',
      ArrowRight: 'r',
      KeyD: 'r',
    };
  const kin = () => {
    if (!G.control) return;
    I.x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    I.y = (keys.u ? 1 : 0) - (keys.d ? 1 : 0);
  };
  const act = {
    Space: () => play.boost(),
    KeyE: () => play.gulp(),
    KeyQ: () => play.spit(),
    Digit1: () => play.beep(0),
    Digit2: () => play.beep(1),
    Tab: () => log(),
  };
  const log = v => {
    if (!play.teach.on.log) return;
    play.press('log');
    const on = UI.showLog(v);
    G.paused = on;
    for (const k in keys) keys[k] = 0;
    I.x = I.y = 0;
  };
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    AU.unlock();
    const k = KM[e.code];
    if (e.code === 'Escape' && G.paused) return log(false);
    if (k) {
      keys[k] = 1;
      kin();
      e.preventDefault();
    } else if (act[e.code] && G.mode === 'play' && !e.repeat) {
      e.preventDefault();
      if (!G.paused || e.code === 'Tab') act[e.code]();
    }
  });
  addEventListener('keyup', e => {
    const k = KM[e.code];
    if (k) {
      keys[k] = 0;
      kin();
    }
  });
  addEventListener('blur', () => {
    for (const k in keys) keys[k] = 0;
    kin();
  });
  const pad = $('#pad'),
    knob = pad.firstElementChild,
    cv = $('#c'),
    M = 52;
  let jid = null,
    jx = 0,
    jy = 0,
    vx = 0,
    vy = 0,
    oid = null,
    ox = 0;
  play.again = () => {
    if (jid === null) return kin();
    I.x = vx;
    I.y = vy;
  };
  const place = () => {
    pad.style.left = jx + 'px';
    pad.style.top = jy + 'px';
  };
  cv.addEventListener('pointerdown', e => {
    AU.unlock();
    if (!/play|scene/.test(G.mode)) return;
    play.tap();
    if (e.pointerType !== 'mouse' && jid === null && e.clientX < innerWidth * 0.62) {
      jid = e.pointerId;
      jx = e.clientX;
      jy = e.clientY;
      vx = vy = 0;
      place();
      pad.classList.add('on');
      knob.style.transform = '';
    } else if (oid === null) {
      oid = e.pointerId;
      ox = e.clientX;
      cam.drag = true;
    }
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (x) {}
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId === jid) {
      let dx = e.clientX - jx,
        dy = e.clientY - jy;
      const l = Math.hypot(dx, dy);
      if (l > M) {
        jx += dx * (1 - M / l) * 0.5;
        jy += dy * (1 - M / l) * 0.5;
        dx *= M / l;
        dy *= M / l;
        place();
      }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      vx = dx / M;
      vy = -dy / M;
      if (G.control) [I.x, I.y] = [vx, vy];
    }
    if (e.pointerId === oid) {
      cam.off -= (e.clientX - ox) * 0.006;
      ox = e.clientX;
    }
  });
  const up = e => {
    if (e.pointerId === jid) {
      jid = null;
      I.x = I.y = 0;
      pad.classList.remove('on');
    }
    if (e.pointerId === oid) {
      oid = null;
      cam.drag = false;
    }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  document.addEventListener('contextmenu', e => e.preventDefault());
  const btn = (s, f) => {
    const b = $(s);
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      AU.unlock();
      b.classList.add('dn');
      if (G.mode === 'play' && !G.paused) f();
    });
    for (const n of ['pointerup', 'pointerleave', 'pointercancel'])
      b.addEventListener(n, () => b.classList.remove('dn'));
  };
  btn('#bBoost', () => play.boost());
  btn('#bEat', () => play.gulp());
  btn('#bSpit', () => play.spit());
  btn('#bS1', () => play.beep(0));
  btn('#bS2', () => play.beep(1));
  [...document.querySelectorAll('#bin button')].forEach((b, i) =>
    btn('#bin button:nth-child(' + (i + 1) + ')', () => play.spit(i)),
  );
  $('#bLog').onclick = () => {
    if (G.mode === 'play') log(true);
  };
  $('#logX').onclick = () => log(false);
  $('#log').onclick = e => {
    if (e.target.id === 'log') log(false);
  };
  $('#mute').onclick = e => {
    AU.unlock();
    AU.mute(!AU.A.muted);
    document.body.classList.toggle('muted', AU.A.muted);
    e.currentTarget.blur();
  };
}
