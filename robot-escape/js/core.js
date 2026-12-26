// 공용 상태와 자잘한 도구
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const $ = s => document.querySelector(s);

export const G = {
  t: 0,                 // 게임 시간(초)
  mode: 'load',         // load title intro play memory end yard morning
  scene: 'house',
  battery: 300,         // 남은 초 = 배터리 = 문이 열려 있는 시간
  running: false,       // 시계가 가는 중
  control: false,       // 조작 가능
  mem: new Set(), path: [], stats: { sill: 0, caught: 0, bumps: 0, cleaned: 0, dist: 0 },
  input: { x: 0, y: 0, boost: false, voice: false }, debug: /[?&]debug/.test(location.search),
};

// 게임 시간으로 기다리기: 탭을 벗어나면 같이 멈추고, skip()으로 건너뛸 수 있다
const waits = [];
export const wait = (s, tag = '') => new Promise(r => waits.push({ at: G.t + s, r, tag }));
export const until = (fn, tag = '') => new Promise(r => waits.push({ fn, r, tag }));
export function tickWaits() {
  for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; if (w.fn ? w.fn() : G.t >= w.at) { waits.splice(i, 1); w.r(); } }
}
export function skipWaits(tag) { let n = 0; for (const w of waits) if (w.tag === tag && !w.fn) { w.at = 0; n++; } return n; }
export const clearWaits = () => { waits.length = 0; };
export const busy = () => waits.length + tweens.length > 0;

// 시간에 따라 값 바꾸기
const tweens = [];
export function tween(d, fn, ease = t => t * t * (3 - 2 * t)) { return new Promise(r => { fn(ease(0)); tweens.push({ t: 0, d, fn, ease, r }); }); }
export function tickTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += dt; const k = clamp(w.t / w.d); w.fn(w.ease(k)); if (k >= 1) { tweens.splice(i, 1); w.r(); } }
}
export const clearTweens = () => { tweens.length = 0; };

// 저장
const KEY = '5bunman.robot-escape';
export const save = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {} return Object.assign({ ends: [], best: 0, plays: 0, seenIntro: false }, d); })();
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
export const track = (name, p) => { try { window.gtag && window.gtag('event', name, p || {}); } catch (e) {} };
