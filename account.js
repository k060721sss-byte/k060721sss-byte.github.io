// 5분만 계정: 구글 로그인 + 게임 기록을 계정에 저장하고 다른 기기·브라우저에서 이어 준다.
//   홈과 5bunman.kr 아래 게임들이 이 파일 하나를 같이 불러온다 (<script async src="https://5bunman.kr/account.js">).
//   로그인하지 않은 사람에게는 아무 일도 하지 않는다. 서버 표·함수는 supabase/account.sql.
//
// 기록은 각 게임이 쓰던 localStorage를 그대로 읽고 쓴다. 게임은 저장을 따로 부를 필요가 없고,
// 다른 기기 기록을 받아 와서 localStorage가 바뀌면 document에 "acct:changed"가 오니 그때 다시 읽으면 된다.
//
// 새 게임 붙이기: 아래 GAMES에 read(지금 기록) / write(기록 덮어쓰기, null이면 지우기) / merge(합치기)를 추가하고,
// supabase/account.sql의 게임 이름 목록에 있는지 확인한 뒤, 게임에 스크립트 태그와 "acct:changed" 처리를 넣는다.
(function () {
  "use strict";
  // 구글 클라우드 콘솔 → 사용자 인증 정보 → OAuth 클라이언트 ID(웹). 비어 있으면 로그인 기능 전체가 꺼진다. 공개돼도 되는 값
  const CLIENT_ID = "378107556361-1q8j1ikavqd7tq07fhiijstd6r205l69.apps.googleusercontent.com";
  const API = "https://ggmfpxghefqoidxmfshr.supabase.co";
  const KEY = "sb_publishable_gz6UzBNDq4B6FNfLDlUsEg_V0ocdHpn";   // 공개돼도 되는 publishable 키
  const LOGIN_PAGE = "https://5bunman.kr/login/";                 // 구글 콘솔의 '승인된 리디렉션 URI'와 똑같아야 한다

  const S_KEY = "5bunman.acct";        // 로그인 상태
  const B_KEY = "5bunman.acct.base";   // 마지막으로 서버와 맞춘 기록 { uid, games: { 게임: { ver, data } } }
  const L_KEY = "5bunman.acct.login";  // 구글에 다녀오는 동안만 쓰는 값

  const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  /* ── 기록 합치기 도구 ── */
  // 키 순서와 상관없이 같은 내용이면 같은 글자
  const canon = (v) => JSON.stringify(v, (k, x) =>
    x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((n) => [n, x[n]])) : x);
  const eq = (a, b) => canon(a == null ? null : a) === canon(b == null ? null : b);
  // 마지막으로 맞춘 뒤 한쪽만 바뀌었으면 바뀐 쪽, 둘 다 바뀌었으면 clash가 고른다
  const pick3 = (base, l, r, clash) => (eq(l, base) ? r : eq(r, base) ? l : clash(l, r));
  // 랭킹 신분(번호·열쇠·닉네임): 부딪히면 계정에 있던 것을 쓴다
  const pickBoard = (base, l, r) => pick3(base, l, r, (a, b) => b || a) || null;
  const boardOf = (k) => { const b = get(k); return b && b.id && b.secret && b.nick ? b : null; };   // 닉네임이 없으면 아직 랭킹에 없는 사람
  const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

  const GAMES = {
    // 누르지 마시오: 누른 횟수는 큰 쪽, 도감·업적은 합침. gen = '기록 지우기'를 한 횟수 (지운 기록이 되살아나지 않게)
    "dont-push": {
      read() {
        const s = get("mystery-button-v1"), a = get("dont-push-ach"), board = boardOf("dont-push-board");
        if (!s && !a && !board) return null;
        return {
          count: num(s && s.count),
          found: Object.keys((s && s.found) || {}).filter((id) => s.found[id]).sort(),
          ach: { got: (a && a.got) || {}, st: (a && a.st) || {} }, board,
        };
      },
      write(d) {
        if (!d) { ["mystery-button-v1", "dont-push-ach", "dont-push-board"].forEach((k) => set(k, null)); return; }
        set("mystery-button-v1", { count: d.count, found: Object.fromEntries(d.found.map((id) => [id, true])) });
        set("dont-push-ach", d.ach);
        if (d.board) set("dont-push-board", d.board);
      },
      merge(base, l, r) {
        const gb = (base && base.gen) || 0, gr = (r && r.gen) || 0;
        const gl = base && l.count < base.count ? gb + 1 : gb;   // 횟수는 늘기만 하니, 줄었으면 이 기기에서 지운 것
        const board = pickBoard(base && base.board, l.board, r && r.board);
        const only = (d, gen) => ({ gen, count: d.count, found: d.found, ach: d.ach, board });
        if (!r || gl > gr) return only(l, gl);
        if (gr > gl) return only(r, gr);
        const got = { ...r.ach.got };
        for (const id in l.ach.got) got[id] = Math.min(l.ach.got[id], got[id] || Infinity);
        const size = (d) => Object.keys(d.ach.got).length;
        const st = pick3(base && base.ach.st, l.ach.st, r.ach.st, () => (size(l) > size(r) ? l.ach.st : r.ach.st));
        return { gen: gl, count: Math.max(l.count, r.count), found: [...new Set([...l.found, ...r.found])].sort(), ach: { got, st }, board };
      },
    },
    // 풍선 한 번 더: 최고 배수는 큰 쪽, 돈·판은 나중에 한 쪽 (둘 다 바뀌었으면 더 오래 버틴 쪽)
    "balloon-push": {
      read() {
        const s = get("balloon.save"), board = boardOf("balloon.board");
        if (!s && !board) return null;
        return { best: num(s && s.best), run: s ? { bank: num(s.bank), round: num(s.round) } : null, board };
      },
      write(d) {
        if (!d) { ["balloon.save", "balloon.board"].forEach((k) => set(k, null)); return; }
        if (d.run) set("balloon.save", { ...d.run, best: d.best });
        if (d.board) set("balloon.board", d.board);
      },
      merge(base, l, r) {
        if (!r) return l;
        const far = (a, b) => (!a || (b && (b.round > a.round || (b.round === a.round && b.bank > a.bank))) ? b : a);
        return {
          best: Math.max(l.best, r.best),
          run: pick3(base && base.run, l.run, r.run, far),
          board: pickBoard(base && base.board, l.board, r.board),
        };
      },
    },
  };

  /* ── 서버 ── */
  const post = (path, body, token, keepalive) => fetch(API + path, {
    method: "POST", cache: "no-store", keepalive: !!keepalive,
    headers: { apikey: KEY, "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify(body || {}),
  });
  const session = () => { const s = get(S_KEY); return s && s.rt && s.uid ? s : null; };
  const keepSession = (j) => set(S_KEY, { at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, uid: j.user.id, email: j.user.email || "" });
  // 탭 여러 개가 동시에 같은 일을 하지 않게
  const lock = (name, fn) => (navigator.locks ? navigator.locks.request("5bunman." + name, fn) : fn());

  // 쓸 수 있는 토큰. 로그인이 풀렸으면 null, 연결이 안 되면 예외
  function token(bad) {
    return lock("token", async () => {
      const s = session();
      if (!s) return null;
      if (s.at !== bad && s.exp - Date.now() > 60000) return s.at;
      const r = await post("/auth/v1/token?grant_type=refresh_token", { refresh_token: s.rt });
      if (r.ok) { const j = await r.json(); keepSession(j); return j.access_token; }
      if (r.status >= 400 && r.status < 500 && r.status !== 429) { set(S_KEY, null); tell("acct:state"); return null; }
      throw new Error("auth " + r.status);
    });
  }
  async function rpc(fn, body, keepalive) {
    let t = await token();
    if (!t) return null;
    let r = await post("/rest/v1/rpc/" + fn, body, t, keepalive);
    if (r.status === 401) {
      t = await token(t);
      if (!t) return null;
      r = await post("/rest/v1/rpc/" + fn, body, t, keepalive);
    }
    if (!r.ok) throw new Error(fn + " " + r.status);
    return r.json();
  }

  /* ── 맞추기 ── */
  const tell = (name) => document.dispatchEvent(new CustomEvent(name));
  let savedAt = 0, failed = false;

  const baseOf = (uid) => { const b = get(B_KEY); return b && b.uid === uid ? b : { uid, games: {} }; };
  function dirty() {
    const s = session();
    if (!s) return false;
    const b = baseOf(s.uid).games;
    return Object.keys(GAMES).some((g) => { const l = GAMES[g].read(); return l && !(b[g] && same(l, b[g].data)); });
  }
  const same = (l, d) => { const { gen, ...rest } = d; return eq(l, rest); };   // gen은 서버에만 있는 값

  // pull: 서버 기록을 먼저 받아 온다. 아니면 이 기기에서 바뀐 게임만 올린다
  function sync(pull, keepalive) {
    return lock("sync", async () => {
      const s = session();
      if (!s) return false;
      try {
        // 다른 계정으로 맞춰 둔 기록이 남아 있으면 섞지 않고 새 계정 기록으로 바꾼다
        const old = get(B_KEY), foreign = !!(old && old.uid !== s.uid);
        const base = baseOf(s.uid);
        const all = pull || foreign ? await rpc("account_load") : null;
        if ((pull || foreign) && !all) return false;
        let changed = false;
        for (const [name, g] of Object.entries(GAMES)) {
          const b = base.games[name] || null;
          let row = all ? all[name] || null : b;   // 서버에 있다고 아는 기록
          const mine = foreign ? null : g.read();
          if (!mine && !row && !foreign) continue;
          let out = mine ? g.merge(b && b.data, mine, row && row.data) : row && row.data;
          for (let i = 0; out && !(row && eq(out, row.data)); i++) {
            const res = await rpc("account_save", { p_game: name, p_data: out, p_ver: row ? row.ver : 0 }, keepalive);
            if (!res) return false;
            if (res.ok) { row = { ver: res.ver, data: out }; break; }
            if (res.err !== "old" || i >= 4) throw new Error("save " + res.err);
            row = { ver: res.ver, data: res.data };   // 다른 기기가 먼저 저장했음: 합쳐서 다시
            out = g.merge(b && b.data, mine, row.data);
          }
          if (!session() || session().uid !== s.uid) return false;   // 기다리는 사이 로그아웃
          // 기다리는 동안에도 게임은 계속되니 지금 기록에 한 번 더 합친다
          const now = foreign ? null : g.read();
          const last = now && out ? g.merge(b && b.data, now, out) : out;
          if (!last ? now || foreign : !now || !same(now, last)) { g.write(last); changed = true; }
          if (row) base.games[name] = row; else delete base.games[name];
        }
        set(B_KEY, base);
        savedAt = Date.now(); failed = false;
        if (changed) { set("5bunman.acct.rev", Date.now()); tell("acct:changed"); }
        tell("acct:state");
        return true;
      } catch (e) {
        failed = true; tell("acct:state");
        return false;
      }
    });
  }

  /* ── 로그인 ── */
  const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const rand = () => hex(crypto.getRandomValues(new Uint8Array(24)));

  // 구글 로그인 화면으로 간다. 끝나면 /login/ 을 거쳐 지금 페이지로 돌아온다
  async function login() {
    const nonce = rand(), state = rand();
    set(L_KEY, { nonce, state, back: location.pathname + location.search, at: Date.now() });
    const hashed = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce)));
    location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
      client_id: CLIENT_ID, redirect_uri: LOGIN_PAGE, response_type: "id_token", scope: "openid email",
      nonce: hashed, state, prompt: "select_account", hl: window.LANG || "ko",
    }));
  }
  // /login/ 에서 부름. 결과: { ok, back, why: "cancel" | "fail" }
  async function finish() {
    const p = new URLSearchParams(location.hash.slice(1)), wait = get(L_KEY);
    history.replaceState(null, "", location.pathname);   // 주소창에서 토큰 지우기
    set(L_KEY, null);
    const back = wait && /^\/(?!\/)/.test(wait.back) ? wait.back : "/";
    if (p.get("error")) return { ok: false, back, why: p.get("error") === "access_denied" ? "cancel" : "fail" };
    if (!wait || !p.get("id_token") || p.get("state") !== wait.state || Date.now() - wait.at > 1800000) return { ok: false, back, why: "fail" };
    try {
      const r = await post("/auth/v1/token?grant_type=id_token", { provider: "google", id_token: p.get("id_token"), nonce: wait.nonce });
      if (!r.ok) return { ok: false, back, why: "fail" };
      keepSession(await r.json());
    } catch (e) { return { ok: false, back, why: "fail" }; }
    await sync(true);   // 실패해도 로그인은 된 것. 다음 페이지에서 다시 맞춘다
    return { ok: true, back };
  }
  // 로그아웃: 기록을 계정에 올린 뒤 이 기기에서는 지운다 (같이 쓰는 컴퓨터에서 다음 사람 기록과 섞이지 않게)
  async function logout() {
    if (!(await sync(false)) || dirty()) return false;
    const t = await token().catch(() => null);
    if (t) await post("/auth/v1/logout?scope=local", {}, t).catch(() => {});
    set(S_KEY, null); set(B_KEY, null);
    Object.values(GAMES).forEach((g) => g.write(null));
    set("5bunman.acct.rev", Date.now());
    tell("acct:changed"); tell("acct:state");
    return true;
  }
  // 계정 삭제: 서버의 계정과 기록을 지운다. 이 기기의 기록은 그대로 둔다
  async function remove() {
    try {
      const r = await rpc("account_delete");
      if (!r || !r.ok) return false;
    } catch (e) { return false; }
    set(S_KEY, null); set(B_KEY, null);
    tell("acct:state");
    return true;
  }

  // 앱 안에서 열린 브라우저: 구글이 로그인을 막아 둔 곳
  function inApp() {
    const u = navigator.userAgent;
    if (/KAKAOTALK/i.test(u)) return "kakao";
    if (/Instagram/i.test(u)) return "instagram";
    if (/FBAN|FBAV|FB_IAB|Barcelona|Line\/|NAVER\(inapp|DaumApps|everytimeApp|BytedanceWebview|musical_ly|TikTok|Snapchat|; wv\)/i.test(u)) return "app";
    return "";
  }

  const on = !!CLIENT_ID && location.hostname === "5bunman.kr";
  window.ACCT = {
    on, login, finish, logout, remove, inApp, sync,
    get user() { const s = session(); return s ? { email: s.email } : null; },
    get status() { return { savedAt, failed }; },
    read: (g) => GAMES[g].read(),
  };
  if (!on) return;

  addEventListener("storage", (e) => {
    if (e.key === "5bunman.acct.rev") tell("acct:changed");   // 다른 탭이 새 기록을 받아 왔음
    if (e.key === S_KEY) tell("acct:state");
  });
  if (location.pathname.indexOf("/login/") === 0) return;   // 로그인 처리 중인 페이지는 finish가 맞춘다
  let last = Date.now();
  sync(true);
  setInterval(() => { if (!document.hidden && dirty()) sync(false); }, 20000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (dirty()) sync(false, true); }
    else if (Date.now() - last > 60000) { last = Date.now(); sync(true); }   // 다른 기기에서 하고 돌아왔을 수 있음
  });
})();
