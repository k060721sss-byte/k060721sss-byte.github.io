// games.js의 GAMES로 게임 카드를 그린다.
(function () {
  const SHOWN = GAMES.filter((g) => !g.hidden);
  const grid = document.getElementById("grid");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  grid.innerHTML = SHOWN.map((g, i) => {
    const media = g.thumb
      ? `<img class="shot" src="${esc(g.thumb)}" alt="" loading="lazy" decoding="async">
         ${g.preview ? `<video class="clip" muted loop playsinline preload="none" data-src="${esc(g.preview)}"></video>` : ""}`
      : `<span class="emoji" aria-hidden="true">${esc(g.emoji)}</span>`;
    const no = "no." + String(i + 1).padStart(3, "0");
    return `
    <a class="card${g.thumb ? " has-shot" : ""}" href="${esc(g.url)}" style="--tile:${esc(g.color || "#F2F2F2")}">
      <div class="thumb">
        ${media}
        ${g.hook ? `<span class="hook${g.hookPos === "top" ? " top" : ""}">${esc(g.hook)}</span>` : ""}
        ${g.isNew ? '<span class="new">NEW</span>' : ""}
        ${g.preview ? '<span class="play" aria-hidden="true">▶ 미리보기</span>' : ""}
        <span class="dur" aria-hidden="true">5:00</span>
      </div>
      <div class="info">
        <div class="name"><h3 data-g="title">${esc(g.title)}</h3>${g.bigScreen ? `<span class="big"><svg viewBox="0 0 20 16" aria-hidden="true"><rect x="1.5" y="1.5" width="17" height="10.5" rx="1.8"/><path d="M6.5 15h7"/></svg><span data-t>큰 화면이 제맛</span></span>` : ""}</div>
        <div class="meta"><span class="no">${no}</span><p data-g="desc">${esc(g.desc)}</p></div>
      </div>
    </a>`;
  }).join("");

  /* 언어 바꾸기: 화면의 글자만 갈아 끼운다 (카드 요소는 그대로 두어 다른 효과가 안 풀린다) */
  const KO_TITLE = document.title;
  const KO_DESC = document.querySelector('meta[name="description"]').content;
  const texts = [...document.querySelectorAll("[data-t]")].map((el) => [el, el.textContent]);
  const cardEls = [...grid.querySelectorAll(".card")];
  function paint() {
    const en = LANG === "en";
    texts.forEach(([el, ko]) => { el.textContent = tr(ko); });
    cardEls.forEach((c, i) => {
      const g = SHOWN[i], t = (en && g.en) || g;
      c.querySelector('[data-g="title"]').textContent = t.title;
      c.querySelector('[data-g="desc"]').textContent = t.desc;
      const img = c.querySelector("img.shot");
      if (img && g.thumb) img.src = t.thumb || g.thumb;
    });
    document.getElementById("count").textContent = tr("{n}개").replace("{n}", SHOWN.length);
    document.title = tr(KO_TITLE);
    document.querySelector('meta[name="description"]').content = tr(KO_DESC);
    document.querySelectorAll(".lang-sw button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === LANG)));
  }
  document.querySelectorAll(".lang-sw button").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.lang)));
  document.addEventListener("langchange", paint);
  paint();

  /* 미리보기 영상: 마우스를 올릴 때만 재생 (터치 기기는 썸네일만 보여준다) */
  const hover = matchMedia("(hover: hover)").matches;
  const play = (card) => {
    const v = card.querySelector(".clip");
    if (!v) return;
    if (!v.src) v.src = v.dataset.src;
    v.currentTime = 0;
    const p = v.play();
    if (p) p.then(() => card.classList.add("playing")).catch(() => {});
  };
  const stop = (card) => {
    const v = card.querySelector(".clip");
    card.classList.remove("playing");
    if (v && v.src) v.pause();
  };
  const cards = [...grid.querySelectorAll(".card")];
  if (hover) {
    cards.forEach((c) => {
      c.addEventListener("mouseenter", () => play(c));
      c.addEventListener("mouseleave", () => stop(c));
      c.addEventListener("focus", () => play(c));
      c.addEventListener("blur", () => stop(c));
    });
  }
})();
