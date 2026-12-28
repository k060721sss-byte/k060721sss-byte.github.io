// 출근길 인도 시험판: 발 사이로 지나가기, 부딪히기, 엿듣기, 노선도 찾기
import * as T from '../../vendor/lib.js';
import { G, $, clamp, clearTweens, damp, lerp, pick, rnd, smooth, tickTweens, tickWaits, tween, wait, wrap } from '../core.js';
import { Render, TIERS, isTouch } from '../render.js';
import { U } from '../shade.js';
import { Robot } from '../robot.js';
import { glb } from '../house.js';
import * as UI from '../ui.js';
import * as AU from '../audio.js';
import { Street, END } from './world.js';
import { Crowd, SAY, SEE } from './crowd.js';
const PI = Math.PI, V3 = (...a) => new T.Vector3(...a), { sfx } = AU;

let R; try { R = new Render($('#c')); } catch (e) { document.body.classList.add('nogl'); throw e; }
const rob = new Robot(), W = new Street(); let crowd, ready = false; if (AU.A.muted) document.body.classList.add('muted');
const qs = new URLSearchParams(location.search); let dens = +qs.get('n') || 24; 

// ───── 카메라: 뒤에서 따라가되, 화면 위 끝이 지평선 바로 위에서 멈춘다. 그래서 가까운 사람은 허리까지만 보인다
const cam = { c: new T.PerspectiveCamera(56, 1, .03, 60), yaw: 0, off: 0, shake: 0, p: V3(), h: .62, d: .98, k: 0, up: 0,
  size() { this.c.aspect = innerWidth / innerHeight; this.port = this.c.aspect < .8; this.c.updateProjectionMatrix(); },
  update(dt, r, cut) {
    const mv = r.real || 0; if (mv > .12 && !this.drag) { const q = wrap(r.h - this.yaw); this.yaw += clamp(q * (1 - Math.exp(-dt * 1.25 * clamp(mv / .7, 0, 1.3))), -1.5 * dt, 1.5 * dt) * smooth(2.9, 1.9, Math.abs(q)); this.off = damp(this.off, 0, 1.1, dt); }
    const roof = Math.abs(r.x - W.cartP.x) < .5 && Math.abs(r.z - W.cartP.z) < .9 ? 1 : 0; this.k = damp(this.k, roof, 5, dt); const y = this.yaw + this.off, D = lerp(this.port ? 1.22 : 1.0, .62, this.k), H = lerp(this.port ? .80 : .64, .20, this.k), P = V3(r.x - Math.sin(y) * D, r.y + H, r.z - Math.cos(y) * D); P.x = clamp(P.x, -2.45, 2.3); P.z = Math.max(P.z, -1.3);   /* 벽 속으로 들어가지 않게 */
    if (this.box) { const b = W.lb.position; P.set(b.x - .62, 1.02, b.z - .72); } if (cut) this.p.copy(P); else this.p.lerp(P, 1 - Math.exp(-dt * (this.box ? 4 : 12)));
    const f = (this.port ? 66 : 56) + clamp(r.sp - .9, 0, 1.2) * 7; this.fov = cut ? f : damp(this.fov || f, f, 6, dt); const half = this.fov * PI / 360, c = this.c; c.fov = this.fov; c.updateProjectionMatrix(); c.position.copy(this.p); const pit = lerp(half - .034, .10, this.k);
    if (this.box) { c.lookAt(V3(W.lb.position.x, .08, W.lb.position.z)); } else c.rotation.set(-pit, y + PI, 0, 'YXZ');
    this.shake = damp(this.shake, 0, 6, dt); if (this.shake > .0005) { c.position.x += rnd(-1, 1) * this.shake; c.position.y += rnd(-1, 1) * this.shake; } c.updateMatrixWorld(); this.fd = Math.hypot(P.x - r.x, P.y, P.z - r.z); SEE.cam.value.copy(c.position); SEE.rob.value.set(r.x, .06, r.z); SEE.rob.value.y = .06;
  } };

// ───── 이야기와 규칙
const S = { st: 'title', run: 0 };
const A = { hits: 0, at: -99, bumps: 0, box: 0, step: 0, got: 0, t0: 0, used: { clear: [], stop: [] }, cool: { clear: 0, stop: 0 } };
const line = UI.line, ok = id => id === S.run;
function reset() {
  S.run++; clearTweens(); UI.clearLines(); UI.goal(''); UI.mark(null); UI.rec(''); UI.big(''); Object.assign(A, { hits: 0, at: -99, bumps: 0, box: 0, step: 0, got: 0, cp: 0, t: 0, lis: 0, heard: 0, scan: 0, minF: 999, fn: 0, ft: 0, used: { clear: [], stop: [] }, cool: { clear: 0, stop: 0 }, f: {} });
  G.mem.clear(); G.batMax = 10800; G.battery = 10774; G.running = false; G.control = false; W.trail.clear(); for (const i of W.items) { i.got = 0; i.g.visible = true; i.g.scale.setScalar(1); i.g.position.set(i.x, 0, i.z); } W.lb.visible = false; W.lb.rotation.set(0, 0, 0); cam.box = 0; W.limit = null; hits(0);
  rob.place(0, .45, 0); rob.mood = 'neutral'; rob.root.visible = true; rob.lampK = 0; rob.act = rob.up1 = rob.spin2 = 0; rob.boostT = 0; rob.poop = 0; G.path.length = 0; crowd.p.length = 0; crowd.want = dens; crowd.inv = 0; crowd.off = false; for (let i = 0; i < dens; i++) crowd.spawn(3.2, true);
  // 붕어빵 사장과 손님은 제자리에 있다
  for (const [k, x, z, h] of [['office', 2.36, 22.7, -PI / 2], ['coat', .96, 22.3, PI / 2]]) { const p = crowd.make(k, 1, x, z); p.fix = 1; p.fh = p.h = h; p.v = p.v0 = 0; p.bag = 0; p.f.forEach((f, i) => { f.yaw = h; f.x = f.tx = x + Math.cos(h) * (i ? -1 : 1) * .085; f.z = f.tz = z - Math.sin(h) * (i ? -1 : 1) * .085; }); p.ph = .45; }
}
const hits = n => { const h = $('#hits'); h.classList.toggle('on', n > 0); [...h.children].forEach((e, i) => e.classList.toggle('on', i < n)); };
function title() { S.st = 'title'; reset(); UI.mode('title'); UI.cls('hud', 0); rob.place(.25, 3.4, .35); cam.yaw = -.12; cam.off = 0; cam.update(0, rob, true); document.body.classList.add('lit'); AU.music('title', .7); }
async function start() {
  if (!ready) return; AU.unlock(); document.activeElement && document.activeElement.blur(); sfx('ui_ok'); document.body.classList.remove('lit'); await new Promise(r => setTimeout(r, 420)); reset(); const id = S.run; S.st = 'play'; UI.mode('play'); cam.yaw = 0; cam.off = 0; cam.update(0, rob, true); G.running = true; ambience(1); AU.music('snow', .5, 1.4); sfx('door_creak', .5); document.body.classList.add('lit'); UI.cls('hud', 1);
  line('in', '월요일 아침 8시. 문이 열리자 발이 쏟아졌다.', { d: 3 }); await wait(1); if (!ok(id)) return; G.control = true; if (isTouch) { $('#pad').classList.add('hint', 'on'); $('#pad').style.left = '92px'; $('#pad').style.top = innerHeight - 130 + 'px'; } UI.goal('발을 피해 앞으로 간다', '사원증에 적힌 회사로 가는 길 찾기'); await wait(3.4); if (!ok(id)) return; line('in', '얼굴은 안 보인다. 신발만 보면 다음 걸음을 알 수 있다.', { d: 3.4 });
}
function onHit(p, how, cs) {
  if (S.st !== 'play') return; A.bumps++; if (p.dir > 0) A.f.back = (A.f.back || 0) + 1; A.hits = G.t - A.at > 8 ? 1 : A.hits + 1; A.at = G.t; hits(A.hits); const y = SAY[p.kind] || SAY.office; cam.shake = how === 'kick' ? .022 : .012; sfx(how === 'kick' ? 'bump_hard' : 'bump_soft', .9, rnd(.94, 1.06)); navigator.vibrate && isTouch && navigator.vibrate(how === 'kick' ? 45 : 20); rob.mood = how === 'kick' ? 'dizzy' : 'scared'; if (how === 'kick') { const id0 = S.run; G.control = false; rob.sp *= .2; tween(.75, k => { rob.spin2 = k * 2 * PI * (p.x < rob.x ? 1 : -1); }, t => 1 - (1 - t) ** 3); wait(.28).then(() => { if (ok(id0) && S.st === 'play') G.control = true; }); }
  let t = pick(y.kick); if (t === A.last) t = pick(y.kick); A.last = t; line('say', t, { who: y.who, d: 2, snd: y.snd[0] }); const id = S.run, n = A.hits; if (n >= 3) return void lost(p); wait(.9).then(() => { if (!ok(id) || S.st !== 'play') return; rob.mood = 'neutral'; if (A.bumps % 2 || A.bumps < 3) line('bot', cs ? '바퀴를 확인해 주세요.' : '장애물이 감지되었습니다.', { d: 1.8, stack: 1 }); }); if (A.bumps === 2 && !A.f.tip) { A.f.tip = 1; wait(3.2).then(() => ok(id) && S.st === 'play' && UI.goal('안내 음성으로 길을 낸다', isTouch ? '비키게 · 멈추게 단추' : 'E 비키게 · Q 멈추게')); }
}
// 세 번 연달아 부딪히면 누가 집어서 분실물 상자에 넣는다
async function lost() {
  const id = S.run; S.st = 'lost'; A.box++; G.control = false; crowd.off = true; rob.act = 0; UI.mark(null); await wait(.9); if (!ok(id)) return; line('say', pick(['누가 이걸 여기 놔뒀어.', '이거 누가 잃어버린 거 아니야?']), { who: '지나가던 사람', d: 2.4, snd: 'mumble_dad' }); await wait(.7); if (!ok(id)) return; rob.mood = 'scared'; sfx('suction', .4, 1.3); tween(1.1, k => { if (ok(id)) { rob.up1 = k * .5; } }); await wait(.8); if (!ok(id)) return; document.body.classList.remove('lit'); await wait(.6); if (!ok(id)) return;
  const z = [7.4, 13.2, 17.7, 25.6, 31.7, 37.4, 42.5].reduce((a, b) => Math.abs(b - rob.z) < Math.abs(a - rob.z) ? b : a), b = W.lb; b.position.set(1.93, 0, z); b.rotation.set(0, 0, 0); b.visible = true; W.boxC = { x0: 1.5, x1: 2.4, z0: z - .42, z1: z + .42, y0: 0, y1: .4, wall: 0, tag: 'box', off: false }; rob.up1 = rob.spin2 = 0; rob.place(1.93 - .06, z, -PI / 2); cam.yaw = -.5; cam.box = 1; cam.update(0, rob, true); rob.mood = 'neutral'; hits(0); A.hits = 0; A.push = 0; let hitT = 0; S.st = 'box'; const L = W.lbW / 2 - .19;
  W.limit = r => { const dx = r.x - b.position.x, dz = r.z - b.position.z; let nx = 0, nz = 0; if (Math.abs(dx) > L) { nx = -Math.sign(dx); r.x = b.position.x - nx * L; } if (Math.abs(dz) > L) { nz = -Math.sign(dz); r.z = b.position.z - nz * L; } return nx || nz ? { nx, nz: nx ? 0 : nz, tag: 'box' } : null; };
  document.body.classList.add('lit'); await wait(.5); if (!ok(id)) return; line('in', ['분실물 상자. 우산 하나, 장갑 한 짝, 그리고 나.', '또 왔다. 장갑은 아직 주인을 못 만났다.', '세 번째다. 이제 여기도 지도에 있다.'][Math.min(2, A.box - 1)], { d: 3 }); UI.goal('돌진해서 상자를 넘어뜨린다', isTouch ? '돌진 단추 세 번' : '스페이스바 세 번'); $('#bBoost').classList.add('hint'); G.control = true;
}
async function boxHit() {
  const id = S.run; A.push++; const b = W.lb; sfx('box_fall', .5 + A.push * .15, 1.2 - A.push * .1); cam.shake = .012 * A.push; if (A.push < 3) { const a = A.push * .09; await tween(.12, k => b.rotation.z = a * k); await tween(.3, k => b.rotation.z = a * (1 - k)); return; }
  S.st = 'tip'; G.control = false; $('#bBoost').classList.remove('hint'); W.limit = null; const r0 = b.position.x; UI.goal(''); rob.boostT = 0; rob.place(rob.x, rob.z, -PI / 2); const x0 = rob.x; await tween(.5, k => { if (!ok(id)) return; b.rotation.z = k * PI / 2; b.position.x = r0 - .02 + k * .05; b.position.y = Math.sin(k * PI / 2) * .37; rob.place(lerp(x0, r0 - .62, k), rob.z, -PI / 2); rob.up1 = Math.sin(k * PI) * .06; }, k => k * k); if (!ok(id)) return; sfx('bump_hard', .7, .8); rob.up1 = 0; cam.box = 0; b.visible = true; cam.yaw = 0; rob.mood = 'happy'; line('bot', '청소할 곳을 찾았습니다.', { d: 2 }); crowd.off = false; crowd.inv = 4; crowd.hear('clear', rob, 1.3); crowd.want = Math.max(10, Math.round(dens * (1 - .18 * Math.min(3, A.box)))); S.st = 'play';   /* 나온 자리에서 또 차이지 않게 잠깐 봐준다 */  G.control = true; A.at = -99; goals(1);
}
function voice(k) {
  if (S.st !== 'play' || !G.control || A.cool[k] > 0) return; const u = A.used[k] = A.used[k].filter(t => G.t - t < 16), pow = [1, .8, .55, .35][Math.min(3, u.length)]; u.push(G.t); A.cool[k] = 3.2; const n = crowd.hear(k, rob, pow); line('bot', k === 'clear' ? '청소를 시작합니다.' : '낙하 위험이 감지되었습니다.', { d: 1.9 }); sfx(k === 'clear' ? 'jingle_start' : 'jingle_error', .45); W.ring.visible = true; W.ring.position.set(rob.x, .02, rob.z); W.ring.material.color.setRGB(...(k === 'clear' ? [.4, 1.8, 2.2] : [2.4, 1.0, .3])); const R1 = (k === 'stop' ? 3.4 : 2.9) * pow; tween(.7, q => { W.ring.scale.setScalar(.2 + R1 * q); W.ring.material.opacity = (1 - q) * .9; if (q >= 1) W.ring.visible = false; }); A.f[k] = (A.f[k] || 0) + n; const id = S.run;
  if (pow < .6 && !A.f.dull) { A.f.dull = 1; wait(1.2).then(() => ok(id) && line('in', '같은 말만 하면 아무도 안 듣는다.', { d: 2.4 })); } else if (n && !A.f['ok' + k]) { A.f['ok' + k] = 1; wait(1.3).then(() => ok(id) && S.st === 'play' && line('in', k === 'clear' ? '비켜 준다. 6년 동안 엄마에게 쓰던 방법이다.' : '다들 발밑을 본다. 나만 빼고.', { d: 2.6 })); }
}
function goals(force) { const z = rob.z; if (!A.heard && z < 25) { UI.goal('앞으로 간다', '붕어빵 수레에서 사람들이 이야기한다'); UI.mark([W.cartP.x, .3, W.cartP.z], '수레 밑'); } else { UI.goal('역 앞 노선도를 찾는다'); UI.mark(W.mapP.toArray(), '노선도'); } }
function story(dt) {
  if (S.st !== 'play') return; const f = A.f, z = rob.z, id = S.run; A.t += dt; if (!f.g1 && z > 5) { f.g1 = 1; goals(); }
  if (!f.sw && z > 14.6 && rob.x > .4) { f.sw = 1; line('in', '신형이다. 똑같이 생겨서 똑같이 돈다. 누구도 등에 얼굴이 없다.', { d: 4 }); }
  if (!f.kid && z > 28) { f.kid = 1; const k = crowd.make('kid', -1, .1, z + 9); k.lane = clamp(rob.x, -1, 1); k.keep = 1; const m = crowd.make('coat', -1, .75, z + 9.4); m.v0 = .85; m.lane = 1; m.bag = 0; f.mom = m; }
  if (f.lb === undefined && W.lb.visible && Math.abs(W.lb.position.z - z) > 9) W.lb.visible = false;
  // 엿듣기: 수레 밑이나 바로 곁에 머문다
  const C = W.cartP, near = !A.heard && Math.abs(rob.x - C.x) < .85 && Math.abs(rob.z - C.z) < 1.1; A.lis = clamp(A.lis + (near ? dt / 3.4 : -dt / 2)); $('#listen').classList.toggle('on', near); if (near || A.lis > 0) $('#lisC').style.strokeDasharray = A.lis * 100 + ' 100'; $('#listen').lastElementChild.textContent = '엿듣는 중';
  if (near && !f.l0) { f.l0 = 1; line('say', '아저씨, 세 개만 주세요.', { who: '손님', d: 2, snd: 'mumble_mom' }); }
  if (A.lis >= 1 && !A.heard) { A.heard = 1; $('#listen').classList.remove('on'); (async () => { line('say', '넥타이 맨 양반, 오늘도 ▒▒에 있나.', { who: '붕어빵 사장', d: 3.4, snd: 'mumble_dad' }); sfx('memory_in', .5); UI.rec('단서: 넥타이 맨 양반'); await wait(3.5); if (!ok(id)) return; line('in', '넥타이는 회사에서 맨다. 그러니 ▒▒은 회사다.', { d: 3.2 }); await wait(2.6); if (!ok(id)) return; UI.rec(''); goals(); })(); }
  if (!A.heard && !f.miss && z > 26) { f.miss = 1; goals(); }
  for (const i of W.items) if (!i.got && Math.hypot(rob.x + Math.sin(rob.h) * .08 - i.x, rob.z + Math.cos(rob.h) * .08 - i.z) < .17) { i.got = 1; A.got++; G.mem.add(i.n); sfx('gulp', .8); rob.mood = 'happy'; const g = i.g; tween(.22, k => { g.scale.setScalar(1 - k * .95); g.position.set(lerp(i.x, rob.x, k), 0, lerp(i.z, rob.z, k)); if (k >= 1) g.visible = false; }); line('in', i.say, { d: 3.4 }); UI.rec('먼지통 ' + A.got + '/5  ' + i.n); wait(3).then(() => { if (ok(id)) { UI.rec(''); rob.mood = 'neutral'; } }); }
  // 노선도: 앞에 잠깐 서면 훑는다
  const M = W.mapP, nm = Math.hypot(rob.x - M.x, rob.z - (M.z - .5)) < .95; if (nm && !A.scan) { A.scan = 1; finish(); }
  if (G.t - A.at > 8 && A.hits) { A.hits = 0; hits(0); }
}
async function finish() {
  const id = S.run; S.st = 'end'; G.control = false; crowd.off = true; UI.mark(null); UI.goal(''); rob.auto = { x: W.mapP.x + .1, z: W.mapP.z - .75, v: .5 }; await wait(.7); if (!ok(id)) return; W.ring.visible = true; W.ring.material.color.setRGB(.4, 1.8, 2.2); W.ring.position.set(rob.x, .02, rob.z); sfx('memory_in', .7); tween(1.1, q => { W.ring.scale.setScalar(.2 + 2.2 * q); W.ring.material.opacity = 1 - q; if (q >= 1) W.ring.visible = false; }); tween(1.2, q => { W.mapM.emissiveIntensity = .55 + Math.sin(q * PI) * 1.4; }); line('in', '사원증의 회사 이름이 여기 있다. 파란 줄, 세 정거장.', { d: 3.2 }); await wait(3.3); if (!ok(id)) return; line('in', '아빠는 매일 이 줄을 따라 출근한다.', { d: 2.8 }); rob.mood = 'determined'; await wait(3); if (!ok(id)) return; line('bot', '새 지도를 만듭니다.', { d: 2 }); sfx('jingle_done', .6); await wait(2); if (!ok(id)) return;
  UI.cls('hud', 0); UI.clearLines(); document.body.classList.remove('lit'); await wait(.5); if (!ok(id)) return; UI.mode('card'); S.st = 'card'; ambience(0); AU.stop('motor', .2); AU.stop('suction', .2); const d = $('#cS'); d.textContent = ''; const row = (a, b) => { const t = document.createElement('dt'), e = document.createElement('dd'); t.textContent = a; e.textContent = b; d.append(t, e); }; row('걸린 시간', UI.fmt(A.t)); row('부딪힘', A.bumps + '번'); row('분실물 상자', A.box + '번'); row('비켜 준 사람', (A.f.clear || 0) + '명'); row('멈춘 사람', (A.f.stop || 0) + '명'); row('먼지통', A.got + '/5'); row('엿듣기', A.heard ? '들음' : '지나침'); row('화면', `평균 ${Math.round(A.fn / Math.max(.1, A.ft))}fps, 최저 ${A.minF > 900 ? '-' : Math.round(A.minF)}fps, 화질 ${QN[R.tier.name]}`); $('#cD').textContent = A.bumps ? A.box ? '사람들은 끝까지 나를 못 봤다. 상자는 나를 봤다.' : '몇 번 차였지만, 아무도 나를 멈추지 못했다.' : '한 번도 안 부딪혔다. 아무도 내가 지나간 걸 모른다.'; sfx('stamp', .7); $('#cMain').focus({ preventScroll: true });
}

// ───── 거리 소리: 파일 없이 만든 낮은 웅성임
let amb; function ambience(v) { const c = AU.A.ctx; if (!c) return; if (!amb) { const n = c.sampleRate * 4, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.2 * (.75 + .25 * Math.sin(i / n * PI * 4)); } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / c.sampleRate; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; amb = c.createGain(); amb.gain.value = 0; s.connect(f); f.connect(amb); amb.connect(AU.A.sfx); s.start(); } amb.gain.setTargetAtTime(v * .55, c.currentTime, .6); }

// ───── 불러오기
const QN = { low: '낮음', mid: '중간', high: '높음' };
async function boot() {
  R.size(); cam.size(); const [, props] = await Promise.all([rob.load(), glb('props'), document.fonts ? Promise.race([document.fonts.load('40px Jua', '노선도'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}) : 0]);
  R.tier.shadow && (R.r.shadowMap.enabled = true); rob.setTier({ shadow: 0 }); props.scene.updateMatrixWorld(true); W.build(R, props.scene, rob); W.scene.add(rob.root); rob.root.traverse(o => { if (o.isMesh && o !== rob.shadow) o.castShadow = true; }); rob.lamp.visible = false; crowd = new Crowd(W.scene, props.scene, 40); crowd.x0 = -1.62; crowd.x1 = 1.85; crowd.z1 = END + 8; crowd.onHit = onHit; crowd.onKid = () => { line('say', '엄마, 청소기 출근해.', { who: '아이', d: 2.4, snd: 'mumble_kid' }); const id = S.run; wait(2.2).then(() => ok(id) && S.st === 'play' && line('say', '그래, 빨리 와.', { who: '엄마인 듯한 신발', d: 2.2, snd: 'mumble_mom' })); };
  crowd.onStep = (p, f) => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw), q = p.kind === 'kid' ? .62 : 1, pt = (a, b, w) => W.trail.stamp(f.x + s * a * q, f.z + c * a * q, f.x + s * b * q, f.z + c * b * q, 0, .7, w * q); if (Math.abs(f.z - rob.z) < 9) { pt(.015, .085, .043); pt(-.095, -.08, .034); } const d = Math.hypot(f.x - rob.x, f.z - rob.z); if (d < 2.6 && S.st !== 'title') sfx('snow_step', .34 * (1 - d / 2.6) + .03, p.shoe === 'loafer' ? rnd(1.15, 1.35) : rnd(.85, 1.05)); };
  rob.onHit = (h, b) => { if (S.st === 'box') { if (b && G.t - (A.bt || 0) > .3) { A.bt = G.t; boxHit(); } else sfx('bump_soft', .5); return; } sfx(h.tag === 'snow' ? 'snow_step' : 'bump_soft', clamp(h.v * .5, .15, .7)); cam.shake = Math.min(.008, h.v * .005); if (h.tag === 'snow' && !A.f.snow) { A.f.snow = 1; line('in', '치워 둔 눈이다. 넘어가면 찻길이다. 넘지 않는다.', { d: 2.8 }); } }; rob.onBoost = () => sfx('boost', .7);
  R.onTier = t => { W.sun.castShadow = !!t.shadow; }; title(); await W.env(cam.c); crowd.draw(); await R.compile(W.scene, cam.c, W.scene); if (!R.fixed) R.bench(draw); else draw(); ready = true; const b = $('#start'); b.disabled = false; b.textContent = '걸어 보기'; if (!/debug=hold/.test(location.search)) requestAnimationFrame(loop);
  AU.grab(['title', 'snow', 'ui', 'ui_ok', 'motor', 'suction', 'bump_soft', 'bump_hard', 'boost', 'voice_blip', 'mumble_dad', 'mumble_mom', 'mumble_kid', 'snow_step', 'gulp', 'memory_in', 'jingle_start', 'jingle_done', 'jingle_error', 'box_fall', 'door_creak', 'stamp']);
}
let last = 0, slow = 0;
function step(dt) {
  G.t += dt; tickWaits(); tickTweens(dt); for (const k of ['clear', 'stop']) { A.cool[k] -= dt; const b = $(k === 'clear' ? '#bClear' : '#bStop2'), w = A.cool[k] > 0; if (b.w !== w) { b.w = w; b.classList.toggle('wait', w); } }
  rob.update(dt, { solids: W.solids, circles: W.circles, limit: W.limit, floorY: W.floorY, trail: S.st === 'box' || S.st === 'tip' ? null : W.trail }, cam); rob.root.position.y += rob.up1 || 0; rob.root.rotation.y += rob.spin2 || 0; rob.shadow.visible = !rob.up1; if (W.sun.castShadow) rob.shadow.material.opacity = .5;
  crowd.update(dt, rob, W); story(dt); cam.update(dt, rob); W.update(dt, rob, cam); UI.update(cam.c); const v = S.st === 'play' || S.st === 'box' ? clamp(rob.sp / .84, 0, 1.6) : 0; AU.loop('motor', v > .02 ? .16 + v * .16 : 0, .8 + v * .35); AU.loop('suction', S.st === 'play' ? .10 + v * .05 : 0);
}
function draw() { crowd.draw(); R.u.focus.value = cam.fd || 1; R.u.dof.value = .30; R.u.vig.value = .34; R.u.bloom.value = .42; R.u.warm.value = .35; R.u.toneMappingExposure.value = 1.0; R.u.fade.value = 0; R.frame(W.scene, cam.c); }
const F = { n: 0, t: 0, w: 0 };
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000, dt = Math.min(.05, raw || .016); last = t; if (document.hidden || S.st === 'card') return; step(dt); draw();
  if (raw > 0 && raw < .5) { F.n++; F.t += raw; if (F.t > .5) { const f = F.n / F.t; F.n = F.t = 0; $('#fps').textContent = `시험판  ${Math.round(f)}fps  화질 ${QN[R.tier.name]}  사람 ${crowd.p.length}`; if (S.st === 'play' && A.t > 1.5) { A.fn += f * .5; A.ft += .5; A.minF = Math.min(A.minF, f); } slow = f < 36 ? slow + 1 : 0; if (slow > 5 && !R.fixed && R.tier !== TIERS[0]) { slow = 0; R.setTier(TIERS.indexOf(R.tier) - 1); } } }
}

// ───── 조작
const I = G.input, keys = {}, KM = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' }, kin = () => { I.x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); I.y = (keys.u ? 1 : 0) - (keys.d ? 1 : 0); const l = Math.hypot(I.x, I.y); if (l > 1) { I.x /= l; I.y /= l; } };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; AU.unlock(); const k = KM[e.code]; if (G.mode === 'play') { if (k) { keys[k] = 1; kin(); e.preventDefault(); return; } if (e.repeat) return; if (e.code === 'Space') { I.boost = true; e.preventDefault(); } else if (e.code === 'KeyE') voice('clear'); else if (e.code === 'KeyQ') voice('stop'); else if (e.code === 'Escape') title(); } if (e.code === 'KeyM') mute(); });
addEventListener('keyup', e => { const k = KM[e.code]; if (k) { keys[k] = 0; kin(); } }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; kin(); });
const cvs = $('#c'), pad = $('#pad'), knob = pad.firstElementChild; let jid = null, jx = 0, jy = 0, oid = null, ox = 0;
cvs.addEventListener('pointerdown', e => { AU.unlock(); if (G.mode !== 'play') return; if (e.pointerType !== 'mouse' && jid === null && e.clientX < innerWidth * .62) { jid = e.pointerId; jx = e.clientX; jy = e.clientY; pad.style.left = jx + 'px'; pad.style.top = jy + 'px'; pad.classList.add('on'); pad.classList.remove('hint'); knob.style.transform = ''; } else if (oid === null) { oid = e.pointerId; ox = e.clientX; cam.drag = true; } try { cvs.setPointerCapture(e.pointerId); } catch (x) {} });
cvs.addEventListener('pointermove', e => { if (e.pointerId === jid) { let dx = e.clientX - jx, dy = e.clientY - jy; const l = Math.hypot(dx, dy), M = 52; if (l > M) { jx += dx * (1 - M / l) * .5; jy += dy * (1 - M / l) * .5; dx *= M / l; dy *= M / l; pad.style.left = jx + 'px'; pad.style.top = jy + 'px'; } knob.style.transform = `translate(${dx}px, ${dy}px)`; I.x = dx / M; I.y = -dy / M; } else if (e.pointerId === oid) { cam.off = wrap(cam.off - (e.clientX - ox) * .0052); ox = e.clientX; } });
const up = e => { if (e.pointerId === jid) { jid = null; I.x = I.y = 0; pad.classList.remove('on'); } if (e.pointerId === oid) { oid = null; cam.drag = false; } }; cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up); document.addEventListener('contextmenu', e => e.preventDefault());
const btn = (s, f) => { const b = $(s); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.unlock(); b.classList.add('dn'); f(); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => b.addEventListener(n, () => b.classList.remove('dn'))); b.addEventListener('keydown', e => { if (e.code === 'Enter') f(); }); }; btn('#bBoost', () => I.boost = true); btn('#bClear', () => voice('clear')); btn('#bStop2', () => voice('stop'));
function mute() { AU.mute(!AU.A.muted); document.body.classList.toggle('muted', AU.A.muted); } $('#mute').onclick = () => { AU.unlock(); mute(); };
const den = [...document.querySelectorAll('.dens button')], pickD = n => { dens = n; den.forEach(b => b.setAttribute('aria-checked', +b.dataset.n === n)); }; den.forEach(b => b.onclick = () => { AU.unlock(); sfx('ui'); pickD(+b.dataset.n); if (ready) title(); }); pickD(dens);
$('#start').onclick = start; $('#cMain').onclick = start; $('#cHome').onclick = title; if (isTouch) $('#keys').textContent = '왼쪽을 밀어 움직이고, 오른쪽 단추를 쓴다'; else for (const [a, b] of [['WASD', '움직이기'], ['Space', '돌진'], ['E', '비키게'], ['Q', '멈추게']]) { const e = document.createElement('kbd'); e.textContent = a; $('#keys').append(e, b); }
addEventListener('resize', () => { R.size(); cam.size(); });
if (G.debug) Object.assign(window, { G, W, R, rob, cam, A, S, T, step, draw, voice, title, start, crowd: () => crowd });
boot().catch(e => { console.error(e); document.body.classList.add('nonet'); });
