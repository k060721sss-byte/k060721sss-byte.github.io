window.started = 1; document.body.classList.remove('nonet');
import * as T from '../vendor/lib.js';
import { G, $, clamp, clearTweens, damp, tickWaits, tickTweens, save, track, tween, wait, wrap } from './core.js';
import { Render, TIERS, isTouch } from './render.js';
import { U } from './shade.js';
import { House } from './house.js';
import { Robot, Cam } from './robot.js';
import { Cat, Actor, Memory } from './people.js';
import { glb, url } from './house.js';
import { Yard } from './yard.js';
import { Story, FROM } from './story.js';
import * as UI from './ui.js';
import * as AU from './audio.js';
import * as SH from './share.js';

let R; try { R = new Render($('#c')); } catch (e) { document.body.classList.add('nogl'); throw e; }
if (AU.A.muted) document.body.classList.add('muted');
const house = new House(), rob = new Robot(), cam = new Cam(), yard = new Yard(), mem = new Memory(); let S, cat, ready = false; const mom = null, dad = null, kid = null;
const qs = new URLSearchParams(location.search), shared = SH.decode(qs.get('snow') || '') || SH.decodeMess(qs.get('mess') || ''), torn = !shared && (qs.get('snow') || qs.get('mess')); if (shared && shared.time) G.rival = shared.time; if (shared) G.chain = shared.n || 1;
const sharedCopy = () => shared.n > 1 ? tr('로봇청소기 {n}대가 이어 그린 눈밭.').replace('{n}', shared.n) : shared.mess ? tr('누군가의 로봇청소기가 저지른 참사') : shared.time ? tr('친구네 로봇청소기는 {t} 만에 나갔다.').replace('{t}', UI.fmt(shared.time)) : tr('누군가의 로봇청소기가 눈밭에 남긴 길');

// ───── 글자
function texts() { document.querySelectorAll('[data-t]').forEach(e => { e.dataset.k = e.dataset.k || e.textContent; e.textContent = tr(e.dataset.k); }); $('#langBtn').textContent = LANG === 'en' ? 'KR' : 'EN'; document.title = tr('로봇청소기 탈출') + ' · 5' + (LANG === 'en' ? 'bunman' : '분만'); $('#copy').textContent = shared && !S?.seen ? sharedCopy() : torn && !S?.seen ? tr('그림을 읽지 못했다. 주소가 잘린 것 같다.') : tr(!S?.seen && FROM[qs.get('from')] || '배터리 5분. 현관문이 열렸다.'); const k = $('#keys'); k.textContent = ''; if (isTouch) k.textContent = tr('소리를 켜면 더 좋아요'); else for (const [a, b] of [['WASD', '움직이기'], ['Space', '돌진'], ['E', '안내 음성']]) { const e = document.createElement('kbd'); e.textContent = a; k.append(e, tr(b)); } UI.endList($('#ends')); $('#startT').textContent = tr(ready ? (shared && !S.seen ? '나도 탈출하기' : '탈출하기') : '불러오는 중'); }
$('#langBtn').onclick = () => setLang(LANG === 'en' ? 'ko' : 'en'); document.addEventListener('langchange', texts); texts();
const gate = () => { let f; const p = new Promise(r => f = r); return { p, f }; }, gp = gate();   // gp: 시작을 누르면 열린다. 누르기 전에는 눈밭과 노래를 받지 않는다
let pr = 0; const prog = d => { pr = Math.min(1, pr + d); $('#startB').style.width = pr * 100 + '%'; };

// ───── 불러오기
async function boot() {
  R.size(); cam.size(innerWidth / innerHeight); const opt = async (p, C = Actor) => { try { const g = await glb(p); prog(.05); return new C(g); } catch (e) { console.warn('없이', p); return null; } };
  // 집, 먼지, 고양이만 먼저 받고 나머지는 이야기가 흐르는 동안 받는다
  const [, , c] = await Promise.all([house.load(R, d => prog(d * 1.2)), rob.load().then(() => prog(.08)), Cat.load(house, R.tier.fur).then(c => (prog(.12), c))]); const snd = AU.preload(true);   // 소리는 그림이 다 온 다음. 첫 화면은 소리를 기다리지 않는다
 
  cat = c; rob.setTier(R.tier); cat.init2 = () => { cat.jump = null; cat.face = false; cat.state = 'loaf'; cat.root.rotation.set(0, 0, 0); cat.at(7.15, -3.5, -.95, .045); cat.play('loaf', { fade: 0 }); };
  if (G.debug || shared) gp.f();
  const late = {}; S = new Story({ R, house, rob, cam, cat, mom, dad, kid, yard, mem, late }); S.torn = torn; cam.folk = () => [S.mom, S.dad, S.kid]; cam.scene = () => G.scene === 'yard' ? yard.scene : house.scene; cam.bars = () => { const k = R.u.barK.value = cam.port ? .15 : .085; return R.u.bars.value * k * 2; }; S.onPlay = () => { gp.f(); if (isTouch && !save.pad) { const id = S.run; wait(2.7).then(() => { if (id !== S.run || G.mode !== 'play' || save.pad) return; pad.style.left = '27vw'; pad.style.top = '70vh'; pad.classList.add('hint'); hint = { x: rob.x, z: rob.z, t: G.t }; }); } }; house.noRefl = cat.shells || []; S.capSnow = snowCap(); rob.root.add(S.capSnow); house.scene.add(rob.root, cat.root);
  const body = a => { if (a) { a.bl = new T.Group(); a.root.add(a.bl); a.root.visible = false; } return a; }, go = gate();
  late.people = go.p.then(() => Promise.all([opt('mom'), opt('dad')])).then(([m, d]) => { if (m) m.fuzz(/robe/, { high: 6, mid: 4, low: 0 }[R.tier.name] ?? 4); S.mom = body(m); S.dad = body(d); for (const a of [m, d]) if (a) { a.ground(); house.scene.add(a.root); R.compile(a.root, cam.c, house.scene); } });
  const again = async (f, n = 2) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i >= n - 1) throw e; await new Promise(r => setTimeout(r, 900 * (i + 1))); } }; late.getYard = () => again(() => Promise.all([yard.done || yard.load(R).then(() => yard.done = true), glb('kid').then(g => new Actor(g, false))]))
    .then(async ([, k]) => { S.kid = k; k.ground(); yard.scene.add(k.root); k.root.visible = false; await yard.capture(cam.c); yard.mix(0); late.yardOk = true; R.compile(rob.root, cam.c, yard.scene); R.compile(cat.root, cam.c, yard.scene); });
  late.yard = go.p.then(() => shared ? 0 : Promise.all([late.people, gp.p])).then(late.getYard);
  late.fine = go.p.then(() => again(house.fine)).catch(e => console.warn('빛 지도', e));
  late.rest = go.p.then(() => shared ? late.yard : Promise.all([late.people, gp.p, snd])).then(() => snd).then(() => Promise.all([mem.load().catch(() => {}), AU.preload(false)])); late.yard.catch(e => { console.error(e); });
  house.scene.environment = R.blankEnv(128); U.envK.value = 0; U.trail.value = house.trail.rt.texture; step(.016); await R.compile(house.scene, cam.c); house.capture(new T.Vector3(6.6, .7, -3.2)); U.envK.value = 1; go.f(); if (G.debug) await Promise.all([late.yard, late.rest, late.fine]); else if (shared) await late.yard;
  rob.onHit = (h, b) => S.hit(h, b); rob.onBoost = () => { AU.sfx('boost', .8); if (G.running && G.scene === 'house') { G.battery = Math.max(.1, G.battery - 2); UI.drain(2); } cam.shake = Math.max(cam.shake, .004); $('#bBoost').classList.remove('hint'); }; rob.onLand = v => { AU.sfx('bump_soft', clamp(v * .6)); cam.shake = .012; }; house.onHit = (i, v) => { if (G.mode !== 'play' || (i.hs || 0) > G.t) return; i.hs = G.t + .12; AU.sfx(/block/.test(i.n) ? 'blocks' : /orn/.test(i.n) ? 'ornament' : 'bump_soft', clamp(v * .28, .05, .5), .9 + Math.random() * .3); };
  R.pre = (s, c) => { if (s === house.scene && !R.noRefl) house.reflect(c); else U.reflOn.value = 0; }; R.onTier = t => { house.setRefl(); rob.setTier(t); cat.shells && cat.shells.forEach((s, i) => s.visible = t.name === 'high' || i % 2 === 0); };
  ready = true; prog(1); window.GAME = { G, S, R, house, rob, cam, cat, get mom() { return S.mom; }, get dad() { return S.dad; }, get kid() { return S.kid; }, yard, step, draw, U, UI, SH, AU, T };
  if (!R.fixed) R.bench(() => { S.title(); S.shown = 0; step(.016); cam.c.position.set(4.3, .5, -1.9); cam.c.lookAt(9.2, .4, -4.6); cam.c.updateMatrixWorld(); draw(); });
  if (shared) showShared(); else S.title(); S.onShared = shared && !shared.mess ? () => { clearTweens(); showShared(); $('#copy').textContent = sharedCopy(); $('#startT').textContent = tr('나도 탈출하기'); } : null; const b = $('#start'); b.disabled = false; if (shared || FROM[qs.get('from')]) $('#startT').textContent = tr('나도 탈출하기'); document.body.classList.add('ready'); if (!G.debug) requestAnimationFrame(loop);
}
function snowCap() { const g = new T.SphereGeometry(.17, 28, 12, 0, 7, 0, Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); p.setY(i, y * .32 + .004 * Math.sin(x * 60) * Math.cos(z * 47)); } g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xf0f4ff, roughness: .85 })); m.position.y = .083; m.scale.setScalar(1.015); m.visible = false; m.castShadow = true; return m; }
// 받은 길을 5초 안에 훑어 그린다. 길이가 얼마든 기다리게 하지 않는다
function retrace(p, tr, w0, bad, end) {
  let lp = 0; if (!bad) p.forEach((q, n) => { if (q[2] === 2) lp = n; }); const st0 = (n, a, b, c, d, q) => n < lp ? tr.stamp(a, b, c, d, 0, .5, .13) : tr.stamp(a, b, c, d, q);   // 마지막 사람의 길만 깊게 남긴다
  for (let n = 1; n < p.length; n++) if (!p[n][2]) st0(n, p[n - 1][0], p[n - 1][1], p[n][0], p[n][1], bad && bad(n) ? 1 : 0);
  const D = [0]; for (let i = 1; i < p.length; i++) D.push(D[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = D[D.length - 1] || 1; let i = 0, x = p[0][0], z = p[0][1]; S.held = true;
  const run = S.run; wait(w0 === 1 ? .8 : .35).then(() => tween(clamp(L * .22, 2.6, 5), k => { if (S.phase !== 'title' || S.run !== run || !document.body.classList.contains('shared')) return; const s = k * L; for (let n = 0; n < 90; n++) { const a = p[i], b = p[i + 1] || a, len = D[Math.min(i + 1, D.length - 1)] - D[i] || 1, t = clamp((s - D[i]) / len), nx = a[0] + (b[0] - a[0]) * t, nz = a[1] + (b[1] - a[1]) * t; if (bad) rob.poop = bad(i) ? 1 : 0; const st = Math.hypot(nx - x, nz - z); if (st > .004) { if (!b[2]) st0(i + 1, x, z, nx, nz, rob.poop); rob.h = Math.atan2(nx - x, nz - z); } x = nx; z = nz; if (t < 1 || i >= p.length - 2) break; i++; } rob.x = x; rob.z = z; rob.root.position.set(x, rob.y, z); rob.root.rotation.y = rob.h; }, k => k).then(() => { S.held = false; rob.place(x, z, rob.h); if (S.run === run && document.body.classList.contains('shared')) end(); }));
}
// 친구가 보낸 참사: 집 안에서 그 길을 다시 달린다
function sharedCam() {   // 화면 크기가 바뀌면 다시 부른다
  const p = shared.path.slice(shared.mess && shared.k < shared.path.length - 3 ? Math.max(0, shared.k - 1) : 0), port = innerWidth / innerHeight < .8; let a = 99, b = -99, c = 99, d = -99; p.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); const cx = (a + b) / 2, cz = (c + d) / 2;
  // 그림을 제목과 단추에 가리지 않는 빈자리에 맞춘다
  const box = q => { const e = $(q), r = e && e.getBoundingClientRect(); return r && r.height ? r : null; }, W = innerWidth, H = innerHeight, co = box('#copy') || { bottom: H * .34 }, st = box('#start') || { top: H * .74, right: W * .4 }, rl = !shared.mess && box('#relay') || st, en = box('#ends') || { top: H - 60 };
  const x0 = port ? 12 : Math.max(W * .5, st.right, rl.right) + 18, x1 = W - (port ? 12 : 24), tp = port ? co.bottom + 8 : 18, bt = port ? Math.min(rl.top, st.top) - 10 : Math.max(H * .6, en.top - 8), C = new T.PerspectiveCamera(port ? Math.min(86, 48 * 1.32) : 48, W / H, .1, 90), v = new T.Vector3(), low = shared.mess ? 3.2 : 4.2; let h = 9, X = cx, Z = cz;
  for (let i = 0; i < 12; i++) { C.position.set(X, h, Z + h * .16); C.lookAt(X, 0, Z); C.updateMatrixWorld(); let l = 9e3, r = -9e3, t = 9e3, u = -9e3; for (const q of p) for (const e of [-.24, .24]) { v.set(q[0] + e, 0, q[1] + e).project(C); const sx = (v.x * .5 + .5) * W, sy = (-v.y * .5 + .5) * H; l = Math.min(l, sx); r = Math.max(r, sx); t = Math.min(t, sy); u = Math.max(u, sy); } const w = 2 * h * Math.tan(C.fov * Math.PI / 360) / H; h = clamp(h * Math.max((r - l) / Math.max(40, x1 - x0), (u - t) / Math.max(40, bt - tp)), low, 34); X += ((l + r) / 2 - (x0 + x1) / 2) * w; Z += ((t + u) / 2 - (tp + bt) / 2) * w; }
  cam.shot({ p0: [X, h * .96, Z + h * .22], p1: [X, h, Z + h * .16], l0: [X, 0, Z], d: 8, f0: 48 });
  return p;
}
function showMess() {
  S.setHouse(); UI.mode('title'); document.body.classList.add('shared'); S.phase = 'title'; S.ceil(false); const p = sharedCam(); rob.place(p[0][0], p[0][1], 0); rob.mood = 'neutral'; R.u.fade.value = 1; tween(1.4, k => R.u.fade.value = 1 - k); U.base.value = 1.5; AU.music('title', .8);
  retrace(p, house.trail, 1, k => k > 0, () => { rob.mood = 'dizzy'; });
}
// 친구가 보낸 눈밭: 먼지가 그 길을 다시 그린다
function showShared() {
  if (shared.mess) return showMess();
  UI.mode('title'); document.body.classList.add('shared'); G.scene = 'yard'; S.phase = 'title'; document.body.classList.add('snowy'); const p = sharedCam(); yard.over(true); yard.mix(0); U.trail.value = yard.trail.rt.texture; rob.place(p[0][0], p[0][1], 0); yard.scene.add(rob.root); rob.mood = 'happy'; if (shared.cat) { yard.scene.add(cat.root); cat.state = 'ride'; cat.play('ride'); rob.carry = 1; } R.u.fade.value = 1; tween(1.4, k => R.u.fade.value = 1 - k); AU.music('snow', .8);
  retrace(p, yard.trail, .1, null, () => { rob.mood = 'sleep'; });
}

// ───── 조작
const keys = {}, I = G.input; const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }; const kin = () => { I.x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); I.y = (keys.u ? 1 : 0) - (keys.d ? 1 : 0); };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = KM[e.code]; AU.unlock(); if (k && G.mode !== 'card') { keys[k] = 1; kin(); e.preventDefault(); return; } if (e.repeat) return; if (G.paused && e.code === 'Escape') { G.asking && G.asking(true); return; } if (G.asking && (e.code === 'Enter' || e.code === 'Space')) { if (performance.now() - UI.askAt < 700) e.preventDefault(); return; } if (e.code === 'Space' && G.mode === 'play') { I.boost = true; e.preventDefault(); } else if (e.code === 'KeyE' && G.mode === 'play') { S.voice(); } else if (e.code === 'KeyQ' && G.mode === 'play') S.topView(); else if (e.code === 'KeyZ' && G.mode === 'play') S.undo(); else if ((e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') && document.body.classList.contains('canskip')) { S.skip(); e.preventDefault(); } else if (e.code === 'Escape') pause(); else if (e.code === 'Enter' && G.mode === 'play' && S.phase === 'snow') { e.preventDefault(); S.stopHere(); } else if ((e.code === 'Enter' || e.code === 'Space') && G.mode === 'title' && ready && document.activeElement === document.body) { e.preventDefault(); start(); } else if (e.code === 'KeyM') muteT(); });
addEventListener('keyup', e => { const k = KM[e.code]; if (k) { keys[k] = 0; kin(); } }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; kin(); });
const pad = $('#pad'), knob = pad.firstElementChild; let jid = null, jx = 0, jy = 0, oid = null, ox = 0, oy = 0; const cv = $('#c');
cv.addEventListener('pointerdown', e => { AU.unlock(); if (G.mode !== 'play') return; if (e.pointerType !== 'mouse' && jid === null && e.clientX < innerWidth * .62) { jid = e.pointerId; jx = e.clientX; jy = e.clientY; pad.style.left = jx + 'px'; pad.style.top = jy + 'px'; pad.classList.add('on'); if (pad.classList.contains('hint')) { pad.classList.remove('hint'); save.pad = 1; } knob.style.transform = ''; } else if (oid === null) { oid = e.pointerId; ox = e.clientX; oy = e.clientY; cam.drag = true; } try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
cv.addEventListener('pointermove', e => { if (e.pointerId === jid) { let dx = e.clientX - jx, dy = e.clientY - jy; const l = Math.hypot(dx, dy), M = 52; if (l > M) { jx += dx * (1 - M / l) * .5; jy += dy * (1 - M / l) * .5; dx *= M / l; dy *= M / l; pad.style.left = jx + 'px'; pad.style.top = jy + 'px'; } knob.style.transform = `translate(${dx}px, ${dy}px)`; I.x = dx / M; I.y = -dy / M; } else if (e.pointerId === oid) { cam.off = wrap(cam.off - (e.clientX - ox) * .0052); cam.pit = clamp(cam.pit + (e.clientY - oy) * .0018, -.2, .5); ox = e.clientX; oy = e.clientY; } });
const up = e => { if (e.pointerId === jid) { jid = null; I.x = I.y = 0; pad.classList.remove('on'); } if (e.pointerId === oid) { oid = null; cam.drag = false; } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); document.addEventListener('contextmenu', e => e.preventDefault());
const btn = (s, f) => { const b = $(s); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.unlock(); b.classList.add('dn'); f(); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => b.addEventListener(n, () => b.classList.remove('dn'))); }; btn('#bBoost', () => I.boost = true); btn('#bVoice', () => S.voice()); btn('#bStop', () => S.stopHere()); btn('#bTop', () => S.topView()); btn('#bUndo', () => S.undo()); $('#relay').onclick = () => { if (!ready || G.mode !== 'title' || !shared) return; G.friend = shared.path; G.friendRaw = shared.raw; AU.unlock(); AU.sfx('ui_ok'); S.seen = true; S.goRelay(); };
function start() { if (!ready || G.mode !== 'title') return; G.friend = shared && !shared.mess ? shared.path : null; G.friendRaw = shared && !shared.mess ? shared.raw : null; AU.unlock(); AU.sfx('ui_ok'); gp.f(); S.seen = true; if (document.body.classList.contains('shared')) { S.title(); R.u.fade.value = 0; rob.carry = 0; } S.intro(); }
$('#start').onclick = start; $('#skip').onclick = () => S.skip(); const muteT = () => { AU.unlock(); AU.mute(!AU.A.muted); document.body.classList.toggle('muted', AU.A.muted); }; $('#mute').onclick = e => { muteT(); e.currentTarget.blur(); };
// 잠깐 멈춤
function pause() { if (G.mode !== 'play' || !G.control || G.asking || G.paused) return; G.paused = 1; $('#pause').blur(); AU.sfx('ui'); for (const k in keys) keys[k] = 0; kin(); document.body.classList.add('held'); UI.askBox('잠깐 멈췄다.', '계속하기', '처음으로').then(v => { G.paused = 0; document.body.classList.remove('held'); if (!v) S.leave(); }); }
$('#pause').onclick = pause;
$('#title').addEventListener('pointerdown', () => { AU.unlock(); }); addEventListener('resize', () => { R.size(); cam.size(innerWidth / innerHeight); if (S && G.mode === 'title') document.body.classList.contains('shared') ? sharedCam() : G.scene === 'house' && S.title(); });

// ───── 한 걸음
let hint = null, hd = 1; const CHAIRS = [[5.42, -5.3], [6.3, -5.34], [5.45, -6.5], [6.36, -6.58]].map(([x, z]) => ({ x, z, k: 0 }));
function step(dt) {
  if (G.paused) return;
  if (hint && G.control && !hint.on) { hint.on = 1; hint.x = rob.x; hint.z = rob.z; hint.t = G.t; }
  if (hint && hint.on && (Math.hypot(rob.x - hint.x, rob.z - hint.z) > .45 || G.t - hint.t > 11 || !G.control)) { hint = null; pad.classList.remove('hint'); }
  { const m = house && house.homeDraw; if (m) { hd = damp(hd, G.mode === 'title' && innerWidth < innerHeight && !document.body.classList.contains('shared') ? .16 : 1, G.mode === 'title' ? 30 : 2.5, dt); m.value = hd; } }
  dt *= 1; G.t += dt; tickWaits(); tickTweens(dt); if (S) S.update(dt); const Y = G.scene === 'yard', W = Y ? { solids: yard.solids, circles: yard.circles, camCircles: yard.camCircles, trail: yard.trail, floorY: () => 0, limit: r => yard.limit(r), camD: S && S.phase === 'snow' ? 2.0 : 1.2, camH: S && S.phase === 'snow' ? 1.35 : .5 } : { solids: house.solids, circles: house.circles, camCircles: house.lv.leafy, trail: house.trail, floorY: (x, z) => house.floorY(x, z), roof: (x, z) => house.roof(x, z), low: house.low || (house.low = house.lv.under.filter(u => u.h < .5)), kd: house.kd, screen: house.lv.screen, side: rob.carry ? .2 : 0, camD: rob.x > 13.7 ? .7 : rob.carry ? 1.12 : .98, camH: rob.x > 13.7 ? .5 : rob.carry ? .62 : .42 };
  if (!(S && (S.fly || S.held))) rob.update(dt, W, cam); else rob.eyes(); if (S && S.held && !S.kidW && G.scene === 'house') S.held = false; cat && cat.update(dt, rob); if (S) for (const a of [S.mom, S.dad, S.kid]) if (a && a.root.visible) a.update(dt); if (!Y) house.update(dt, rob); else yard.update(dt, rob); cam.update(dt, rob, W); if (!Y) house.newbox.visible = !(cam.mode === 'follow' && G.mode === 'play' && Math.hypot(cam.c.position.x - 11.05, cam.c.position.z + 6.12) < .86);   /* 화면을 막는 선물 상자는 통째로 비킨다 */ { const o = U.occ.value; o.set(rob.x, rob.y + .06, rob.z, damp(o.w, !Y && cam.mode === 'follow' && G.mode === 'play' && !cam.lure && !(cam.c.position.y < .3 && house.roof(rob.x, rob.z) < .4) ? 1 : 0, 9, dt)); } if (S && S.capSnow && Y) 0; const u = R.u, under = !Y && G.mode === 'play' && house.roof(rob.x, rob.z) < .4; u.focus.value = damp(u.focus.value, cam.fdist || 1, 7, dt); u.dof.value = damp(u.dof.value, S && S.holo ? .12 : cam.mode === 'shot' ? cam.s && cam.s.dof || .95 : Y ? .18 : .20, 3, dt); u.toneMappingExposure.value = damp(u.toneMappingExposure.value, Y ? (S && S.expo || 1) : 1.22 - .25 * clamp(house.light(rob.x, rob.z) * .8) + (under ? .45 : 0) + (S && S.expo || 0), 2, dt); { const l = U.low.value, k = under ? 1 : 0; l.r = damp(l.r, .15 * k, 3, dt); l.g = damp(l.g, .17 * k, 3, dt); l.b = damp(l.b, .23 * k, 3, dt); } u.bloom.value = Y ? .5 : .42; U.time.value = G.t; U.ext.value = Y ? 1 : 0; UI.update(cam.c); { const w = G.mode !== 'title'; if (w !== G.subW) { G.subW = w; document.body.classList.toggle('subw', w); } } sound(dt);
  // 부엌 의자가 화면 바로 앞에 걸리면 그 의자를 통째로 지운다
  if (!Y) { const c = cam.c.position, on = cam.mode === 'follow' && G.mode === 'play', L = CHAIRS.map(q => { const d = Math.hypot(c.x - q.x, c.z - q.z); q.k = damp(q.k, on && c.y < 1.2 && d < (Math.hypot(rob.x - q.x, rob.z - q.z) < .42 ? .5 : .76) ? 1.02 : 0, 9, dt); return q; }).sort((a, b) => b.k - a.k); U.chr.value.forEach((v, i) => v.set(L[i].x, L[i].z, .295, L[i].k)); }
  $('#bBoost').classList.toggle('cool', rob.cool > .25);
}
function sound() { if (!AU.A.ctx) return; const on = G.mode === 'play' || (S && S.phase === 'snow'), v = clamp(rob.real || 0, 0, 2), y = G.scene === 'yard'; AU.loop('motor', on && rob.mood !== 'sleep' ? .16 + v * .2 : 0, .85 + v * .35); AU.loop('suction', on && !y ? .05 + v * .07 : 0, .95 + v * .1); AU.loop('snow_glide', on && y ? clamp(v * .6, 0, .6) : 0, .9 + v * .2); }
let nd = 0; if (G.debug) $("#poster").remove(); const draw = () => { if (ready && nd < 4 && (++nd === 4 || G.debug || shared)) { nd = 4; const r = innerWidth / innerHeight; if (Math.abs(r - 16 / 9) > .14 && Math.abs(r - .462) > .05) $('#poster') && ($('#poster').style.transition = 'none'); document.body.classList.add('lit'); } R.frame(G.scene === 'yard' ? yard.scene : house.scene, cam.c); };
addEventListener('unhandledrejection', e => { track('escape_err', { m: String(e.reason && e.reason.message || e.reason).slice(0, 80) }); if (S) setTimeout(() => S.recover(), 1200); });
let last = 0, acc = [], chk = 0;
function loop(t) {
  requestAnimationFrame(loop); let dt = Math.min(.05, (t - last) / 1000 || .016); const raw = (t - last) / 1000; last = t; if (document.hidden || G.mode === 'card' && !G.dirty) return; if (R.wantT) { R.setTier(R.wantT - 1); R.wantT = R.want = 0; } else if (R.want) { R.want = 0; R.size(); }   /* 크기를 바꾸면 화면이 지워지니 그리기 바로 앞에서 바꾼다 */ step(dt); draw();
  // 느린 기기면 화질을 낮춘다
  if (!R.fixed && (G.mode === 'play' || G.mode === 'title') && raw < .4) { acc.push(raw); if (acc.length >= 45) { acc.sort((a, b) => a - b); const med = acc[22]; acc = []; if (++chk > 2 || med > 1 / 25) { const i = TIERS.indexOf(R.tier); if (med > 1 / 38) { const cur = Math.min(devicePixelRatio || 1, R.tier.dpr); if (G.mode === 'play' && cur > .82) { R.tier.dpr = Math.max(.8, cur * .82); R.want = 1; chk = 0; } else if (G.mode === 'play' && !R.lite) { R.lite = 1; (cat.shells || []).forEach((s, k) => { if (k % 2 === 0) s.visible = false; }); chk = 0; } /* 노는 중엔 해상도만 낮춘다. 단계를 바꾸면 한 번 멈칫한다 */ else if (i > 0) { R.wantT = i; chk = 0; } else if (R.tier.dpr > .82) { R.tier.dpr = Math.max(.8, R.tier.dpr - .16); R.want = 1; chk = 0; } } } } }
}
// 화면(WebGL)이 끊기면 구운 빛이 사라진다. 하던 데를 적어 두고 새로 띄운다
{ const K = 'robot-escape-cut', c = $('#c'); let lost = 0; const back = () => { if (!lost || document.hidden || G.mode === 'card') return; lost = 0; location.reload(); };
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = 1; try { if (S && G.mode === 'play') sessionStorage.setItem(K, JSON.stringify(S.freeze())); } catch (x) {} document.body.classList.add('cut'); setTimeout(back, 900); });
  c.addEventListener('webglcontextrestored', back); document.addEventListener('visibilitychange', back); addEventListener('click', e => { if (lost && G.mode === 'card' && e.target.closest('#cMain, #cHome')) { e.stopPropagation(); location.reload(); } }, true); }
const thaw = async () => { let k; try { k = JSON.parse(sessionStorage.getItem('robot-escape-cut') || 'null'); sessionStorage.removeItem('robot-escape-cut'); } catch (e) {} if (!k || Date.now() - k.at > 9e5) return; const y = await UI.askBox('화면이 잠깐 끊겼다. 하던 데서 이어 갈까?', '이어서 한다', '처음부터'); if (y && G.mode === 'title') { AU.unlock(); S.seen = true; S.thaw(k); } };
boot().then(thaw).catch(e => { console.error(e); document.body.classList.add('nonet'); }); $('#reget').onclick = () => location.reload();
