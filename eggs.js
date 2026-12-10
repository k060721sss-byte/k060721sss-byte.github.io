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
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const store = {
    get(k, d) { try { const v = localStorage.getItem("ddanjit." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("ddanjit." + k, JSON.stringify(v)); } catch (e) {} },
  };

  /* ── 말풍선 ── */
  let talkTimer;
  function say(text, ms = 2300) {
    talk.textContent = text;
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
    toast.textContent = text; toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), ms);
  }

  /* ── 이모지 비 ── */
  function rain(emojis, n = 30) {
    if (reduced) return;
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

  /* ── 1. 로고 글자들이 딴짓하다 들킨다 ── */
  // 딴짓 자세 모음: 눕기, 기대기, 물구나무, 녹아내리기, 꾸벅
  const POSES = [
    { r: "-90deg", ty: ".1em" },                 // 왼쪽으로 드러눕기
    { r: "90deg", ty: ".1em" },                  // 오른쪽으로 드러눕기
    { r: "-22deg", ty: ".03em" },                // 옆 글자에 기대기
    { r: "16deg", ty: ".02em" },                 // 삐딱
    { r: "180deg" },                             // 물구나무
    { r: "0deg", ty: ".2em", sy: ".5" },         // 녹아내리기
    { r: "-6deg", ty: ".09em", sy: ".78" },      // 꾸벅꾸벅
    { r: "30deg", tx: ".03em", ty: ".06em" },    // 꾸벅 졸기
  ];
  const CAUGHT = ["일하는 중이었어요!", "딴짓 안 했어요", "회의 중이었어요", "지, 집중하고 있었어요", "방금 일어났어요… 아니 일했어요", "보고서 쓰던 중이에요", "회사에 와졌어요"];
  const NERVOUS = ["언제 가세요…?", "저희 진짜 일해요", "(눈치)", "계속 보실 거예요…?"];
  const GIVEUP = ["에라 모르겠다", "안 갈 거면 그냥 쉴게요", "들킨 김에 더 쉼"];

  ltrs.forEach((l, i) => l.style.setProperty("--i", i));

  function slump() {
    // 매번 다른 자세로 하나씩 늘어진다 (같은 자세가 겹치지 않게)
    const pool = POSES.slice().sort(() => Math.random() - .5);
    ltrs.forEach((l, i) => {
      const p = pool[i];
      l.style.setProperty("--r", p.r);
      l.style.setProperty("--tx", p.tx || "0");
      l.style.setProperty("--ty", p.ty || "0");
      l.style.setProperty("--sy", p.sy || 1);
      l.style.setProperty("--d", (Math.random() * .9).toFixed(2) + "s");
      l.style.setProperty("--px", (Math.random() * 3 - 1.5).toFixed(2) + "em");
      l.style.setProperty("--pr", (Math.random() * 400 - 200 | 0) + "deg");
    });
  }

  let giveUpUntil = 0;
  let caught = false, catches = 0, leaveTimer, nervousTimer, giveTimer, lastCatch = 0;
  const caughtVal = $("caughtVal");
  const total = () => store.get("caught", 0);

  function catchThem() {
    clearTimeout(leaveTimer);
    if (caught) return;
    caught = true;
    logo.classList.add("caught");
    hint.classList.add("gone");
    const now = Date.now();
    if (now - lastCatch > 900) {            // 잦은 출입에 매번 떠들지 않게
      catches++;
      store.set("caught", total() + 1);
      caughtVal.textContent = total();
      say(catches === 1 ? "헉! 일하는 중이었어요!" : rand(CAUGHT), 1800);
      if (catches === 10) setTimeout(() => showToast("🕵️ 딴짓 적발 10회. 감시 능력이 탁월하시네요"), 600);
    }
    lastCatch = now;
    // 너무 오래 지켜보면: 식은땀 → 포기
    clearTimeout(nervousTimer); clearTimeout(giveTimer);
    nervousTimer = setTimeout(() => { logo.classList.add("nervous"); say(rand(NERVOUS), 2600); }, 5000);
    giveTimer = setTimeout(() => {
      logo.classList.remove("nervous");
      say(rand(GIVEUP), 2400);
      release(true);
    }, 11000);
  }
  function release(now) {
    // 포기하고 누운 직후엔 잠깐 동안 다시 들키지 않는다
    if (now) giveUpUntil = Date.now() + 2500;
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => {
      clearTimeout(nervousTimer); clearTimeout(giveTimer);
      if (!caught) return;
      caught = false;
      slump();
      logo.classList.remove("caught", "nervous");
    }, now ? 0 : 900);
  }

  // 마우스가 로고 근처(상사 접근)에 오면 들킨다
  function near(x, y) {
    const r = logo.getBoundingClientRect(), pad = Math.min(160, innerWidth * .12);
    return x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad;
  }
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    if (near(e.clientX, e.clientY)) {
      if (Date.now() > giveUpUntil && !caught) catchThem();
    } else if (caught) release();
  }, { passive: true });

  // 터치: 로고를 톡 치면 들키고, 잠시 뒤 다시 딴짓
  wrap.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    catchThem();
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => release(), 2200);
  });

  slump();
  caughtVal.textContent = total();
  if (matchMedia("(hover: none)").matches) hint.textContent = "↑ 쉿, 딴짓 중. 로고를 톡 눌러보세요";

  /* ── 2. 들킨 상태에서 글자를 누르면 ── */
  let letterHits = 0;
  ltrs.forEach((el) => el.addEventListener("click", () => {
    if (!caught) return;
    replay(el, "boing", 600);
    letterHits++;
    if (letterHits % 12 === 0) {
      ltrs.forEach((l, i) => setTimeout(() => replay(l, "flip", 700), i * 70));
      say("단체 체조로 일하는 척", 2200);
    } else if (Math.random() < .3) {
      say(rand(["아야", "찌르지 마세요", "일하는 중이라니까요", "띠용"]), 1500);
    }
  }));

  /* ── 3. 첫인사 (방문 횟수, 새벽) ── */
  const visits = store.get("visits", 0) + 1;
  store.set("visits", visits);
  const hour = new Date().getHours();
  setTimeout(() => {
    if (caught) return;
    if (hour < 5) say("이 시간에 5분만? 내일 출근은요?", 3200);
    else if (visits >= 10) say(`${visits}번째 방문. 중독 의심`, 3000);
    else if (visits > 1) say(rand(["또 왔네요? 쉿", "오늘도 미루러 왔군요", "일은요? 아 몰라요"]), 2600);
  }, 1200);

  /* ── 7. 미룬 시간 타이머 ── */
  const timerVal = $("timerVal");
  let secs = 0;
  const MILESTONE = {
    60: () => say("벌써 1분 미뤘어요 👏", 2400),
    180: () => say("3분. 이제 돌이킬 수 없어요", 2600),
    300: () => { $("timer").classList.add("long"); showToast("⏰ 5분 됐어요. …5분만 더?"); say("딱 5분만 더요", 2400); },
    600: () => { showToast("🏆 10분째. 5분만의 정석을 보여주셨습니다"); rain(["🏆", "⏰", "💤"], 24); },
  };
  setInterval(() => {
    if (document.hidden) return;
    secs++;
    const m = Math.floor(secs / 60), s = secs % 60;
    timerVal.textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    if (MILESTONE[secs]) MILESTONE[secs]();
  }, 1000);

  /* ── 8. 탭을 떠나면 ── */
  const baseTitle = document.title;
  let titleTimer;
  document.addEventListener("visibilitychange", () => {
    clearTimeout(titleTimer);
    if (document.hidden) {
      document.title = "⏰ 5분 안 됐는데요…?";
    } else {
      document.title = "⏰ 돌아왔다!";
      say("일하러 간 줄 알았잖아요", 2200);
      titleTimer = setTimeout(() => (document.title = baseTitle), 2000);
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
    showToast("🔬 " + SOON[Math.min(soonIdx++, SOON.length - 1)], 2000);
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
      setTimeout(() => b.remove(), 1200); // 애니메이션이 안 돌아도(모션 줄이기 등) 반드시 지움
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
