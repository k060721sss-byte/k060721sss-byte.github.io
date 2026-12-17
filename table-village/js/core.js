/* 탁자위의 마을 3D — 공용 도구 · 한국어 조사 · 노이즈 · 데이터 · 오디오 */
'use strict';

const $ = s => document.querySelector(s);
const cv = $('#c'); let ctx = cv.getContext('2d');
const lc = document.createElement('canvas'), lx = lc.getContext('2d');
const R = Math.random, rand = (a, b) => a + R() * (b - a), pick = a => a[Math.floor(R() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, hyp = Math.hypot;
const TAU = Math.PI * 2;
const TS = 16, GRAV = 620, DAY = 45, GAME_LEN = 300;
let DPR = 1, VW = 1, VH = 1, view = { x: 0, y: 0, w: 1, h: 1 };
let W = null, V = null, tool = 'hand', uid = 0, T = 0;
let started = false, ended = false, paused = false;

/* ───────── 한국어 조사 ───────── */
function batchim(w) { const c = w.charCodeAt(w.length - 1); if (c < 0xAC00 || c > 0xD7A3) return false; return (c - 0xAC00) % 28 !== 0; }
function J(w, pair) { const [a, b] = pair.split('/'); return w + (batchim(w) ? a : b); }

/* ───────── 노이즈 ───────── */
function makeNoise(seed) {
  const p = new Float32Array(65536); let s = seed >>> 0;
  for (let i = 0; i < p.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; p[i] = s / 4294967296; }
  const sm = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = sm(x - xi), v = sm(y - yi);
    const g = (i, j) => p[((j & 255) << 8) | (i & 255)];
    return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v);
  };
}
const fbm = (n, x, y) => n(x, y) * .55 + n(x * 2.1 + 9, y * 2.1) * .3 + n(x * 4.3, y * 4.3 + 7) * .15;

/* ───────── 데이터 ───────── */
const NAMES = ['돌쇠','점순','덕배','끝순','칠복','만득','꽃분','억수','삼식','언년','개똥','말자','춘삼','봉팔','순덕','판돌','막동','옥분','복실','마당쇠',
  '길동','갑순','갑돌','달래','두꺼비','방울','복동','삼월','오월','구슬','먹쇠','깨똥','공순','차돌','버들','땡칠','바우','곱단','꽃님','강쇠','막순','쌀분','도치','맹순','칠성','금동'];
const VNAMES = ['식탁리','도토리골','나뭇결마을','모서리촌','컵받침골','상다리마을','탁자골','받침대리'];
const TUNICS = ['#e4573d','#3d7be4','#e4b23d','#7a4fc9','#2fa67a','#e46aa5','#5b6b7a','#d9783a','#3fb0c9'];
const SKINS = ['#f2c9a0','#e6b48c','#cf9468','#f6d6b8'];
const HAIRS = ['#3a2618','#5a3a22','#1d1d1d','#8a5a2b','#2a2a3a'];
const ROOFS = ['#c4533a','#b2482e','#8f5a3a','#a84a5a','#4f6fa0','#5d8a4a'];

const TOOLS = [
  { id: 'hand', ico: '✋', name: '손', cost: 0, desc: '✋ 사람이나 동물을 집어 들어요. 휙 놓으면 던져져요.' },
  { id: 'rain', ico: '🌧️', name: '비', cost: 6, per: '/초', desc: '🌧️ 누르고 있는 동안 비가 내려요. 불을 끄고, 나무와 곡식을 키워요.' },
  { id: 'seed', ico: '🌱', name: '씨앗', cost: 1, desc: '🌱 문지르면 나무가 심어져요. 마을엔 장작이 필요해요.' },
  { id: 'bless', ico: '✨', name: '축복', cost: 20, desc: '✨ 치유하고 곡식을 영글게 해요. 사람들의 충성심이 올라가요.' },
  { id: 'sheep', ico: '🐑', name: '양', cost: 8, desc: '🐑 양 두 마리를 내려보내요. 마을의 고기가 되어요.' },
  { id: 'human', ico: '🧑', name: '소집', cost: 30, desc: '🧑 영주의 명이다! 백성 한 명을 불러 모아요.' },
  { id: 'bolt', ico: '⚡', name: '번개', cost: 12, sep: true, desc: '⚡ 본때를 보여줘요. 겁먹어도 충성은 충성이에요. 마른 땅엔 불이 붙어요.' },
  { id: 'wolf', ico: '🐺', name: '늑대', cost: 15, desc: '🐺 시련을 내려요. 사람들이 뭉치면 이겨낼지도.' },
  { id: 'meteor', ico: '☄️', name: '운석', cost: 60, desc: '☄️ …정말요?' },
];
const TOOL = Object.fromEntries(TOOLS.map(t => [t.id, t]));

const DISC = [
  ['baby', '첫 울음', '첫 아기가 태어났다'],
  ['shrine', '영주님 깃발', '사람들이 영주님 깃발을 세웠다'],
  ['well', '마을 우물', '사람들이 우물을 팠다'],
  ['storage', '든든한 창고', '사람들이 창고를 지었다'],
  ['floor2', '2층집', '집들이 2층으로 올라갔다'],
  ['pop20', '북적북적', '인구 20명을 넘겼다'],
  ['fireman', '소방관', '비로 산불을 잠재웠다'],
  ['wolfslain', '늑대 사냥꾼', '사람들이 힘을 합쳐 늑대를 물리쳤다'],
  ['offtable', '중력의 발견', '탁자 밖으로 떨어뜨렸다'],
  ['coffee', '모닝커피', '커피잔에 빠뜨렸다'],
  ['lake', '운석 호수', '운석 구덩이에 비를 채워 호수를 만들었다'],
  ['survivor', '피뢰침', '번개를 맞고도 살아남은 사람이 나왔다'],
  ['cannon', '인간 대포', '아주 세게 던졌는데 살아남았다'],
  ['idle', '영주는 어디에', '한참 동안 아무것도 하지 않았다'],
  ['memo', '영주의 메모', '탁자 위 메모를 읽었다'],
];
let found = {};
try { found = JSON.parse(localStorage.getItem('tv_disc_v1') || '{}') || {}; } catch (e) { found = {}; }

const L = {
  thanks: ['감사합니다 영주님!', '영주님 만세!', '역시 영주님!', '성은이 망극하옵니다~', '영주님 최고!', '열심히 짓겠습니다!'],
  denied: ['아… 알겠습니다', '다음엔 허락해 주세요…', '영주님 뜻이라면…', '끙…'],
  cheer: ['만세!', '영주님 만세!', '와아아!', '드디어!', '우리가 해냈어!', '야호!', '잘 지었다!'],
  held: ['으아아!', '내려주세요!', '높아요!!', '영주님?!', '나 날고 있어!', '엄마아!', '살려줘!'],
  sheepHeld: ['메에에!', '메에?!', '음메에에'],
  landOk: ['휴…', '다시는 안 해', '재밌…었다?', '어지러워', '살았다'],
  landHard: ['아이고…', '허리야…', '별이 보여', '으윽'],
  day: ['오늘 날씨 좋네', '장작이 모자라', '영주님이 보고 계실까', '저 커다란 컵은 뭘까', '탁자 끝엔 뭐가 있을까', '배부르다', '세금 낼 날이 다가온다', '오늘도 평화롭다', '저 나무 좋다', '흥얼흥얼~'],
  fear: ['영주님 화나게 하지 말자', '조용히 일하자…', '방금 하늘 봤어?', '무릎이 저절로 꿇어져', '세금 꼬박꼬박 내자…'],
  love: ['영주님 감사합니다', '영주님 만세!', '영주님이 지켜주셔', '우리 영주님 최고'],
  kid: ['술래잡기 하자!', '까르르', '영주님 손은 왜 이렇게 커?', '나도 집 지을래', '헤헤'],
  rain: ['비다!', '농사 잘 되겠다', '시원하다~', '우산 없는데'],
  fire: ['불이야!!', '뜨거워!', '도망쳐!'],
  poke: ['?', '누구세요?', '하늘에서 뭔가…', '!', '방금 뭐였지?'],
  hungry: ['배고파…', '꼬르륵', '먹을 것 좀…'],
};
const TASKNAME = { chop: '나무하는 중', forage: '열매 따는 중', harvest: '수확하는 중', hunt: '사냥하는 중', build: '짓는 중', water: '물 긷는 중', pray: '경례하는 중',
  wander: '산책 중', play: '노는 중', flee: '도망치는 중', fight: '늑대와 싸우는 중', home: '집에 가는 중', sleep: '자는 중', back: '돌아가는 중' };

/* ───────── 오디오 ───────── */
const AU = { ctx: null, on: localStorage.getItem('tv_snd') !== '0' };
function auInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  const a = AU.ctx = new C();
  AU.master = a.createGain(); AU.master.gain.value = AU.on ? .55 : 0; AU.master.connect(a.destination);
  const len = a.sampleRate * 2, b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = R() * 2 - 1;
  AU.noise = b;
  AU.rain = noiseLoop('bandpass', 2200, .4);
  AU.fire = noiseLoop('lowpass', 420, 1);
}
function noiseLoop(type, f, q) {
  const a = AU.ctx, s = a.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const fl = a.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = a.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(AU.master); s.start(); return g;
}
function tone(f, d, type = 'sine', v = .15, f2 = 0, delay = 0) {
  if (!AU.ctx || !AU.on) return;
  const a = AU.ctx, t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(AU.master); o.start(t); o.stop(t + d + .05);
}
function nz(d, f, v, type = 'lowpass', f2 = 0, delay = 0) {
  if (!AU.ctx || !AU.on) return;
  const a = AU.ctx, t = a.currentTime + delay, s = a.createBufferSource(); s.buffer = AU.noise;
  const fl = a.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
  const g = a.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(fl).connect(g).connect(AU.master); s.start(t, R() * 1.5); s.stop(t + d + .05);
}
const SFX = {
  grab() { tone(480, .12, 'triangle', .12, 900); },
  throw() { nz(.35, 700, .22, 'bandpass', 2600); },
  thud() { tone(130, .16, 'sine', .3, 55); nz(.12, 500, .15); },
  scream() { tone(720, .45, 'square', .035, 380); },
  pop() { tone(680, .08, 'sine', .14, 1250); },
  chime() { tone(880, .5, 'triangle', .1); tone(1320, .6, 'triangle', .08, 0, .09); tone(1760, .8, 'triangle', .06, 0, .18); },
  thunder() { nz(.22, 3500, .5, 'highpass'); nz(2.4, 260, .9, 'lowpass', 50, .06); },
  boom() { nz(2.8, 320, 1, 'lowpass', 35); tone(70, 1.4, 'sine', .55, 28); },
  whistle() { tone(1400, 1.2, 'sine', .05, 300); },
  splash() { nz(.4, 1600, .3, 'bandpass', 500); },
  baa() { tone(380, .18, 'sawtooth', .04, 330); tone(360, .3, 'sawtooth', .035, 300, .17); },
  howl() { tone(300, 1.5, 'sine', .11, 640); tone(305, 1.5, 'triangle', .04, 650); },
  chop() { nz(.05, 2400, .1, 'bandpass'); },
  tick() { tone(1150, .03, 'square', .025); },
  sad() { tone(440, .5, 'triangle', .07, 220); },
  fall() { tone(900, 1.3, 'sine', .06, 110); },
  bless() { [660, 880, 1100, 1320].forEach((f, i) => tone(f, .9, 'sine', .07, 0, i * .07)); },
  clay() { nz(.6, 300, .2, 'lowpass', 1200); tone(520, .3, 'sine', .08, 780, .5); },
  bird() { const f = rand(2300, 3400); tone(f, .09, 'sine', .025, f * 1.3); tone(f * 1.1, .08, 'sine', .02, f * .9, .12); },
  cricket() { for (let i = 0; i < 3; i++) tone(4200, .03, 'square', .006, 0, i * .06); },
  crackle() { nz(.03, 3000, .06, 'highpass'); },
};
