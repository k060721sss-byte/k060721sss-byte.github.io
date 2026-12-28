// 글자와 단추가 서로 겹치거나 화면 밖으로 나가는지 크기마다 잰다
(async () => {
  const t = await require('./ch1_base.js')(),
    p = t.p;
  let bad = 0;
  await p.evaluate(async () => {
    play.run('free');
    await run(20);
    UI.cls('nosnd', false);
    play.th.stick();
  });
  const L = [
    '가전은 목요일에만 가져가잖아. 내일 놓치면 또 일주일이야. 두 대를 어디다 놔.',
    '안방에 있는 상자, 뭔지 보고 와. 너는 들어가도 되잖아.',
  ];
  for (const [w, h] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [412, 915],
    [768, 1024],
    [844, 390],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    const r = await p.evaluate(
      async ([L, w, h]) => {
        UI.line('건우', L[1]);
        await new Promise(r => setTimeout(r, 300));
        const B = {};
        for (const [n, q] of [
          ['자막', '#sub p'],
          ['지도', '#map'],
          ['먼지통', '#bin'],
          ['들은 말', '#bLog'],
          ['소리', '#mute'],
          ['●', '#bS1'],
          ['▲', '#bS2'],
          ['돌진', '#bBoost'],
          ['뱉기', '#bSpit'],
          ['삼키기', '#bEat'],
        ])
          B[n] = document.querySelector(q).getBoundingClientRect();
        const K = Object.keys(B),
          out = [];
        for (const a of K) {
          const A = B[a];
          if (A.left < 0 || A.top < 0 || A.right > w || A.bottom > h) out.push(a + ' 밖');
          for (const b of K)
            if (a < b) {
              const C = B[b];
              if (A.left < C.right - 1 && C.left < A.right - 1 && A.top < C.bottom - 1 && C.top < A.bottom - 1)
                out.push(a + '×' + b);
            }
        }
        UI.mode('scene');
        UI.line('엄마', L[0]);
        const s = document.querySelector('#sub p').getBoundingClientRect();
        if (s.left < 0 || s.right > w || s.bottom > h) out.push('장면 자막 밖');
        UI.mode('play');
        return out;
      },
      [L, w, h],
    );
    console.log(w + 'x' + h, r.length ? r.join(', ') : '겹침 없음');
    bad += r.length;
    if (h === 390) await t.shot('land');
    if (w === 320) await t.shot('small');
  }
  await t.end();
  process.exit(bad ? 1 : 0);
})().catch(e => {
  console.log(e);
  process.exit(1);
});
