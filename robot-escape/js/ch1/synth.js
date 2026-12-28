// 녹음에 없는 소리를 만든다: 물, 테이프, 과자, 긁기, 달그락, 만화
import { G, rnd } from '../core.js';
import { A, sfx, loop } from '../audio.js';

const mk = (n, d, f, m = {}) => {
  const r = A.ctx.sampleRate,
    b = A.ctx.createBuffer(1, (d * r) | 0, r),
    x = b.getChannelData(0);
  f(x, r);
  A.buf[n] = b;
  A.meta[n] = m;
};
const N = () => Math.random() * 2 - 1;
let made = false;
export function make() {
  if (made || !A.ctx) return;
  made = true;
  mk(
    'water',
    2.4,
    (x, r) => {
      let a = 0,
        b = 0;
      for (let i = 0; i < x.length; i++) {
        const n = N();
        a += (n - a) * 0.22;
        b += (a - b) * 0.02;
        x[i] = (a - b) * 0.5 * (0.85 + 0.15 * Math.sin((i / r) * 5.236));
      }
    },
    { loop: true },
  );
  mk('tape', 0.75, (x, r) => {
    let a = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / r,
        k = Math.min(1, t * 20) * Math.min(1, (0.75 - t) * 9);
      a += (N() - a) * (0.35 + 0.4 * t);
      x[i] = a * k * 0.7 * (0.35 + 0.65 * (Math.sin(t * (900 + t * 700)) > 0.1 ? 1 : 0));
    }
  });
  mk('crunch', 0.42, (x, r) => {
    for (let q = 0; q < 26; q++) {
      const s = (Math.random() ** 1.5 * 0.32 * r) | 0,
        l = rnd(60, 420) | 0,
        v = rnd(0.15, 0.8);
      for (let i = 0; i < l && s + i < x.length; i++) x[s + i] += N() * v * Math.exp((-i / l) * 5);
    }
  });
  mk('scratch', 0.34, (x, r) => {
    let a = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / r,
        k = Math.sin(Math.min(1, t / 0.34) * Math.PI);
      a += (N() - a) * 0.5;
      x[i] = (N() - a) * k * 0.28 * (0.6 + 0.4 * Math.sin(t * 420));
    }
  });
  mk('rattle', 0.16, (x, r) => {
    for (const [s, f] of [
      [0, 1900],
      [0.05, 2500],
      [0.09, 1600],
    ])
      for (let i = (s * r) | 0; i < x.length; i++) {
        const t = i / r - s;
        x[i] += Math.sin(t * f * 6.283) * Math.exp(-t * 90) * 0.5;
      }
  });
  mk('crayon', 0.5, (x, r) => {
    let a = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / r;
      a += (N() - a) * 0.16;
      x[i] = a * Math.abs(Math.sin(t * 12.566)) * 0.8;
    }
  });
  mk('chop', 0.12, (x, r) => {
    let a = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / r;
      a += (N() - a) * 0.3;
      x[i] = (Math.sin(t * 1100) * 0.5 + a) * Math.exp(-t * 55) * 0.8;
    }
  });
  mk('ding', 1.1, (x, r) => {
    for (const [s, f] of [
      [0, 988],
      [0.16, 1319],
    ])
      for (let i = (s * r) | 0; i < x.length; i++) {
        const t = i / r - s;
        x[i] += Math.sin(t * f * 6.283) * Math.exp(-t * 6) * 0.35;
      }
  });
  mk('pad', 0.5, (x, r) => {
    for (const [s, f] of [
      [0, 1568],
      [0.1, 1976],
      [0.2, 2637],
    ])
      for (let i = (s * r) | 0; i < Math.min(x.length, ((s + 0.09) * r) | 0); i++)
        x[i] += Math.sin((i / r) * f * 6.283) * 0.3;
  });
  mk('flush', 2.6, (x, r) => {
    let a = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / r;
      a += (N() - a) * (0.1 + 0.2 * Math.exp(-t * 2));
      x[i] = a * Math.min(1, t * 6) * Math.exp(-t * 1.3) * 1.2;
    }
  });
  mk('brush', 0.2, (x, r) => {
    let a = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / r;
      a += (N() - a) * 0.6;
      x[i] = (N() - a) * Math.sin(Math.min(1, t / 0.2) * Math.PI) * 0.2;
    }
  });
  mk('plop', 0.16, (x, r) => {
    let p = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / r;
      p += ((260 + 900 * t) / r) * 6.283;
      x[i] = Math.sin(p) * Math.exp(-t * 26) * 0.7;
    }
  });
}
// 텔레비전 만화: 통통 튀는 소리 몇 개를 멀리서
let at = 0;
const SC = [0, 2, 4, 7, 9, 12];
export function toon(vol) {
  if (vol < 0.02 || G.t < at) return;
  at = G.t + rnd(0.16, 0.42);
  if (Math.random() < 0.16) at += rnd(0.5, 1.2);
  sfx(
    Math.random() < 0.75 ? 'voice_blip' : 'tick',
    vol * rnd(0.25, 0.5),
    2 ** (SC[(Math.random() * 6) | 0] / 12) * (Math.random() < 0.3 ? 0.6 : 1.1),
  );
}
export { loop };
