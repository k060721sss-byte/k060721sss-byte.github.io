// games.js의 GAMES로 카드를 그린다.
(function () {
  const grid = document.getElementById("grid");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  grid.innerHTML = GAMES.map((g, i) => `
    <a class="card" href="${esc(g.url)}" style="--tile:${esc(g.color || "#F2F2F2")}">
      <div class="thumb">
        <span class="emoji">${esc(g.emoji)}</span>
        ${g.isNew ? '<span class="new">NEW</span>' : ""}
      </div>
      <div class="info">
        <span class="no">실험 #${String(i + 1).padStart(2, "0")}${g.tag ? " · " + esc(g.tag) : ""}</span>
        <h2>${esc(g.title)}</h2>
        <p>${esc(g.desc)}</p>
      </div>
    </a>`).join("");

  document.getElementById("count").textContent = `실험 ${GAMES.length}개 진행 중`;
})();
