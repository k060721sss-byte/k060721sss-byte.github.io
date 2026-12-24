// 마스코트(플라스코)와 사이트 곳곳의 이스터에그.
(function () {
  const $ = (id) => document.getElementById(id);
  const rand = (a) => a[Math.floor(Math.random() * a.length)];
  const fx = $("fx");
  const logo = $("logo");
  const wrap = $("logoWrap");
  const talk = $("talk");
  const hint = $("hint");
  const ltrs = [...logo.querySelectorAll(".ltr")];
  const season = window.SEASON; // 연말 장식 기간에만 있다 (season.js)

  const store = {
    get(k, d) { try { const v = localStorage.getItem("ddanjit." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("ddanjit." + k, JSON.stringify(v)); } catch (e) {} },
  };

  /* ── 말풍선 ── */
  let talkTimer;
  function say(text, ms = 2300) {
    talk.textContent = tr(text);
    talk.classList.add("show");
    clearTimeout(talkTimer);
    talkTimer = setTimeout(() => talk.classList.remove("show"), ms);
  }

  function replay(el, cls, ms) {
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  /* ── 토스트 ── */
  const toast = document.createElement("div");
  toast.className = "toast"; fx.appendChild(toast);
  let toastTimer;
  function showToast(text, ms = 2800) {
    toast.textContent = tr(text); toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), ms);
  }

  /* ── 이모지 비 ── */
  function rain(emojis, n = 30) {
    for (let i = 0; i < n; i++) {
      const d = document.createElement("span");
      d.className = "drop";
      d.textContent = rand(emojis);
      d.style.left = Math.random() * 100 + "vw";
      d.style.setProperty("--r", (Math.random() * 720 - 360) + "deg");
      d.style.animationDuration = 1.6 + Math.random() * 1.6 + "s";
      d.style.animationDelay = Math.random() * .8 + "s";
      d.addEventListener("animationend", () => d.remove());
      fx.appendChild(d);
    }
  }

  /* ── 1. 로고: 마우스를 가까이 대면 글자가 반응하고, 누르면 한마디가 나온다 ── */
  const SECRET = [
    "천 리 길도 한 걸음부터. 근데 굳이 안 가도 됩니다",
    "백지장도 맞들면 낫다. 안 들면 더 낫다",
    "라면은 끓는 3분보다 기다리는 마음이 더 맛있다",
    "오늘 할 일을 내일로 미루면 내일의 내가 바빠진다",
    "끝이 좋으면 다 좋다. 끝이 없으면 더 좋다",
    "일찍 일어나는 새가 피곤하다",
    "누울 자리를 보고 다리를 뻗어라. 없으면 만들어라",
    "세 살 버릇 여든까지 간다. 미루는 버릇은 내일까지 간다",
  ];
  if (season) SECRET.unshift(...season.secret);
  hint.textContent = "";
  const hintBase = hint.textContent;
  const caughtVal = $("caughtVal");
  let caught = false;                       // (첫인사 말풍선 조건용: 항상 false)
  let clicks = store.get("logoClicks", 0), secretIdx = 0, hintTimer;
  caughtVal.textContent = clicks;

  ltrs.forEach((l, i) => l.style.setProperty("--i", i));

  // 마우스에 가까운 글자일수록 살짝 커지고 마우스 쪽으로 기운다
  const cur = ltrs.map(() => ({ s: 1, x: 0, y: 0 }));
  let mx = -9999, my = -9999, raf = 0;
  function frame() {
    let moving = false;
    ltrs.forEach((l, i) => {
      const r = l.getBoundingClientRect(), c = cur[i];
      const dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy), reach = Math.max(r.width, 120) * 1.3;
      const k = Math.max(0, 1 - d / reach);
      const ts = 1 + .14 * k, tx = (dx / (d || 1)) * 10 * k, ty = (dy / (d || 1)) * 10 * k - 6 * k;
      c.s += (ts - c.s) * .18; c.x += (tx - c.x) * .18; c.y += (ty - c.y) * .18;
      if (Math.abs(ts - c.s) > .001 || Math.abs(tx - c.x) > .05 || Math.abs(ty - c.y) > .05) moving = true;
      l.style.setProperty("--s", c.s.toFixed(3));
      l.style.setProperty("--tx", c.x.toFixed(2) + "px");
      l.style.setProperty("--ty", c.y.toFixed(2) + "px");
    });
    raf = moving ? requestAnimationFrame(frame) : 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    mx = e.clientX; my = e.clientY; kick();
  }, { passive: true });
  document.addEventListener("pointerleave", () => { mx = my = -9999; kick(); });

  // 누르면: 글자가 차례로 통통 튀고, 숨은 한마디가 나온다
  wrap.style.cursor = "pointer";
  wrap.addEventListener("click", () => {
    clicks++; store.set("logoClicks", clicks);
    caughtVal.textContent = clicks;
    ltrs.forEach((l, i) => setTimeout(() => replay(l, "boing", 600), i * 90));
    const msg = SECRET[secretIdx++ % SECRET.length];
    hint.classList.remove("gone");
    hint.textContent = tr(msg); hint.classList.add("secret");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { hint.classList.remove("secret"); hint.textContent = hintBase; }, 3200);
    if (clicks === 20) showToast("🏅 로고를 20번 눌렀어요. 정성이 대단합니다");
  });

  /* ── 3. 첫인사 (방문 횟수) ── */
  const visits = store.get("visits", 0) + 1;
  store.set("visits", visits);
  setTimeout(() => {
    if (caught) return;
    if (visits >= 10) say(tr("{n}번째 방문. 중독 의심").replace("{n}", visits), 3000);
    else if (season) say(rand(season.hello), 3000);
    else if (visits > 1) say(rand(["또 왔네요? 쉿", "오늘도 미루러 왔군요", "일은요? 아 몰라요"]), 2600);
    else say(rand(["딱 5분만이에요. 진짜로요", "할 일은 잠깐 넣어두세요", "어서 와요, 쉿"]), 2600);
  }, 1200);

  /* ── 7. 머문 시간 타이머 ── */
  let secs = 0;
  const MILESTONE = {
    60: () => say("벌써 1분 있었어요 👏", 2400),
    180: () => say("3분. 이제 돌이킬 수 없어요", 2600),
    300: () => { showToast("⏰ 5분 됐어요. …5분만 더?"); say("딱 5분만 더요", 2400); },
    600: () => { showToast("🏆 10분째. 5분만의 정석을 보여주셨습니다"); rain(["🏆", "⏰", "💤"], 24); },
  };
  if (season) {
    MILESTONE[60] = () => say(season.say[60], 2600);
    MILESTONE[180] = () => say(season.say[180], 3200);
    MILESTONE[300] = () => { showToast(season.five, 4200); say("딱 5분만 더요", 2400); };
    season.jump = (s) => { secs = s; season.tick(s); if (MILESTONE[s]) MILESTONE[s](); }; // 미리 보기용
  }
  setInterval(() => {
    if (document.hidden) return;
    secs++;
    if (season && secs <= 300 && (secs % 5 === 0)) season.tick(secs);
    if (MILESTONE[secs]) MILESTONE[secs]();
  }, 1000);

  /* ── 8. 탭을 떠나면 ── */
  const baseTitle = () => tr("5분만 · 쓸데없어서 좋은 곳");
  let titleTimer;
  document.addEventListener("visibilitychange", () => {
    clearTimeout(titleTimer);
    if (document.hidden) {
      document.title = tr("⏰ 5분 안 됐는데요…?");
    } else {
      document.title = tr("⏰ 돌아왔다!");
      say("일하러 간 줄 알았잖아요", 2200);
      titleTimer = setTimeout(() => (document.title = baseTitle()), 2000);
    }
  });

  /* ── 9. 생산성 버튼 ── */
  const prodVal = $("prodVal");
  let prod = 0;
  $("prod").addEventListener("click", () => {
    prod -= Math.ceil(Math.random() * 3);
    prodVal.textContent = prod;
    if (prod <= -30) { showToast("📉 생산성 측정 불가. 이 사이트가 자랑스러워합니다"); }
    else if (prod <= -10) { showToast("📉 마이너스 생산성 달성. 축하합니다"); }
  });

  /* ── 10. 다음 실험 준비 중 ── */
  const SOON = ["아직이에요", "진짜 아직이에요", "재촉하면 더 늦어져요", "만드는 사람이 5분만 쉬는 중이라…", "솔직히 언제 될지 몰라요", "기대는 하지 마세요", "…알겠어요 열심히 할게요"];
  let soonIdx = 0;
  const soon = $("soon");
  soon.addEventListener("click", () => {
    showToast("🔬 " + tr(SOON[Math.min(soonIdx++, SOON.length - 1)]), 2000);
    replay(soon, "peek", 1000);
  });

  /* ── 11. 카드 위에 올리면 한마디 ── */
  const CARD_TALK = ["오 그거 재밌어요", "그거 한 판만 해요", "거기 들어가면 못 나와요", "그거 5분 컷 불가"];
  document.querySelectorAll(".card").forEach((c) => {
    let said = false;
    c.addEventListener("mouseenter", () => { if (!said) { said = true; say(rand(CARD_TALK), 1800); } });
  });

  /* ── 12. 빈 곳 더블클릭 → 거품 ── */
  addEventListener("dblclick", (e) => {
    if (e.target.closest("a, button")) return;
    for (let i = 0; i < 6; i++) {
      const b = document.createElement("span");
      b.className = "pop";
      b.style.left = e.clientX + (Math.random() - .5) * 70 + "px";
      b.style.top = e.clientY + (Math.random() - .5) * 70 + "px";
      b.style.animationDelay = i * 40 + "ms";
      b.addEventListener("animationend", () => b.remove());
      setTimeout(() => b.remove(), 1200); // 애니메이션이 안 돌아도 반드시 지움
      fx.appendChild(b);
    }
  });

  /* ── 13. 비밀 입력 (코나미 커맨드, work, fun) ── */
  const KONAMI = "ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,b,a";
  let keys = [], typed = "";
  addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("input, textarea")) return;
    keys = keys.concat(e.key.length === 1 ? e.key.toLowerCase() : e.key).slice(-10);
    if (keys.join(",") === KONAMI) {
      keys = [];
      document.body.classList.remove("alarm"); void document.body.offsetWidth;
      document.body.classList.add("alarm");
      setTimeout(() => document.body.classList.remove("alarm"), 2600);
      showToast("🚨 비상사태! (사실 별일 없음)");
      say("으아아 비상이다!!", 2400);
      rain(["⏰", "🚨", "💤"], 40);
    }
    if (e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-8);
    if (typed.endsWith("work")) {
      typed = "";
      document.body.classList.add("upside");
      showToast("🙃 '일'이라는 단어는 이 사이트에서 금지입니다");
      setTimeout(() => document.body.classList.remove("upside"), 2600);
    } else if (typed.endsWith("fun")) {
      typed = "";
      rain(["🎉", "🎈", "🔴", "⏰"], 34);
      say("그렇죠, 그게 정답이에요", 2200);
    }
  });

  /* ── 14. 개발자 도구를 연 사람에게 ── */
  console.log(
    "%c⏰ 5분만%c\n여기까지 들여다보는 당신, 5분은 이미 넘었습니다.\n힌트: ↑↑↓↓←→←→BA, 그리고 work를 쳐보세요.",
    "font-size:22px;font-weight:bold", "font-size:13px"
  );
})();
