const { chromium } = require('/home/user/pw/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const list = JSON.parse(process.argv[2]); const vw = +(process.argv[3] || 1280), vh = +(process.argv[4] || 800);
  const p = await b.newPage({ viewport: { width: vw, height: vh } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + __dirname + '/index.html'); await p.waitForTimeout(400);
  for (const [c, s, name] of list) {
    if (c < 0) { await p.screenshot({ path: name }); continue; }
    await p.evaluate(([c, s]) => window.__open(c, s), [c, s]); await p.waitForTimeout(300);
    await p.screenshot({ path: name });
  }
  await b.close();
})();
