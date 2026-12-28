// 출근길 인도 시험판: 이야기 없이 인도만 바로 걸어 본다 (street.html)
import * as T from '../../vendor/lib.js';
import { G, $, clearWaits, tickTweens, tickWaits, wrap } from '../core.js';
import { Render, TIERS, isTouch } from '../render.js';
import { Robot } from '../robot.js';
import { glb } from '../house.js';
import * as UI from '../ui.js';
import * as AU from '../audio.js';
import { makeStreet } from './play.js';
const { sfx } = AU;

let R; try { R = new Render($('#c')); } catch (e) { document.body.classList.add('nogl'); throw e; }
const rob = new Robot(), ST = makeStreet({ R, rob, test: 1 }), { S, A, W, cam, voice } = ST; let ready = false; if (AU.A.muted) document.body.classList.add('muted');
ST.dens = +new URLSearchParams(location.search).get('n') || 24;
const QN = { low: '낮음', mid: '중간', high: '높음' };
function title() { clearWaits(); ST.idle(); UI.mode('title'); UI.cls('hud', 0); AU.music('title', .7); }
async function start() { if (!ready) return; AU.unlock(); document.activeElement && document.activeElement.blur(); sfx('ui_ok'); A.fn = A.ft = 0; A.minF = 999; await ST.begin({ onEnd: card }); }
function card() {
  UI.mode('card'); S.st = 'card'; const d = $('#cS'); d.textContent = ''; const row = (a, b) => { const t = document.createElement('dt'), e = document.createElement('dd'); t.textContent = a; e.textContent = b; d.append(t, e); };
  row('걸린 시간', UI.fmt(A.t)); row('부딪힘', A.bumps + '번'); row('일부러 차임', (A.kicked || 0) + '번'); row('피한 발길질', (A.dodge || 0) + '번'); row('분실물 상자', A.box + '번'); row('비켜 준 사람', (A.f.clear || 0) + '명'); row('먼지통', A.got + '/5'); row('잘못 짚은 발자국', (A.miss || 0) + '번'); row('화면', `평균 ${Math.round(A.fn / Math.max(.1, A.ft))}fps, 최저 ${A.minF > 900 ? '-' : Math.round(A.minF)}fps, 화질 ${QN[R.tier.name]}`);
  $('#cD').textContent = A.bumps ? A.box ? '사람들은 끝까지 나를 못 봤다. 상자는 나를 봤다.' : '몇 번 차였지만, 아무도 나를 멈추지 못했다.' : '한 번도 안 부딪혔다. 아무도 내가 지나간 걸 모른다.'; sfx('stamp', .7); $('#cMain').focus({ preventScroll: true });
}

// ───── 불러오기
async function boot() {
  R.size(); cam.size(); const [, props] = await Promise.all([rob.load(), glb('props'), document.fonts ? Promise.race([document.fonts.load('40px Jua', '솔밭공원'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}) : 0]);
  rob.setTier({ shadow: 0 }); const iv = setInterval(() => { G.t += .02; tickWaits(); }, 20); await ST.build(props.scene); clearInterval(iv); title(); if (!R.fixed) R.bench(draw); else draw(); ready = true; const b = $('#start'); b.disabled = false; b.textContent = '걸어 보기'; if (!/debug=hold/.test(location.search)) requestAnimationFrame(loop);
  AU.grab(['title', 'snow', 'ui', 'ui_ok', 'motor', 'suction', 'bump_soft', 'bump_hard', 'boost', 'voice_blip', 'mumble_dad', 'mumble_mom', 'mumble_kid', 'snow_step', 'gulp', 'memory_in', 'jingle_start', 'jingle_done', 'jingle_error', 'box_fall', 'door_creak', 'stamp', 'swipe']);
}
let last = 0, slow = 0;
function step(dt) { G.t += dt; tickWaits(); tickTweens(dt); ST.step(dt); }
const draw = () => ST.draw();
const F = { n: 0, t: 0, w: 0 };
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000, dt = Math.min(.05, raw || .016); last = t; if (document.hidden || S.st === 'card') return; step(dt); draw();
  if (raw > 0 && raw < .5) { F.n++; F.t += raw; if (F.t > .5) { const f = F.n / F.t; F.n = F.t = 0; $('#fps').textContent = `시험판  ${Math.round(f)}fps  화질 ${QN[R.tier.name]}  사람 ${ST.crowd.p.length}`; if (S.st === 'play' && A.t > 1.5) { A.fn += f * .5; A.ft += .5; A.minF = Math.min(A.minF, f); } slow = f < 36 ? slow + 1 : 0; if (slow > 5 && !R.fixed && R.tier !== TIERS[0]) { slow = 0; R.setTier(TIERS.indexOf(R.tier) - 1); } } }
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
const den = [...document.querySelectorAll('.dens button')], pickD = n => { ST.dens = n; den.forEach(b => b.setAttribute('aria-checked', +b.dataset.n === n)); }; den.forEach(b => b.onclick = () => { AU.unlock(); sfx('ui'); pickD(+b.dataset.n); if (ready) title(); }); pickD(ST.dens);
$('#start').onclick = start; $('#cMain').onclick = start; $('#cHome').onclick = title; if (isTouch) $('#keys').textContent = '왼쪽을 밀어 움직이고, 오른쪽 단추를 쓴다'; else for (const [a, b] of [['WASD', '움직이기'], ['Space', '돌진'], ['E', '비키게'], ['Q', '멈추게']]) { const e = document.createElement('kbd'); e.textContent = a; $('#keys').append(e, b); }
addEventListener('resize', () => { R.size(); cam.size(); });
if (G.debug) Object.assign(window, { G, W, R, rob, cam, A, S, T, step, draw, voice, title, start, ST, crowd: () => ST.crowd });
boot().catch(e => { console.error(e); document.body.classList.add('nonet'); });
