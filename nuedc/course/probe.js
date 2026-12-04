const { chromium } = require('/home/user/pw/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const p = await b.newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + __dirname + '/index.html'); await p.waitForTimeout(300);
  const code = process.argv[2];
  const r = await p.evaluate(code);
  console.log(JSON.stringify(r, null, 0));
  await b.close();
})();
