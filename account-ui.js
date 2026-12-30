// 홈 오른쪽 위 로그인 버튼과 그 아래 창. 로그인·저장은 account.js가 한다.
(function () {
  const btn = document.getElementById("acctBtn"), box = document.getElementById("acctBox");
  if (!ACCT.on) return;   // 구글 클라이언트 ID가 아직 없으면 버튼을 숨긴 채로 둔다
  const T = (s, v) => Object.keys(v || {}).reduce((t, k) => t.replace("{" + k + "}", v[k]), tr(s));
  const el = (tag, cls, text, click) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    if (tag === "button") e.type = "button";
    if (click) e.addEventListener("click", click);
    return e;
  };
  const G = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  const url = "https://5bunman.kr/";

  // 앱 안 브라우저: 바깥 브라우저로 여는 길을 알려 준다
  function outside(app) {
    const android = /Android/i.test(navigator.userAgent);
    const out = [el("p", "acct-lead", tr("여기서는 구글 로그인이 막혀 있어요")),
      el("p", "acct-sub", tr(app === "kakao" || android ? "아래 버튼으로 브라우저에서 열면 로그인할 수 있어요." : "화면 구석의 메뉴(⋯)에서 '외부 브라우저에서 열기'를 누르거나, 주소를 복사해 사파리에 붙여넣어 주세요."))];
    if (app === "kakao" || android) {
      const a = el("a", "acct-go", tr("브라우저에서 열기"));
      a.href = app === "kakao" ? "kakaotalk://web/openExternal?url=" + encodeURIComponent(url)
        : "intent://5bunman.kr/#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end";
      out.push(a);
    } else {
      const c = el("button", "acct-go", tr("주소 복사"), () => {
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject())
          .then(() => { c.textContent = tr("복사했어요"); }, () => { c.textContent = "5bunman.kr"; });
      });
      out.push(c);
    }
    return out;
  }
  // 카카오 버튼 모양은 카카오 로그인 디자인 가이드를 따른다 (노란 바탕 #FEE500, 검은 말풍선, 정해진 문구)
  const K = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="#000" d="M12 3C6.48 3 2 6.5 2 10.82c0 2.79 1.87 5.24 4.68 6.62l-.95 3.52c-.08.31.27.56.54.38l4.2-2.79c.5.05 1.01.08 1.53.08 5.52 0 10-3.5 10-7.81S17.52 3 12 3z"/></svg>';
  const NAME = { google: "구글", kakao: "카카오" };
  function goBtn(by) {
    const b = el("button", "acct-go" + (by === "kakao" ? " kakao" : ""), "", () => { b.disabled = true; ACCT.login(by).catch(() => { b.disabled = false; }); });
    b.innerHTML = by === "kakao" ? K : G; b.append(el("span", "", tr(by === "kakao" ? "카카오 로그인" : "Google로 계속하기")));
    return b;
  }
  function guest() {
    const app = ACCT.inApp();
    if (app && !ACCT.kakao) return outside(app);
    // 앱 안 브라우저에서는 구글이 막혀 있고 카카오는 된다
    const ways = app ? ["kakao"] : !ACCT.kakao ? ["google"] : LANG === "en" ? ["google", "kakao"] : ["kakao", "google"];
    const fine = el("p", "acct-fine", tr(ACCT.kakao ? "구글은 이메일 주소만, 카카오는 회원번호만 받아요. 만 14세 이상만 쓸 수 있어요." : "이메일 주소만 받아요. 만 14세 이상만 쓸 수 있어요.") + " ");
    const a = el("a", "", tr("개인정보처리방침")); a.href = "/privacy/"; fine.append(a);
    const out = [el("p", "acct-lead", tr("게임 기록을 계정에 저장해요")),
      el("p", "acct-sub", tr("다른 폰이나 브라우저로 들어와도 하던 데서 이어져요. 지금까지 쌓인 기록도 같이 옮겨요.")), ...ways.map(goBtn), fine];
    if (app) out.push(el("p", "acct-fine", tr("구글 로그인은 이 앱 안에서는 막혀 있어요. 사파리나 크롬으로 5bunman.kr을 열면 쓸 수 있어요.")));
    return out;
  }
  /* 최근 플레이 / 가장 좋아하는 게임 */
  const gameOf = (id) => GAMES.find((g) => !g.hidden && (g.url === "/" + id + "/" || (id === "what-if-wars" && /what-if/.test(g.url))));
  const ago = (at) => {
    const m = Math.floor((Date.now() - at) / 60000);
    return m < 5 ? tr("방금") : m < 60 ? T("{n}분 전", { n: m }) : m < 1440 ? T("{n}시간 전", { n: Math.floor(m / 60) }) : T("{n}일 전", { n: Math.floor(m / 1440) });
  };
  const spent = (sec) => {
    const m = Math.floor(sec / 60);
    return m < 60 ? T("{m}분 플레이", { m }) : T("{h}시간 {m}분 플레이", { h: Math.floor(m / 60), m: m % 60 });
  };
  function tile(label, p, info) {
    const g = gameOf(p.game), t = (LANG === "en" && g.en) || g;
    const a = el("a", "acct-game"), img = el("img"), txt = el("span", "acct-game-txt");
    a.href = g.url; img.src = t.thumb || g.thumb; img.alt = "";
    txt.append(el("small", "", tr(label)), el("b", "", t.title), el("span", "", info));
    a.append(img, txt);
    return a;
  }
  function games() {
    const all = ACCT.plays.filter((p) => gameOf(p.game));
    if (!all.length) return [el("p", "acct-none", tr("게임을 하고 오면 최근 플레이가 여기에 나와요."))];
    const last = all.reduce((a, b) => (b.at > a.at ? b : a)), fav = all.reduce((a, b) => (b.sec > a.sec ? b : a));
    if (fav.sec < 60) return [tile("최근 플레이", last, ago(last.at))];
    if (fav === last) return [tile("최근에도, 가장 많이도", fav, spent(fav.sec))];
    return [tile("최근 플레이", last, ago(last.at)), tile("가장 좋아하는 게임", fav, spent(fav.sec))];
  }
  function member() {
    const { savedAt, failed } = ACCT.status;
    const head = el("div", "acct-head"), who = el("div", "acct-who");
    head.innerHTML = '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1d1b22"/><path d="M7 12.4l3.4 3.4L17 9" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    who.append(el("b", "", tr("로그인됐어요")), el("span", "acct-mail", ACCT.user.email || tr("카카오 계정"))); head.append(who);
    const note = el("p", "acct-fine", tr(failed ? "지금은 저장이 안 돼요. 연결되면 다시 저장할게요." : savedAt ? "기록은 계정에 저장돼 있어요. 로그아웃하면 이 기기에서만 지워져요." : "기록을 맞추는 중…"));
    const out = el("button", "acct-out", tr("로그아웃"), async () => {
      out.disabled = true;
      if (!(await ACCT.logout())) { out.disabled = false; note.textContent = tr("기록을 아직 저장하지 못해서 로그아웃하지 않았어요. 잠시 뒤 다시 해 주세요."); }
    });
    let sure = false;
    const del = el("button", "acct-del", tr("계정 삭제"), async () => {
      if (!sure) { sure = true; del.textContent = tr("정말 삭제"); note.textContent = tr("계정과 거기 저장한 기록을 지워요. 이 기기의 기록과 랭킹에 올린 기록은 남아요."); return; }
      del.disabled = true;
      if (!(await ACCT.remove())) { del.disabled = false; note.textContent = tr("지금은 삭제가 안 돼요. 잠시 뒤 다시 해 주세요."); }
    });
    const foot = el("div", "acct-foot"); foot.append(out, del);
    // 아직 연결하지 않은 로그인 방법. 연결해 두면 어느 쪽으로 들어와도 같은 기록이 나온다
    const more = ["kakao", "google"].filter((by) => !ACCT.user.by.includes(by) && (by === "kakao" ? ACCT.kakao : !ACCT.inApp()));
    const links = more.map((by) => {
      const b = el("button", "acct-link", "", () => { b.disabled = true; ACCT.login(by, true).catch(() => { b.disabled = false; }); });
      b.innerHTML = by === "kakao" ? K : G;
      b.append(el("span", "", T("{p} 로그인도 연결하기", { p: tr(NAME[by]) })));
      return b;
    });
    return [head, ...games(), ...links, note, foot];
  }

  /* 로그인하면 뭐가 좋은지 알려 주는 말풍선. 세 번 보여 줬거나 닫았거나 로그인 창을 열어 봤으면 더 띄우지 않는다 */
  const tip = document.getElementById("acctTip"), TIP = "5bunman.tip";
  const seen = () => { try { return +localStorage.getItem(TIP) || 0; } catch (e) { return 9; } };
  const setSeen = (n) => { try { localStorage.setItem(TIP, n); } catch (e) {} };
  function hideTip(forever) { tip.hidden = true; if (forever) setSeen(9); }
  function placeTip() { // 꼬리가 로그인 버튼 가운데를 가리키게
    const b = btn.getBoundingClientRect(), t = tip.getBoundingClientRect();
    tip.style.setProperty("--tail", t.right - (b.left + b.width / 2) + "px");
  }
  setTimeout(() => {
    if (ACCT.user || !box.hidden || seen() >= 3) return;
    setSeen(seen() + 1); tip.hidden = false; placeTip();
  }, 900);
  tip.querySelector(".acct-tip-go").addEventListener("click", (e) => { e.stopPropagation(); open(true); });
  tip.querySelector(".acct-tip-x").addEventListener("click", () => hideTip(true));
  addEventListener("resize", () => { if (!tip.hidden) placeTip(); });
  document.addEventListener("langchange", () => { if (!tip.hidden) placeTip(); });

  function paint() {
    if (ACCT.user) hideTip();
    tip.querySelector(".acct-tip-x").setAttribute("aria-label", tr("닫기"));
    btn.textContent = tr(ACCT.user ? "내 계정" : "로그인");
    btn.classList.toggle("in", !!ACCT.user);
    if (!box.hidden) box.replaceChildren(...(ACCT.user ? member() : guest()));
  }
  function open(v) {
    box.hidden = !v; btn.setAttribute("aria-expanded", String(v));
    if (v) { hideTip(true); paint(); }
  }
  // What If Wars는 주소가 달라서 홈에서 들어갈 때 적어 둔다
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[href="/what-if-wars/"]'); if (a) ACCT.played("what-if-wars", 0); });
  btn.hidden = false;
  btn.addEventListener("click", () => open(box.hidden));
  document.addEventListener("click", (e) => { if (!box.hidden && !e.composedPath().includes(box) && e.target !== btn) open(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) { open(false); btn.focus(); } });
  document.addEventListener("langchange", paint);
  document.addEventListener("acct:state", paint);
  document.addEventListener("acct:changed", paint);
  addEventListener("pageshow", (e) => { if (e.persisted) paint(); });   // 구글 화면에서 뒤로 왔을 때 버튼을 다시 살린다
  paint();
})();
