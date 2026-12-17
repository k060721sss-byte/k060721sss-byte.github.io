'use strict';
// =====================================================================
//  유닛 그림 조립 — 따로 뽑은 파츠(몸통·무기·그 밖의 것)를 합쳐서 그림
//
//  파츠 넣기:  img/src_parts/<unit>/body.png, weapon.png, (선택) shield.png …
//              → python tools/make_parts.py  (배경 제거·정리, img/parts/ 에 저장)
//  위치 맞추기: tools/조립.html 에서 끌어서 맞춘 뒤 나온 값을 아래 ART 에 붙여넣기
//
//  좌표 단위: 몸통 그림 높이 = 1, 몸통 발바닥 가운데 = (0,0), 오른쪽(+x)이 앞, 위가 -y
//  height : 화면에 그릴 몸 높이 (유닛 반지름 r의 배수)
//  weapon.hand : 몸통 위에서 무기를 쥐는 자리
//  weapon.grip : 무기 그림 안에서 쥐는 자리 (그림 너비·높이에 대한 0~1 비율)
//  weapon.size : 무기 그림 긴 변의 길이 (몸 높이 = 1)
//  weapon.tilt : 가만히 있을 때 무기 기울기 (도, + = 시계방향)
//  weapon.anim : 공격 동작 — chop(등 뒤로 들었다 내려찍기) / slash(뒤로 젖혔다 앞으로 베기)
//                bow(위로 겨눴다 반동) / staff(앞으로 기울이기) / thrust(앞으로 찌르기)
//  extras.<이름> : 그 밖의 파츠. at = 파츠 가운데 위치, size = 긴 변 길이, front = 몸 앞에 그릴지
// =====================================================================
const ART = {
  // 2026-12-04 새 그림체: 6종 모두 장비까지 든 한 장 그림 (무기 따로 없음)
  //  foot : 그림 너비 중 발 가운데 위치 (0~1). 무기가 오른쪽에 붙어 있어 몸이 왼쪽으로 치우침
  knight:  { height: 3.9, foot: 0.36, rig: 'knight' },
  shield:  { height: 3.6, foot: 0.33, rig: 'shield' },
  healer:  { height: 4.3, foot: 0.36, rig: 'healer' },
  archer:  { height: 4.3, foot: 0.42, rig: 'archer' },
  turtle:  { height: 2.3, rig: 'turtle' },
  gorilla: { height: 3.1, rig: 'gorilla' },
};
// ART 에 없는 유닛에 파츠가 생기면 이 값으로 시작
const ART_DEFAULT = { height: 3.0,
  weapon: { hand: [0.38, -0.42], grip: [0.5, 0.8], size: 0.6, tilt: 0, anim: 'slash' } };
const EXTRA_DEFAULT = { at: [0, -0.5], size: 0.4, front: true };

const ARTS = {};
// "팀색 몸" 켰을 때 그림 위에 덧칠하는 팀 색 (6종 모두 같은 방식)
const TEAM_TINT = { red: '#e0443a', blue: '#3a6fe0' };
const TINT_ALPHA = 0.38;   // 불러온 그림: ARTS[type] = { ready, cfg, parts: { body, weapon, … } }

function artConfig(type) {
  const c = ART[type] || ART_DEFAULT;
  return { height: c.height, foot: c.foot ?? 0.5, rig: (c.rig && RIGS[c.rig]) || null, weapon: { ...ART_DEFAULT.weapon, ...c.weapon }, extras: c.extras || {} };
}

// 그림 모양 그대로 한 가지 색으로 칠한 판 (피격 흰색 번쩍, 저체력 어둡게 용)
function silhouette(img, color) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

// base: index.html 기준 경로 ('' 또는 '../')
function loadArt(base = '', onReady) {
  if (typeof PART_FILES === 'undefined') { console.warn('img/parts/parts.js 없음 — 도형으로 그림'); return; }
  for (const [type, files] of Object.entries(PART_FILES)) {
    const A = ARTS[type] = { ready: false, cfg: artConfig(type), parts: {} };
    const jobs = [];
    for (const [name, [w, h]] of Object.entries(files)) {
      const P = A.parts[name] = { w, h, img: null, white: null, black: null, tint: {} };
      const variants = [''];   // 팀색은 덧칠로 처리 (예전 _red·_blue·_dark 그림은 안 씀)
      for (const v of variants) {
        jobs.push(new Promise(res => {
          const im = new Image();
          im.onload = () => {
            if (v === '' && name === 'body' && A.cfg.rig) A.rig = buildRig(im, A.cfg.rig);
            if (v === '') { P.img = im; P.white = silhouette(im, '#fff'); P.black = silhouette(im, '#140a0a');
              for (const [t, col] of Object.entries(TEAM_TINT)) P.tint[t] = silhouette(im, col); }
            else P['img' + v] = im;
            res(true);
          };
          im.onerror = () => { console.warn(`그림 없음: ${im.src}`); res(false); };
          im.src = `${base}img/parts/${type}_${name}${v}.png`;
        }));
      }
    }
    Promise.all(jobs).then(ok => {
      A.ready = ok.every(Boolean) && !!A.parts.body;
      if (onReady) onReady(type);
    });
  }
}

// 무기 회전각 (라디안, 오른쪽을 볼 때 기준 / +면 시계방향). p = 공격 진행도 0→1 (판정은 0.5)
function weaponSwing(anim, p, idle) {
  if (p <= 0) return idle;
  const lerp = (x, y, t) => x + (y - x) * t;
  switch (anim) {
    case 'chop':   // 칼끝이 아래인 그림 기준: 등 뒤로 들어올렸다가 머리 위로 넘겨 내려찍고 한 바퀴 돌아 제자리
      if (p < 0.35) return lerp(0, 2.4, p / 0.35);
      if (p < 0.6) return lerp(2.4, 5.6, (p - 0.35) / 0.25);
      return lerp(5.6, Math.PI * 2, (p - 0.6) / 0.4);
    case 'slash':  // 칼끝이 위인 그림 기준: 뒤로 젖혔다가 앞아래로 크게 벰
      if (p < 0.35) return lerp(0, -1.1, p / 0.35);
      if (p < 0.55) return lerp(-1.1, 2.0, (p - 0.35) / 0.2);
      return lerp(2.0, 0, (p - 0.55) / 0.45);
    case 'bow':    // 살짝 위로 겨눴다가(쏘는 순간 p=0.5) 반동으로 흔들리며 내려옴
      if (p < 0.5) return lerp(0, -0.35, p / 0.5);
      return -0.35 * (1 - (p - 0.5) / 0.5) + Math.sin((p - 0.5) * 18) * 0.08 * (1 - p);
    case 'thrust': // 회전 없음 (찌르기는 weaponShift 로)
      return idle * 0.3;
    default:       // staff: 앞으로 기울였다 돌아옴
      return Math.sin(p * Math.PI) * 0.5;
  }
}
// 찌르기용 앞뒤 이동 (몸 높이 단위)
function weaponShift(anim, p) {
  if (anim !== 'thrust' || p <= 0) return 0;
  return p < 0.3 ? -0.12 * p / 0.3 : p < 0.5 ? -0.12 + 0.42 * (p - 0.3) / 0.2 : 0.3 * (1 - (p - 0.5) / 0.5);
}

// 파츠 하나의 그릴 크기 (긴 변 = size)
const P_TINT_OK = (P, t) => !!(P.tint && P.tint[t]);

function partSize(P, size) {
  const k = size / Math.max(P.w, P.h);
  return [P.w * k, P.h * k];
}

/**
 * 조립된 유닛을 그림. ctx 는 미리 발바닥 위치로 옮기고, 몸 높이가 1이 되게 늘리고,
 * 오른쪽을 보도록(왼쪽이면 x 뒤집기) 맞춰둔 상태여야 함.
 * o: { team: 'red'|'blue'|null (팀색 덧칠), p: 공격 진행도, idle: 가만히 흔들림 각도, dark: 0~1, flash: 0~1 }
 */
function drawArt(ctx, type, o) {
  const A = ARTS[type];
  const cfg = A.cfg, Wc = cfg.weapon;
  const body = A.parts.body, wpn = A.parts.weapon;
  const bodyW = body.w / body.h;
  const ang = (Wc.tilt || 0) * Math.PI / 180 + weaponSwing(Wc.anim, o.p, o.idle || 0);
  const shift = weaponShift(Wc.anim, o.p);
  // 칼을 등 뒤로 들어올리는 동안엔 무기를 몸 뒤에 그림
  const behind = Wc.anim === 'chop' && o.p > 0 && o.p < 0.42;

  const pick = (P, kind) => kind === 'white' ? P.white : kind === 'black' ? P.black
    : kind === 'tint' ? P.tint[o.team] : P.img;
  const drawExtras = (front, kind) => {
    for (const [name, e0] of Object.entries(cfg.extras)) {
      const P = A.parts[name]; if (!P) continue;
      const e = { ...EXTRA_DEFAULT, ...e0 };
      if (!!e.front !== front) continue;
      const [w, h] = partSize(P, e.size);
      ctx.drawImage(pick(P, kind), e.at[0] - w / 2, e.at[1] - h / 2, w, h);
    }
  };
  const drawWeapon = kind => {
    if (!wpn) return;
    const [w, h] = partSize(wpn, Wc.size);
    ctx.save();
    ctx.translate(Wc.hand[0] + shift, Wc.hand[1]);
    ctx.rotate(ang);
    ctx.drawImage(pick(wpn, kind), -Wc.grip[0] * w, -Wc.grip[1] * h, w, h);
    ctx.restore();
  };
  const drawAll = kind => {
    drawExtras(false, kind);
    if (behind) drawWeapon(kind);
    if (A.rig) drawRig(ctx, A, o, kind, bodyW);
    else ctx.drawImage(pick(body, kind), -bodyW * cfg.foot, -1, bodyW, 1);
    drawExtras(true, kind);
    if (!behind) drawWeapon(kind);
  };

  const base = ctx.globalAlpha;
  // 무기 따로 없는 한 장 그림: 공격할 때 발을 축으로 앞으로 살짝 숙임
  if (!wpn && o.p > 0) ctx.rotate(Math.sin(o.p * Math.PI) * (cfg.rig ? 0.05 : 0.16));
  drawAll('');
  if (o.team && P_TINT_OK(body, o.team)) { ctx.globalAlpha = base * TINT_ALPHA; drawAll('tint'); }
  if (o.dark > 0) { ctx.globalAlpha = base * o.dark; drawAll('black'); }
  if (o.flash > 0) { ctx.globalAlpha = base * o.flash; drawAll('white'); }
  ctx.globalAlpha = base;
}

// =====================================================================
//  파츠 리깅 — 한 장 그림을 실행 중에 머리·팔·다리로 잘라 관절마다 돌려 움직임
//  좌표: 몸통 그림 픽셀 (base 크기 기준, 그림 크기가 달라도 비율로 맞춤)
//  part: poly(잘라낼 영역) · pivot(관절) · keep(관절 둘레를 몸통에도 남길 반지름 — 돌려도 구멍 안 보이게)
//        hole(false면 몸통에서 안 지움) · z(-1 = 몸통 뒤, 1 = 앞) · kind(leg|arm|head) · phase(걷기 위상, 라디안) · amp(걷기 흔들림 크기) · attack(공격 때 휘두름)
// =====================================================================
const RIGS = {
  gorilla: { base: [240, 220], parts: [
    { name: 'hindFar', kind: 'leg', z: -1, phase: 0, amp: 0.18, pivot: [88, 160], keep: 18,
      poly: [[70, 165], [108, 158], [112, 220], [66, 220]] },
    { name: 'hind', kind: 'leg', z: 1, phase: Math.PI, amp: 0.2, pivot: [30, 112], keep: 24,
      poly: [[0, 100], [52, 98], [62, 160], [52, 220], [0, 220]] },
    { name: 'armBig', kind: 'arm', z: 1, phase: 0, amp: 0.16, pivot: [128, 118], keep: 26,
      poly: [[92, 128], [150, 112], [172, 150], [172, 220], [104, 220], [96, 175]] },
    { name: 'arm', kind: 'arm', z: 1, phase: Math.PI, amp: 0.2, pivot: [186, 108], keep: 20,
      swing: [[0, 0], [0.4, -0.7], [0.55, 0.18], [1, 0]],
      poly: [[150, 114], [165, 100], [205, 93], [240, 100], [240, 220], [186, 220], [186, 202], [176, 168], [162, 128], [156, 122]] },
    { name: 'head', kind: 'head', z: 1, pivot: [168, 78], keep: 16, hole: false,
      poly: [[140, 0], [215, 0], [218, 88], [178, 92], [150, 70], [138, 30]] },
  ] },
  knight: { base: [207, 220], parts: [
    { name: 'legBack', kind: 'leg', z: -1, phase: 0, amp: 0.32, pivot: [55, 150], keep: 12,
      poly: [[28, 150], [80, 148], [82, 178], [72, 220], [20, 220], [26, 178]] },
    { name: 'leg', kind: 'leg', z: 1, phase: Math.PI, amp: 0.32, pivot: [125, 146], keep: 12,
      poly: [[98, 146], [150, 140], [158, 175], [168, 220], [104, 220], [100, 178]] },
    { name: 'head', kind: 'head', z: 1, pivot: [95, 78], keep: 0, hole: false,
      poly: [[20, 0], [130, 0], [130, 75], [98, 84], [70, 72], [20, 42]] },
    { name: 'sword', kind: 'weapon', z: 1, phase: Math.PI, amp: 0.1, pivot: [162, 72], keep: 0,
      swing: [[0, 0], [0.35, 0.7], [0.55, -1.4], [0.75, -0.9], [1, 0]],
      poly: [[144, 22], [196, 22], [206, 80], [207, 200], [176, 200], [158, 92], [144, 72]] },
  ] },
  shield: { base: [255, 205], parts: [
    { name: 'legBack', kind: 'leg', z: -1, phase: 0, amp: 0.25, pivot: [50, 142], keep: 12,
      poly: [[18, 142], [82, 140], [80, 205], [12, 205]] },
    { name: 'leg', kind: 'leg', z: 1, phase: Math.PI, amp: 0.25, pivot: [128, 142], keep: 12,
      poly: [[98, 142], [158, 140], [162, 205], [104, 205]] },
    { name: 'head', kind: 'head', z: 1, pivot: [110, 80], keep: 0, hole: false,
      poly: [[70, 8], [150, 22], [152, 70], [112, 86], [74, 70]] },
    { name: 'shield', kind: 'weapon', z: 1, phase: Math.PI, amp: 0.05, pivot: [170, 95], keep: 0,
      swing: [[0, 0], [0.4, 0.1], [0.55, -0.12], [1, 0]], push: [[0, 0], [0.4, -0.04], [0.55, 0.16], [1, 0]],
      poly: [[153, 5], [252, 12], [250, 192], [172, 186], [153, 165]] },
  ] },
  healer: { base: [204, 220], parts: [
    { name: 'legBack', kind: 'leg', z: -1, phase: 0, amp: 0.22, pivot: [48, 168], keep: 0,
      poly: [[24, 170], [74, 170], [76, 220], [20, 220]] },
    { name: 'leg', kind: 'leg', z: 1, phase: Math.PI, amp: 0.22, pivot: [100, 168], keep: 0,
      poly: [[76, 170], [126, 170], [132, 216], [76, 216]] },
    { name: 'head', kind: 'head', z: 1, pivot: [100, 92], keep: 0, hole: false,
      poly: [[48, 28], [92, 26], [128, 54], [124, 90], [100, 96], [58, 72]] },
    { name: 'staff', kind: 'weapon', z: 1, phase: Math.PI, amp: 0.08, pivot: [153, 110], keep: 0,
      swing: [[0, 0], [0.4, -0.4], [0.6, 0.15], [1, 0]], push: [[0, 0], [0.4, -0.04], [0.6, 0.02], [1, 0]],
      poly: [[128, 5], [196, 5], [196, 62], [168, 92], [162, 196], [138, 196], [146, 82], [128, 48]] },
  ] },
  archer: { base: [194, 220], parts: [
    { name: 'legBack', kind: 'leg', z: -1, phase: 0, amp: 0.28, pivot: [58, 165], keep: 0,
      poly: [[36, 168], [74, 168], [64, 220], [26, 220]] },
    { name: 'leg', kind: 'leg', z: 1, phase: Math.PI, amp: 0.28, pivot: [92, 165], keep: 0,
      poly: [[76, 168], [112, 168], [122, 216], [80, 216]] },
    { name: 'head', kind: 'head', z: 1, pivot: [85, 88], keep: 0, hole: false,
      poly: [[38, 24], [110, 34], [110, 80], [86, 92], [56, 70]] },
    { name: 'bow', kind: 'weapon', z: 1, phase: Math.PI, amp: 0.05, pivot: [124, 70], keep: 0,
      swing: [[0, 0], [0.45, -0.14], [0.55, 0.08], [1, 0]], push: [[0, 0], [0.45, -0.04], [0.55, 0.03], [1, 0]],
      poly: [[118, 0], [194, 0], [194, 212], [118, 212], [118, 80], [102, 80], [102, 60], [118, 60]] },
  ] },
  turtle: { base: [380, 208], parts: [
    { name: 'legFar', kind: 'leg', z: -1, phase: 0, amp: 0.12, pivot: [142, 165], keep: 0,
      poly: [[122, 165], [162, 165], [166, 192], [122, 192]] },
    { name: 'legBack', kind: 'leg', z: 1, phase: Math.PI, amp: 0.16, pivot: [60, 140], keep: 16,
      poly: [[18, 142], [96, 136], [86, 200], [24, 200], [0, 160]] },
    { name: 'leg', kind: 'leg', z: 1, phase: 0, amp: 0.16, pivot: [246, 136], keep: 18,
      poly: [[198, 140], [300, 134], [312, 200], [232, 208], [194, 182]] },
    { name: 'head', kind: 'head', z: 1, pivot: [262, 100], keep: 0, hole: false,
      swing: [[0, 0], [0.4, -0.12], [0.55, 0.12], [1, 0]], push: [[0, 0], [0.4, -0.03], [0.55, 0.06], [1, 0]],
      poly: [[255, 38], [380, 52], [380, 122], [300, 134], [255, 122]] },
  ] },
};

// 공격 키프레임 보간: frames = [[p, 값], …]
function rigKey(frames, p) {
  if (!frames || p <= 0) return 0;
  for (let i = 1; i < frames.length; i++) {
    const [p1, v1] = frames[i], [p0, v0] = frames[i - 1];
    if (p <= p1) return v0 + (v1 - v0) * (p - p0) / (p1 - p0);
  }
  return frames[frames.length - 1][1];
}

// 파츠 하나: 원본에서 poly 영역만 남긴 캔버스
function rigPart(img, poly, sx, sy) {
  // 영역(채우기)과 가장자리(선)를 합친 마스크로 자름
  const m = document.createElement('canvas');
  m.width = img.naturalWidth; m.height = img.naturalHeight;
  const mg = m.getContext('2d');
  mg.beginPath(); poly.forEach(([x, y], i) => (i ? mg.lineTo(x * sx, y * sy) : mg.moveTo(x * sx, y * sy))); mg.closePath();
  mg.fill(); mg.lineJoin = 'round'; mg.lineWidth = 3 * sx; mg.stroke();
  const c = document.createElement('canvas');
  c.width = m.width; c.height = m.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(m, 0, 0);
  return c;
}

function buildRig(img, R) {
  const sx = img.naturalWidth / R.base[0], sy = img.naturalHeight / R.base[1];
  const mk = c => ({ img: c, white: silhouette(c, '#fff'), black: silhouette(c, '#140a0a'),
    tint: Object.fromEntries(Object.entries(TEAM_TINT).map(([t, col]) => [t, silhouette(c, col)])) });
  // 몸통 = 원본 − 파츠 영역 + 관절 둘레(keep)
  const torso = document.createElement('canvas');
  torso.width = img.naturalWidth; torso.height = img.naturalHeight;
  const g = torso.getContext('2d');
  g.drawImage(img, 0, 0);
  const path = poly => { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x * sx, y * sy) : g.moveTo(x * sx, y * sy))); g.closePath(); };
  g.globalCompositeOperation = 'destination-out';
  for (const p of R.parts) { if (p.hole === false) continue; path(p.poly); g.fill(); }   // hole:false = 몸통에서 안 지움 (머리처럼 조금만 움직이는 파츠)
  g.globalCompositeOperation = 'source-over';
  // 지운 경계선은 몸통에도 다시 그려서, 파츠와 몸통 사이에 투명한 틈이 안 생기게
  for (const p of R.parts) {
    const m = document.createElement('canvas'); m.width = torso.width; m.height = torso.height;
    const mg = m.getContext('2d');
    mg.beginPath(); p.poly.forEach(([x, y], i) => (i ? mg.lineTo(x * sx, y * sy) : mg.moveTo(x * sx, y * sy))); mg.closePath();
    mg.lineWidth = 3 * sx; mg.lineJoin = 'round'; mg.stroke();
    mg.globalCompositeOperation = 'source-in'; mg.drawImage(img, 0, 0);
    g.drawImage(m, 0, 0);
  }
  for (const p of R.parts) {
    if (!p.keep) continue;
    g.save(); path(p.poly); g.clip();
    g.beginPath(); g.arc(p.pivot[0] * sx, p.pivot[1] * sy, p.keep * sx, 0, Math.PI * 2); g.clip();
    g.drawImage(img, 0, 0); g.restore();
  }
  return {
    base: R.base, torso: mk(torso),
    parts: R.parts.map(p => ({ ...p, pv: [p.pivot[0] / R.base[0], p.pivot[1] / R.base[1]], art: mk(rigPart(img, p.poly, sx, sy)) })),
  };
}

// 관절 각도 (라디안, + = 시계방향 = 오른쪽 보는 그림에서 앞쪽 아래로)
function rigAngle(p, o) {
  const walk = o.moving ? Math.sin((o.walk || 0) + (p.phase || 0)) : 0;
  const breathe = Math.sin((o.time || 0) * 2 + (p.phase || 0));
  if (p.kind === 'head') {
    const nod = p.swing ? rigKey(p.swing, o.p) : (o.p > 0 ? Math.sin(o.p * Math.PI) * 0.1 : 0);
    return (o.moving ? Math.sin((o.walk || 0) * 2) * 0.04 : breathe * 0.02) + nod;
  }
  return walk * (p.amp || 0.25) + (o.moving ? 0 : breathe * 0.02) + rigKey(p.swing, o.p);
}
// 다리·팔이 앞으로 나갈 때 살짝 들어올림 (몸 높이 단위)
function rigLift(p, o) {
  if (!o.moving || p.kind === 'head' || p.kind === 'weapon') return 0;
  return Math.max(0, Math.sin((o.walk || 0) + (p.phase || 0) + Math.PI / 2)) * 0.025;
}

function drawRig(ctx, A, o, kind, bodyW) {
  const R = A.rig, x0 = -bodyW * A.cfg.foot;
  const pk = P => kind === 'white' ? P.white : kind === 'black' ? P.black : kind === 'tint' ? P.tint[o.team] : P.img;
  const part = p => {
    const px = x0 + p.pv[0] * bodyW, py = -1 + p.pv[1];
    ctx.save();
    ctx.translate(px + rigKey(p.push, o.p), py - rigLift(p, o));
    ctx.rotate(rigAngle(p, o));
    ctx.drawImage(pk(p.art), x0 - px, -1 - py, bodyW, 1);
    ctx.restore();
  };
  for (const p of R.parts) if (p.z < 0) part(p);
  ctx.drawImage(pk(R.torso), x0, -1, bodyW, 1);
  for (const p of R.parts) if (p.z >= 0) part(p);
}

// =====================================================================
//  프레임 애니메이션 — 영상에서 뽑은 연속 그림 (img/anim/<유닛>_<동작>.png 가로 띠)
//  ANIM_FILES (img/anim/anim.js, tools/make_anim.py 가 만듦):
//    { 유닛: { foot: 발 가운데 x 비율, height: 몸 높이 배수, clips: { walk|attack|idle: { n, w, h, fps, hit } } } }
//  walk  : 걸음 위상(o.walk, 2π = 한 주기)에 맞춰 넘김
//  attack: 공격 진행도 o.p(0→1)에 맞춰 넘김. hit = 때리는 순간의 진행도
//  idle  : 시간에 맞춰 반복
// =====================================================================
const ANIMS = {};
function loadAnims(base = '') {
  if (typeof ANIM_FILES === 'undefined') return;
  for (const [type, cfg] of Object.entries(ANIM_FILES)) {
    const S = ANIMS[type] = { ready: false, cfg, clips: {} };
    const jobs = Object.entries(cfg.clips).map(([name, c]) => new Promise(res => {
      const im = new Image();
      im.onload = () => {
        S.clips[name] = { ...c, img: im, white: silhouette(im, '#fff'), black: silhouette(im, '#140a0a'),
          tint: Object.fromEntries(Object.entries(TEAM_TINT).map(([t, col]) => [t, silhouette(im, col)])) };
        res(true);
      };
      im.onerror = () => { console.warn(`애니 그림 없음: ${im.src}`); res(false); };
      im.src = `${base}img/anim/${type}_${name}.png`;
    }));
    Promise.all(jobs).then(ok => { S.ready = ok.every(Boolean) && !!S.clips.walk; });
  }
}
const animReady = type => ANIMS[type] && ANIMS[type].ready;

// 지금 그릴 동작과 프레임 번호
function animFrame(S, o) {
  const C = S.clips;
  if (o.p > 0 && C.attack) return [C.attack, Math.min(C.attack.n - 1, Math.floor(o.p * C.attack.n))];
  if (o.moving || !C.idle) {
    const c = o.running && C.run ? C.run : C.walk, ph = ((o.walk || 0) / (Math.PI * 2)) % 1;
    return [c, Math.floor((ph < 0 ? ph + 1 : ph) * c.n) % c.n];
  }
  const c = C.idle;
  return [c, Math.floor((o.time || 0) * (c.fps || 12)) % c.n];
}

// ctx 는 drawArt 와 같은 상태 (발바닥 원점, 몸 높이 1, 오른쪽 보기)
function drawAnim(ctx, type, o) {
  const S = ANIMS[type];
  const [c, f] = animFrame(S, o);
  const w = c.w / c.h;
  const x0 = -w * S.cfg.foot;
  const one = img => ctx.drawImage(img, f * c.w, 0, c.w, c.h, x0, -1, w, 1);
  const base = ctx.globalAlpha;
  one(c.img);
  if (o.team) { ctx.globalAlpha = base * TINT_ALPHA; one(c.tint[o.team]); }
  if (o.dark > 0) { ctx.globalAlpha = base * o.dark; one(c.black); }
  if (o.flash > 0) { ctx.globalAlpha = base * o.flash; one(c.white); }
  ctx.globalAlpha = base;
}
