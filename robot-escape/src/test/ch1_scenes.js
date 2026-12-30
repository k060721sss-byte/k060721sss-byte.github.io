// 이야기 장면: 처음부터 끝까지 놀며 멈춘 시간을 재고, 말하는 사람의 발이나 손이 화면 안에 있는지 본다
// 인자: 몇 번째 장면부터(기본 1), 어느 장면 앞까지(s7처럼. 없으면 끝까지). SHOTS=1이면 말마다 화면을 OUT에 v번호.png로 남긴다
const from = +process.argv[2] || 1,
  upto = process.argv[3] || '',
  shots = !!process.env.SHOTS;
// 이야기 장면과 그것이 나오는 차례(1-2면 2)
const WANT = { 얼음: 2, 땡: 2, 상자: 3, '문 밑': 4, 편지: 5, 화장실: 6, '이름과 부탁': 7, 리본: 9, 로봇천재: 10 };
Object.assign(WANT, { '다 와서': 11, '문 너머': 12, 청소기: 12, '건우 방': 12 });
// 문 너머나 멀리서 나는 말은 말하는 사람이 안 보이는 것이 맞다
const AWAY = ['문 너머/엄마', '문 너머/아빠', '청소기/엄마', '화장실/아빠/사장님, 나 지금', '화장실/아빠/……알았어'];
(async () => {
  const t = await require('./ch1_base.js')({ q: shots ? 'mid' : 'low' }),
    p = t.p;
  let n = 0;
  await p.exposeFunction('snap', async txt => {
    await p.waitForTimeout(700);
    const f = 'v' + String(n++).padStart(2, '0');
    await p.screenshot({ path: t.OUT + '/' + f + '.png' });
    console.log(f, txt);
  });
  await p.evaluate(require('./ch1_bot.js'));
  const r = await p.evaluate(
    async ([from, upto, shots]) => {
      const V = new T.Vector3(),
        said = [],
        moved = [],
        r0 = run;
      let seen = 0,
        due = 0,
        cur = null,
        at = null;
      const inside = o => {
        V.project(cam.c);
        o.push([+V.x.toFixed(2), +V.y.toFixed(2), V.z < 1 && Math.abs(V.x) < 0.92 && Math.abs(V.y) < 0.82]);
      };
      const look = who => {
        const o = [],
          a = { 엄마: mom, 아빠: dad, 건우: kid }[who],
          d = play.den;
        if (who === '건우' && (d.g.visible || (d.L.visible && !kid.root.visible))) {
          if (d.g.visible) {
            d.g.localToWorld(V.set(0, 0.3, 0));
            inside(o);
          }
          for (const h of [d.L, d.R]) {
            h.getWorldPosition(V);
            inside(o);
          }
        } else if (a && a.root.visible)
          for (const b of ['foot_L', 'foot_R', 'shin_L', 'shin_R', 'hand_L', 'hand_R']) {
            a.n[b].getWorldPosition(V);
            inside(o);
          }
        return o;
      };
      window.run = async (k, f) => {
        for (let i = 0; i < k; i++) {
          if (f && f(i)) return i;
          await r0(1);
          const s = play.show.now,
            H = UI.heard;
          if (s && s !== at) moved.push([s.id, rob.x, rob.z, G.control]);
          at = s;
          // 이야기 중에는 조작이 꺼져 있어야 한다
          if (s && G.control) moved.push([s.id, '조작이 살아 있다']);
          if (H.length > seen) {
            seen = H.length;
            const h = H[seen - 1];
            if (s && h.who && h.who !== '먼지') [cur, due] = [h, G.t + 0.9];
          }
          if (cur && G.t >= due) {
            const o = look(cur.who),
              id = s ? s.id : '-',
              W = { 엄마: play.M, 아빠: play.D, 건우: play.K }[cur.who];
            said.push({ id, who: cur.who, text: cur.text, ok: o.some(q => q[2]), o });
            const x = [id, cur.who, cur.text].join(' / ') + ` (${W.x.toFixed(2)}, ${W.z.toFixed(2)}, ${W.h.toFixed(1)})`;
            cur = null;
            if (shots) {
              draw();
              await window.snap(x);
            }
          }
        }
        return k;
      };
      play.run(from);
      const F = finish([], 'mouse');
      if (upto)
        await new Promise(r => {
          const i = setInterval(() => play.stage === upto && (clearInterval(i), r()), 50);
        });
      else await F;
      return { said, moved, log: play.show.log, stage: play.stage, t: G.t };
    },
    [from, upto, shots],
  );
  let bad = 0,
    last = 0;
  for (const s of r.log) {
    if (!s.t1) s.t1 = r.t;
    const d = s.t1 - s.t0;
    console.log(s.id.padEnd(8), '조작', (s.t0 - last).toFixed(0) + '초 →', '이야기', d.toFixed(1) + '초');
    if (d > 60) bad++;
    last = s.t1;
  }
  for (const m of r.moved) if (m[1] === '조작이 살아 있다' || m[3]) (bad++, console.log('조작이 안 멈춤', m));
  for (const s of r.said)
    if (!s.ok && !AWAY.some(a => (s.id + '/' + s.who + '/' + s.text).startsWith(a)))
      (bad++, console.log('말하는 사람이 화면 밖', s.id, s.who, s.text, JSON.stringify(s.o)));
  const to = +upto.slice(1) || 13,
    miss = Object.keys(WANT).filter(w => WANT[w] >= from && WANT[w] < to && !r.log.some(l => l.id === w));
  if (miss.length || r.stage !== (upto || 'end')) (bad++, console.log('안 나온 장면', miss, r.stage));
  console.log(bad ? '실패' : '통과', '이야기 장면', r.log.length, '말', r.said.length, '오류', t.errs.length);
  await t.b.close();
  process.exit(bad || t.errs.length ? 1 : 0);
})().catch(e => {
  console.log(e);
  process.exit(1);
});
