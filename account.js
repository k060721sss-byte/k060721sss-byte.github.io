// 5분만 계정: 구글·카카오 로그인 + 게임 기록을 계정에 저장하고 다른 기기·브라우저에서 이어 준다.
//   홈과 5bunman.kr 아래 게임들이 이 파일 하나를 같이 불러온다 (<script async src="https://5bunman.kr/account.js">).
//   로그인하지 않으면 서버에는 아무것도 보내지 않는다 (플레이 시간만 이 기기에 적어 둔다). 서버 표·함수는 supabase/account.sql, 카카오에 필요한 서버 코드는 supabase/functions/kakao.
//
// 기록은 각 게임이 쓰던 localStorage를 그대로 읽고 쓴다. 게임은 저장을 따로 부를 필요가 없고,
// 다른 기기 기록을 받아 와서 localStorage가 바뀌면 document에 "acct:changed"(detail = 바뀐 게임 이름들)가 오니 그때 다시 읽으면 된다.
//
// 새 게임 붙이기: 아래 GAMES에 read(지금 기록) / write(기록 덮어쓰기, null이면 지우기) / merge(합치기)를 추가하고,
// supabase/account.sql의 게임 이름 목록에 있는지 확인한 뒤, 게임에 스크립트 태그와 "acct:changed" 처리를 넣는다.
(function () {
  "use strict";
  // 구글 클라우드 콘솔 → 사용자 인증 정보 → OAuth 클라이언트 ID(웹). 비어 있으면 로그인 기능 전체가 꺼진다. 공개돼도 되는 값
  const CLIENT_ID = "378107556361-1q8j1ikavqd7tq07fhiijstd6r205l69.apps.googleusercontent.com";
  // 카카오디벨로퍼스 → 앱 → 플랫폼 키 → REST API 키. 비어 있으면 카카오 버튼만 숨는다. 주소에 실려 나가는 값이라 공개돼도 된다 (시크릿과 어드민 키는 절대 여기 넣지 말 것)
  const KAKAO_KEY = "86a6d343fa4c668beb1e2818677003ac";
  const API = "https://ggmfpxghefqoidxmfshr.supabase.co";
  const KEY = "sb_publishable_gz6UzBNDq4B6FNfLDlUsEg_V0ocdHpn";   // 공개돼도 되는 publishable 키
  const LOGIN_PAGE = "https://5bunman.kr/login/";                 // 구글 콘솔의 '승인된 리디렉션 URI', 카카오의 '리다이렉트 URI'와 똑같아야 한다

  const S_KEY = "5bunman.acct";        // 로그인 상태
  const B_KEY = "5bunman.acct.base";   // 마지막으로 서버와 맞춘 기록 { uid, games: { 게임: { ver, data } } }
  const L_KEY = "5bunman.acct.login";  // 로그인하러 다녀오는 동안만 쓰는 값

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
  const raw = (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };   // JSON이 아닌 글자 그대로 저장한 값
  const setRaw = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} };
  const list = (v) => (Array.isArray(v) ? v : []);
  // 이름표 붙은 값 묶음 { 이름: 값 }을 하나씩 pick3
  const pickEach = (base, l, r, clash) => {
    const out = {};
    for (const k of new Set([...Object.keys(l || {}), ...Object.keys(r || {})])) {
      const v = pick3(base && base[k], l && l[k], r && r[k], (a, b) => (a == null ? b : b == null ? a : clash(a, b)));
      if (v != null) out[k] = v;
    }
    return out;
  };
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
    // 그린 대로 굴러감: 길마다 좋은 기록, 면허는 합침, 그리던 차는 나중에 고친 쪽
    "draw-roll": {
      read() {
        const s = get("5bunman.drawroll");
        if (!s) return null;
        const old = !(s.v >= 3);   // 규칙이 바뀌기 전 기록 (draw-roll/game.js와 같은 처리)
        return {
          v: old ? 3 : s.v, best: old ? {} : s.best || {}, dex: list(s.dex).filter((n) => !old || (n !== 6 && n !== 9)).sort((a, b) => a - b),
          car: s.car ? { car: s.car, ink: s.ink || null } : null, who: s.pid ? { pid: s.pid, name: s.name || "" } : null, ny27: s.ny27 ? 1 : 0,
        };
      },
      write(d) {
        if (!d) { set("5bunman.drawroll", null); return; }
        const s = { dex: [], mute: false, ...get("5bunman.drawroll"), v: d.v, best: d.best, dex: d.dex };   // 소리 끔은 기기마다 따로
        if (d.car) { s.car = d.car.car; s.ink = d.car.ink || undefined; }
        if (d.who) { s.pid = d.who.pid; if (d.who.name) s.name = d.who.name; }
        if (d.ny27) s.ny27 = 1;
        set("5bunman.drawroll", s);
      },
      merge(base, l, r) {
        if (!r) return l;
        const who = pickBoard(base && base.who, l.who, r.who);
        if (l.v !== r.v) return { ...(l.v > r.v ? l : r), who };   // 규칙이 다른 기록은 섞지 않는다
        const better = (a, b) => (a.time && b.time ? a.time < b.time : a.time ? true : b.time ? false : a.m > b.m);
        return {
          v: l.v, best: pickEach(base && base.best, l.best, r.best, (a, b) => (better(a, b) ? a : b)),
          dex: [...new Set([...l.dex, ...r.dex])].sort((a, b) => a - b),
          car: pickBoard(base && base.car, l.car, r.car), who, ny27: l.ny27 || r.ny27,
        };
      },
    },
    // 하겠습니다: 요일별 최고 점수, 퇴근한 요일, 칭호, 연습 횟수. 전부 늘기만 하는 값
    "office-survival": {
      read() {
        const w = get("hs_week"), micro = get("hs_micro"), id = raw("hs_player2"), nick = raw("hs_nick");
        if (!w && !micro && !id) return null;
        return {
          best: list(w && w.best).map(num), clear: list(w && w.clear).map(Boolean), titles: list(w && w.titles).slice().sort(),
          micro: micro || {}, who: id && nick ? { id, nick } : null,
        };
      },
      write(d) {
        if (!d) { ["hs_week", "hs_micro", "hs_player2", "hs_nick"].forEach((k) => set(k, null)); return; }
        set("hs_week", { best: d.best, clear: d.clear, titles: d.titles });
        set("hs_micro", d.micro);
        if (d.who) { setRaw("hs_player2", d.who.id); setRaw("hs_nick", d.who.nick); }
      },
      merge(base, l, r) {
        if (!r) return l;
        const zip = (a, b, f) => Array.from({ length: Math.max(a.length, b.length) }, (_, i) => f(a[i], b[i]));
        const micro = {};
        for (const k of new Set([...Object.keys(l.micro), ...Object.keys(r.micro)])) {
          const a = l.micro[k] || {}, b = r.micro[k] || {};
          micro[k] = { n: Math.max(num(a.n), num(b.n)), ok: Math.max(num(a.ok), num(b.ok)) };
        }
        return {
          best: zip(l.best, r.best, (a, b) => Math.max(num(a), num(b))), clear: zip(l.clear, r.clear, (a, b) => !!(a || b)),
          titles: [...new Set([...l.titles, ...r.titles])].sort(), micro, who: pickBoard(base && base.who, l.who, r.who),
        };
      },
    },
    // 탁자위의 마을: 마을은 통째로 한쪽. 같은 마을이면 더 오래 다스린 쪽, 다른 마을이면 단계가 높은 쪽
    "table-village": {
      every: 120000,   // 마을은 15초마다 저장돼서 늘 바뀌어 있고 크다. 2분에 한 번과 창을 떠날 때만 올린다
      read() {
        const save = get("tv_save_v1"), found = get("tv_disc_v1"), token = raw("tv_token"), god = raw("tv_god");
        if (!save && !found && !token) return null;
        return { save: save || null, found: found || {}, share: token ? { token, id: raw("tv_table_id"), god } : null };
      },
      write(d) {
        if (!d) { ["tv_save_v1", "tv_disc_v1", "tv_token", "tv_table_id", "tv_god"].forEach((k) => set(k, null)); return; }
        const now = get("tv_save_v1");
        if (now && d.save && now.created !== d.save.created) set("tv_save_other", now);   // 밀려난 마을은 이 기기에 하나 남겨 둔다
        set("tv_save_v1", d.save);
        set("tv_disc_v1", d.found);
        if (d.share) { setRaw("tv_token", d.share.token); setRaw("tv_table_id", d.share.id); setRaw("tv_god", d.share.god); }
      },
      merge(base, l, r) {
        if (!r) return l;
        const longer = (a, b) => num(a.total) > num(b.total);
        const far = (a, b) => (!a ? b : !b ? a : (a.created === b.created ? longer(a, b) : num(a.level) !== num(b.level) ? num(a.level) > num(b.level) : longer(a, b)) ? a : b);
        return {
          save: pick3(base && base.save, l.save, r.save, far),
          found: pickEach(base && base.found, l.found, r.found, (a) => a),
          share: pickBoard(base && base.share, l.share, r.share),
        };
      },
    },
    // 한국인이면 그려봐: 랭킹 번호·닉네임과 순위표에 오른 내 그림 번호
    "draw-korea": {
      read() {
        const s = get("drawkorea");
        return s && s.pid ? { who: { pid: s.pid, nick: s.nick || "" }, top: list(s.top) } : null;
      },
      write(d) {
        if (!d) { set("drawkorea", null); return; }
        const s = { ...get("drawkorea"), top: d.top };
        if (d.who) { s.pid = d.who.pid; if (d.who.nick) s.nick = d.who.nick; }
        set("drawkorea", s);
      },
      merge(base, l, r) {
        if (!r) return l;
        return { who: pickBoard(base && base.who, l.who, r.who), top: [...new Set([...r.top, ...l.top])].slice(-40) };
      },
    },
  };

  /* ── 플레이 시간 ── */
  // 어느 게임을 얼마나, 마지막으로 언제 했는지. { 게임: { 기기: { sec, at } } }
  // 기기마다 따로 세어 두면 여러 번 합쳐도 두 배가 되지 않는다. 서버에는 각 게임 기록의 plays 칸에 같이 담긴다.
  const P_KEY = "5bunman.plays", DEV_KEY = "5bunman.dev";
  GAMES["what-if-wars"] = { read: () => null, write() {}, merge: (base, l) => l };   // 주소가 달라 기록은 못 읽고, 홈에서 들어간 때만 안다
  function played(name, sec) {
    let dev = get(DEV_KEY);
    if (!dev) set(DEV_KEY, dev = Math.random().toString(36).slice(2, 10));
    const all = get(P_KEY) || {}, mine = (all[name] = all[name] || {}), p = mine[dev] || { sec: 0 };
    mine[dev] = { sec: p.sec + sec, at: Date.now() };
    set(P_KEY, all);
  }
  const mergePlays = (l, r) => {
    const out = { ...r };
    for (const [dev, p] of Object.entries(l || {})) {
      const q = out[dev];
      out[dev] = q ? { sec: Math.max(p.sec, q.sec), at: Math.max(p.at, q.at) } : p;
    }
    return Object.keys(out).length ? out : null;
  };
  // plays를 뺀 게임 기록. 없으면 null
  const recOf = (d) => { const { plays, ...rec } = d || {}; return Object.keys(rec).length ? rec : null; };
  const pack = (rec, plays) => (rec || plays ? { ...rec, ...(plays ? { plays } : {}) } : null);
  for (const [name, g] of Object.entries(GAMES)) {
    const { read, write, merge } = g;
    g.read = () => pack(read(), (get(P_KEY) || {})[name]);
    // keep = 게임 기록은 그대로고 플레이 시간만 바뀜
    g.write = (d, keep) => {
      if (!keep) write(recOf(d));
      const all = get(P_KEY) || {};
      if (d && d.plays) all[name] = d.plays; else delete all[name];
      set(P_KEY, Object.keys(all).length ? all : null);
    };
    g.merge = (base, l, r) => {
      const lr = recOf(l), rr = recOf(r);
      return pack(lr ? merge(recOf(base), lr, rr) : rr, mergePlays(l.plays, r && r.plays));
    };
  }

  /* ── 서버 ── */
  const post = (path, body, token, keepalive) => fetch(API + path, {
    method: "POST", cache: "no-store", keepalive: !!keepalive && JSON.stringify(body).length < 60000,   // keepalive는 64KB까지만 된다
    headers: { apikey: KEY, "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify(body || {}),
  });
  const session = () => { const s = get(S_KEY); return s && s.rt && s.uid ? s : null; };
  const keepSession = (j) => set(S_KEY, { at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, uid: j.user.id, email: j.user.email || "", by: (j.user.app_metadata || {}).providers });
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
  const tell = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));   // acct:changed의 detail = 바뀐 게임 이름들
  let savedAt = 0, failed = false;

  const baseOf = (uid) => { const b = get(B_KEY); return b && b.uid === uid ? b : { uid, games: {} }; };
  const upAt = {};   // 게임마다 마지막으로 올린 때
  // 이 기기에서 바뀐 게임이 있나. soon = 게임 하는 중간에 볼 때: 플레이 시간만 늘었거나 자주 올리지 않는 게임이면 아직 아니다
  function dirty(soon) {
    const s = session();
    if (!s) return false;
    const b = baseOf(s.uid).games;
    return Object.keys(GAMES).some((g) => { if (soon && GAMES[g].every && Date.now() - (upAt[g] || 0) < GAMES[g].every) return false; const l = GAMES[g].read(), d = b[g] && b[g].data; return soon ? recOf(l) && !(d && same(recOf(l), recOf(d) || {})) : l && !(d && same(l, d)); });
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
        // 버전이 같은 기록은 서버가 내용 없이 버전만 돌려준다 (마을은 커서 매번 받으면 낭비)
        const known = Object.fromEntries(Object.entries(base.games).map(([k, v]) => [k, v.ver]));
        const all = pull || foreign ? await rpc("account_pull", { p_known: known }) : null;
        if ((pull || foreign) && !all) return false;
        const changed = [];
        for (const [name, g] of Object.entries(GAMES)) {
          const b = base.games[name] || null;
          let row = all ? (all[name] && !all[name].data ? b : all[name]) || null : b;   // 서버에 있다고 아는 기록
          const mine = foreign ? null : g.read();
          if (!mine && !row && !foreign) continue;
          let out = mine ? g.merge(b && b.data, mine, row && row.data) : row && row.data;
          for (let i = 0; out && !(row && eq(out, row.data)); i++) {
            const res = await rpc("account_save", { p_game: name, p_data: out, p_ver: row ? row.ver : 0 }, keepalive);
            if (!res) return false;
            upAt[name] = Date.now();
            if (res.ok) { row = { ver: res.ver, data: out }; break; }
            if (res.err !== "old" || i >= 4) throw new Error("save " + res.err);
            row = { ver: res.ver, data: res.data };   // 다른 기기가 먼저 저장했음: 합쳐서 다시
            out = g.merge(b && b.data, mine, row.data);
          }
          if (!session() || session().uid !== s.uid) return false;   // 기다리는 사이 로그아웃
          // 기다리는 동안에도 게임은 계속되니 지금 기록에 한 번 더 합친다
          const now = foreign ? null : g.read();
          const last = now && out ? g.merge(b && b.data, now, out) : out;
          if (!last ? now || foreign : !now || !same(now, last)) {
            const keep = !foreign && (recOf(last) ? !!recOf(now) && same(recOf(now), recOf(last)) : !recOf(now));
            g.write(last, keep);
            if (!keep) changed.push(name);
          }
          if (row) base.games[name] = row; else delete base.games[name];
        }
        set(B_KEY, base);
        savedAt = Date.now(); failed = false;
        if (changed.length) { set("5bunman.acct.rev", { at: Date.now(), games: changed }); tell("acct:changed", changed); }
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

  // 구글이나 카카오 로그인 화면으로 간다. 끝나면 /login/ 을 거쳐 지금 페이지로 돌아온다.
  // link = 새로 로그인하는 게 아니라 지금 계정에 이 로그인 방법을 더한다
  async function login(by, link) {
    const nonce = rand(), state = rand(), me = session();
    if (link && !me) return;
    set(L_KEY, { by, nonce, state, link: link ? me.uid : "", back: location.pathname + location.search, at: Date.now() });
    const hashed = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce)));
    location.assign(by === "kakao"
      ? "https://kauth.kakao.com/oauth/authorize?" + new URLSearchParams({
        client_id: KAKAO_KEY, redirect_uri: LOGIN_PAGE, response_type: "code", nonce: hashed, state,
        ...(inApp() === "kakao" ? {} : { prompt: "select_account" }),   // 카톡 안에서는 카톡 계정으로 바로 들어가게 둔다
      })
      : "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
        client_id: CLIENT_ID, redirect_uri: LOGIN_PAGE, response_type: "id_token", scope: "openid email",
        nonce: hashed, state, prompt: "select_account", hl: window.LANG || "ko",
      }));
  }
  // /login/ 에서 부름. 결과: { ok, back, by, link, why: "cancel" | "fail" | "taken"(이미 다른 계정에서 쓰는 로그인) }
  async function finish() {
    const wait = get(L_KEY), by = (wait && wait.by) || "google";
    const p = new URLSearchParams(by === "kakao" ? location.search : location.hash.slice(1));   // 카카오는 ?code=, 구글은 #id_token=
    history.replaceState(null, "", location.pathname);   // 주소창에서 토큰 지우기
    set(L_KEY, null);
    const back = wait && /^\/(?!\/)/.test(wait.back) ? wait.back : "/";
    const end = (ok, why) => ({ ok, back, by, link: !!(wait && wait.link), why });
    if (p.get("error")) return end(false, p.get("error") === "access_denied" ? "cancel" : "fail");
    if (!wait || p.get("state") !== wait.state || Date.now() - wait.at > 1800000) return end(false, "fail");
    try {
      let idToken = p.get("id_token"), at = null;
      if (by === "kakao") {
        const k = await post("/functions/v1/kakao", { code: p.get("code") });
        idToken = k.ok && (await k.json()).id_token;
      }
      if (!idToken) return end(false, "fail");
      if (wait.link) {
        at = await token();
        if (!at || session().uid !== wait.link) return end(false, "fail");
      }
      const r = await post("/auth/v1/token?grant_type=id_token", { provider: by, id_token: idToken, nonce: wait.nonce, ...(at ? { link_identity: true } : {}) }, at);
      const j = await r.json();
      if (!r.ok) return end(false, j.error_code === "identity_already_exists" ? "taken" : "fail");
      keepSession(j);
    } catch (e) { return end(false, "fail"); }
    await sync(true);   // 실패해도 로그인은 된 것. 다음 페이지에서 다시 맞춘다
    return end(true);
  }
  // 로그아웃: 기록을 계정에 올린 뒤 이 기기에서는 지운다 (같이 쓰는 컴퓨터에서 다음 사람 기록과 섞이지 않게)
  async function logout() {
    if (!(await sync(false)) || dirty()) return false;
    const t = await token().catch(() => null);
    if (t) await post("/auth/v1/logout?scope=local", {}, t).catch(() => {});
    set(S_KEY, null); set(B_KEY, null); set(DEV_KEY, null);
    Object.values(GAMES).forEach((g) => g.write(null));
    set("5bunman.acct.rev", { at: Date.now(), games: Object.keys(GAMES) });
    tell("acct:changed", Object.keys(GAMES)); tell("acct:state");
    return true;
  }
  // 계정 삭제: 서버의 계정과 기록을 지운다. 이 기기의 기록은 그대로 둔다
  async function remove() {
    try {
      if (session().by && session().by.includes("kakao")) {
        const k = await post("/functions/v1/kakao", { unlink: true }, await token());
        if (!k.ok) return false;
      }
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
    on, kakao: !!KAKAO_KEY, login, finish, logout, remove, inApp, sync,
    get user() { const s = session(); return s ? { email: s.email, by: s.by || ["google"] } : null; },   // by = 연결된 로그인 방법들
    get status() { return { savedAt, failed }; },
    played,
    // 한 적 있는 게임들 [{ game, sec(모든 기기 합), at(마지막으로 한 때) }]
    get plays() {
      return Object.entries(get(P_KEY) || {}).map(([game, devs]) => {
        const v = Object.values(devs);
        return { game, sec: v.reduce((a, p) => a + p.sec, 0), at: Math.max(...v.map((p) => p.at)) };
      });
    },
  };
  if (!on) return;

  addEventListener("storage", (e) => {
    if (e.key === "5bunman.acct.rev") tell("acct:changed", (get(e.key) || {}).games);   // 다른 탭이 새 기록을 받아 왔음
    if (e.key === S_KEY) tell("acct:state");
  });
  if (location.pathname.indexOf("/login/") === 0) return;   // 로그인 처리 중인 페이지는 finish가 맞춘다
  // 게임 화면을 보면서 손을 대고 있는 동안만 센다 (켜 두고 자리를 비운 시간은 빼고)
  const here = location.pathname.split("/")[1];
  if (GAMES[here]) {
    let touched = Date.now();
    ["pointerdown", "pointermove", "keydown"].forEach((n) => addEventListener(n, () => { touched = Date.now(); }, { capture: true, passive: true }));
    setInterval(() => { if (!document.hidden && Date.now() - touched < 60000) played(here, 5); }, 5000);
  }
  let last = Date.now();
  sync(true);
  setInterval(() => { if (!document.hidden && dirty(true)) sync(false); }, 20000);
  addEventListener("visibilitychange", () => {
    if (document.hidden) { if (dirty()) sync(false, true); }
    else if (Date.now() - last > 60000) { last = Date.now(); sync(true); }   // 다른 기기에서 하고 돌아왔을 수 있음
  });
})();
