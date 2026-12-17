/* 탁자위의 마을 3D — 시작 · 끝 · 루프 · 부팅 */
'use strict';

/* ───────── 시작 / 끝 ───────── */
const TIPS = [
  '✋ 사람을 집어 들어 보세요. 휙 놓으면 던져져요.',
  '🌧️ 비를 내리면 나무와 곡식이 자라고, 불이 꺼져요.',
  '👑 충성심은 사람이 많을수록, 영주님을 따를수록 빨리 차요.',
  '⚡ 좋아서든 무서워서든, 충성은 충성이에요.',
  () => `🔍 숨겨진 발견이 ${DISC.length}개 있어요. 탁자 위도 살펴보세요.`,
  () => VW < 700 ? '🤏 빈 땅을 끌면 이동, 두 손가락으로 확대해요.' : '🖱️ 빈 땅을 끌거나 WASD·방향키로 이동, 휠로 확대해요.',
];
function startGame(resumed) {
  started = true; auInit();
  $('#start').classList.add('hide');
  W.lastAct = resumed ? W.clock : 0;
  if (resumed) {
    log(`<b>${V.name}</b>로 돌아왔다.`, '');
    camTween = { t: 0, from: { ...C3 }, to: { tx: V.cx, ty: V.cy + 10, dist: C3.fitD * .5, pitch: .9, yaw: 0 }, dur: 1.2 };
    return;
  }
  const [a, b] = W.people;
  log('태초에 <b>탁자</b>가 있었다.', '');
  setTimeout(() => log(`<b>${J(a.name, '과/와')} ${b.name}</b>${batchim(b.name) ? '이' : '가'} 탁자 위에서 눈을 떴다.`, ''), 1200);
  setTimeout(() => { say(a, '…여긴 어디지?', 2.5, true); }, 600);
  setTimeout(() => { say(b, '거대한 컵이 있어', 2.5, true); }, 2200);
  TIPS.forEach((t, i) => setTimeout(() => { if (!ended) tip(typeof t === 'function' ? t() : t, 5200); }, 1500 + i * 6500));
  W.shake = 8; SFX.thud();
  camTween = { t: 0, from: { ...C3 }, to: { tx: V.cx, ty: V.cy + 10, dist: C3.fitD * (W.BW > 500 ? .5 : .5), pitch: .9, yaw: 0 }, dur: 1.8 };
  burst(W.BW / 2, W.BH, 30, 'dust', () => ({ x: rand(0, W.BW), vx: rand(-20, 20), vy: rand(0, 15), vz: rand(10, 30), max: 1.2, s: 3, c: 'rgba(230,210,180,.6)' }));
}
function godTitle() {
  const s = W.st;
  const permits = s.permits || 0, denies = s.denies || 0;
  const kind = s.blesses * 3 + s.rain * .5 + s.seeds * .25 + s.sheep * .8 + s.humans * 2.5 + permits * 1.2;
  const wrath = s.bolts * 2 + s.meteors * 6 + s.wolves * 2.5 + s.kills * 1.5 + denies * 1.5;
  const play = s.throws * 1.6 + s.offtable * 3 + s.coffee * 5;
  const pop = W.people.length;
  const total = kind + wrath + play;
  if (total < 6) return ['낮잠 자는 영주', '하늘은 대체로 조용했다. 사람들은 알아서 잘 살았다.'];
  if (pop === 0) return wrath > kind ? ['폐허의 영주', '탁자 위에는 아무도 남지 않았다.'] : ['운이 없던 영주', '좋은 뜻이었다. 아마도.'];
  if (kind > 0 && wrath > 0 && Math.min(kind, wrath) / Math.max(kind, wrath) > .7) return ['변덕쟁이 영주', '사람들은 영주님을 따랐고, 동시에 무서워했다.'];
  const m = Math.max(kind, wrath, play);
  if (m === play) return s.coffee ? ['커피를 좋아하는 영주', '컵 근처에는 아무도 가지 않는다.'] : s.offtable ? ['중력을 가르치는 영주', '사람들은 탁자 끝을 두려워한다.'] : ['장난꾸러기 영주', '사람들은 하늘을 볼 때 조금 긴장한다.'];
  if (m === wrath) {
    const a = [[s.bolts * 2, ['번개 영주', '사람들은 맑은 날에도 하늘을 살핀다.']], [s.meteors * 6, ['하늘을 떨어뜨리는 영주', '불타는 돌은 전설이 되었다.']], [s.wolves * 2.5, ['늑대를 부리는 영주', '밤마다 문을 꼭 잠근다.']], [s.kills * 1.5, ['폭군', '사람들은 무릎부터 꿇는다.']], [denies * 1.5, ['깐깐한 영주', '사람들은 집 하나 지을 때도 눈치를 본다.']]];
    return a.sort((x, y) => y[0] - x[0])[0][1];
  }
  const a = [[s.rain * .5, ['단비 영주', '비가 오면 사람들은 하늘에 손을 흔든다.']], [s.blesses * 3, ['자비로운 영주', '사람들은 아침마다 깃발에 인사를 한다.']], [s.seeds * .25, ['숲의 영주', '마을은 나무 냄새가 난다.']], [s.sheep * .8, ['양치기 영주', '양이 사람보다 많아졌다.']], [s.humans * 2.5, ['흙을 빚는 영주', '사람들은 자기가 흙이었다는 걸 기억한다.']], [permits * 1.2, ['허락의 영주', '사람들은 뭘 짓든 먼저 영주님께 여쭌다.']]];
  return a.sort((x, y) => y[0] - x[0])[0][1];
}
function interview() {
  const s = W.st, alive = W.people.filter(p => p.age >= 1);
  if (!W.people.length) return null;
  const p = pick(alive.length ? alive : W.people);
  const opts = [];
  if (s.throws >= 3) opts.push('하늘에서 손이 내려와서 저를 집어 던졌어요. 근데 솔직히 좀 재밌었어요.');
  if (s.bolts >= 3) opts.push('번개 칠 때마다 무릎부터 꿇어요. 이제 습관이 됐어요.');
  if (s.meteors) opts.push('하늘이 무너져도 솟아날 구멍은… 운석이 만들어 주더라고요.');
  if ((s.permits || 0) >= 3) opts.push('집 하나 짓는 것도 영주님께 먼저 여쭤봐요. 허락해 주시면 정말 기뻐요.');
  if ((s.denies || 0) >= 1) opts.push('지난번엔 안 된다고 하셨어요. …영주님 뜻이니까요. 다음엔 되겠죠?');
  if (s.blesses >= 2) opts.push('우리 영주님은 좋은 분이에요. 아마도요.');
  if (s.rain > 15) opts.push('비가 오면 곡식이 쑥쑥 자라요. 하늘이 우리 편이에요.');
  if (s.wolves) opts.push('늑대는 왜 자꾸 하늘에서 떨어지는 거죠?');
  if (s.coffee) opts.push('검은 호수엔 절대 가까이 가지 마세요.');
  if (s.offtable) opts.push('탁자 끝에 가면 안 돼요. 거기서 돌아온 사람은 없어요.');
  if (s.seeds > 20) opts.push('자고 일어나면 나무가 생겨 있어요.');
  if (!opts.length) opts.push('영주님이요? 그런 분이 있긴 해요? 저흰 그냥 열심히 살았어요.');
  return { name: p.name, age: p.age < 1 ? '아기' : '마을 사람', text: pick(opts) };
}
function endGame() {
  ended = true; endAct(true); W.cloud.on = false;
  const [title, sub] = godTitle();
  const s = W.st, iv = interview();
  const big = W.chron.filter(c => c.kind && c.text).slice(-6);
  const nFound = Object.keys(found).length;
  const card = $('#endCard');
  card.innerHTML = `
    ${W.extended ? '' : '<p class="kicker">5분이 지났습니다</p>'}
    <p class="god-sub" style="margin:6px 0 0">${V.name}의 사람들은 당신을</p>
    <p class="god">「${title}」</p>
    <p class="god-sub">${batchim(title) ? '이' : ''}라 불렀다. ${sub}</p>
    <div class="grid">
      <div><b>${W.people.length}</b><span>지금 인구</span></div>
      <div><b>${s.maxPop}</b><span>최대 인구</span></div>
      <div><b>${s.births}</b><span>태어난 아기</span></div>
      <div><b>${W.houses.filter(h => h.built).length}</b><span>집</span></div>
      <div><b>${s.deaths}</b><span>떠난 사람</span></div>
      <div><b>${s.throws}</b><span>던진 횟수</span></div>
    </div>
    <p class="sec">인구 변화</p><canvas id="popGraph"></canvas>
    ${big.length ? `<p class="sec">연대기</p><div class="chron">${big.map(c => `<p><em>${c.d}</em>${c.text}</p>`).join('')}</div>` : ''}
    ${iv ? `<p class="sec">마을 사람 인터뷰</p><p class="quote">"${iv.text}"<small>— ${iv.name} (${iv.age})</small></p>` : ''}
    <p class="sec">발견 ${nFound}/${DISC.length}</p>
    <div class="disc">${DISC.map(d => found[d[0]] ? `<span class="got" title="${d[2]}">${d[1]}</span>` : '<span>???</span>').join('')}</div>
    <div class="btns">
      <button class="btn" id="more">5분만 더</button>
      <button class="btn sub" id="again">새 세상</button>
      <button class="btn sub sm" id="saveq">💾 저장하고 나가기</button>
      <button class="btn sub sm" id="share">결과 복사</button>
    </div>`;
  $('#end').classList.remove('hide');
  SFX.chime();
  // 그래프
  const g = $('#popGraph'), d = Math.min(2, devicePixelRatio || 1); g.width = g.clientWidth * d; g.height = 60 * d;
  const gx = g.getContext('2d'), hist = W.popHist.concat([W.people.length]), mx = Math.max(4, ...hist);
  gx.scale(d, d); const gw = g.clientWidth;
  gx.beginPath(); hist.forEach((v, i) => { const x = 8 + i / Math.max(1, hist.length - 1) * (gw - 16), y = 52 - v / mx * 42; i ? gx.lineTo(x, y) : gx.moveTo(x, y); });
  gx.strokeStyle = '#ff5a3c'; gx.lineWidth = 2.5; gx.lineJoin = 'round'; gx.stroke();
  gx.lineTo(gw - 8, 52); gx.lineTo(8, 52); gx.fillStyle = 'rgba(255,90,60,.12)'; gx.fill();
  gx.fillStyle = '#a0896c'; gx.font = '11px Jua, sans-serif'; gx.fillText(`최고 ${mx}명`, 10, 12);
  $('#more').onclick = () => { $('#end').classList.add('hide'); W.limit = W.clock + GAME_LEN; W.extended++; ended = false; log(W.extended > 1 ? '…진짜 5분만 더.' : '5분만 더 지켜보기로 했다.', ''); };
  $('#saveq').onclick = () => { ended = false; started = true; saveAndExit(); };
  $('#again').onclick = () => { $('#end').classList.add('hide'); newGame(); startGame(); };
  $('#share').onclick = () => {
    const t = `🏝️ 탁자위의 마을\n${V.name}의 사람들은 나를 「${title}」${batchim(title) ? '이' : ''}라 불렀다.\n최대 인구 ${s.maxPop}명 · 아기 ${s.births}명 · 던진 횟수 ${s.throws}번 · 발견 ${nFound}/${DISC.length}\nhttps://5bunman.kr/table-village/`;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('📋 복사했어요')).catch(() => toast('복사가 안 돼요 🥲'));
  };
}
function newGame() {
  ended = false; C3.ready = false; camTween = null;
  genWorld(); W.found = {}; build3D(); layout(); renderTerrain(); logEl.innerHTML = '';
  selectTool('hand', true);
}

/* ───────── 루프 ───────── */
let last = performance.now(), camTween = null;
function stepCam(dt) {
  if (!camTween) return;
  const c = camTween; c.t = Math.min(1, c.t + dt / c.dur); const e = c.t < .5 ? 2 * c.t * c.t : 1 - Math.pow(-2 * c.t + 2, 2) / 2;
  for (const k of ['tx', 'ty', 'dist', 'pitch', 'yaw']) C3[k] = lerp(c.from[k], c.to[k], e);
  camClamp();
  if (c.t >= 1) camTween = null;
}
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; T = now / 1000;
  if (!paused) {
    stepCam(dt); camKeys(dt);
    if (started && !ended) update(dt);
    else { updParts(dt); for (const s of W.shadows) s.x += s.v * dt * .5; if (W.dirty) renderTerrain(); }
    fxTick(dt);
    hudT -= dt; if (hudT <= 0) { hudT = .25; updateHud(); }
  }
  camApply(); render3D(dt); drawUI();
  requestAnimationFrame(frame);
}
buildTools();
init3D();
newGame();
layout();
$('#pq').addEventListener('click', focusAsk);
$('#saveExit').addEventListener('click', saveAndExit);
const sv = saveInfo();
if (sv) { const r = $('#resume'); r.style.display = ''; r.innerHTML = `이어하기<small>${sv.name} · ${sv.day}일째 · 인구 ${sv.pop}명</small>`;
  r.addEventListener('click', () => { auInit(); try { loadGame(); startGame(true); } catch (e) { console.error(e); toast('저장을 불러오지 못했어요 🥲', 2400); r.style.display = 'none'; newGame(); } }); }
$('#pyes').addEventListener('click', () => { const s = pendingAsks()[0]; if (s) approve(s); });
$('#pno').addEventListener('click', () => { const s = pendingAsks()[0]; if (s) deny(s); });
$('#go').addEventListener('click', () => { auInit(); startGame(); });
requestAnimationFrame(frame);
window.__tv = { toScreen, toWorld, C3, camClamp, camApply, get world3() { return world3; }, THREE, pause: v => { paused = v; }, get W() { return W; }, get V() { return V; }, update, startGame, endGame, doPower, lightning, bless, selectTool, spend: c => spend(c) };
