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
  function guest() {
    const app = ACCT.inApp();
    if (app) return outside(app);
    const go = el("button", "acct-go", "", () => { go.disabled = true; ACCT.login().catch(() => { go.disabled = false; }); });
    go.innerHTML = G; go.append(el("span", "", tr("Google로 계속하기")));
    const fine = el("p", "acct-fine", tr("이메일 주소만 받아요. 만 14세 이상만 쓸 수 있어요.") + " ");
    const a = el("a", "", tr("개인정보처리방침")); a.href = "/privacy/"; fine.append(a);
    return [el("p", "acct-lead", tr("게임 기록을 계정에 저장해요")),
      el("p", "acct-sub", tr("다른 폰이나 브라우저로 들어와도 하던 데서 이어져요. 지금까지 쌓인 기록도 같이 옮겨요.")), go, fine];
  }
  // 게임마다 한 줄로 보여 줄 기록 (없으면 그 줄은 안 나온다)
  const SHOW = {
    "dont-push": ["누르지 마시오", (d) => d.count && T("{n}번 누름", { n: d.count.toLocaleString() })],
    "balloon-push": ["풍선 한 번 더", (d) => d.best && T("최고 x {n}", { n: (Math.floor(d.best * 100 + 1e-6) / 100).toFixed(2) })],
    "draw-roll": ["그린 대로 굴러감", (d) => { const b = d.best[1] || d.best[0]; return b ? (b.time ? T("집까지 {n}초", { n: b.time.toFixed(1) }) : Math.floor(b.m) + "m") : d.dex.length && T("면허 {n}장", { n: d.dex.length }); }],
    "office-survival": ["하겠습니다", (d) => { const n = d.best.reduce((a, b) => a + b, 0); return n && T("{n}점", { n: Math.round(n) }); }],
    "table-village": ["탁자위의 마을", (d) => d.save && T("{n}단계", { n: (d.save.level || 0) + 1 })],
    "draw-korea": ["한국인이면 그려봐", (d) => (d.who && d.who.nick) || tr("저장됨")],
  };
  function member() {
    const { savedAt, failed } = ACCT.status;
    const ul = el("ul", "acct-list");
    const row = (name, val) => { const li = el("li"); li.append(el("span", "", name), el("b", "", val)); ul.append(li); };
    ACCT.games.forEach((id) => { const d = ACCT.read(id), v = d && SHOW[id][1](d); if (v) row(tr(SHOW[id][0]), v); });
    if (!ul.childElementCount) ul.append(el("li", "", tr("아직 저장할 기록이 없어요")));
    const note = el("p", "acct-fine", tr(failed ? "지금은 저장이 안 돼요. 연결되면 다시 저장할게요." : savedAt ? "계정에 저장돼 있어요. 로그아웃하면 이 기기에서는 기록이 사라지고, 다시 로그인하면 돌아와요." : "기록을 맞추는 중…"));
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
    return [el("p", "acct-mail", ACCT.user.email), ul, note, foot];
  }

  function paint() {
    btn.textContent = tr(ACCT.user ? "내 기록" : "로그인");
    btn.classList.toggle("in", !!ACCT.user);
    if (!box.hidden) box.replaceChildren(...(ACCT.user ? member() : guest()));
  }
  function open(v) {
    box.hidden = !v; btn.setAttribute("aria-expanded", String(v));
    if (v) paint();
  }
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
