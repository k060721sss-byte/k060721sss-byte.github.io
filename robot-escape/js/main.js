import * as T from '../vendor/lib.js';
import { G, $, clamp, damp, tickWaits, tickTweens, save, track, tween, wait, wrap } from './core.js';
import { Render, TIERS, isTouch } from './render.js';
import { U } from './shade.js';
import { House } from './house.js';
import { Robot, Cam } from './robot.js';
import { Cat, Actor, Memory } from './people.js';
import { gltf, url } from './house.js';
import { Yard } from './yard.js';
import { Story } from './story.js';
import * as UI from './ui.js';
import * as AU from './audio.js';
import * as SH from './share.js';

let R; try { R = new Render($('#c')); } catch (e) { document.body.classList.add('nogl'); throw e; }
if (AU.A.muted) document.body.classList.add('muted');
const house = new House(), rob = new Robot(), cam = new Cam(), yard = new Yard(), mem = new Memory(); let S, cat, ready = false; const mom = null, dad = null, kid = null;
const qs = new URLSearchParams(location.search), shared = SH.decode(qs.get('snow') || '') || SH.decodeMess(qs.get('mess') || ''); if (shared && shared.time) G.rival = shared.time;
const sharedCopy = () => shared.mess ? tr('누군가의 로봇청소기가 저지른 참사') : shared.time ? tr('친구네 로봇청소기는 {t} 만에 나갔다.').replace('{t}', UI.fmt(shared.time)) : tr('누군가의 로봇청소기가 눈밭에 남긴 길');

// ───── 글자
function texts() { document.querySelectorAll('[data-t]').forEach(e => { e.dataset.k = e.dataset.k || e.textContent; e.textContent = tr(e.dataset.k); }); $('#langBtn').textContent = LANG === 'en' ? 'KR' : 'EN'; document.title = tr('로봇청소기 탈출') + ' · 5' + (LANG === 'en' ? 'bunman' : '분만'); $('#copy').textContent = shared && !S?.seen ? sharedCopy() : tr('배터리 5분. 현관문이 열렸다.'); const k = $('#keys'); k.textContent = ''; if (isTouch) k.textContent = tr('소리를 켜면 더 좋아요'); else for (const [a, b] of [['WASD', '움직이기'], ['Space', '돌진'], ['E', '안내 음성']]) { const e = document.createElement('kbd'); e.textContent = a; k.append(e, tr(b)); } UI.endList($('#ends')); $('#startT').textContent = tr(ready ? (shared && !S.seen ? '나도 탈출하기' : '탈출하기') : '불러오는 중'); }
$('#langBtn').onclick = () => setLang(LANG === 'en' ? 'ko' : 'en'); document.addEventListener('langchange', texts); texts();
let pr = 0; const prog = d => { pr = Math.min(1, pr + d); $('#startB').style.width = pr * 100 + '%'; };

// ───── 불러오기
async function boot() {
  R.size(); cam.size(innerWidth / innerHeight); const opt = (p, C = Actor) => gltf.loadAsync(url(p)).then(g => { prog(.05); return new C(g); }).catch(e => { console.warn('없음', p); return null; });
  // 집, 먼지, 고양이만 먼저 받고 나머지는 이야기가 흐르는 동안 받는다
  const [, , c] = await Promise.all([house.load(R, d => prog(d * 1.1)), rob.load().then(() => prog(.08)), Cat.load(house, R.tier.fur).then(c => (prog(.12), c)), AU.preload(true, d => prog(d * .1))]);
  cat = c; rob.setTier(R.tier); cat.init2 = () => { cat.jump = null; cat.face = false; cat.state = 'loaf'; cat.root.rotation.set(0, 0, 0); cat.at(7.15, -3.5, -.95, .045); cat.play('loaf', { fade: 0 }); };
  const late = {}; S = new Story({ R, house, rob, cam, cat, mom, dad, kid, yard, mem, late }); S.onPlay = () => { if (isTouch && !save.pad) { pad.style.left = '27vw'; pad.style.top = '70vh'; pad.classList.add('hint'); hint = { x: rob.x, z: rob.z, t: G.t }; } }; house.noRefl = cat.shells || []; S.capSnow = snowCap(); rob.root.add(S.capSnow); house.scene.add(rob.root, cat.root);
  const body = a => { if (a) { a.bl = new T.Group(); a.root.add(a.bl); a.root.visible = false; } return a; }, go = (() => { let f; const p = new Promise(r => f = r); return { p, f }; })();
  late.people = go.p.then(() => Promise.all([opt('mom.glb'), opt('dad.glb')])).then(([m, d]) => { S.mom = body(m); S.dad = body(d); for (const a of [m, d]) if (a) house.scene.add(a.root); });
  const again = async (f, n = 3) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i >= n - 1) throw e; await new Promise(r => setTimeout(r, 900 * (i + 1))); } }; late.getYard = () => again(() => Promise.all([yard.done || yard.load(R).then(() => yard.done = true), gltf.loadAsync(url('kid.glb')).then(g => new Actor(g, false))]))
    .then(([, k]) => { S.kid = k; yard.scene.add(k.root); k.root.visible = false; yard.capture(); yard.mix(0); late.yardOk = true; if (R.r.compileAsync) R.r.compileAsync(yard.scene, cam.c).catch(() => {}); });
  late.yard = go.p.then(() => shared ? 0 : late.people).then(late.getYard);
  late.rest = go.p.then(() => shared ? late.yard : late.people).then(() => Promise.all([mem.load().catch(() => {}), AU.preload(false)])); late.yard.catch(e => { console.error(e); });
  house.scene.environment = null; U.envK.value = 0; U.trail.value = house.trail.rt.texture; step(.016); house.capture(new T.Vector3(6.6, .7, -3.2)); U.envK.value = 1; go.f(); if (G.debug) await Promise.all([late.yard, late.rest]); else if (shared) await late.yard;
  rob.onHit = (h, b) => S.hit(h, b); rob.onBoost = () => { AU.sfx('boost', .8); cam.shake = Math.max(cam.shake, .004); $('#bBoost').classList.remove('hint'); }; rob.onLand = v => { AU.sfx('bump_soft', clamp(v * .6)); cam.shake = .012; }; house.onHit = (i, v) => { if (G.mode !== 'play' || (i.hs || 0) > G.t) return; i.hs = G.t + .12; AU.sfx(/block/.test(i.n) ? 'blocks' : /orn/.test(i.n) ? 'ornament' : 'bump_soft', clamp(v * .28, .05, .5), .9 + Math.random() * .3); };
  R.pre = (s, c) => { if (s === house.scene && !R.noRefl) house.reflect(c); else U.reflOn.value = 0; }; R.onTier = t => { house.setRefl(); rob.setTier(t); cat.shells && cat.shells.forEach((s, i) => s.visible = t.name === 'high' || i % 2 === 0); };
  ready = true; prog(1); window.GAME = { G, S, R, house, rob, cam, cat, get mom() { return S.mom; }, get dad() { return S.dad; }, get kid() { return S.kid; }, yard, step, draw, U, UI, SH, AU, T };
  // 셰이더를 미리 굽는다
  if (R.r.compileAsync) { try { await Promise.race([R.r.compileAsync(house.scene, cam.c), new Promise(r => setTimeout(r, 6000))]); } catch (e) {} }
  if (shared) showShared(); else S.title(); const b = $('#start'); b.disabled = false; $('#startT').textContent = tr(shared ? '나도 탈출하기' : '탈출하기'); document.body.classList.add('ready'); if (!G.debug) requestAnimationFrame(loop);
}
function snowCap() { const g = new T.SphereGeometry(.17, 28, 12, 0, 7, 0, Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); p.setY(i, y * .32 + .004 * Math.sin(x * 60) * Math.cos(z * 47)); } g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xf0f4ff, roughness: .85 })); m.position.y = .088; m.visible = false; m.castShadow = true; return m; }
// 친구가 보낸 참사: 집 안에서 그 길을 다시 달린다
function showMess() {
  S.setHouse(); UI.mode('title'); document.body.classList.add('shared'); S.phase = 'title'; S.ceil(false); const p = shared.path; rob.place(p[0][0], p[0][1], 0); rob.mood = 'neutral'; R.u.fade.value = 1; tween(1.4, k => R.u.fade.value = 1 - k); U.base.value = 1.5; AU.music('title', .8);
  let a = 99, b = -99, c = 99, d = -99; p.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); const sp = Math.max((b - a) * (innerWidth / innerHeight < .8 ? 1.5 : .8), d - c, 3) + 1.4, cx = (a + b) / 2, cz = (c + d) / 2, port = innerWidth / innerHeight < .8, h = sp / 2 / Math.tan(.42) * (port ? 1.1 : 1), ox = port ? 0 : sp * .32; cam.shot({ p0: [cx - ox, h * .94, cz + h * .3], p1: [cx - ox, h, cz + h * .16], l0: [cx - ox, 0, cz], d: 14, f0: 48 }); let i = 1; const go = () => { if (S.phase !== 'title' || !document.body.classList.contains('shared')) return; rob.poop = i > shared.k ? 1 : 0; if (i >= p.length) { rob.mood = 'dizzy'; return; } rob.auto = { x: p[i][0], z: p[i][1], v: 1.4, r: go }; i++; }; wait(1).then(go);
}
// 친구가 보낸 눈밭: 먼지가 그 길을 다시 그린다
function showShared() {
  if (shared.mess) return showMess();
  UI.mode('title'); document.body.classList.add('shared'); G.scene = 'yard'; S.phase = 'title'; const p = shared.path; yard.mix(0); U.trail.value = yard.trail.rt.texture; rob.place(p[0][0], p[0][1], 0); yard.scene.add(rob.root); rob.mood = 'happy'; if (shared.cat) { yard.scene.add(cat.root); cat.state = 'ride'; cat.play('ride'); rob.carry = 1; } R.u.fade.value = 1; tween(1.4, k => R.u.fade.value = 1 - k); AU.music('snow', .8);
  let a = 99, b = -99, c = 99, d = -99; p.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); const cx = (a + b) / 2, cz = (c + d) / 2, sp = Math.max(b - a, d - c, 3) + 1.5, port = innerWidth / innerHeight < .8, h = sp / 2 / Math.tan(.42) * (port ? 1.5 : 1); cam.shot({ p0: [cx - (port ? 0 : sp * .32), h * .92, cz + h * .42], p1: [cx - (port ? 0 : sp * .32), h, cz + h * .25], l0: [cx - (port ? 0 : sp * .32), 0, cz], d: 14, f0: 48 }); let i = 1; const go = () => { if (G.scene !== 'yard' || S.phase !== 'title' || i >= p.length) { if (i >= p.length) rob.mood = 'sleep'; return; } rob.auto = { x: p[i][0], z: p[i][1], v: 1.3, r: go }; i++; }; wait(1).then(go);
}

// ───── 조작
const keys = {}, I = G.input; const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }; const kin = () => { I.x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); I.y = (keys.u ? 1 : 0) - (keys.d ? 1 : 0); };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = KM[e.code]; AU.unlock(); if (k && G.mode !== 'card') { keys[k] = 1; kin(); e.preventDefault(); return; } if (e.repeat) return; if (G.asking && (e.code === 'Enter' || e.code === 'Space')) return; if (e.code === 'Space' && G.mode === 'play') { I.boost = true; e.preventDefault(); } else if (e.code === 'KeyE' && G.mode === 'play') { S.voice(); } else if ((e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') && document.body.classList.contains('canskip')) { S.skip(); e.preventDefault(); } else if (e.code === 'Enter' && G.mode === 'play' && S.phase === 'snow') S.stopHere(); else if (e.code === 'Enter' && G.mode === 'title' && ready && document.activeElement === document.body) start(); else if (e.code === 'KeyM') muteT(); });
addEventListener('keyup', e => { const k = KM[e.code]; if (k) { keys[k] = 0; kin(); } }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; kin(); });
const pad = $('#pad'), knob = pad.firstElementChild; let jid = null, jx = 0, jy = 0, oid = null, ox = 0, oy = 0; const cv = $('#c');
cv.addEventListener('pointerdown', e => { AU.unlock(); if (G.mode !== 'play') return; if (e.pointerType !== 'mouse' && jid === null && e.clientX < innerWidth * .62) { jid = e.pointerId; jx = e.clientX; jy = e.clientY; pad.style.left = jx + 'px'; pad.style.top = jy + 'px'; pad.classList.add('on'); if (pad.classList.contains('hint')) { pad.classList.remove('hint'); save.pad = 1; } knob.style.transform = ''; } else if (oid === null) { oid = e.pointerId; ox = e.clientX; oy = e.clientY; cam.drag = true; } try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
cv.addEventListener('pointermove', e => { if (e.pointerId === jid) { let dx = e.clientX - jx, dy = e.clientY - jy; const l = Math.hypot(dx, dy), M = 52; if (l > M) { jx += dx * (1 - M / l) * .5; jy += dy * (1 - M / l) * .5; dx *= M / l; dy *= M / l; pad.style.left = jx + 'px'; pad.style.top = jy + 'px'; } knob.style.transform = `translate(${dx}px, ${dy}px)`; I.x = dx / M; I.y = -dy / M; } else if (e.pointerId === oid) { cam.off = wrap(cam.off - (e.clientX - ox) * .0052); cam.pit = clamp(cam.pit + (e.clientY - oy) * .0018, -.2, .5); ox = e.clientX; oy = e.clientY; } });
const up = e => { if (e.pointerId === jid) { jid = null; I.x = I.y = 0; pad.classList.remove('on'); } if (e.pointerId === oid) { oid = null; cam.drag = false; } }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); document.addEventListener('contextmenu', e => e.preventDefault());
const btn = (s, f) => { const b = $(s); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); AU.unlock(); b.classList.add('dn'); f(); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => b.addEventListener(n, () => b.classList.remove('dn'))); }; btn('#bBoost', () => I.boost = true); btn('#bVoice', () => S.voice()); btn('#bStop', () => S.stopHere());
function start() { if (!ready || G.mode !== 'title') return; AU.unlock(); AU.sfx('ui_ok'); S.seen = true; if (document.body.classList.contains('shared')) { document.body.classList.remove('shared'); S.title(); R.u.fade.value = 0; rob.carry = 0; } S.intro(); }
$('#start').onclick = start; $('#skip').onclick = () => S.skip(); const muteT = () => { AU.unlock(); AU.mute(!AU.A.muted); document.body.classList.toggle('muted', AU.A.muted); }; $('#mute').onclick = muteT;
$('#title').addEventListener('pointerdown', () => { AU.unlock(); }); addEventListener('resize', () => { R.size(); cam.size(innerWidth / innerHeight); if (S && G.mode === 'title' && G.scene === 'house') S.title(); });

// ───── 한 걸음
let hint = null, hd = 1;
function step(dt) {
  if (hint && G.control && !hint.on) { hint.on = 1; hint.x = rob.x; hint.z = rob.z; hint.t = G.t; }
  if (hint && hint.on && (Math.hypot(rob.x - hint.x, rob.z - hint.z) > .45 || G.t - hint.t > 11 || !G.control)) { hint = null; pad.classList.remove('hint'); }
  { const m = house && house.homeDraw; if (m) { hd = damp(hd, G.mode === 'title' && innerWidth < innerHeight && !document.body.classList.contains('shared') ? .16 : 1, G.mode === 'title' ? 30 : 2.5, dt); m.value = hd; } }
  dt *= 1; G.t += dt; tickWaits(); tickTweens(dt); if (S) S.update(dt); const Y = G.scene === 'yard', W = Y ? { solids: yard.solids, circles: yard.circles, camCircles: yard.camCircles, trail: yard.trail, floorY: () => 0, limit: r => yard.limit(r), camD: S && S.phase === 'snow' ? 2.0 : 1.2, camH: S && S.phase === 'snow' ? 1.35 : .5 } : { solids: house.solids, circles: house.circles, trail: house.trail, floorY: (x, z) => house.floorY(x, z), roof: (x, z) => house.roof(x, z), kd: house.kd, side: rob.carry ? .2 : 0, camD: rob.x > 13.7 ? .7 : rob.carry ? 1.12 : .98, camH: rob.x > 13.7 ? .5 : rob.carry ? .62 : .42 };
  if (!(S && (S.fly || S.held))) rob.update(dt, W, cam); else rob.eyes(); if (S && S.held && !S.kidW && G.scene === 'house') S.held = false; cat && cat.update(dt, rob); if (S) for (const a of [S.mom, S.dad, S.kid]) if (a && a.root.visible) a.update(dt); if (!Y) house.update(dt, rob); else yard.update(dt, rob); cam.update(dt, rob, W); if (S && S.capSnow && Y) 0; const u = R.u; u.focus.value = damp(u.focus.value, cam.fdist || 1, 7, dt); u.dof.value = damp(u.dof.value, S && S.holo ? .12 : cam.mode === 'shot' ? .95 : Y ? .3 : .42, 3, dt); u.toneMappingExposure.value = damp(u.toneMappingExposure.value, Y ? (S && S.expo || 1) : 1.22 - .25 * clamp(house.light(rob.x, rob.z) * .8), 2, dt); u.bloom.value = Y ? .5 : .42; U.time.value = G.t; U.ext.value = Y ? 1 : 0; UI.update(cam.c); sound(dt);
  $('#bBoost').classList.toggle('cool', rob.cool > .25);
}
function sound() { if (!AU.A.ctx) return; const on = G.mode === 'play' || (S && S.phase === 'snow'), v = clamp(rob.real || 0, 0, 2), y = G.scene === 'yard'; AU.loop('motor', on && rob.mood !== 'sleep' ? .16 + v * .2 : 0, .85 + v * .35); AU.loop('suction', on && !y ? .05 + v * .07 : 0, .95 + v * .1); AU.loop('snow_glide', on && y ? clamp(v * .6, 0, .6) : 0, .9 + v * .2); }
let nd = 0; if (G.debug) $("#poster").remove(); const draw = () => { if (ready && nd < 4 && (++nd === 4 || G.debug || shared)) { nd = 4; document.body.classList.add('lit'); } R.frame(G.scene === 'yard' ? yard.scene : house.scene, cam.c); };
addEventListener('unhandledrejection', e => { track('escape_err', { m: String(e.reason && e.reason.message || e.reason).slice(0, 80) }); if (S) setTimeout(() => S.recover(), 1200); });
let last = 0, acc = [], chk = 0;
function loop(t) {
  requestAnimationFrame(loop); let dt = Math.min(.05, (t - last) / 1000 || .016); const raw = (t - last) / 1000; last = t; if (document.hidden || G.mode === 'card' && !G.dirty) return; step(dt); draw();
  // 느린 기기면 화질을 낮춘다
  if (!R.fixed && (G.mode === 'play' || G.mode === 'title') && raw < .4) { acc.push(raw); if (acc.length >= 45) { acc.sort((a, b) => a - b); const med = acc[22]; acc = []; if (++chk > 2 || med > 1 / 25) { const i = TIERS.indexOf(R.tier); if (med > 1 / 38) { if (i > 0) { R.setTier(i - 1); chk = 0; } else if (R.tier.dpr > .62) { R.tier.dpr -= .16; R.size(); chk = 0; } } } } }
}
boot().catch(e => { console.error(e); document.body.classList.add('nonet'); }); $('#reget').onclick = () => location.reload();
