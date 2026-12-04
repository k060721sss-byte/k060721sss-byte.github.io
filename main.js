// games.js의 GAMES로 게임 카드를 그린다.
(function () {
  const grid = document.getElementById("grid");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  grid.innerHTML = GAMES.map((g, i) => {
    const media = g.thumb
      ? `<img class="shot" src="${esc(g.thumb)}" alt="" loading="lazy" decoding="async">
         ${g.preview ? `<video class="clip" muted loop playsinline preload="none" data-src="${esc(g.preview)}"></video>` : ""}`
      : `<span class="emoji" aria-hidden="true">${esc(g.emoji)}</span>`;
    return `
    <a class="card${g.thumb ? " has-shot" : ""}" href="${esc(g.url)}" style="--tile:${esc(g.color || "#F2F2F2")}">
      <div class="thumb">
        ${media}
        ${g.hook ? `<span class="hook${g.hookPos === "top" ? " top" : ""}">${esc(g.hook)}</span>` : ""}
        ${g.isNew ? '<span class="new">NEW</span>' : ""}
        ${g.preview ? '<span class="play" aria-hidden="true">▶ 미리보기</span>' : ""}
      </div>
      <div class="info">
        <span class="no">#${String(i + 1).padStart(2, "0")}${g.tag ? " · " + esc(g.tag) : ""}</span>
        <h3>${esc(g.title)}</h3>
        <p>${esc(g.desc)}</p>
      </div>
    </a>`;
  }).join("");

  document.getElementById("count").textContent = `${GAMES.length}개`;

  /* 미리보기 영상: PC는 마우스를 올릴 때, 터치 기기는 화면 가운데에 왔을 때 재생 */
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hover = matchMedia("(hover: hover)").matches;
  const play = (card) => {
    const v = card.querySelector(".clip");
    if (!v || reduced) return;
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
  } else if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) =>
      e.isIntersecting ? play(e.target) : stop(e.target)), { rootMargin: "-35% 0px -35% 0px" });
    cards.forEach((c) => io.observe(c));
  }
})();
