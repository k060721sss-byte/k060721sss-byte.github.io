'use strict';
// =====================================================================
//  유닛 그림 조립 — 따로 뽑은 파츠(몸통·무기·그 밖의 것)를 합쳐서 그림
//
//  파츠 넣기:  img/파츠/<유닛>/몸통.png, 무기.png, (선택) 방패.png …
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
  knight:  { height: 3.9, foot: 0.36 },
  shield:  { height: 3.6, foot: 0.33 },
  healer:  { height: 4.3, foot: 0.36 },
  archer:  { height: 4.3, foot: 0.42 },
  turtle:  { height: 2.3 },
  // arm: 몸통에서 잘라낸 팔(arm 파츠)을 어깨(pivot, 몸통 그림 너비·높이 비율)를 축으로 휘두름
  gorilla: { height: 3.1, arm: { pivot: [0.775, 0.49] } },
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
  return { height: c.height, foot: c.foot ?? 0.5, arm: c.arm || null, weapon: { ...ART_DEFAULT.weapon, ...c.weapon }, extras: c.extras || {} };
}

// 그림 모양 그대로 한 가지 색으로 칠한 판 (피격 흰색 번쩍, 저체력 어둡게 용)
function silhouette(img, color) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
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
// 팔 회전각 (라디안, - = 앞으로 들어올림). 공격: 들어올렸다(p 0.4) 내려찍고(0.55) 제자리. 걸을 땐 살짝 흔듦
function armSwing(p, idle) {
  if (p <= 0) return idle * 1.5;
  const lerp = (x, y, t) => x + (y - x) * t;
  if (p < 0.4) return lerp(0, -0.7, p / 0.4);
  if (p < 0.55) return lerp(-0.7, 0.18, (p - 0.4) / 0.15);
  return lerp(0.18, 0, (p - 0.55) / 0.45);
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
    ctx.drawImage(pick(body, kind), -bodyW * cfg.foot, -1, bodyW, 1);
    const arm = A.parts.arm;
    if (arm && cfg.arm) {
      const px = -bodyW * cfg.foot + cfg.arm.pivot[0] * bodyW, py = -1 + cfg.arm.pivot[1];
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(armSwing(o.p, o.idle || 0));
      ctx.drawImage(pick(arm, kind), -cfg.arm.pivot[0] * bodyW, -cfg.arm.pivot[1], bodyW, 1);
      ctx.restore();
    }
    drawExtras(true, kind);
    if (!behind) drawWeapon(kind);
  };

  const base = ctx.globalAlpha;
  // 무기 따로 없는 한 장 그림: 공격할 때 발을 축으로 앞으로 살짝 숙임
  if (!wpn && o.p > 0) ctx.rotate(Math.sin(o.p * Math.PI) * (cfg.arm ? 0.08 : 0.16));
  drawAll('');
  if (o.team && P_TINT_OK(body, o.team)) { ctx.globalAlpha = base * TINT_ALPHA; drawAll('tint'); }
  if (o.dark > 0) { ctx.globalAlpha = base * o.dark; drawAll('black'); }
  if (o.flash > 0) { ctx.globalAlpha = base * o.flash; drawAll('white'); }
  ctx.globalAlpha = base;
}
