// 연말 장식. 12월 24일~1월 1일(보는 사람 시계 기준)에만 켜지고, 지나면 저절로 평소 화면으로 돌아간다.
// 미리 보기: 주소 뒤에 ?season=on (끄기는 ?season=off)
// 하는 일: 로고 글자에 눈·불빛, 해 질 녘 하늘과 눈밭, 내리는 눈, 머문 시간만큼 자라는 눈사람, 카드 위 눈, 연말 문구.
// main.js·eggs.js보다 먼저 불러와야 문구가 바뀐다. eggs.js는 window.SEASON이 있으면 그 문구를 섞어 쓴다.
(function () {
  const root = document.documentElement;
  if (!root.classList.contains("season")) return; // 켤지 말지는 index.html 머리에서 정한다 (깜빡임 방지)
  const $ = (id) => document.getElementById(id);
  const now = new Date(), xmas = now.getMonth() === 11 && now.getDate() <= 25, newYear = now.getMonth() === 0;

  /* ── 문구 ── */
  Object.assign(EN, {
    "딱 5분만 하려고 했는데, 눈이 쌓였다.": "I was only going to take 5 minutes. Then it snowed.",
    "올해 남은 할 일은 내년의 내가 합니다.": "Whatever is left this year is next year's problem.",
    "메리 크리스마스. 딱 5분만요": "Merry Christmas. Just 5 minutes",
    "눈 그칠 때까지만 있다 가요": "Stay until the snow stops",
    "올해도 다 왔네요. 5분만 쉬어요": "The year is almost done. Take 5",
    "새해 복 많이 받아요. 딱 5분만요": "Happy New Year. Just 5 minutes",
    "누가 눈을 굴리기 시작했어요": "Someone started rolling snow",
    "올 한 해도 수고 많았어요": "You did well this year",
    "⛄ 5분 됐어요. 눈사람 완성. …5분만 더?": "⛄ That's 5 minutes, and one snowman. …5 more?",
    "산타도 일 년에 하루만 일한다": "Even Santa only works one day a year",
    "눈은 치우는 것보다 보는 게 낫다": "Snow is better watched than shoveled",
    "올해 못 한 일은 내년에도 못 하면 된다": "What you didn't do this year, you can also not do next year",
  });
  const swap = (sel, ko) => { const el = document.querySelector(sel); if (el) el.textContent = ko; };
  swap(".tagline", "딱 5분만 하려고 했는데, 눈이 쌓였다.");
  if (!newYear) swap(".foot .fine", "올해 남은 할 일은 내년의 내가 합니다.");
  document.querySelector('meta[name="theme-color"]').content = "#1b2740";

  /* ── 도구 ── */
  const NS = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const seeded = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
  const wob = (x, s) => Math.sin(x * 1.7 + s) * .5 + Math.sin(x * 3.1 + s * 2.3) * .3 + Math.sin(x * 6.7 + s * 5.1) * .2; // 부드러운 잡음 -1~1
  const smooth = (t) => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
  const poly = (pts) => "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z";

  /* ── 로고 글자: 창문 불빛 + 쌓인 눈 ── */
  const logo = $("logo");
  const LAMPS = { 1: [212, 532, 392, 86], 2: [98, 556, 244, 126] }; // 글자 속 빈칸 (viewBox 단위)
  const STEP = 4;
  // 글자 모양에서 '위를 보는 면'을 찾는다 → 눈이 앉을 자리
  function ledges(path, w) {
    const c = document.createElement("canvas"), W = Math.ceil(w / STEP), H = 240;
    c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.scale(1 / STEP, 1 / STEP); g.translate(0, -280);
    g.fill(new Path2D(path.getAttribute("d")));
    const px = g.getImageData(0, 0, W, H).data, on = (x, y) => px[(y * W + x) * 4 + 3] > 127;
    const open = [], done = [];
    for (let x = 0; x < W; x++) {
      let gap = 0; const tops = [];
      for (let y = 0; y < H; y++) {
        if (on(x, y)) { if (gap * STEP > 90 || (gap === y && gap > 0)) tops.push([x, y, gap === y ? 999 : gap * STEP]); gap = 0; }
        else gap++;
      }
      for (const t of tops) {
        const r = open.find((r) => { const l = r[r.length - 1]; return l[0] === x - 1 && Math.abs(l[1] - t[1]) < 7; });
        r ? r.push(t) : open.push([t]);
      }
      for (let i = open.length; i--;) if (open[i][open[i].length - 1][0] < x) done.push(open.splice(i, 1)[0]);
    }
    return done.concat(open).filter((r) => r.length * STEP > 34)
      .map((r) => r.map(([x, y, room]) => ({ x: x * STEP, y: y * STEP + 280, room })));
  }
  const houses = [...logo.querySelectorAll(".ltr")].map((ltr, i) => {
    const s = ltr.querySelector("svg"), d = s.querySelector("path"), w = +s.getAttribute("viewBox").split(" ")[2];
    const l = LAMPS[i];
    if (l) svg("rect", { class: "lamp", x: l[0], y: l[1], width: l[2], height: l[3], rx: 20 }, s).after(d);
    const inLamp = (p) => l && p.x > l[0] && p.x < l[0] + l[2] && p.y > l[1] + 20 && p.y < l[1] + l[3] + 14;
    const shade = svg("path", { class: "snow-shade" }, s), snow = svg("path", { class: "snow" }, s);
    return { ltr, shade, snow, seed: i * 9 + 2, amount: 0, dip: 0, runs: ledges(d, w).filter((r) => !r.every(inLamp)) };
  });
  function pile(h) { // h.amount(0~1)만큼 쌓인 모양을 그린다
    let a = "", b = "";
    for (const r of h.runs) {
      const n = r.length, x0 = r[0].x, x1 = r[n - 1].x, w = x1 - x0;
      const full = Math.min(82, 26 + w * .2), round = Math.min(w / 2, 70);
      const top = [], low = [], mid = [];
      r.forEach((p, i) => {
        const s = (r[Math.min(n - 1, i + 3)].y - r[Math.max(0, i - 3)].y) / (6 * STEP);
        const hold = 1 / (1 + s * s * 1.6);                             // 가파르면 덜 쌓임
        const edge = Math.sqrt(smooth(Math.min(p.x - x0, x1 - p.x) / round + .06));
        const dep = Math.min(full, p.room * .55) * hold * edge * (.88 + .16 * wob(p.x / 60, h.seed)) * h.amount;
        const lip = (13 + 15 * wob(p.x / 34, h.seed + 4)) * edge * Math.min(1, h.amount * 2); // 앞으로 늘어진 부분
        top.push([p.x, p.y - dep]); low.push([p.x, p.y + 5 + Math.max(0, lip)]); mid.push([p.x, p.y + 5 + Math.max(0, lip) - 9 - dep * .16]);
      });
      a += poly(top.concat(low.slice().reverse())); b += poly(top.concat(mid.slice().reverse()));
    }
    h.shade.setAttribute("d", a); h.snow.setAttribute("d", b);
  }

  /* ── 풍경 ── */
  const back = document.createElement("div"), front = document.createElement("div");
  back.className = "wx wx-back"; front.className = "wx wx-front";
  back.setAttribute("aria-hidden", "true"); front.setAttribute("aria-hidden", "true");
  back.innerHTML = `<div class="wx-sky"></div><canvas></canvas><svg><defs>
    <linearGradient id="lampFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb545"/><stop offset="1" stop-color="#ffe3a0"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#ffcf7d" stop-opacity=".95"/><stop offset=".35" stop-color="#ffc56b" stop-opacity=".38"/><stop offset="1" stop-color="#ffc56b" stop-opacity="0"/></radialGradient>
    <linearGradient id="field" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d5dcea"/><stop offset=".55" stop-color="#f3f5fa"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <linearGradient id="drift" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe6f2"/><stop offset=".2" stop-color="#fbfcfe"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="pool"><stop offset="0" stop-color="#ffcb74" stop-opacity=".78"/><stop offset=".5" stop-color="#ffdca3" stop-opacity=".36"/><stop offset="1" stop-color="#ffe3b5" stop-opacity="0"/></radialGradient>
    <radialGradient id="cast"><stop offset="0" stop-color="#8fa1c6" stop-opacity=".62"/><stop offset=".6" stop-color="#a9b8d6" stop-opacity=".22"/><stop offset="1" stop-color="#c3cfe3" stop-opacity="0"/></radialGradient>
    <linearGradient id="mound" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbe3f0"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <radialGradient id="ball" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#eef2f9"/><stop offset="1" stop-color="#b7c4db"/></radialGradient>
    </defs><g></g></svg>`;
  front.innerHTML = `<svg><g></g></svg><canvas></canvas>`;
  logo.append(back, front);
  const land = back.querySelector("svg g"), near = front.querySelector("svg g");
  const cb = back.querySelector("canvas"), cf = front.querySelector("canvas");
  let W = 0, E = 0, X0 = 0, LW = 0, SKY = 0; // 화면 폭, 글자 크기(px), 로고 왼쪽·폭, 하늘 높이

  // 손으로 그린 듯한 전나무
  function fir(x, base, h, rnd, tiers) {
    const L = [], R = [];
    for (let i = 0; i < tiers; i++) {
      const y0 = base - h + (h * .93) * (i / tiers), y1 = base - h + (h * .93) * ((i + 1.28) / tiers);
      const w0 = h * .3 * Math.pow(i / tiers, .9) * .55, w1 = h * .3 * Math.pow((i + 1) / tiers, .85);
      L.push([x - w0, y0], [x - w1 * (.92 + rnd() * .16), Math.min(y1, base - h * .05)]);
      R.push([x + w0, y0], [x + w1 * (.92 + rnd() * .16), Math.min(y1, base - h * .05)]);
    }
    return { L, R, d: "M" + L.map((p, i) => (i ? (i % 2 ? `Q${(p[0] + L[i - 1][0]) / 2 + h * .025} ${(p[1] + L[i - 1][1]) / 2 + h * .02} ` : "L") : "") + p.join(" ")).join("")
      + "Q" + x + " " + (base + h * .015) + " " + R[R.length - 1].join(" ")
      + R.slice(0, -1).reverse().map((p, i) => (i % 2 ? "L" : `Q${(p[0] + R[R.length - 1 - i][0]) / 2 - h * .025} ${(p[1] + R[R.length - 1 - i][1]) / 2 + h * .02} `) + p.join(" ")).join("") + "Z" };
  }
  const hill = (f, bottom) => { const p = []; for (let x = -10; x <= W + 10; x += 6) p.push([x, f(x)]); p.push([W + 10, bottom], [-10, bottom]); return poly(p); };

  function build() {
    W = root.clientWidth; E = parseFloat(getComputedStyle(logo).fontSize);
    const box = logo.getBoundingClientRect(), a = logo.querySelector(".ltr"), z = logo.querySelector(".ltr:nth-child(3)");
    X0 = box.left + a.offsetLeft; LW = z.offsetLeft + z.offsetWidth - a.offsetLeft; SKY = box.top + scrollY;
    land.innerHTML = near.innerHTML = "";
    const bsvg = back.querySelector("svg"), fsvg = front.querySelector("svg");
    // 두 그림 모두 로고 윗변을 y=0으로 잡는다
    for (const s of [bsvg, fsvg]) { s.style.top = "900px"; s.setAttribute("width", W); s.setAttribute("height", E); }
    const cx = X0 + LW / 2, rnd = seeded(11);
    // 먼 숲 두 겹: 가운데는 비워 로고가 숨 쉬게
    const far = (x) => E * (.77 - .10 * Math.pow(Math.abs(x - cx) / Math.max(W * .5, LW * .6), 1.6) + .012 * wob(x / E * 1.3, 1));
    for (const [n, col, size, sink] of [[W / E * 6.5, "#a7b1c4", .30, .06], [W / E * 3.6, "#7e8ca8", .44, .05]]) {
      let d = "";
      for (let i = 0; i < n; i++) {
        const x = (i + rnd() * .9) / n * W, off = Math.min(1, Math.abs(x - cx) / (LW * .62));
        const h = E * size * (.55 + .75 * rnd()) * (.45 + .75 * off * off);
        d += fir(x, far(x) + E * sink, h, rnd, 5).d;
      }
      svg("path", { d, fill: col }, land);
    }
    svg("path", { d: hill(far, E * 1.02), fill: "url(#field)" }, land);

    // 불빛이 눈밭에 번진 자리
    for (const [i, k] of [[1, .52], [2, .3]]) {
      const l = houses[i].ltr, x = X0 + l.offsetLeft - a.offsetLeft + l.offsetWidth * k;
      svg("ellipse", { cx: x, cy: E * .35, rx: E * .8, ry: E * .62, fill: "url(#glow)", opacity: .85 }, land);
    }
    tree(land, rnd);
    // 글자 발치를 덮는 앞쪽 눈
    const foot = (x) => {
      const u = (x - X0) / E;
      const m = (c, w, h) => h * Math.exp(-Math.pow((u - c) / w, 4)); // 글자 폭만큼 평평한 둔덕
      return E * (1.0 - m(.32, .5, .155) - m(1.14, .42, .105) - m(2.0, .46, .1) + .02 * wob(u * 4.3, 3) - .02 * Math.pow(Math.abs(u - LW / E / 2) / (W / E / 2), 2));
    };
    const ground = hill(foot, E * 1.5);
    svg("path", { d: ground }, svg("clipPath", { id: "groundClip" }, near));
    svg("path", { d: ground, fill: "url(#drift)" }, near);
    const lit = svg("g", { "clip-path": "url(#groundClip)" }, near);
    houses.forEach((h, i) => { // 글자 그림자, 그 위에 창문 불빛
      const l = h.ltr, x = X0 + l.offsetLeft - a.offsetLeft + l.offsetWidth * (i === 2 ? .42 : .5), y = foot(x);
      svg("ellipse", { cx: x, cy: y + E * .02, rx: E * .46, ry: E * .13, fill: "url(#cast)", opacity: i ? .35 : 1 }, lit);
      if (i) svg("ellipse", { cx: x, cy: y + E * .05, rx: E * .7, ry: E * .24, fill: "url(#pool)" }, lit);
    });
    man(near, foot);
    // 캔버스
    const dpr = Math.min(devicePixelRatio || 1, 2);
    for (const c of [cb, cf]) {
      const h = SKY + E * (c === cf ? 1.12 : 1);
      c.style.top = 900 - SKY + "px"; c.style.width = W + "px"; c.style.height = h + "px";
      c.width = Math.round(W * dpr); c.height = Math.round(h * dpr);
      c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    flakes();
    caps();
  }

  /* 트리: 로고 왼쪽. 꼭대기는 별 대신 5시 정각 시계, 빨간 공은 '누르지 마시오' 버튼 */
  function tree(parent, rnd) {
    const room = X0, wide = room > E * .75;
    const base = E * .93, h = Math.min(E * 1.36, (base + SKY - 74) / 1.09), x = wide ? X0 - h * .36 : X0 + E * .02; // 꼭대기가 상단바에 닿지 않게
    const g = svg("g", { class: "wx-tree" }, parent), t = fir(x, base, h, rnd, 6);
    svg("ellipse", { cx: x, cy: base - h * .42, rx: h * .5, ry: h * .62, fill: "url(#glow)", opacity: .34 }, g);
    svg("rect", { x: x - h * .025, y: base - h * .08, width: h * .05, height: h * .13, fill: "#1d1b22" }, g);
    svg("path", { d: t.d, fill: "#23364a" }, g);
    // 단마다 가지 위에 얹힌 눈: 가장자리는 도톰하게, 아래는 물결로
    let s = "", sh = "";
    for (const [side, dir] of [[t.L, -1], [t.R, 1]]) for (let i = 1; i < side.length; i += 2) {
      const [px, py] = side[i], [qx, qy] = side[i - 1], N = 9, up = [], lo = [], lo2 = [], len = .5 + rnd() * .22;
      for (let k = 0; k <= N; k++) {
        const v = k / N, m = v * len, bend = Math.sin(m * Math.PI) * h * .012;
        const ex = px + (qx - px) * m - dir * bend * 1.2, ey = py + (qy - py) * m + bend;
        const th = h * .021 * Math.sqrt(smooth(v / .3 + .12) * smooth((1 - v) / .5)) * (1 + .4 * wob(k * .9, i + dir));
        up.push([ex + dir * h * .003, ey - h * .003]); lo.push([ex - dir * th * .85, ey + th]); lo2.push([ex - dir * th * 1.1, ey + th * 1.35]);
      }
      s += poly(up.concat(lo.reverse())); sh += poly(up.concat(lo2.reverse()));
    }
    svg("path", { d: sh, fill: "#8fa3c4" }, g); svg("path", { d: s, fill: "#fff" }, g);
    const lights = svg("g", {}, g), balls = svg("g", {}, g);
    for (let i = 1; i < 6; i++) {
      const y = base - h + h * .93 * ((i + .82) / 6), w = h * .3 * Math.pow((i + .55) / 6, .9), n = i + 1;
      for (let j = 0; j < n; j++) {
        const u = n > 1 ? j / (n - 1) * 2 - 1 : 0, bx = x + u * w * .72, by = y + (1 - u * u) * h * .035 - h * .03;
        if ((i * 3 + j) % 5 === 2) {
          svg("circle", { cx: bx, cy: by, r: h * .021, fill: "#e5392b" }, balls);
          svg("circle", { cx: bx - h * .006, cy: by - h * .007, r: h * .006, fill: "#ffb3a8" }, balls);
        } else {
          const b = svg("g", { class: "bulb" }, lights);
          svg("circle", { cx: bx, cy: by, r: h * .062, fill: "url(#glow)" }, b);
          svg("circle", { cx: bx, cy: by, r: h * .0145, fill: "#fff4d6" }, b);
        }
      }
    }
    const mound = [];
    for (let k = -24; k <= 24; k++) mound.push([x + k / 24 * h * .5, base + h * .055 - h * .075 * Math.exp(-Math.pow(k / 13, 2)) - h * .006 * wob(k * .5, 2)]);
    svg("path", { d: poly(mound.concat([[x + h * .5, base + h * .12], [x - h * .5, base + h * .12]])), fill: "url(#mound)" }, g);
    const cy = base - h - h * .015, r = h * .062;
    svg("circle", { cx: x, cy, r: r * 3, fill: "url(#glow)" }, g);
    svg("circle", { cx: x, cy, r, fill: "#fff6de", stroke: "#1d1b22", "stroke-width": r * .2 }, g);
    svg("path", { d: `M${x} ${cy - r * .62}V${cy}L${x + r * .24} ${cy + r * .42}`, fill: "none", stroke: "#1d1b22", "stroke-width": r * .2, "stroke-linecap": "round", "stroke-linejoin": "round" }, g);
  }

  /* 눈사람: '만'의 오른쪽 아래 빈자리 */
  let stage = 0, parts = [];
  function man(parent, foot) {
    const x = Math.min(X0 + LW - E * .02, W - E * .24), y = foot(x) + E * .045;
    const g = svg("g", { class: "wx-man" }, parent), u = E / 100, ink = "#1d1b22";
    const c = (p, cx, cy, r, f) => svg("circle", { cx: x + cx * u, cy: y + cy * u, r: r * u, fill: f }, p);
    const line = (p, d, col, w) => svg("path", { d: d.replace(/-?[\d.]+ -?[\d.]+/g, (m) => { const [a, b] = m.split(" "); return (x + a * u) + " " + (y + b * u); }), fill: "none", stroke: col, "stroke-width": w * u, "stroke-linecap": "round", "stroke-linejoin": "round" }, p);
    const p1 = svg("g", {}, g), p2 = svg("g", {}, g), p3 = svg("g", {}, g);
    svg("ellipse", { cx: x + 2 * u, cy: y - 1 * u, rx: 17 * u, ry: 3 * u, fill: "#9fb0cc", opacity: .5 }, p1);
    c(p1, 0, -13, 14, "url(#ball)");
    c(p2, 0, -33, 10, "url(#ball)");
    line(p3, "M-11 -20L-20 -27M-17 -25L-21 -23", ink, 1.4); line(p3, "M11 -20L19 -29M16 -25L21 -26", ink, 1.4);
    c(p3, -3.4, -35, 1.15, ink); c(p3, 3, -35, 1.15, ink);
    line(p3, "M-2.4 -29.6Q0 -28.2 2.4 -29.8", ink, .9);
    line(p3, "M-.4 -32.4L-5.6 -31", "#f08a3c", 2);
    line(p3, "M-8 -25.4Q0 -21.6 8 -25.4", "#e5392b", 4); line(p3, "M4.6 -23.4L6.4 -14.6", "#e5392b", 4);
    c(p3, 0, -14, 1, ink); c(p3, 0, -9, 1, ink);
    parts = [p1, p2, p3];
    parts.forEach((p, i) => p.classList.toggle("on", i < stage));
  }
  function grow(to) {
    if (to === stage) return;
    parts.forEach((p, i) => {
      p.classList.toggle("on", i < to); p.classList.remove("in", "roll");
      if (i < to && i >= stage) { void p.getBoundingClientRect(); p.classList.add(i ? "in" : "roll"); }
    });
    stage = to;
  }

  /* 카드 위에 앉은 눈 */
  function caps() {
    document.querySelectorAll(".card").forEach((card, k) => {
      let s = card.querySelector(".cap");
      if (!s) { s = svg("svg", { class: "cap", "aria-hidden": "true" }, card); svg("path", { class: "a" }, s); svg("path", { class: "b" }, s); }
      const w = card.clientWidth, top = [], low = [], mid = [];
      for (let x = 4; x <= w - 4; x += 4) {
        const e = Math.sqrt(smooth(Math.min(x - 4, w - 4 - x) / 26));
        const rise = (3 + 1.2 * wob(x / 70, k * 3)) * e, hang = Math.min(x < 70 ? 5 : 14, Math.max(3, 7 + 6 * wob(x / 30, k * 5 + 1))) * e; // 왼쪽은 NEW 딱지 자리
        const corner = Math.max(0, 5 - Math.min(x - 4, w - 4 - x) * .5); // 둥근 모서리를 따라
        top.push([x, corner - rise]); low.push([x, corner + hang + 2.2]); mid.push([x, corner + hang]);
      }
      s.children[0].setAttribute("d", poly(mid.concat(low.reverse())));
      s.children[1].setAttribute("d", poly(top.concat(mid.slice().reverse())));
    });
  }

  /* ── 내리는 눈 ── */
  const dot = (r, soft) => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, "rgba(255,255,255," + r + ")"); q.addColorStop(soft, "rgba(255,255,255," + r * .85 + ")"); q.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = q; g.fillRect(0, 0, 64, 64); return c;
  };
  const crisp = dot(1, .55), blur = dot(.8, .1), puff = dot(.5, .05);
  let B = [], F = [], smoke = [], powder = [];
  function flakes() {
    const area = W * (SKY + E), r = Math.random;
    const mk = (n, s0, s1) => Array.from({ length: Math.round(n) }, () => { const z = r(); return { x: r() * W, y: r() * (SKY + E), s: s0 + (s1 - s0) * z * z, v: 16 + 30 * z, p: r() * 7, w: 6 + r() * 12 }; });
    B = mk(Math.min(170, 40 + area / 4200), 1.6, 4.6);
    F = mk(Math.min(22, 7 + area / 40000), 3.6, 9);
    F.forEach((f) => (f.v += 26));
  }
  let gust = 0, last = 0, seen = true, raf = 0;
  function draw(t) {
    raf = 0;
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
    gust = Math.sin(t / 5200) * 9 + Math.sin(t / 1900) * 4;
    const g = cb.getContext("2d"), f = cf.getContext("2d"), H = SKY + E;
    g.clearRect(0, 0, W, H); f.clearRect(0, 0, W, H + E);
    const fall = (ctx, list, img, floor) => {
      for (const p of list) {
        p.y += p.v * dt; p.x += (gust + Math.sin(t / 900 + p.p) * p.w) * dt;
        if (p.y > floor) { p.y = -8; p.x = Math.random() * W; }
        if (p.x < -10) p.x += W + 20; else if (p.x > W + 10) p.x -= W + 20;
        ctx.globalAlpha = Math.min(1, (floor - p.y) / (E * .22)) * (ctx === g ? .9 : .85);
        ctx.drawImage(img, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
      }
      ctx.globalAlpha = 1;
    };
    // '만' 굴뚝의 연기
    const l = houses[2].ltr, sx = X0 + LW - l.offsetWidth * (1 - .69), sy = SKY + E * .1;
    if (!smoke.length || t - smoke.t > 420) { smoke.push({ a: 0, s: Math.random() }); smoke.t = t; }
    smoke = Object.assign(smoke.filter((p) => (p.a += dt / 5.5) < 1), { t: smoke.t });
    for (const p of smoke) {
      const s = E * (.035 + .13 * p.a);
      g.globalAlpha = .6 * Math.min(1, p.a * 7) * Math.pow(1 - p.a, 1.3);
      g.drawImage(puff, sx + E * (.05 * Math.sin(p.a * 5 + p.s * 2) + .24 * p.a * p.a) + gust * p.a * 1.4 - s, sy - E * .62 * p.a - s, s * 2, s * 2);
    }
    g.globalAlpha = 1;
    fall(g, B, crisp, SKY + E * .95); fall(f, F, blur, SKY + E * 1.08);
    // 로고에서 쏟아진 눈가루
    powder = powder.filter((p) => (p.life -= dt) > 0 && p.y < SKY + E * 1.02);
    for (const p of powder) {
      p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .985;
      f.globalAlpha = Math.min(1, p.life * 3); f.drawImage(crisp, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
    }
    f.globalAlpha = 1;
    // 털린 눈은 다시 천천히 쌓인다
    for (const h of houses) if (h.dip > 0) {
      h.dip = Math.max(0, h.dip - dt / 14); h.amount = target * (1 - h.dip);
      if (t - (h.drawn || 0) > 120) { h.drawn = t; pile(h); } // 글자 꿈틀거림에 맞춰 띄엄띄엄 그린다
    }
    go();
  }
  const go = () => { if (!raf && seen && !document.hidden) raf = requestAnimationFrame(draw); };
  document.addEventListener("visibilitychange", go);
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; go(); }).observe(front);

  // 로고를 누르면 눈이 후두둑
  function shake(h) {
    const b = h.ltr.getBoundingClientRect(), k = E / 960, r = Math.random, left = b.left + E * .02;
    const n = 26 * h.amount;
    for (const run of h.runs) for (let i = 0; i < n * Math.min(1, run.length / 90); i++) {
      const p = run[Math.floor(r() * run.length)];
      powder.push({ x: left + p.x * k, y: b.top + scrollY + (p.y - 300) * k, vx: (r() - .5) * 130, vy: -60 - r() * 130, s: E * (.008 + .02 * r()), life: 1.4 });
    }
    h.dip = 1; h.amount = 0; h.drawn = 0; pile(h);
  }
  $("logoWrap").addEventListener("click", () => houses.forEach((h, i) => setTimeout(() => shake(h), 60 + i * 90)));

  /* ── 머문 시간: 0분에도 넉넉히, 5분이면 소복이 ── */
  let target = 0;
  function tick(sec) {
    target = .5 + .5 * Math.min(1, sec / 300);
    houses.forEach((h) => { h.amount = target * (1 - h.dip); pile(h); });
    grow(sec >= 300 ? 3 : sec >= 180 ? 2 : sec >= 60 ? 1 : 0);
  }

  window.SEASON = {
    tick,
    hello: newYear ? ["새해 복 많이 받아요. 딱 5분만요"] : [xmas ? "메리 크리스마스. 딱 5분만요" : "올해도 다 왔네요. 5분만 쉬어요", "눈 그칠 때까지만 있다 가요"],
    secret: ["산타도 일 년에 하루만 일한다", "눈은 치우는 것보다 보는 게 낫다", "올해 못 한 일은 내년에도 못 하면 된다"],
    say: { 60: "누가 눈을 굴리기 시작했어요", 180: newYear ? "3분. 이제 돌이킬 수 없어요" : "올 한 해도 수고 많았어요" },
    five: "⛄ 5분 됐어요. 눈사람 완성. …5분만 더?",
  };
  tick(0);
  const start = () => { build(); go(); };
  let rw = 0;
  addEventListener("resize", () => { if (root.clientWidth !== rw) { rw = root.clientWidth; start(); } });
  addEventListener("load", start);
  document.addEventListener("DOMContentLoaded", () => { rw = root.clientWidth; start(); }); // 카드가 그려진 뒤
})();
