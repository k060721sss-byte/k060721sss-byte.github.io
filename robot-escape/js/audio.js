// 소리: 파일 재생 + 먼지의 안내 음성(브라우저 음성합성, 없으면 삑삑)
import { G, clamp, lerp, damp, pick, rnd } from './core.js';
import { V } from './house.js';
let primed = 0, mum = 0;
export const A = { ctx: null, buf: {}, meta: {}, loops: {}, muted: false, lineEnd: 0 };
try { A.muted = localStorage.getItem('5bunman.robot-escape.mute') === '1'; } catch (e) {}
const raw = {};
const FIRST = ['title', 'ui', 'ui_ok', 'tick', 'jingle_start', 'jingle_error', 'mumble_dad', 'mumble_mom', 'door_creak', 'motor', 'suction', 'bump_soft', 'bump_hard', 'boost', 'voice_blip', 'memory_in', 'blocks'];
const SNOW = ['snow', 'morning'];   // 집 안에서는 쓰지 않는 음악. 중문이 열린 뒤에 받는다
export async function preload(first, onp) {
  if (first === true) try { A.meta = await fetch('audio/index.json' + V).then(r => r.json()); if (A.meta.files) A.meta = A.meta.files; } catch (e) { return; } const names = Object.keys(A.meta).filter(n => first === 2 ? SNOW.includes(n) : FIRST.includes(n) === first && (first || !SNOW.includes(n))); await Promise.all(names.map(async n => { try { raw[n] = await fetch('audio/' + (A.meta[n].file || n + '.mp3') + V).then(r => r.arrayBuffer()); } catch (e) {} onp && onp(1 / names.length); if (A.ctx) decode(); }));
}
// 이름을 대고 몇 개만 받는다 (인도 시험판)
export async function grab(names) { try { A.meta = await fetch('audio/index.json' + V).then(r => r.json()); if (A.meta.files) A.meta = A.meta.files; } catch (e) { return; } await Promise.all(names.map(async n => { try { raw[n] = await fetch('audio/' + (A.meta[n].file || n + '.mp3') + V).then(r => r.arrayBuffer()); } catch (e) {} })); if (A.ctx) decode(); }
function decode() { for (const n in raw) { const b = raw[n]; delete raw[n]; A.ctx.decodeAudioData(b, d => { A.buf[n] = d; const w = A.want && A.want[n]; if (w) { delete A.want[n]; w(); } }, () => {}); } }
// 아이폰 무음 스위치를 켜도 소리 나게: 웹 소리는 기본이 '벨소리' 취급이라 무음 모드에 막힌다.
// 요즘 iOS는 audioSession을 'playback'(음악·영상 취급)으로 두면 되고, 그게 없는 옛 iOS만 소리 없는 <audio>를 계속 튼다(잠금 화면 위젯이 떠서 꼭 필요할 때만).
// 게임에서 소리를 끄면 'ambient'로 내려 다른 앱 음악을 끊지 않는다. 터치 안에서 불려야 해서 터치·소리 단추 때마다 맞춘다.
const IOS_DEV = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
let iosHum = null;
function iosMedia() {
  if (!IOS_DEV || document.hidden) return;
  const off = A.muted;
  if (navigator.audioSession) { try { navigator.audioSession.type = off ? 'ambient' : 'playback'; } catch (e) {} return; }
  if (off) { if (iosHum) iosHum.pause(); return; }
  if (!iosHum) {
    const n = 4000, b = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));   // 0.5초 무음 WAV (8kHz·8bit)
    w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true);
    for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
    iosHum = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
    iosHum.loop = true; iosHum.setAttribute('playsinline', ''); iosHum.setAttribute('x-webkit-airplay', 'deny');
  }
  if (iosHum.paused) iosHum.play().catch(() => {});
}
['touchend', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, iosMedia, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => { if (document.hidden && iosHum) iosHum.pause(); });
export function unlock() {
  if (!A.ctx) { const X = window.AudioContext || window.webkitAudioContext; if (!X) return; try { A.ctx = new X(); } catch (e) { return; } const c = A.ctx; A.out = c.createGain(); const cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 3; A.out.connect(cp); cp.connect(c.destination); A.out.gain.value = A.muted ? 0 : 1; A.mus = c.createGain(); A.mus.gain.value = .8; A.mus.connect(A.out); A.sfx = c.createGain(); A.sfx.connect(A.out); A.want = {}; decode(); } if (A.ctx.state !== 'running') A.ctx.resume();
  if (!primed && window.speechSynthesis) { primed = 1; try { const u = new SpeechSynthesisUtterance('.'); u.volume = 0; u.rate = 4; speechSynthesis.speak(u); } catch (e) {} }   // 아이폰은 손짓 안에서 한 번 말해 둬야 나중에도 말한다
}
export function mute(v) { A.muted = v; iosMedia(); try { localStorage.setItem('5bunman.robot-escape.mute', v ? '1' : '0'); } catch (e) {} if (A.out) A.out.gain.setTargetAtTime(v ? 0 : 1, A.ctx.currentTime, .03); if (v && window.speechSynthesis) speechSynthesis.cancel(); }
export function sfx(n, vol = 1, rate = 1, delay = 0) { const b = A.buf[n]; if (!b || A.muted || A.ctx.state !== 'running') return; const s = A.ctx.createBufferSource(), g = A.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol * ((A.meta[n] || {}).gain ?? 1); s.connect(g); g.connect(A.sfx); s.start(A.ctx.currentTime + delay); return s; }
export function loop(n, vol, rate = 1, bus = 'sfx') {   // 0이면 잦아들어 꺼진다
  if (!A.ctx) return; const L = A.loops[n], t = A.ctx.currentTime; if (L) { L.g.gain.setTargetAtTime(vol * L.k, t, bus === 'mus' ? .5 : .07); L.s.playbackRate.setTargetAtTime(rate, t, .06); return; } if (vol <= .001) return; const b = A.buf[n]; if (!b) { A.want[n] = () => loop(n, vol, rate, bus); return; }
  const s = A.ctx.createBufferSource(), g = A.ctx.createGain(), m = A.meta[n] || {}; s.buffer = b; if (m.loop !== false) { s.loop = true; if (m.loopEnd) { s.loopStart = m.loopStart || 0; s.loopEnd = m.loopEnd; } } s.playbackRate.value = rate; const k = m.gain ?? 1; g.gain.value = 0; g.gain.setTargetAtTime(vol * k, t, bus === 'mus' ? .4 : .05); s.connect(g); g.connect(A[bus]); s.start(t); A.loops[n] = { s, g, k }; s.onended = () => { delete A.loops[n]; };
}
export function stop(n, f = .5) { const L = A.loops[n]; if (A.want) delete A.want[n]; if (!L) return; delete A.loops[n]; const t = A.ctx.currentTime; L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(0, t, f / 3); L.s.onended = null; try { L.s.stop(t + f * 1.5); } catch (e) {} }
const MUS = ['title', 'house', 'house_tense', 'memory', 'threshold', 'snow', 'morning', 'disaster'];
export function music(n, vol = 1, f = 1.2) { if (A.cur === n) return; A.cur = n; MUS.forEach(m => m !== n && !(n === 'house' && m === 'house_tense') && stop(m, f)); if (!n) return; if (n === 'house') { const b = A.buf.house, c = A.buf.house_tense; if (!(b && c) && A.ctx && A.want) { const go = () => { if (A.cur === 'house' && A.buf.house && A.buf.house_tense) { A.cur = null; music('house', vol, f); } }; A.want.house = A.want.house_tense = go; return; } if (b && c) { loop('house', vol, 1, 'mus'); loop('house_tense', .0011, 1, 'mus'); A.loops.house_tense && A.loops.house_tense.g.gain.setTargetAtTime(0, A.ctx.currentTime, .01); return; } } loop(n, vol, 1, 'mus'); }
export function tense(v) { const L = A.loops.house_tense; if (L) L.g.gain.setTargetAtTime(v * L.k, A.ctx.currentTime, 1); }
export function duck(v, s = .25) { if (A.mus) A.mus.gain.setTargetAtTime(v * .8, A.ctx.currentTime, s); }
// 안내 음성
let voice, looked = 0;
function findVoice() { if (!window.speechSynthesis) return null; const vs = speechSynthesis.getVoices(), l = window.LANG === 'en' ? 'en' : 'ko'; if (voice && voice.lang.startsWith(l)) return voice; const c = vs.filter(v => v.lang && v.lang.toLowerCase().startsWith(l)); voice = c.find(v => /yuna|sora|heami|sunhi|google|samantha|aria|jenny/i.test(v.name)) || c[0] || null; return voice; }
export function say(text) {
  if (A.muted) return; if (G.quiet) return; const v = mum < 2 && findVoice(); if (v) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/[^0-9A-Za-z가-힣.,:!? ]/g, ' ')); u.voice = v; u.lang = v.lang; u.pitch = 1.25; u.rate = 1.06; u.volume = .9; let on = 0; u.onstart = () => { on = 1; mum = 0; }; speechSynthesis.speak(u); setTimeout(() => { if (!on && !A.muted) { mum++; try { speechSynthesis.cancel(); } catch (e) {} beeps(text); } }, 650); return; } catch (e) {} }
  beeps(text);
}
function beeps(text) {
  const n = Math.min(14, Math.ceil(text.replace(/\s/g, '').length * .8)); for (let i = 0; i < n; i++) sfx('voice_blip', .5, .9 + ((text.charCodeAt(i % text.length) * 7) % 9) * .045, i * .1);
}
if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = findVoice; }
document.addEventListener('visibilitychange', () => { if (!A.ctx) return; if (document.hidden) A.ctx.suspend(); else A.ctx.resume(); });
