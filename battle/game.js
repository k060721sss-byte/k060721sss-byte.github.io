'use strict';

// =====================================================================
//  설정 — 밸런스는 여기 숫자만 고치면 됨 (DESIGN.md 3·4장 수치)
//  range: 몸 가장자리끼리의 거리 기준 사거리
//  lunge: 공격 모션 때 앞으로(+) / 뒤로(-) 움직이는 거리
//  kite : 적이 이 거리 안으로 들어오면 뒤로 물러남 (원거리 유닛)
//  pierce: 방어(armor) 무시 · block: 정면 투사체 피해 감소 (방패)
//  brave: 용기 보정 (+면 잘 안 도망감) · skill: 액티브 스킬 (SKILLS 참고)
// =====================================================================
const UNIT_TYPES = {
  knight: { name: '기사', color: '#2f6fe0', kind: 'melee',
    hp: 170, atk: 16, range: 8,   speed: 46, cd: 1.3, radius: 14, armor: 0.3, lunge: 12, brave: 0.4, skill: 'dash' },
  shield: { name: '방패병', color: '#ef8a3c', kind: 'melee',
    hp: 240, atk: 7,  range: 6,   speed: 28, cd: 1.4, radius: 15, armor: 0.4, lunge: 8,  brave: 0.6, skill: 'taunt', block: 0.7 },
  archer: { name: '궁수', color: '#8a5cd6', kind: 'ranged',
    hp: 60,  atk: 10, range: 170, speed: 58, cd: 1.2, radius: 10, armor: 0,   lunge: -3, brave: -0.2, skill: 'volley',
    projSpeed: 420, kite: 70, pierce: true },
  healer: { name: '힐러', color: '#4fc9a0', kind: 'healer',
    hp: 80,  atk: 6,  range: 120, speed: 50, cd: 1.1, radius: 10, armor: 0,   lunge: -2, brave: -0.2, skill: 'circle',
    projSpeed: 340, kite: 50, heal: 12, healScan: 280 },
  // ----- 동물 -----
  //  거북이: 체력·방어 최상, 공격 최하 — 순수 탱커 (느림)
  turtle: { name: '거북이', color: '#6f7d4f', kind: 'melee',
    hp: 1100, atk: 5, range: 6,   speed: 12, cd: 1.6, radius: 17, armor: 0.65, lunge: 4,  brave: 1.2, skill: 'shell', wide: 1.9 },
  //  고릴라: 사람보다 훨씬 강함 — 기사 1명은 가볍게, 기사 2~3명까지 상대 (궁수 여럿에겐 짐)
  gorilla: { name: '고릴라', color: '#5b4a42', kind: 'melee',
    hp: 500, atk: 30, range: 8,   speed: 38, cd: 1.45, radius: 18, armor: 0.35, lunge: 14, brave: 0.8, skill: 'slam', wide: 1.3 },
};
//  움직임 개성 (gaitMul): 기사 곧장 전진 · 방패병 천천히 꾸준히 · 궁수 거리 유지(뒤로 빠짐)
//  힐러 아군 뒤를 따라다님 · 거북이 엉금엉금 · 고릴라 네 발로 쿵쿵 뛰다가 가까우면 돌진
//  상성 의도: 방패병 > 궁수 > 기사 > 방패병, 힐러는 혼자 약하고 방패병 뒤에서 강함

// 좌상단 유닛 패널의 카테고리. soon = 그림·능력치 준비 중 (아이콘 자리만)
const CATEGORIES = [
  { name: '병사', units: ['knight', 'shield', 'archer', 'healer'] },
  { name: '동물', units: ['turtle', 'gorilla'] },
  { name: '정령', soon: [{ id: 'fire', name: '불 정령' }, { id: 'water', name: '물 정령' }, { id: 'wind', name: '바람 정령' }] },
];

// 액티브 스킬 (자동 발동)
const SKILLS = {
  dash:   { name: '돌진 베기',  cd: 8,  min: 60, max: 160, time: 0.4, speedMul: 3, mult: 1.5,
            desc: '적이 60~160px 거리면 빠르게 돌진해 방어 무시 ×1.5 피해' },
  taunt:  { name: '도발',       cd: 10, radius: 90, time: 3,
            desc: '반경 90px 적이 3초간 방패병만 공격' },
  circle: { name: '치유의 원',  cd: 12, radius: 100, heal: 25, need: 2, below: 0.7,
            desc: '아군 2명 이상이 체력 70%↓면 주변 아군 전원 25 회복' },
  volley: { name: '연속 사격',  cd: 7,  shots: 3, gap: 0.15,
            desc: '0.15초 간격으로 화살 3발' },
  shell:  { name: '등껍질',     cd: 12, time: 3, dr: 0.8, near: 40,
            desc: '적이 붙어 있고 다쳤으면 3초간 껍질에 숨어 받는 피해 80% 감소 (못 움직임)' },
  slam:   { name: '땅 내려치기', cd: 9, radius: 70, mult: 1.2, stun: 0.8,
            desc: '주변 70px 적 전원에게 공격력 ×1.2 피해 + 크게 밀쳐내고 0.8초 기절' },
};
// ----- 사기(공포) 시스템 -----
//  fight ──공포 > 용기──▶ flee(도망) ──시간 끝──▶ rally(재집결) ──공포 < 용기×0.4──▶ fight
const MORALE = {
  braveMin: 0.6, braveMax: 1.4,   // 개인 성격 (무작위)
  scanR: 160,                     // 전력 비교 반경
  rallyR: 280,                    // 재집결할 아군 탐색 반경
  deathR: 120, deathFear: 0.15,   // 근처 아군 사망 시 공포
  hitFear: 1.2,                   // 받은 피해 비율 × 이 값
  outnumbered: 0.12,              // 수적 열세일 때 0.3초마다 최대 증가량
  lowHp: 0.3, lowHpFear: 0.04,
  decay: 0.08, decayPerAlly: 0.03, fleeDecay: 0.35,
  fleeTime: [1.5, 3], fleeSpeed: 1.15,
  rallyMaxTime: 3, returnRatio: 0.4,
  cooldown: 4,                    // 복귀 후 다시 도망가기까지
  maxFleeFrac: 0.3,               // 한 편에서 동시에 도망 가능한 비율
  lastStand: 3,                   // 편 인원이 이 이하면 도망 안 감
};

// 후반 가속: 오래 끌면(방패+힐러끼리 버티기 등) 피해가 점점 커지고 회복은 줄어듦
const OVERTIME = { start: 40, per: 10 };   // 40초부터 10초마다 피해 +100%
const overtimeMul = () => (endless() ? 1 : 1 + Math.max(0, state.time - OVERTIME.start) / OVERTIME.per);
// 종족전(팀전 끔)은 끝이 없는 놀이터: 전투 중에도 계속 놓고 지울 수 있고, 승패·결과·후반 가속 없음
const endless = () => state.mode === 'ffa';
const canPlace = () => state.phase === 'setup' || (endless() && (state.phase === 'running' || state.phase === 'paused'));
const HEALER_ON_HEALER = 0.4;  // 힐러가 힐러를 치유할 땐 효율 감소 (힐러끼리 무한 회복 방지)
const TYPE_KEYS = Object.keys(UNIT_TYPES);

const TEAMS = {
  red:  { name: '빨강', color: '#e5534b' },
  blue: { name: '파랑', color: '#4c8dff' },
};

const ATTACK_DUR = 0.26;   // 공격 모션 길이 (중간 지점에서 판정)
const FILM_ATTACK_SPEED = 1.25;
const RUN_RANGE = 130;   // 영상 애니 유닛: 적과 이 거리 안이면 달리기 (달리기 영상이 있을 때)
const RUN_MUL = 2.1;     // 달리기 속도 배율  // 영상 공격 동작 재생 배속
// 공격 시작: 영상 애니가 있는 유닛은 그 동작 길이만큼, 때리는 순간(hit)에 판정
function startAttack(u) {
  const c = typeof animReady === 'function' && animReady(u.type) && ANIMS[u.type].clips.attack;
  u.atkDur = c ? c.n / (c.fps || 12) / FILM_ATTACK_SPEED : ATTACK_DUR;
  u.atkHit = c && c.hit != null ? c.hit : 0.5;
  u.attackT = u.atkDur;
}
const FLASH_DUR  = 0.12;   // 피격 시 흰색 번쩍
const DEATH_DUR  = 0.5;
const HPBAR_SHOW = 1.0;    // 피격/회복 후 체력바가 보이는 시간
const HPBAR_FADE = 0.4;    // 그중 마지막 사라지는 구간
const ERASE_R    = 22;
const RETARGET   = 0.3;
const CELL       = 40;     // 밀어내기/충돌용 공간 격자 크기
const TICK       = 1 / 60;

// =====================================================================
//  배치 저장 (localStorage, 3칸) — 위치는 화면 비율로 저장
// =====================================================================
const LAYOUT_KEY = 'drawfight_layouts_v1';
const LAYOUT_SLOTS = 3;
function loadLayouts() {
  try { const a = JSON.parse(localStorage.getItem(LAYOUT_KEY)); if (Array.isArray(a)) return a; } catch (e) { /* 무시 */ }
  return [];
}
function writeLayouts(a) { try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(a)); return true; } catch (e) { return false; } }

// =====================================================================
//  상태
// =====================================================================
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const stage = document.getElementById('stage');
let W = 0, H = 0, DPR = 1, ZOOM = 1, bg = null;   // W·H = 게임 세계 크기 (화면 ÷ ZOOM)

const state = {
  mode: 'team',         // 'team' = 팀전(왼쪽 빨강 vs 오른쪽 파랑), 'ffa' = 종족전
  teamBody: false,      // true면 몸 색을 팀 색으로 (기본: 직업 색 + 발밑 팀 표시)
  team: 'red',
  tool: 'knight',
  phase: 'setup',       // setup | running | paused | over
  speed: 1,
  units: [],
  projectiles: [],
  effects: [],
  snapshot: null,
  nextId: 1,
  mouse: { x: 0, y: 0, inside: false },
  time: 0,              // 전투 경과 시간
};

const factionOf = u => (state.mode === 'ffa' ? u.type : u.team);
const unitColor = u => (state.mode === 'team' ? TEAMS[u.team].color : UNIT_TYPES[u.type].color);
const rand = (a, b) => a + Math.random() * (b - a);

// =====================================================================
//  유닛
// =====================================================================
function createUnit(type, team, x, y) {
  const T = UNIT_TYPES[type];
  const hp = T.hp;
  return {
    id: state.nextId++, type, team, x, y,
    r: T.radius, hp, maxHp: hp, atk: T.atk, atkMul: 1,
    dealt: 0, healed: 0, kills: 0,
    cd: rand(0, T.cd * 0.5),
    skillCd: T.skill ? SKILLS[T.skill].cd * rand(0.25, 0.45) : 0,
    target: null, action: 'attack', retarget: 0,
    attackT: 0, hitDone: true,
    vx: 0, vy: 0, kbx: 0, kby: 0,
    dead: false, deathT: 0, hpShow: 0,
    tauntT: 0, tauntBy: null, stunT: 0, shellT: 0, dashT: 0, burst: 0, burstT: 0, summoned: false,
    morale: {
      state: 'fight', fear: 0, timer: 0, cooldown: 0, tick: rand(0, 0.3),
      bravery: rand(MORALE.braveMin, MORALE.braveMax) + T.brave,
      allies: 0, awayX: 0, awayY: 0, rallyX: x, rallyY: y,
    },
    anim: {
      walk: rand(0, 6), moving: false, flash: 0, time: rand(0, 10),
      // 팀전: 빨강(왼쪽)은 오른쪽, 파랑(오른쪽)은 왼쪽을 보고 시작
      angle: state.mode === 'team' ? (team === 'blue' ? Math.PI : 0) : Math.atan2(H / 2 - y, W / 2 - x),
    },
  };
}

function nearestEnemy(u) {
  const f = factionOf(u);
  let best = null, bd = Infinity;
  for (const v of state.units) {
    if (v.dead || factionOf(v) === f) continue;
    const d = (v.x - u.x) ** 2 + (v.y - u.y) ** 2;
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}

function weakestAlly(u, maxDist) {
  const f = factionOf(u);
  let best = null, br = 1;
  for (const v of state.units) {
    if (v === u || v.dead || factionOf(v) !== f) continue;
    const ratio = v.hp / v.maxHp;
    // 힐러끼리는 많이 다쳤을 때만 치료 (안 그러면 서로 치료만 하고 공격을 안 함)
    if (ratio >= (v.type === 'healer' ? 0.5 : 0.95)) continue;
    if (ratio >= br) continue;
    if ((v.x - u.x) ** 2 + (v.y - u.y) ** 2 > maxDist * maxDist) continue;
    br = ratio; best = v;
  }
  return best;
}

function chooseTarget(u) {
  const T = UNIT_TYPES[u.type];
  // 도발당한 동안엔 도발한 방패병만
  if (u.tauntT > 0 && u.tauntBy && !u.tauntBy.dead) { u.target = u.tauntBy; u.action = 'attack'; return; }
  if (T.kind === 'healer') {
    const ally = weakestAlly(u, T.healScan);
    if (ally) { u.target = ally; u.action = 'heal'; return; }
  }
  u.target = nearestEnemy(u);
  u.action = 'attack';
}

function turnToward(a, target, dt) {
  let d = target - a.angle;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  a.angle += d * Math.min(1, dt * 12);
}

// ---------------------------------------------------------------------
//  사기(공포) 시스템
// ---------------------------------------------------------------------
const power = v => v.hp * v.atk / UNIT_TYPES[v.type].cd;

// 0.3초마다: 주변 전력 비교 + 도망/재집결 방향 계산
function scanMorale(u) {
  const m = u.morale, f = factionOf(u);
  let ally = power(u), enemy = 0, allies = 0;
  let ex = 0, ey = 0, en = 0, rx = 0, ry = 0, rn = 0;
  const s2 = MORALE.scanR ** 2, r2 = MORALE.rallyR ** 2;
  for (const v of state.units) {
    if (v === u || v.dead) continue;
    const d2 = (v.x - u.x) ** 2 + (v.y - u.y) ** 2;
    if (factionOf(v) === f) {
      if (d2 < s2) { ally += power(v); allies++; }
      if (d2 < r2 && v.morale.state === 'fight') { rx += v.x; ry += v.y; rn++; }
    } else if (d2 < s2) {
      enemy += power(v); ex += v.x; ey += v.y; en++;
    }
  }
  m.allies = allies;
  if (enemy > ally) m.fear += (enemy - ally) / (enemy + ally) * MORALE.outnumbered;
  if (u.hp / u.maxHp < MORALE.lowHp) m.fear += MORALE.lowHpFear;

  if (en) {          // 근처 적들의 중심 반대 방향
    const dx = u.x - ex / en, dy = u.y - ey / en;
    const d = Math.hypot(dx, dy) || 1;
    m.awayX = dx / d; m.awayY = dy / d;
  }
  if (rn) { m.rallyX = rx / rn; m.rallyY = ry / rn; }
  else    { m.rallyX = u.x; m.rallyY = u.y; }
}

// 상태 전환. 공격 모션 중이 아닐 때만 호출됨
function updateMorale(u, dt, stats) {
  const m = u.morale;
  m.cooldown -= dt;
  m.tick -= dt;
  if (m.tick <= 0) { m.tick = 0.3; scanMorale(u); }

  const decay = (m.state === 'flee' ? MORALE.fleeDecay : MORALE.decay) + MORALE.decayPerAlly * Math.min(5, m.allies);
  m.fear = Math.max(0, m.fear - decay * dt);

  const fs = stats.get(factionOf(u));
  if (m.state === 'fight') {
    if (m.cooldown <= 0 && m.fear > m.bravery && u.tauntT <= 0 &&
        fs.alive > MORALE.lastStand && fs.fleeing < fs.alive * MORALE.maxFleeFrac) {
      m.state = 'flee';
      m.timer = rand(...MORALE.fleeTime);
      fs.fleeing++;
      if (m.awayX === 0 && m.awayY === 0) { const a = rand(0, Math.PI * 2); m.awayX = Math.cos(a); m.awayY = Math.sin(a); }
    }
  } else if (m.state === 'flee') {
    m.timer -= dt;
    const atWall = u.x < u.r + 4 || u.x > W - u.r - 4 || u.y < u.r + 4 || u.y > H - u.r - 4;
    if (m.timer <= 0 || atWall || fs.alive <= MORALE.lastStand) { m.state = 'rally'; m.timer = MORALE.rallyMaxTime; }
  } else if (m.state === 'rally') {
    m.timer -= dt;
    if (m.fear < m.bravery * MORALE.returnRatio || m.timer <= 0 || fs.alive <= MORALE.lastStand) {
      m.state = 'fight';
      m.cooldown = MORALE.cooldown;
      u.retarget = 0;
    }
  }
}

function moveDir(u, nx, ny, speed, dt) {
  u.vx = nx * speed; u.vy = ny * speed;
  u.x += u.vx * dt; u.y += u.vy * dt;
  u.anim.moving = true;
  u.anim.walk += dt * speed * 0.18;
  turnToward(u.anim, Math.atan2(ny, nx), dt);
}

// 도망 / 재집결 이동
function moveMorale(u, dt) {
  const T = UNIT_TYPES[u.type], m = u.morale;
  if (m.state === 'flee') {
    moveDir(u, m.awayX, m.awayY, T.speed * MORALE.fleeSpeed, dt);
  } else {
    const dx = m.rallyX - u.x, dy = m.rallyY - u.y;
    const d = Math.hypot(dx, dy);
    if (d > 30) moveDir(u, dx / d, dy / d, T.speed, dt);
  }
}

const gapTo = (u, t) => Math.hypot(t.x - u.x, t.y - u.y) - u.r - t.r;

// ---------------------------------------------------------------------
//  스킬
// ---------------------------------------------------------------------
// 전투 중 떠오르는 글자(스킬 이름·회복량)는 쓰지 않음 (2026-12-04 사용자 요청)
const SHOW_FLOAT_TEXT = false;
function floatText(x, y, text, color) {
  if (!SHOW_FLOAT_TEXT) return;
  state.effects.push({ kind: 'text', x, y, vx: 0, vy: -40, text, color, life: 0.9, max: 0.9 });
}
const headY = u => u.y + u.r * FEET - artHeight(u) - 10;

// 공격 모션 중이 아닐 때 매 틱 호출. 스킬을 쓰면 true
function trySkill(u) {
  const T = UNIT_TYPES[u.type];
  if (!T.skill || u.skillCd > 0) return false;
  const S = SKILLS[T.skill];
  const f = factionOf(u);

  if (T.skill === 'dash') {
    const t = u.target;
    if (!t || t.dead || u.action !== 'attack') return false;
    const g = gapTo(u, t);
    if (g < S.min || g > S.max) return false;
    u.dashT = S.time;
    u.skillCd = S.cd;
    floatText(u.x, headY(u), S.name + '!', '#2f6fe0');
    return true;
  }
  if (T.skill === 'taunt') {
    const hit = state.units.filter(v => !v.dead && factionOf(v) !== f && gapTo(u, v) <= S.radius);
    if (!hit.length) return false;
    for (const v of hit) { v.tauntT = S.time; v.tauntBy = u; v.target = u; v.action = 'attack'; }
    u.skillCd = S.cd;
    state.effects.push({ kind: 'taunt', x: u.x, y: u.y, r: S.radius + u.r, life: 0.6, max: 0.6 });
    floatText(u.x, headY(u), S.name + '!', '#e07a1f');
    return true;
  }
  if (T.skill === 'circle') {
    const team = state.units.filter(v => !v.dead && factionOf(v) === f);
    if (team.filter(v => v.hp < v.maxHp * S.below).length < S.need) return false;
    for (const v of team) {
      if (Math.hypot(v.x - u.x, v.y - u.y) > S.radius + v.r) continue;
      healUnit(v, S.heal * u.atkMul, u);
    }
    u.skillCd = S.cd;
    state.effects.push({ kind: 'circle', x: u.x, y: u.y, r: S.radius, life: 0.8, max: 0.8 });
    floatText(u.x, headY(u), S.name + '!', '#2a9d74');
    return true;
  }
  if (T.skill === 'shell') {
    if (u.hp > u.maxHp * 0.85) return false;
    if (!state.units.some(v => !v.dead && factionOf(v) !== f && gapTo(u, v) <= S.near)) return false;
    u.shellT = S.time;
    u.skillCd = S.cd;
    floatText(u.x, headY(u), S.name + '!', '#5f7a3a');
    return true;
  }
  if (T.skill === 'slam') {
    const hit = state.units.filter(v => !v.dead && factionOf(v) !== f && gapTo(u, v) <= S.radius);
    if (!hit.length) return false;
    for (const v of hit) {
      damage(v, u.atk * S.mult, u.x, u.y, { kb: 4, src: u });
      if (!v.dead) { v.stunT = S.stun; v.attackT = 0; v.dashT = 0; }
    }
    u.skillCd = S.cd;
    startAttack(u); u.hitDone = true; u.cd = T.cd;
    state.effects.push({ kind: 'slam', x: u.x, y: u.y + u.r * FEET, r: S.radius + u.r, life: 0.5, max: 0.5 });
    floatText(u.x, headY(u), S.name + '!', '#7a5a48');
    return true;
  }
  return false;   // volley 는 공격할 때 발동 (resolveAttack)
}

function healUnit(t, amt, src) {
  const before = t.hp;
  t.hp = Math.min(t.maxHp, t.hp + amt / overtimeMul());
  t.hpShow = HPBAR_SHOW;
  const got = Math.round(t.hp - before);
  if (src) src.healed += t.hp - before;
  if (got > 0) floatText(t.x + rand(-6, 6), headY(t), '+' + got, '#2fbf5f');
  state.effects.push({ kind: 'ring', x: t.x, y: t.y, r: t.r, life: 0.45, max: 0.45 });
}

function updateUnit(u, dt, stats) {
  const T = UNIT_TYPES[u.type];
  const a = u.anim;
  u.cd -= dt;
  u.skillCd -= dt;
  u.tauntT = Math.max(0, u.tauntT - dt);
  u.vx = u.vy = 0;
  a.moving = false; a.running = false;

  // 기절: 아무것도 못 함
  if (u.stunT > 0) { u.stunT -= dt; return; }
  // 등껍질: 숨어서 버팀 (움직이지도 공격하지도 않음)
  if (u.shellT > 0) { u.shellT -= dt; return; }

  // 연속 사격 남은 화살
  if (u.burst > 0) {
    u.burstT -= dt;
    if (u.burstT <= 0) {
      u.burst--; u.burstT = SKILLS.volley.gap;
      const t = u.target && !u.target.dead ? u.target : nearestEnemy(u);
      if (t) { fireProjectile(u, t); startAttack(u); u.hitDone = true; }
    }
  }

  // 돌진 베기 중
  if (u.dashT > 0) {
    u.dashT -= dt;
    const t = u.target;
    if (!t || t.dead) { u.dashT = 0; }
    else {
      const dx = t.x - u.x, dy = t.y - u.y, d = Math.hypot(dx, dy) || 1;
      if (gapTo(u, t) <= T.range + 4) {
        u.dashT = 0;
        damage(t, u.atk * SKILLS.dash.mult, u.x, u.y, { pierce: true, kb: 2, src: u });
        startAttack(u); u.hitDone = true; u.cd = T.cd;
        state.effects.push({ kind: 'slash', x: t.x, y: t.y, ang: Math.atan2(dy, dx), life: 0.3, max: 0.3 });
      } else {
        moveDir(u, dx / d, dy / d, T.speed * SKILLS.dash.speedMul, dt);
        if (Math.random() < 0.6) state.effects.push({ kind: 'puff', x: u.x, y: u.y + u.r * 0.7, vx: -dx / d * 30, vy: 0, r: rand(2, 4), life: 0.35, max: 0.35, color: '#d8cfbd' });
      }
    }
    return;
  }

  // 공격 모션 중: 움직이지 않고, 중간 지점에서 판정
  if (u.attackT > 0) {
    u.attackT -= dt;
    if (!u.hitDone && u.attackT <= (u.atkDur || ATTACK_DUR) * (1 - (u.atkHit || 0.5))) {
      u.hitDone = true;
      resolveAttack(u);
    }
    return;
  }

  updateMorale(u, dt, stats);
  if (u.morale.state !== 'fight') { moveMorale(u, dt); return; }

  u.retarget -= dt;
  const t = u.target;
  const stale = !t || t.dead || (u.action === 'heal' && t.hp >= t.maxHp * 0.98);
  if (stale || (u.retarget <= 0 && u.tauntT <= 0)) {
    chooseTarget(u);
    u.retarget = RETARGET + rand(0, 0.1);
  }
  const tg = u.target;
  if (!tg) return;
  if (trySkill(u)) return;

  const dx = tg.x - u.x, dy = tg.y - u.y;
  const dist = Math.hypot(dx, dy) || 1;
  const gap = dist - u.r - tg.r;
  const nx = dx / dist, ny = dy / dist;
  turnToward(a, Math.atan2(dy, dx), dt);

  // 힐러: 고칠 아군이 없으면 앞장선 아군 뒤에 붙어 다님
  if (T.kind === 'healer' && u.action !== 'heal' && followFront(u, tg, dt)) return;

  let move = 0;
  if (gap > T.range) move = 1;                                         // 다가가기
  else if (T.kite && u.action === 'attack' && gap < T.kite) move = u.cd > 0.2 ? -0.9 : -0.4; // 물러나기 (쏘고 빠지기)

  if (move !== 0) {
    const sp = T.speed * gaitMul(u, gap, move);
    u.vx = nx * sp * move;
    u.vy = ny * sp * move;
    u.x += u.vx * dt;
    u.y += u.vy * dt;
    a.moving = true;
    const film = typeof animReady === 'function' && animReady(u.type) && ANIMS[u.type].clips;
    a.running = !!(film && film.run && move > 0 && gap < RUN_RANGE);
    if (film) {
      // 영상 애니: 동작 한 바퀴 = 2π. 영상 속도 그대로 재생 (달릴 땐 달리기 영상 속도)
      const c = a.running ? film.run : film.walk;
      a.walk += dt * Math.PI * 2 * (c.fps || 12) / c.n;
    } else a.walk += dt * T.speed * 0.18;
  } else if (u.cd <= 0) {
    a.running = false;
    startAttack(u);
    u.hitDone = false;
    u.cd = T.cd * rand(0.9, 1.1);
  }
}

// 걸음걸이에 따른 속도 배율
function gaitMul(u, gap, move) {
  const a = u.anim;
  if (typeof animReady === 'function' && animReady(u.type)) {
    // 영상 애니: 걸음 리듬이 그림에 들어 있으니 속도는 고르게. 적이 가까우면 달리기 영상 + 빠르게
    return a.running ? RUN_MUL : 1;
  }
  if (u.type === 'gorilla') {
    // 네 발로 쿵쿵: 한 걸음마다 확 나갔다 멈칫, 적이 가까우면(120 안) 돌진
    const surge = 0.45 + 1.1 * Math.max(0, Math.sin(a.walk));
    return move > 0 && gap < 120 ? surge * 1.5 : surge;
  }
  if (u.type === 'turtle') return 0.75 + 0.5 * Math.max(0, Math.sin(a.walk)); // 엉금엉금
  return 1;
}

// 힐러: 적에게서 먼 쪽, 가장 가까운 앞줄 아군(근접) 뒤 45px 지점으로. 움직였으면 true
function followFront(u, enemy, dt) {
  const f = factionOf(u);
  let best = null, bd = Infinity;
  for (const v of state.units) {
    if (v === u || v.dead || factionOf(v) !== f || UNIT_TYPES[v.type].kind !== 'melee') continue;
    const d = (v.x - u.x) ** 2 + (v.y - u.y) ** 2;
    if (d < bd) { bd = d; best = v; }
  }
  if (!best) return false;
  const ex = enemy.x - best.x, ey = enemy.y - best.y, ed = Math.hypot(ex, ey) || 1;
  const gx = best.x - ex / ed * (best.r + u.r + 45), gy = best.y - ey / ed * (best.r + u.r + 45);
  const dx = gx - u.x, dy = gy - u.y, d = Math.hypot(dx, dy);
  const T = UNIT_TYPES[u.type];
  if (d < 12) {   // 자리 잡음: 사거리 안이면 평소처럼 공격, 아니면 그 자리에서 대기
    const gap = Math.hypot(enemy.x - u.x, enemy.y - u.y) - u.r - enemy.r;
    if (gap <= T.range) return false;
    turnToward(u.anim, Math.atan2(enemy.y - u.y, enemy.x - u.x), dt);
    return true;
  }
  turnToward(u.anim, Math.atan2(enemy.y - u.y, enemy.x - u.x), dt);
  const sp = T.speed * Math.min(1, d / 30);
  u.vx = dx / d * sp; u.vy = dy / d * sp;
  u.x += u.vx * dt; u.y += u.vy * dt;
  u.anim.moving = true; u.anim.walk += dt * T.speed * 0.18;
  return true;
}

function fireProjectile(u, t) {
  const T = UNIT_TYPES[u.type];
  // 원거리: 투사체 발사 (대상의 이동을 약간 예측)
  const d = Math.hypot(t.x - u.x, t.y - u.y);
  const lead = d / T.projSpeed;
  const ax = t.x + t.vx * lead - u.x;
  const ay = t.y + t.vy * lead - u.y;
  const al = Math.hypot(ax, ay) || 1;
  state.projectiles.push({
    kind: T.kind === 'ranged' ? 'arrow' : 'orb',
    x: u.x + (ax / al) * u.r, y: u.y + (ay / al) * u.r,
    vx: (ax / al) * T.projSpeed, vy: (ay / al) * T.projSpeed,
    faction: factionOf(u), dmg: u.atk, pierce: !!T.pierce, src: u,
    life: (T.range + 60) / T.projSpeed,
  });
}

function resolveAttack(u) {
  const T = UNIT_TYPES[u.type];
  const t = u.target;
  if (!t || t.dead) return;

  if (u.action === 'heal') {
    const amt = T.heal * u.atkMul * (t.type === 'healer' ? HEALER_ON_HEALER : 1);
    healUnit(t, amt, u);
    state.effects.push({ kind: 'beam', x: u.x, y: u.y, x2: t.x, y2: t.y, life: 0.25, max: 0.25 });
    return;
  }

  if (T.kind === 'melee') {
    if (gapTo(u, t) <= T.range + 10) damage(t, u.atk, u.x, u.y, { pierce: !!T.pierce, src: u });
    return;
  }

  fireProjectile(u, t);
  // 연속 사격: 쿨이 돌았으면 화살 2발 더
  if (T.skill === 'volley' && u.skillCd <= 0) {
    u.burst = SKILLS.volley.shots - 1;
    u.burstT = SKILLS.volley.gap;
    u.skillCd = SKILLS.volley.cd;
    floatText(u.x, headY(u), SKILLS.volley.name + '!', '#7a4cc6');
  }
}

// opts: { pierce, kb(넉백 배수), proj(투사체 {vx,vy}), src(때린 유닛) }
function damage(t, amount, fromX, fromY, opts = {}) {
  const T = UNIT_TYPES[t.type];
  let dealt = amount * (opts.pierce ? 1 : 1 - T.armor);
  if (t.shellT > 0) dealt *= 1 - SKILLS.shell.dr;   // 등껍질은 관통도 막음
  // 방패 막기: 바라보는 방향 ±60°에서 온 투사체 (관통 화살도 막음)
  if (T.block && opts.proj) {
    const ang = Math.atan2(-opts.proj.vy, -opts.proj.vx);
    let d = ang - t.anim.angle; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) <= Math.PI / 3) {
      dealt = amount * (1 - T.block);
      state.effects.push({ kind: 'block', x: t.x + Math.cos(t.anim.angle) * t.r, y: t.y + Math.sin(t.anim.angle) * t.r, life: 0.25, max: 0.25 });
    }
  }
  dealt *= overtimeMul();
  dealt = Math.min(dealt, t.hp);
  t.hp -= dealt;
  if (opts.src) opts.src.dealt += dealt;
  t.morale.fear += (dealt / t.maxHp) * MORALE.hitFear;
  t.anim.flash = FLASH_DUR;
  t.hpShow = HPBAR_SHOW;

  const dx = t.x - fromX, dy = t.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  const mass = (t.r / 10) ** 2;
  const kb = 110 * (opts.kb || 1);
  t.kbx += (dx / d) * kb / mass;
  t.kby += (dy / d) * kb / mass;

  for (let i = 0; i < 4; i++) {
    const ang = Math.atan2(dy, dx) + rand(-0.9, 0.9);
    const sp = rand(60, 160);
    state.effects.push({ kind: 'spark', x: t.x, y: t.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      life: 0.25, max: 0.25, color: '#ffcf4a' });
  }

  if (t.hp <= 0 && !t.dead) { if (opts.src) opts.src.kills++; kill(t); }
}

function kill(t) {
  t.hp = 0;
  t.dead = true;
  t.deathT = DEATH_DUR;
  // 근처 아군이 겁먹음
  const f = factionOf(t), r2 = MORALE.deathR ** 2;
  for (const v of state.units) {
    if (!v.dead && factionOf(v) === f && (v.x - t.x) ** 2 + (v.y - t.y) ** 2 < r2) v.morale.fear += MORALE.deathFear;
  }
  for (let i = 0; i < 8; i++) {
    const ang = rand(0, Math.PI * 2), sp = rand(30, 90);
    state.effects.push({ kind: 'puff', x: t.x, y: t.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      r: rand(3, 6), life: 0.5, max: 0.5, color: unitColor(t) });
  }
}

// =====================================================================
//  공간 격자 / 밀어내기
// =====================================================================
let grid = new Map();
const cellKey = (cx, cy) => cx * 4096 + cy;

function buildGrid() {
  grid = new Map();
  for (const u of state.units) {
    if (u.dead) continue;
    const k = cellKey(Math.floor(u.x / CELL), Math.floor(u.y / CELL));
    let list = grid.get(k);
    if (!list) grid.set(k, (list = []));
    list.push(u);
  }
}

function forNearby(x, y, fn) {
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const list = grid.get(cellKey(cx + i, cy + j));
      if (list) for (const v of list) if (fn(v) === false) return;
    }
}

function separate() {
  for (const u of state.units) {
    if (u.dead) continue;
    forNearby(u.x, u.y, v => {
      if (v.id <= u.id) return;
      let dx = v.x - u.x, dy = v.y - u.y;
      let d2 = dx * dx + dy * dy;
      const minD = u.r + v.r;
      if (d2 >= minD * minD) return;
      if (d2 < 0.0001) { dx = rand(-1, 1); dy = rand(-1, 1); d2 = dx * dx + dy * dy; }
      const d = Math.sqrt(d2);
      const overlap = minD - d;
      const nx = dx / d, ny = dy / d;
      const mu = u.r * u.r, mv = v.r * v.r, tot = mu + mv;
      u.x -= nx * overlap * (mv / tot);
      u.y -= ny * overlap * (mv / tot);
      v.x += nx * overlap * (mu / tot);
      v.y += ny * overlap * (mu / tot);
    });
  }
}

// =====================================================================
//  업데이트
// =====================================================================
function update(dt) {
  const running = state.phase === 'running';
  if (running) state.time += dt;

  // 편별 생존/도망 인원 (도망 비율 제한, 마지막 발악 판정용)
  const stats = new Map();
  for (const u of state.units) {
    if (u.dead) continue;
    const f = factionOf(u);
    let s = stats.get(f);
    if (!s) stats.set(f, (s = { alive: 0, fleeing: 0 }));
    s.alive++;
    if (u.morale.state !== 'fight') s.fleeing++;
  }

  for (const u of state.units.slice()) {
    if (u.dead) { u.deathT -= dt; continue; }
    if (running) updateUnit(u, dt, stats);
    // 넉백 / 번쩍임
    u.x += u.kbx * dt; u.y += u.kby * dt;
    const decay = Math.max(0, 1 - 10 * dt);
    u.kbx *= decay; u.kby *= decay;
    u.anim.flash = Math.max(0, u.anim.flash - dt);
    u.anim.time += dt;
    u.hpShow = Math.max(0, u.hpShow - dt);
  }
  for (const u of state.units) if (u.dead && u.deathT <= 0 && u.dealt + u.healed > 0) (state.fallen || (state.fallen = [])).push(u);
  state.units = state.units.filter(u => !u.dead || u.deathT > 0);

  buildGrid();
  if (running) separate();
  for (const u of state.units) {
    u.x = Math.min(W - u.r, Math.max(u.r, u.x));
    u.y = Math.min(H - u.r, Math.max(u.r + 20, u.y));
  }

  if (running) updateProjectiles(dt);
  updateEffects(dt);
  if (running && !endless()) checkWin();
}

function updateProjectiles(dt) {
  for (const p of state.projectiles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) continue;
    forNearby(p.x, p.y, v => {
      if (v.dead || factionOf(v) === p.faction) return;
      if ((v.x - p.x) ** 2 + (v.y - p.y) ** 2 > (v.r + 3) ** 2) return;
      damage(v, p.dmg, p.x - p.vx * 0.05, p.y - p.vy * 0.05, { pierce: p.pierce, proj: p, src: p.src });
      p.life = 0;
      return false;
    });
  }
  state.projectiles = state.projectiles.filter(p => p.life > 0 && p.x > -20 && p.x < W + 20 && p.y > -20 && p.y < H + 20);
}

function updateEffects(dt) {
  for (const e of state.effects) {
    e.life -= dt;
    if (e.vx !== undefined) {
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.kind !== 'text') { e.vx *= 0.9; e.vy *= 0.9; }
    }
  }
  state.effects = state.effects.filter(e => e.life > 0);
}

function aliveFactions() {
  const set = new Set();
  for (const u of state.units) if (!u.dead) set.add(factionOf(u));
  return set;
}

function checkWin() {
  const f = aliveFactions();
  if (f.size > 1) return;
  state.phase = 'over';
  state.projectiles = [];
  // 결과 화면 없음: 한 팀이 전멸하면 조용히 멈춤 (2026-12-04 사용자 요청)
  updateUI();
}

// 결과 화면: 승리 팀, 남은 인원, 활약
function showResult(f) {
  let title, color;
  if (f.size === 0) { title = '무승부!'; color = 'var(--ink)'; }
  else {
    const key = [...f][0];
    const info = state.mode === 'ffa' ? UNIT_TYPES[key] : TEAMS[key];
    title = state.mode === 'ffa' ? `${info.name} 승리!` : `${info.name} 팀 승리!`;
    color = info.color;
  }
  const all = state.units.concat(state.fallen || []);
  const sides = state.mode === 'ffa' ? [...new Set(state.snapshot.map(s => s.type))] : ['red', 'blue'];
  const rows = sides.map(k => {
    const info = state.mode === 'ffa' ? UNIT_TYPES[k] : TEAMS[k];
    const placed = state.snapshot.filter(s => (state.mode === 'ffa' ? s.type : s.team) === k).length;
    const alive = state.units.filter(u => !u.dead && factionOf(u) === k).length;
    const dmg = all.filter(u => factionOf(u) === k).reduce((a, u) => a + u.dealt, 0);
    return `<tr><td><i style="background:${info.color}"></i>${info.name}</td><td>${alive} / ${placed}</td><td>${Math.round(dmg)}</td></tr>`;
  }).join('');
  const by = (key) => all.reduce((b, u) => (u[key] > (b ? b[key] : 0) ? u : b), null);
  const who = u => `${state.mode === 'team' ? TEAMS[u.team].name + ' ' : ''}${UNIT_TYPES[u.type].name}`;
  const mvp = by('dealt'), heal = by('healed'), killer = by('kills');
  const notes = [
    mvp && `🗡 가장 많은 피해: <b>${who(mvp)}</b> (${Math.round(mvp.dealt)})`,
    killer && killer.kills > 1 && `💀 가장 많이 쓰러뜨림: <b>${who(killer)}</b> (${killer.kills}명)`,
    heal && heal.healed >= 1 && `💚 가장 많은 회복: <b>${who(heal)}</b> (${Math.round(heal.healed)})`,
  ].filter(Boolean).map(t => `<li>${t}</li>`).join('');
  showCard(`
    <h1 style="color:${color}">${title}</h1>
    <p>전투 시간 ${Math.round(state.time)}초</p>
    <table class="rtable"><tr><th>편</th><th>남은 유닛</th><th>준 피해</th></tr>${rows}</table>
    <ul class="mvp">${notes}</ul>
    <div class="row">
      <button class="primary" data-act="restore">다시 (배치 그대로)</button>
      <button data-act="save">배치 저장</button>
      <button data-act="reset">리셋</button>
    </div>`);
}

// =====================================================================
//  그림 — 파츠 조립은 art.js. 적 전용 블롭(꼬마·폭탄·보스)은 여기서 그림
// =====================================================================
const FEET = 0.75;  // 발바닥 위치 = 유닛 중심에서 r × 이 값만큼 아래 (그림자 위치)
loadArt('');
loadAnims('');
const artKey = u => u.type;
const artReady = type => ARTS[type] && ARTS[type].ready;
function artHeight(u) {
  if (animReady(u.type) && ANIMS[u.type].cfg.height) return ANIMS[u.type].cfg.height * u.r;
  if (artReady(artKey(u))) return ARTS[artKey(u)].cfg.height * u.r;
  return u.r * 2;
}

function faceOf(a) {
  // 좌우 방향: 정면 근처에선 이전 방향 유지 (깜빡임 방지)
  const c = Math.cos(a.angle);
  if (c > 0.2) a.face = 1;
  else if (c < -0.2) a.face = -1;
  else if (!a.face) a.face = c >= 0 ? 1 : -1;
  return a.face;
}

function drawSpriteUnit(ctx, u) {
  const a = u.anim;
  const r = u.r;
  const { p, dark, walkSway, wobble, dx, bob } = unitPose(u);
  let { dy } = unitPose(u);
  const T = UNIT_TYPES[u.type];
  const Hh = artHeight(u);
  const face = faceOf(a);
  const film = animReady(u.type);
  if (film) dy += bob;   // 통통 튀는 높이 빼기

  ctx.save();
  if (u.dead) ctx.globalAlpha *= Math.max(0, u.deathT / DEATH_DUR);
  ctx.translate(u.x + dx, u.y + r * FEET + dy);
  if (u.dead) { const s = 0.5 + 0.5 * (u.deathT / DEATH_DUR); ctx.scale(s, s); }
  // 영상 프레임 애니는 움직임이 그림에 들어 있으므로 흔들림·눌림 없음
  // 리깅된 그림은 팔다리가 따로 움직이므로 몸 전체 흔들림은 작게
  ctx.rotate((film ? wobble : walkSway * (ARTS[artKey(u)].rig ? 0.15 : 0.5) + wobble) * face);
  // 걸을 때 살짝 눌렸다 늘어남
  const squash = film ? 1 : a.moving ? 1 + Math.sin(a.walk * 2) * 0.03 : 1 + Math.sin(a.time * 3) * 0.012;
  ctx.scale(face * Hh / squash, Hh * squash);
  const o = {
    team: state.mode === 'team' && state.teamBody ? u.team : null,
    p,
    idle: a.moving ? Math.sin(a.walk) * 0.12 : Math.sin(a.time * 2) * 0.04,
    walk: a.walk, moving: a.moving, running: a.running, time: a.time,
    dark,
    flash: a.flash > 0 ? Math.min(1, a.flash / FLASH_DUR) : 0,
  };
  if (film) drawAnim(ctx, u.type, o); else drawArt(ctx, artKey(u), o);
  ctx.restore();
}

// 공격·걷기·저체력에 따른 자세 값 (도형 그리기와 그림 그리기가 같이 씀)
function unitPose(u) {
  const T = UNIT_TYPES[u.type];
  const a = u.anim;
  const p = u.attackT > 0 ? Math.min(1, 1 - u.attackT / (u.atkDur || ATTACK_DUR)) : 0;        // 공격 진행도 0→1
  const lunge = u.attackT > 0 ? Math.sin(p * Math.PI) * T.lunge : 0;
  const bob = a.moving ? Math.abs(Math.sin(a.walk)) * 3 : 0;
  // 저체력 상태: 체력 60% 아래부터 점점 어두워지고, 30% 아래부터 비틀거림
  const ratio = u.hp / u.maxHp;
  const dark = Math.max(0, (0.6 - ratio) / 0.6) * 0.5;
  const weak = Math.max(0, (0.3 - ratio) / 0.3);
  const wobble = weak * (Math.sin(a.time * 7) * 0.22 + Math.sin(a.time * 2.3) * 0.12);
  const walkSway = a.moving ? Math.sin(a.walk) * 0.15 : 0;
  return {
    p, lunge, bob, dark, weak, walkSway, wobble,
    dx: Math.cos(a.angle) * lunge + weak * Math.sin(a.time * 5) * 1.5,
    dy: Math.sin(a.angle) * lunge - bob,
  };
}

function drawUnit(ctx, u) {
  if (artReady(artKey(u)) || animReady(u.type)) { drawSpriteUnit(ctx, u); return; }

  // 그림을 못 불러왔을 때는 도형으로
  const a = u.anim;
  const r = u.r;
  const col = unitColor(u);
  const { p, dark, walkSway, wobble, dx, dy } = unitPose(u);
  const sway = walkSway + wobble;

  ctx.save();
  if (u.dead) ctx.globalAlpha *= Math.max(0, u.deathT / DEATH_DUR);
  ctx.translate(u.x + dx, u.y + dy);
  if (u.dead) { const s = 0.5 + 0.5 * (u.deathT / DEATH_DUR); ctx.scale(s, s); }
  ctx.rotate(sway);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#1a1a1a';
  ctx.stroke();
  if (dark > 0) {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(20,10,10,${dark})`; ctx.fill();
  }
  ctx.save();
  ctx.rotate(a.angle);
  // 칼
  const swing = p > 0 ? -1.1 + 2.2 * p : -0.5;
  ctx.translate(r * 0.3, r * 0.8);
  ctx.rotate(swing);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(r * 0.35, 0); ctx.lineTo(r * 1.6, 0); ctx.stroke();
  ctx.strokeStyle = '#e8ecf0'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(r * 0.35, 0); ctx.lineTo(r * 1.6, 0); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.rotate(a.angle);
  ctx.fillStyle = '#1d1a16';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(r * 0.4, s * r * 0.32, r * 0.13, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  if (a.flash > 0) {
    ctx.globalAlpha *= Math.min(1, a.flash / FLASH_DUR);
    ctx.beginPath(); ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill();
  }
  ctx.restore();
}

function drawShadow(ctx, u) {
  ctx.save();
  if (u.dead) ctx.globalAlpha *= Math.max(0, u.deathT / DEATH_DUR);
  ctx.beginPath();
  const sw = UNIT_TYPES[u.type].wide || 1;
  ctx.ellipse(u.x, u.y + u.r * FEET, u.r * 0.95 * sw, u.r * 0.35, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30,40,60,.10)';
  ctx.fill();
  // 팀전: 발밑에 팀 색 표시
  if (state.mode === 'team' && !state.teamBody) {
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = TEAMS[u.team].color;
    ctx.beginPath(); ctx.ellipse(u.x, u.y + u.r * FEET, u.r * 1.0 * sw, u.r * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // 기절 / 등껍질 표시
  if (!u.dead && u.stunT > 0) {
    ctx.fillStyle = '#f5b400';
    const hy = u.y + u.r * FEET - artHeight(u) - 4;
    for (let i = 0; i < 3; i++) {
      const a = u.anim.time * 6 + i * 2.1;
      ctx.beginPath(); ctx.arc(u.x + Math.cos(a) * u.r * 0.7, hy + Math.sin(a) * 3, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (!u.dead && u.shellT > 0) {
    ctx.strokeStyle = 'rgba(95,122,58,.85)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(u.x, u.y + u.r * FEET - 2, u.r * 1.1 * sw, u.r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // 도발당한 적 / 도발 중인 방패병 표시
  if (!u.dead && u.tauntT > 0) {
    ctx.strokeStyle = 'rgba(239,138,60,.9)'; ctx.lineWidth = 2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.ellipse(u.x, u.y + u.r * FEET, u.r * 1.1, u.r * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// 피격/회복 직후에만 잠깐 보였다가 사라짐
function drawHpBar(ctx, u) {
  if (u.dead || u.hpShow <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, u.hpShow / HPBAR_FADE);
  const top = u.y + u.r * FEET - artHeight(u) - 6;
  const w = Math.max(24, u.r * 2), x = u.x - w / 2, y = top;
  ctx.fillStyle = '#1f1d1a';
  ctx.fillRect(x - 1.5, y - 1.5, w + 3, 6);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, w, 3);
  const ratio = u.hp / u.maxHp;
  ctx.fillStyle = state.mode === 'team' ? TEAMS[u.team].color : (ratio > 0.5 ? '#5cc85a' : ratio > 0.25 ? '#e6b830' : '#e5534b');
  ctx.fillRect(x, y, w * ratio, 3);
  ctx.restore();
}

function drawProjectile(ctx, p) {
  if (p.kind === 'arrow') {
    const sp = Math.hypot(p.vx, p.vy);
    const dx = p.vx / sp, dy = p.vy / sp;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1f1d1a'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(p.x - dx * 13, p.y - dy * 13); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.strokeStyle = '#b98a52'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(p.x - dx * 12, p.y - dy * 12); ctx.lineTo(p.x - dx * 2, p.y - dy * 2); ctx.stroke();
    ctx.fillStyle = '#cfd6dc';
    ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(120,230,150,.35)'; ctx.fill();
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#7dff9e'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#1f1d1a'; ctx.stroke();
  }
}

function drawEffect(ctx, e) {
  const k = e.life / e.max;  // 1 → 0
  ctx.save();
  ctx.globalAlpha = k;
  if (e.kind === 'spark') {
    ctx.strokeStyle = e.color; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - e.vx * 0.04, e.y - e.vy * 0.04); ctx.stroke();
  } else if (e.kind === 'puff') {
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (1.5 - k * 0.5), 0, Math.PI * 2);
    ctx.fillStyle = e.color; ctx.fill();
  } else if (e.kind === 'ring') {
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r + (1 - k) * 14, 0, Math.PI * 2);
    ctx.strokeStyle = '#3fd47a'; ctx.lineWidth = 2.5; ctx.stroke();
  } else if (e.kind === 'beam') {
    ctx.strokeStyle = '#6fe89a'; ctx.lineWidth = 3 * k;
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x2, e.y2); ctx.stroke();
  } else if (e.kind === 'taunt') {
    const r = e.r * (0.3 + 0.7 * (1 - k));
    ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239,138,60,.15)'; ctx.fill();
    ctx.strokeStyle = '#ef8a3c'; ctx.lineWidth = 4; ctx.stroke();
  } else if (e.kind === 'circle') {
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (0.5 + 0.5 * (1 - k)), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(79,201,160,.2)'; ctx.fill();
    ctx.strokeStyle = '#2fbf8a'; ctx.lineWidth = 4; ctx.stroke();
  } else if (e.kind === 'sweep') {
    ctx.beginPath(); ctx.moveTo(e.x, e.y);
    ctx.arc(e.x, e.y, e.r, e.ang - 1.3, e.ang + 1.3); ctx.closePath();
    ctx.fillStyle = 'rgba(80,80,90,.25)'; ctx.fill();
    ctx.strokeStyle = '#1f1d1a'; ctx.lineWidth = 3; ctx.stroke();
  } else if (e.kind === 'boom') {
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (0.4 + 0.6 * (1 - k)), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,160,40,.45)'; ctx.fill();
    ctx.strokeStyle = '#1f1d1a'; ctx.lineWidth = 3; ctx.stroke();
  } else if (e.kind === 'slash') {
    ctx.translate(e.x, e.y); ctx.rotate(e.ang);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-6, 0, 18, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = '#2f6fe0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-6, 0, 18, -1.1, 1.1); ctx.stroke();
  } else if (e.kind === 'slam') {
    ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r * (0.3 + 0.7 * (1 - k)), e.r * 0.4 * (0.3 + 0.7 * (1 - k)), 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(122,90,72,.15)'; ctx.fill();
    ctx.strokeStyle = '#7a5a48'; ctx.lineWidth = 3; ctx.stroke();
  } else if (e.kind === 'block') {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(e.x, e.y, 6 + (1 - k) * 8, 0, Math.PI * 2); ctx.stroke();
  } else if (e.kind === 'text') {
    ctx.globalAlpha = Math.min(1, k * 2);
    ctx.font = '800 14px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round';
    ctx.strokeText(e.text, e.x, e.y);
    ctx.fillStyle = e.color; ctx.fillText(e.text, e.x, e.y);
  }
  ctx.restore();
}

function drawCursor(ctx) {
  const m = state.mouse;
  if (!m.inside || !canPlace() || !overlay.hidden) return;
  if (state.tool === 'eraser') {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(31,29,26,.6)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(m.x, m.y, ERASE_R, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    return;
  }
  const ghost = createUnit(state.tool, teamAt(m.x), m.x, m.y);
  state.nextId--;
  ghost.anim.angle = state.mode === 'team' && teamAt(m.x) === 'blue' ? Math.PI : 0;
  ctx.save();
  ctx.globalAlpha = 0.45;
  drawUnit(ctx, ghost);
  ctx.restore();
}

function buildBackground() {
  bg = document.createElement('canvas');
  bg.width = Math.max(1, Math.round(W * DPR * ZOOM));
  bg.height = Math.max(1, Math.round(H * DPR * ZOOM));
  const g = bg.getContext('2d');
  g.scale(DPR * ZOOM, DPR * ZOOM);
  const ch = { bg: '#fafafa', tint: 'rgba(40,50,70,.035)' };
  g.fillStyle = ch.bg;
  g.fillRect(0, 0, W, H);
  // 잔디 점 무늬
  const n = Math.floor((W * H) / 1400);
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < 0.6 ? ch.tint : 'rgba(255,255,255,.5)';
    g.beginPath();
    g.ellipse(rand(0, W), rand(0, H), rand(1.5, 4), rand(1, 2.5), 0, 0, Math.PI * 2);
    g.fill();
  }
  const grad = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.8);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(40,50,70,.035)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
}

// 팀전 진영 표시: 배치 중엔 선명하게, 전투 중엔 흐리게
function drawZones(ctx) {
  const setup = state.phase === 'setup';
  const mid = W / 2;
  ctx.save();
  ctx.globalAlpha = setup ? 1 : 0.4;
  const gl = ctx.createLinearGradient(0, 0, mid, 0);
  gl.addColorStop(0, 'rgba(229,83,75,.06)'); gl.addColorStop(1, 'rgba(229,83,75,.015)');
  ctx.fillStyle = gl; ctx.fillRect(0, 0, mid, H);
  const gr = ctx.createLinearGradient(mid, 0, W, 0);
  gr.addColorStop(0, 'rgba(76,141,255,.015)'); gr.addColorStop(1, 'rgba(76,141,255,.06)');
  ctx.fillStyle = gr; ctx.fillRect(mid, 0, W - mid, H);
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = 'rgba(40,50,70,.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(mid, 70); ctx.lineTo(mid, H - 70); ctx.stroke();
  if (setup) {
    ctx.font = '600 13px "Pretendard", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(229,83,75,.55)';
    ctx.fillText('빨강 팀', mid / 2, H - 80);
    ctx.fillStyle = 'rgba(76,141,255,.65)';
    ctx.fillText('파랑 팀', mid + (W - mid) / 2, H - 80);
  }
  ctx.restore();
}

function render() {
  ctx.setTransform(DPR * ZOOM, 0, 0, DPR * ZOOM, 0, 0);
  ctx.drawImage(bg, 0, 0, W, H);
  if (state.mode === 'team') drawZones(ctx);

  const sorted = state.units.slice().sort((a, b) => a.y - b.y);
  for (const u of sorted) drawShadow(ctx, u);
  for (const u of sorted) drawUnit(ctx, u);
  for (const p of state.projectiles) drawProjectile(ctx, p);
  for (const e of state.effects) drawEffect(ctx, e);
  for (const u of sorted) drawHpBar(ctx, u);
  drawCursor(ctx);
}

// =====================================================================
//  입력
// =====================================================================
function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / ZOOM, y: (e.clientY - r.top) / ZOOM };
}

// 팀전: 화면 왼쪽 절반 = 빨강, 오른쪽 절반 = 파랑
const teamAt = x => (x < W / 2 ? 'red' : 'blue');

function placeAt(x, y) {
  if (!canPlace() || state.tool === 'eraser') return;
  state.units.push(createUnit(state.tool, teamAt(x), x, y));
  if (state.phase !== 'setup') updateUI();
}

function eraseAt(x, y) {
  if (!canPlace()) return;
  for (const u of state.units) {
    if (u.dead) continue;
    if ((u.x - x) ** 2 + (u.y - y) ** 2 <= (ERASE_R + u.r * 0.5) ** 2) { u.dead = true; u.deathT = 0; }
  }
  state.units = state.units.filter(u => !u.dead || u.deathT > 0);
}

cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (!overlay.hidden) return;
  const { x, y } = canvasPos(e);
  if (e.button === 2 || state.tool === 'eraser') eraseAt(x, y);
  else if (e.button === 0) placeAt(x, y);
});
cv.addEventListener('pointermove', e => {
  const { x, y } = canvasPos(e);
  state.mouse.x = x; state.mouse.y = y; state.mouse.inside = true;
});
cv.addEventListener('pointerleave', () => { state.mouse.inside = false; });

// =====================================================================
//  UI
// =====================================================================
const $ = id => document.getElementById(id);
const overlay = $('overlay');
const card = $('card');
const startBtn = $('startBtn');

function setActive(groupId, attr, value) {
  for (const b of $(groupId).querySelectorAll('button')) b.classList.toggle('on', b.dataset[attr] === value);
}

let tab = 0;
function setTool(t) {
  state.tool = t;
  for (const b of document.querySelectorAll('#units .unit')) b.classList.toggle('on', b.dataset.tool === t);
  const T = UNIT_TYPES[t];
  const nm = $('unitName');
  if (nm) nm.innerHTML = t === 'eraser' ? '<b>지우개</b>클릭해서 지우기' : T ? `<b>${T.name}</b>${SKILLS[T.skill].name}` : '';
}

// 좌상단 패널: 카테고리 탭 + 유닛 아이콘 줄
function buildToolbar() {
  $('tabs').innerHTML = CATEGORIES.map((c, i) => `<button data-tab="${i}" class="${i === tab ? 'on' : ''}">${c.name}</button>`).join('');
  for (const b of $('tabs').querySelectorAll('button')) b.addEventListener('click', () => { tab = +b.dataset.tab; buildToolbar(); });
  const C = CATEGORIES[tab];
  const tiles = (C.units || []).map(k => {
    const n = TYPE_KEYS.indexOf(k) + 1;
    return `<button class="unit" data-tool="${k}" title="${UNIT_TYPES[k].name} (${n})"><img src="img/icons/${k}.png" alt="${UNIT_TYPES[k].name}"><kbd>${n}</kbd></button>`;
  }).concat((C.soon || []).map(u => `<button class="unit soon" title="${u.name} (준비 중)" disabled><img src="img/icons/${u.id}.png" alt="${u.name}"></button>`));
  $('units').innerHTML = tiles.join('') +
    `<span class="sep"></span><button class="unit eraser" data-tool="eraser" title="지우개 (E)">⌫<kbd>E</kbd></button><span id="unitName"></span>`;
  for (const b of $('units').querySelectorAll('.unit[data-tool]')) b.addEventListener('click', () => setTool(b.dataset.tool));
  setTool(state.tool);
  updateUI();
}

function setMode(m) {
  if (state.phase !== 'setup') return;
  state.mode = m;
  $('teamToggle').checked = m === 'team';
  // 팀은 위치로 정해지므로, 모드를 바꾸면 기존 유닛의 팀도 위치 기준으로 다시 맞춤
  for (const u of state.units) {
    u.team = teamAt(u.x);
    u.anim.angle = m === 'team' ? (u.team === 'blue' ? Math.PI : 0) : Math.atan2(H / 2 - u.y, W / 2 - u.x);
  }
  updateUI();
}

function setSpeed(s) { state.speed = s; setActive('speedGroup', 'speed', String(s)); }

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 1800);
}

function toggleStart() {
  if (state.phase === 'setup') {
    if (!endless() && aliveFactions().size < 2) {
      toast('빨강·파랑 팀 모두 유닛이 있어야 해요');
      return;
    }
    state.snapshot = state.units.filter(u => !u.dead).map(u => ({ type: u.type, team: u.team, x: u.x, y: u.y }));
    state.time = 0;
    state.fallen = [];
    state.phase = 'running';
  } else if (state.phase === 'running') state.phase = 'paused';
  else if (state.phase === 'paused') state.phase = 'running';
  else if (state.phase === 'over') { restore(); return; }
  updateUI();
}

function restore() {
  if (!state.snapshot) return;
  state.units = state.snapshot.map(s => createUnit(s.type, s.team, s.x, s.y));
  state.projectiles = [];
  state.effects = [];
  state.phase = 'setup';
  state.time = 0;
  hideCard();
  updateUI();
}

function resetAll() {
  state.units = [];
  state.projectiles = [];
  state.effects = [];
  state.snapshot = null;
  state.phase = 'setup';
  hideCard();
  updateUI();
}

// 빨강 팀 배치를 좌우 대칭으로 파랑 팀에 복사 (같은 조건 대결)
function mirrorRed() {
  if (state.phase !== 'setup' || state.mode !== 'team') return;
  const red = state.units.filter(u => !u.dead && u.team === 'red');
  if (!red.length) { toast('먼저 왼쪽(빨강)에 배치하세요'); return; }
  state.units = red.concat(red.map(u => createUnit(u.type, 'blue', W - u.x, u.y)));
  toast('빨강 배치를 파랑에 대칭 복사했어요');
}

function toggleTeamBody() {
  state.teamBody = !state.teamBody;
  $('bodyToggle').checked = state.teamBody;
}

function updateUI() {
  const setup = state.phase === 'setup';
  startBtn.textContent = { setup: '▶ 전투 시작', running: '❚❚ 일시정지', paused: '▶ 계속', over: '↺ 다시' }[state.phase];
  startBtn.classList.toggle('pause', state.phase === 'running');
  $('restoreBtn').disabled = !state.snapshot || state.phase === 'running' || setup;
  for (const b of document.querySelectorAll('#units .unit:not(.soon)')) b.disabled = !canPlace();
  $('teamToggle').disabled = !setup;
  $('teamToggle').parentElement.classList.toggle('disabled', !setup);
  $('mirrorBtn').disabled = !setup || state.mode !== 'team';
  $('bodyToggleWrap').hidden = state.mode !== 'team';
  $('saveBtn').disabled = !setup && state.phase !== 'over';
  $('loadBtn').disabled = !setup;
  $('resetBtn').disabled = state.phase === 'running';
  $('hint').textContent = !setup && canPlace()
    ? '전투 중에도 클릭: 배치 · 우클릭: 지우기 — 종족전은 끝없이 이어져요 · Space: 일시정지'
    : setup
    ? (state.mode === 'team'
      ? '클릭: 배치 (왼쪽=빨강, 오른쪽=파랑) · 우클릭: 지우기 · Space: 시작/일시정지 · 1~6 / E: 도구'
      : '클릭: 배치 (같은 직업끼리 한 편) · 우클릭: 지우기 · Space: 시작/일시정지 · 1~6 / E: 도구')
    : '';
}

function updateTimer() {
  const t = $('timer');
  const show = state.phase !== 'setup';
  t.hidden = !show;
  const hot = show && !endless() && state.time >= OVERTIME.start;
  t.classList.toggle('hot', hot);
  if (show) { const s = hot ? `🔥 후반 가속 ×${overtimeMul().toFixed(1)} · ${Math.floor(state.time)}초` : `⏱ ${Math.floor(state.time)}초`; if (t.textContent !== s) t.textContent = s; }
}

let lastCounts = '';
function updateCounts() {
  const c = {};
  for (const u of state.units) if (!u.dead) c[factionOf(u)] = (c[factionOf(u)] || 0) + 1;
  const keys = state.mode === 'ffa' ? TYPE_KEYS : ['red', 'blue'];
  const html = keys
    .filter(k => c[k])
    .map(k => {
      const info = state.mode === 'ffa' ? UNIT_TYPES[k] : TEAMS[k];
      return `<span><i style="background:${info.color}"></i>${info.name} ${c[k]}</span>`;
    }).join('');
  if (html !== lastCounts) { $('counts').innerHTML = html; lastCounts = html; }
}

// ----- 카드 (결과 · 배치 저장) -----
function showCard(html) {
  card.innerHTML = html;
  overlay.hidden = false;
  card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
}
function hideCard() { overlay.hidden = true; card.innerHTML = ''; }

function layoutSummary(L) {
  const c = {};
  for (const u of L.units) { const k = L.mode === 'ffa' ? u.type : u.team; c[k] = (c[k] || 0) + 1; }
  return Object.entries(c).map(([k, n]) => `${(L.mode === 'ffa' ? UNIT_TYPES[k] : TEAMS[k]).name} ${n}`).join(' · ');
}

// save = true: 저장 화면, false: 불러오기 화면
function showLayouts(save) {
  const list = loadLayouts();
  const rows = [];
  for (let i = 0; i < LAYOUT_SLOTS; i++) {
    const L = list[i];
    const desc = L ? `<b>${L.name}</b><small>${L.mode === 'ffa' ? '종족전' : '팀전'} · ${layoutSummary(L)}</small>` : '<small>빈 칸</small>';
    const btn = save
      ? `<button class="primary" data-act="saveSlot" data-i="${i}">${L ? '덮어쓰기' : '여기에 저장'}</button>`
      : `<button class="primary" data-act="loadSlot" data-i="${i}" ${L ? '' : 'disabled'}>불러오기</button>`;
    rows.push(`<div class="slot"><span class="num">${i + 1}</span><div class="desc">${desc}</div>${btn}</div>`);
  }
  showCard(`<h2>${save ? '배치 저장' : '배치 불러오기'}</h2>
    <div class="slots">${rows.join('')}</div>
    <div class="row"><button data-act="close">닫기</button></div>`);
}

function currentLayoutUnits() {
  // 전투가 끝났으면 전투 시작 직전 배치를 저장
  const src = state.phase === 'setup' ? state.units.filter(u => !u.dead) : (state.snapshot || []);
  return src.map(u => ({ type: u.type, team: u.team, x: +(u.x / W).toFixed(4), y: +(u.y / H).toFixed(4) }));
}

function saveSlot(i) {
  const units = currentLayoutUnits();
  if (!units.length) { toast('저장할 유닛이 없어요'); return; }
  const list = loadLayouts();
  const d = new Date();
  list[i] = { name: `배치 ${i + 1} (${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')})`, mode: state.mode, units };
  toast(writeLayouts(list) ? `${i + 1}번 칸에 저장했어요` : '저장하지 못했어요 (브라우저 저장소 막힘)');
  hideCard();
}

function loadSlot(i) {
  const L = loadLayouts()[i];
  if (!L) return;
  resetAll();
  setMode(L.mode === 'ffa' ? 'ffa' : 'team');
  state.units = L.units.filter(u => UNIT_TYPES[u.type]).map(u => createUnit(u.type, L.mode === 'ffa' ? teamAt(u.x * W) : u.team, u.x * W, u.y * H));
  hideCard();
  toast(`${L.name} 불러옴`);
  updateUI();
}

card.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (!b || b.disabled) return;
  const act = b.dataset.act;
  if (act === 'restore') restore();
  else if (act === 'reset') resetAll();
  else if (act === 'save') showLayouts(true);
  else if (act === 'saveSlot') saveSlot(+b.dataset.i);
  else if (act === 'loadSlot') loadSlot(+b.dataset.i);
  else if (act === 'back') hideCard();
  else if (act === 'close') hideCard();
});

$('teamToggle').addEventListener('change', e => { if (state.phase === 'setup') setMode(e.target.checked ? 'team' : 'ffa'); else e.target.checked = state.mode === 'team'; });
for (const b of $('speedGroup').querySelectorAll('button')) b.addEventListener('click', () => setSpeed(+b.dataset.speed));
startBtn.addEventListener('click', toggleStart);
$('restoreBtn').addEventListener('click', restore);
$('resetBtn').addEventListener('click', resetAll);
$('mirrorBtn').addEventListener('click', mirrorRed);
$('bodyToggle').addEventListener('change', toggleTeamBody);
$('saveBtn').addEventListener('click', () => showLayouts(true));
$('loadBtn').addEventListener('click', () => showLayouts(false));

window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'Escape' && !overlay.hidden && state.phase !== 'over') { hideCard(); return; }
  if (!overlay.hidden) return;
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= TYPE_KEYS.length) {
    const k = TYPE_KEYS[n - 1];
    const ti = CATEGORIES.findIndex(c => (c.units || []).includes(k));
    if (ti >= 0 && ti !== tab) { tab = ti; buildToolbar(); }
    setTool(k);
  }
  else if (e.key === 'e' || e.key === 'E') setTool('eraser');
  else if (e.key === ' ') { e.preventDefault(); toggleStart(); }
});

// =====================================================================
//  루프
// =====================================================================
function resize() {
  const r = stage.getBoundingClientRect();
  const oldW = W, oldH = H;
  // 화면이 커지면 캐릭터도 같이 커지게: 게임 세계는 대략 1000×560 기준
  ZOOM = Math.max(1, Math.min(2.2, Math.min(r.width / 1000, r.height / 560)));
  W = r.width / ZOOM; H = r.height / ZOOM;
  DPR = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * DPR);
  cv.height = Math.round(r.height * DPR);
  // 창 크기가 바뀌면 유닛 위치도 비율대로 맞춤
  if (oldW && oldH && (oldW !== W || oldH !== H)) {
    for (const u of state.units) { u.x *= W / oldW; u.y *= H / oldH; }
    if (state.snapshot) for (const s of state.snapshot) { s.x *= W / oldW; s.y *= H / oldH; }
  }
  buildBackground();
}
window.addEventListener('resize', resize);
resize();
buildToolbar();
updateUI();

let last = performance.now(), acc = 0, frameNo = 0;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000) * state.speed;
  last = now;
  let steps = 0;
  while (acc >= TICK && steps++ < 20) { update(TICK); acc -= TICK; }
  render();
  if (frameNo++ % 6 === 0) { updateCounts(); updateTimer(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// 테스트용 (브라우저 콘솔에서 사용)
window.__game = { state, toggleStart, update, createUnit, mirrorRed, UNIT_TYPES };
