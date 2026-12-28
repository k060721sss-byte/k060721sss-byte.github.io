// 1장 시험 도구: 집을 띄우고 ch1.html을 연다
const { chromium } = require('playwright'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '../..'),
  MT = {
    html: 'text/html',
    js: 'text/javascript',
    css: 'text/css',
    json: 'application/json',
    webp: 'image/webp',
    mp3: 'audio/mpeg',
  };
const OUT = process.env.OUT || '/tmp';
module.exports = async (o = {}) => {
  const srv = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) {
      r.writeHead(404);
      return r.end();
    }
    r.writeHead(200, { 'content-type': MT[f.split('.').pop()] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  });
  await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const errs = [],
    c = await b.newContext({
      viewport: { width: o.w || 390, height: o.h || 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: o.dpr || 1,
    }),
    p = await c.newPage();
  p.on('pageerror', e => {
    errs.push(e.message);
    console.log('[오류]', e.stack.slice(0, 500));
  });
  p.on('console', m => {
    if ((m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) || /^#/.test(m.text()))
      console.log('[C]', m.text().slice(0, 700));
  });
  await p.addInitScript(() => {
    window.HOLD = 1;
  });
  await p.goto(o.url || `http://localhost:${srv.address().port}/ch1.html?q=${o.q || 'low'}`);
  await p.waitForFunction(
    () => document.body.classList.contains('ready') || document.body.classList.contains('nonet'),
    null,
    { timeout: 240000 },
  );
  await p.evaluate(() => {
    Object.assign(window, GAME, {
      tent: GAME.play.tent,
      door: GAME.play.door,
      mom: GAME.play.mom,
      dad: GAME.play.dad,
      kid: GAME.play.kid,
    });
    window.DARK = 0;
    window.run = async (n, f) => {
      for (let i = 0; i < n; i++) {
        if (f && f(i)) return i;
        step(1 / 30);
        if (play.R.u.fade.value > 0.5 || play.R.u.lids.value > 0.95) DARK++;
        for (let j = 0; j < 8; j++) await null;
        if (i % 30 === 0) await new Promise(r => setTimeout(r));
      }
      return n;
    };
  });
  const shot = async n => {
    await p.evaluate(() => draw());
    await p.waitForTimeout(80);
    await p.screenshot({ path: OUT + '/' + n + '.png' });
  };
  return {
    b,
    p,
    shot,
    errs,
    OUT,
    end: async () => {
      await b.close();
      srv.close();
    },
  };
};
