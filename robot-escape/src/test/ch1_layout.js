// 글자와 단추가 서로 겹치거나 화면 밖으로 나가는지 크기마다 잰다
(async () => {
  const t = await require('./ch1_base.js')(),
    p = t.p;
  let bad = 0;
  await p.evaluate(async () => {
    play.run(5);
    await run(20);
    play.th.stick();
    play.noise = {};
    window.L0 = UI.line;
  });
  const L = [
    '미안, 언니. 고양이가. …아니, 건우가 산타한테 로봇이라고 썼대. 건우 아빠는 레고 샀는데. 어떡해.',
    '내가 보면 산타 할아버지가 도로 가져간대. 근데 네가 보는 건 괜찮아.',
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
    for (const k of [0, 1]) {
      const r = await p.evaluate(
        async ([L, w, h, k]) => {
          UI.clear();
          UI.line('건우', '이거 아까 그거잖아. 로봇은?');
          UI.line('엄마', L[k]);
          await new Promise(r => setTimeout(r, 300));
          const B = {};
          for (const [n, q] of [
            ['자막', '#sub'],
            ['지도', '#map'],
            ['먼지통', '#bin'],
            ['들은 말', '#bLog'],
            ['소리', '#mute'],
            ['멈춤', '#bS1'],
            ['시작', '#bS2'],
            ['끼인 조각', '#stuck'],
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
              if (a < b && !(/끼인|먼지통/.test(a) && /끼인|먼지통/.test(b))) {
                const C = B[b];
                if (A.left < C.right - 1 && C.left < A.right - 1 && A.top < C.bottom - 1 && C.top < A.bottom - 1)
                  out.push(a + '×' + b);
              }
          }
          UI.mode('scene');
          UI.clear();
          UI.line('엄마', L[0]);
          const s = document.querySelector('#sub p').getBoundingClientRect();
          if (s.left < 0 || s.right > w || s.bottom > h) out.push('장면 자막 밖');
          UI.mode('play');
          return out;
        },
        [L, w, h, k],
      );
      console.log(w + 'x' + h, r.length ? r.join(', ') : '겹침 없음');
      bad += r.length;
    }
    if (h === 390) await t.shot('land');
    if (w === 320) await t.shot('small');
  }
  await t.end();
  process.exit(bad ? 1 : 0);
})().catch(e => {
  console.log(e);
  process.exit(1);
});
