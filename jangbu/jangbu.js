// 5분만 장부 — 방문자 통계 (GA4 → Supabase Edge Function "smart-worker" → 여기)
// ?demo 를 붙이면 서버 없이 가짜 데이터로 화면만 본다.
const STATS_URL = "https://ggmfpxghefqoidxmfshr.supabase.co/functions/v1/smart-worker";
const PASS_KEY = "jangbu-pass";
localStorage.removeItem(PASS_KEY); // 예전 방식(평문 장기 저장) 흔적 정리
const DEMO = new URLSearchParams(location.search).has("demo");

// 게임 주소 → 이름 (메인 games.js의 GAMES + 목록에 없는 곳)
const PLACES = [
  { path: "/", name: "메인", exact: true },
  ...(typeof GAMES !== "undefined" ? GAMES : []).map((g) => ({ path: g.url, name: g.title })),
  { path: "/battledraw-2/", name: "What If Wars" }, // 예전 주소로 쌓인 기록
  { path: "/battle/", name: "그려서 싸우기" },
];

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString("ko-KR");
let days = "7";
let pass = DEMO ? "demo" : sessionStorage.getItem(PASS_KEY) || "";
let timer = 0;

// ── 불러오기 ──
async function fetchStats(fresh) {
  if (DEMO) return demoData(days);
  const res = await fetch(STATS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pass, days, fresh: !!fresh }),
  });
  const out = await res.json().catch(() => ({ error: "서버 응답이 이상해요" }));
  if (res.status === 401) throw Object.assign(new Error(out.error), { locked: true });
  if (!res.ok) throw new Error(out.error || "불러오기 실패");
  return out;
}

// ── 지금 이 순간 (30초마다) ──
let liveTimer = 0;
async function loadLive() {
  try {
    const d = DEMO ? await demoLive() : await (async () => {
      const res = await fetch(STATS_URL, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pass, mode: "live" }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "실패");
      return out;
    })();
    if (!d.screens) { $("nowHint").textContent = "Supabase 함수 코드를 새로 붙여넣어야 보여요"; return; }
    renderLive(d);
  } catch (e) {
    $("nowHint").textContent = "실시간 못 불러옴: " + e.message;
  }
}
function startLive() {
  clearInterval(liveTimer);
  loadLive();
  liveTimer = setInterval(() => document.visibilityState === "visible" && loadLive(), 30 * 1000);
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && !$("book").hidden) loadLive();
});

function renderLive(d) {
  $("nowN").textContent = fmt(d.live);
  $("liveN").textContent = fmt(d.live);
  const t = new Date(d.at);
  $("nowHint").textContent = `실시간 · ${t.getHours()}:${String(t.getMinutes()).padStart(2, "0")}:${String(t.getSeconds()).padStart(2, "0")} 기준`;
  // 1분 단위 (minutesAgo 29 → 0)
  const m = new Map(d.minutes.map(([k, v]) => [k, v]));
  const arr = [];
  for (let i = 29; i >= 0; i--) arr.push([i, m.get(i) || 0]);
  const max = Math.max(1, ...arr.map((a) => a[1]));
  $("minutes").innerHTML = arr.map(([k, v]) =>
    `<i class="${v ? "" : "z"}" style="height:${v ? Math.max(6, (v / max) * 100) : 3}%" data-tip="${k ? k + "분 전" : "방금"}|${v}"></i>`).join("");
  $("minutes").querySelectorAll("i").forEach((el) => {
    el.addEventListener("pointerenter", () => {
      const [a, b] = el.dataset.tip.split("|"); const r = el.getBoundingClientRect();
      tip(`${a}<br><b>${b}명</b>`, r.left + r.width / 2, r.top);
    });
    el.addEventListener("pointerleave", () => tip());
  });
  // 게임별
  const sum = new Map();
  for (const [name, v] of d.screens) {
    const g = screenToGame(name);
    sum.set(g, (sum.get(g) || 0) + v);
  }
  const list = [...sum.entries()].map(([name, value]) => ({ name, value }));
  bars($("nowGames"), list, (r) => `${fmt(r.value)}명`);
  if (list.length) $("nowGames").insertAdjacentHTML("beforeend", `<p class="note">여러 곳 본 사람은 곳마다 세서 합이 더 클 수 있어요</p>`);
  if (!list.length) $("nowGames").innerHTML = `<div class="empty">지금은 다들 일하는 중</div>`;
}
// 페이지 제목 → 게임 이름 ("누르지 마시오 · 5분만" → 누르지 마시오)
function screenToGame(title) {
  if (!title || title === "(other)" || title === "(not set)") return "그 외";
  if (/^5분만\s*·/.test(title)) return "메인";
  const hit = PLACES.find((p) => p.name !== "메인" && title.includes(p.name));
  return hit ? hit.name : title.replace(/\s*·\s*5분만$/, "") || "그 외";
}
function demoLive() {
  const minutes = []; for (let i = 0; i < 30; i++) minutes.push([i, Math.round(Math.random() * 6 + (i < 5 ? 3 : 0))]);
  return Promise.resolve({
    at: new Date().toISOString(), live: 9,
    screens: [["누르지 마시오 · 5분만", 4], ["5분만 · 쓸데없어서 좋은 곳", 2], ["풍선 한 번 더 · 5분만", 2], ["What If Wars", 1]],
    minutes,
  });
}

async function load(fresh) {
  $("book").classList.add("loading");
  $("refresh").classList.add("spin");
  try {
    const data = await fetchStats(fresh);
    showBook();
    render(data);
  } catch (e) {
    if (e.locked) { lockUp("비밀번호가 바뀌었나 봐요. 다시 넣어주세요."); return; }
    $("sub").textContent = "앗, 못 불러왔어요: " + e.message;
  } finally {
    $("book").classList.remove("loading");
    $("refresh").classList.remove("spin");
  }
}

function showBook() {
  $("lock").hidden = true;
  $("book").hidden = false;
  $("live").hidden = false;
  $("demoTag").hidden = !DEMO;
  clearInterval(timer);
  timer = setInterval(() => document.visibilityState === "visible" && load(), 3 * 60 * 1000);
  if (!liveTimer) startLive();
}

function lockUp(msg) {
  clearInterval(timer);
  clearInterval(liveTimer); liveTimer = 0;
  $("book").hidden = true;
  $("live").hidden = true;
  $("lock").hidden = false;
  $("lockErr").textContent = msg || "";
  $("pass").focus();
}

// ── 그리기 ──
const LABEL = { "1": "오늘", "7": "최근 7일", "28": "최근 28일", "90": "최근 90일" };
const PREV = { "1": "어제 같은 시각", "7": "그 전 7일", "28": "그 전 28일", "90": "그 전 90일" };

let lastData = null;
function render(d) {
  lastData = d;
  const [users, newUsers, sessions, views] = d.now;
  $("sub").textContent = users
    ? `${LABEL[d.days]} 동안 ${fmt(users)}명이 일 안 하고 여기 있었습니다.`
    : `${LABEL[d.days]} 동안 아무도 안 왔습니다. 다들 일하나 봐요.`;
  // 기준 안내: 아래 칸들은 구글 정리본(몇 시간 늦음), 위 '지금 이 순간'만 실시간
  $("basis").textContent = d.days === "1"
    ? (d.upto != null ? `오늘 ${d.upto + 1}시까지 반영됨 · 구글이 2~4시간 늦게 정리해요` : "오늘 것은 아직 구글이 정리 중이에요 (2~4시간 늦음)")
    : "오늘 것은 2~4시간 늦게 채워져요";

  tiles(d);
  series(d);
  bars($("games"), games(d.pages), (r) => `${fmt(r.users)}명<i>${dur(r.users ? r.time / r.users : 0)}</i>`, "games");
  bars($("sources"), d.sources.map(([k, v]) => ({ name: sourceName(k), value: v })), (r) => `${fmt(r.value)}명`);
  bars($("devices"), d.devices.map(([k, v]) => ({ name: DEVICE[k] || k, value: v })), (r) => `${fmt(r.value)}명`);

  const t = new Date(d.at);
  $("stamp").textContent = `GA 기준 · ${t.getHours()}:${String(t.getMinutes()).padStart(2, "0")} 갱신 · 3분마다 다시 불러옴`;
}

function dur(sec) {
  sec = Math.round(sec);
  if (sec < 60) return `${sec}초`;
  const m = Math.floor(sec / 60), s = sec % 60;
  return s ? `${m}분 ${s}초` : `${m}분`;
}

function tiles(d) {
  const T = [
    { k: "방문자", i: 0 },
    { k: "새로 온 사람", i: 1 },
    { k: "페이지 본 횟수", i: 3 },
    { k: "1인당 머문 시간", i: 4, time: true },
  ];
  $("tiles").innerHTML = T.map(({ k, i, time }) => {
    // 머문 시간 = 실제로 화면을 보고 있던 시간 합 ÷ 사람 수 (게임별 칸과 같은 계산)
    const per = (a) => (time ? (a[0] ? a[4] / a[0] : 0) : a[i]);
    const now = per(d.now), before = per(d.before);
    let delta = "";
    if (before > 0) {
      const p = Math.round(((now - before) / before) * 100);
      const cls = p > 0 ? "up" : p < 0 ? "down" : "";
      const sign = p > 0 ? "▲ " : p < 0 ? "▼ " : "";
      delta = `${PREV[d.days]}보다 <b class="${cls}">${sign}${Math.abs(p)}%</b>`;
    } else delta = `${PREV[d.days]}엔 0`;
    const v = time ? durBig(now) : fmt(now);
    return `<div class="tile"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${delta}</div></div>`;
  }).join("");
}
function durBig(sec) {
  sec = Math.round(sec);
  if (sec < 60) return `${sec}<small>초</small>`;
  return `${Math.floor(sec / 60)}<small>분</small> ${sec % 60}<small>초</small>`;
}

// 날짜별 (오늘이면 시간별) 막대
function series(d) {
  const hourly = d.days === "1";
  $("seriesTitle").textContent = hourly ? "시간마다 몇 명?" : "날마다 몇 명?";
  const box = $("chart");
  let pts = d.series.map(([k, u, v]) => ({ k, u, v }));
  pts = fillGaps(pts, d.days);
  if (!pts.some((p) => p.u)) { box.innerHTML = `<div class="empty">아직 텅 비었어요</div>`; return; }

  const W = box.clientWidth || 600, H = box.clientHeight || 220;
  const L = 34, R = 6, Tp = 18, B = 22;
  const max = niceMax(Math.max(...pts.map((p) => p.u)));
  const n = pts.length, slot = (W - L - R) / n;
  const bw = Math.max(2, Math.min(28, slot - Math.max(2, slot * 0.28)));
  const y = (v) => Tp + (H - Tp - B) * (1 - v / max);
  const ticks = [0, max / 2, max];
  const every = Math.ceil(n / Math.floor((W - L) / 52));
  const peak = pts.reduce((a, p, i) => (p.u > pts[a].u ? i : a), 0);

  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${hourly ? "시간별" : "날짜별"} 방문자">`;
  for (const t of ticks) s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${fmt(t)}</text>`;
  pts.forEach((p, i) => {
    const x = L + slot * i + (slot - bw) / 2, top = y(p.u), h = Math.max(0, y(0) - top);
    const last = i === n - 1;
    s += `<rect class="hit" x="${L + slot * i}" y="${Tp}" width="${slot}" height="${H - Tp - B}" data-i="${i}"/>`;
    s += `<path class="bar${last ? " today" : ""}" d="${barPath(x, top, bw, h)}"/>`;
    if ((n - 1 - i) % every === 0) s += `<text class="axis" x="${x + bw / 2}" y="${H - 5}" text-anchor="middle">${tick(p.k, hourly)}</text>`;
  });
  if (pts[peak].u) {
    const px = L + slot * peak + slot / 2;
    s += `<text class="peak" x="${Math.min(Math.max(px, L + 20), W - 20)}" y="${y(pts[peak].u) - 5}" text-anchor="middle">${fmt(pts[peak].u)}</text>`;
  }
  s += `</svg>`;
  box.innerHTML = s;

  // 손 올리면 숫자
  box.querySelectorAll(".hit").forEach((r) => {
    const p = pts[+r.dataset.i];
    r.addEventListener("pointerenter", () => {
      r.nextElementSibling.classList.add("hl");
      const b = r.nextElementSibling.getBoundingClientRect();
      tip(`${tipLabel(p.k, hourly)}<br><b>${fmt(p.u)}명</b> · 페이지 ${fmt(p.v)}회`, b.left + b.width / 2, Math.min(b.top, r.getBoundingClientRect().bottom - 30));
    });
    r.addEventListener("pointerleave", () => { r.nextElementSibling.classList.remove("hl"); tip(); });
  });
}
// 아래는 평평, 위만 4px 둥근 막대
function barPath(x, y, w, h) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
function niceMax(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= v);
}
function fillGaps(pts, ds) {
  const map = new Map(pts.map((p) => [p.k, p]));
  const out = [];
  if (ds === "1") {
    const h = new Date().getHours();
    for (let i = 0; i <= h; i++) { const k = String(i).padStart(2, "0"); out.push(map.get(k) || { k, u: 0, v: 0 }); }
    return out;
  }
  const n = +ds, t = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - i);
    const k = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    out.push(map.get(k) || { k, u: 0, v: 0 });
  }
  return out;
}
const WD = "일월화수목금토";
function tick(k, hourly) { return hourly ? `${+k}시` : `${+k.slice(4, 6)}/${+k.slice(6)}`; }
function tipLabel(k, hourly) {
  if (hourly) return `오늘 ${+k}시`;
  const d = new Date(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6));
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WD[d.getDay()]})`;
}
function tip(html, x, y) {
  const t = $("tip");
  if (!html) { t.hidden = true; return; }
  t.innerHTML = html; t.hidden = false;
  t.style.left = Math.min(Math.max(x, 70), innerWidth - 70) + "px";
  t.style.top = y + "px";
}

// 페이지 주소 → 게임별 합치기
function games(pages) {
  const sum = new Map();
  for (const [path, users, views, time] of pages) {
    const p = path.split("?")[0];
    if (p.startsWith("/jangbu")) continue;
    const place = PLACES.find((x) => (x.exact ? p === x.path || p === "/index.html" : p.startsWith(x.path) || p === x.path.slice(0, -1)));
    const name = place ? place.name : "그 외";
    const s = sum.get(name) || { name, users: 0, views: 0, time: 0 };
    s.users += users; s.views += views; s.time += time;
    sum.set(name, s);
  }
  return [...sum.values()]
    .filter((s) => s.users > 0)
    .map((s) => ({ ...s, value: s.users }))
    .sort((a, b) => (a.name === "그 외") - (b.name === "그 외") || b.value - a.value);
}

const DEVICE = { mobile: "📱 폰", desktop: "💻 컴퓨터", tablet: "📟 태블릿", "smart tv": "📺 TV" };
const SOURCE = {
  "(direct)": "주소 직접 입력", google: "구글", naver: "네이버", "m.search.naver.com": "네이버", "search.naver.com": "네이버",
  "l.instagram.com": "인스타그램", ig: "인스타그램", instagram: "인스타그램", "instagram.com": "인스타그램",
  youtube: "유튜브", "youtube.com": "유튜브", "m.youtube.com": "유튜브", daum: "다음", bing: "빙",
  "t.co": "X(트위터)", "kakaotalk": "카카오톡", "5bunman.kr": "5분만 안에서",
};
function sourceName(k) { return SOURCE[k] || k; }

function bars(box, list, label, kind) {
  // 같은 이름(예: 네이버 두 곳) 합치기
  const m = new Map();
  for (const r of list) {
    const o = m.get(r.name);
    if (o) { o.value += r.value; if (r.users != null) { o.users += r.users; o.time += r.time; } }
    else m.set(r.name, { ...r });
  }
  list = [...m.values()];
  if (kind !== "games") list.sort((a, b) => b.value - a.value);
  if (!list.length) { box.innerHTML = `<div class="empty">아직 아무도 없어요</div>`; return; }
  const max = Math.max(...list.map((r) => r.value)) || 1;
  box.innerHTML = list.map((r) => `
    <div class="row">
      <div class="n" title="${esc(r.name)}">${esc(r.name)}</div>
      <div class="t"><div class="f" style="width:${(r.value / max) * 100}%"></div></div>
      <div class="c">${label(r)}</div>
    </div>`).join("");
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

// ── 가짜 데이터 (?demo) ──
function demoData(ds) {
  const n = ds === "1" ? new Date().getHours() + 1 : +ds;
  const series = [];
  const t = new Date();
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = n - 1; i >= 0; i--) {
    let k;
    if (ds === "1") k = String(n - 1 - i).padStart(2, "0");
    else { const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - i); k = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; }
    const u = Math.round((ds === "1" ? 6 : 40) + rnd() * (ds === "1" ? 20 : 120) + (n - i) * 1.5);
    series.push([k, u, Math.round(u * (2 + rnd() * 2))]);
  }
  const users = series.reduce((a, s) => a + s[1], 0) * (ds === "1" ? 1 : 0.8);
  return new Promise((ok) => setTimeout(() => ok({
    days: ds, at: new Date().toISOString(), live: 3 + Math.round(rnd() * 9),
    now: [users, users * 0.7, users * 1.3, users * 3.1, users * 154],
    before: [users * 0.82, users * 0.6, users * 1.1, users * 3.4, users * 0.82 * 171], upto: ds === "1" ? n - 1 : null,
    series,
    pages: [["/", users * 0.6, users, users * 40], ["/dont-push/", users * 0.45, users * 1.2, users * 95],
      ["/balloon-push/", users * 0.3, users * 0.5, users * 70], ["/office-survival/", users * 0.2, users * 0.3, users * 30],
      ["/battledraw-2/", users * 0.12, users * 0.2, users * 50], ["/battle/", users * 0.02, users * 0.03, users], ["/sitemap.xml", 2, 2, 0]],
    sources: [["(direct)", users * 0.5], ["l.instagram.com", users * 0.25], ["google", users * 0.12], ["naver", users * 0.06], ["m.search.naver.com", users * 0.03], ["youtube.com", users * 0.02]],
    devices: [["mobile", users * 0.72], ["desktop", users * 0.25], ["tablet", users * 0.03]],
  }), 250));
}

// ── 이벤트 ──
$("lockForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector("button");
  btn.disabled = true; $("lockErr").textContent = "";
  pass = $("pass").value;
  try {
    const data = await fetchStats();
    sessionStorage.setItem(PASS_KEY, pass);
    showBook(); render(data);
  } catch (err) {
    $("lockErr").textContent = err.locked ? "땡. 연구원이 아니시군요." : "못 열었어요: " + err.message;
    const c = document.querySelector(".lock-card");
    c.classList.remove("no"); void c.offsetWidth; c.classList.add("no");
  } finally { btn.disabled = false; }
});

document.querySelectorAll(".ranges [data-days]").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".ranges [data-days]").forEach((x) => x.classList.toggle("on", x === b));
  days = b.dataset.days;
  load();
}));
$("eye").addEventListener("click", () => {
  const show = $("pass").type === "password";
  $("pass").type = show ? "text" : "password";
  $("eye").setAttribute("aria-pressed", show);
  $("eye").setAttribute("aria-label", show ? "비밀번호 숨기기" : "비밀번호 보기");
  $("pass").focus();
});
$("refresh").addEventListener("click", () => { load(true); loadLive(); });
$("logout").addEventListener("click", () => { sessionStorage.removeItem(PASS_KEY); pass = ""; $("pass").value = ""; lockUp(); });
let rz = 0;
addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => !$("book").hidden && lastData && series(lastData), 150); });


if (pass) load(); else lockUp();
