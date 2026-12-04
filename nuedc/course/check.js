const { chromium } = require('/home/user/pw/node_modules/playwright-core');
const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('页面脚本错误：' + e.message));
  await p.goto('file://' + path.join(__dirname, 'index.html')); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const E = [], Wn = [], CH = window.__CH, n = CH.length;
    const txt = h => { const d = document.createElement('div'); d.innerHTML = h || ''; return d.innerText; };
    CH.forEach((c, ci) => {
      const seen = {};
      c.steps.forEach((s, si) => {
        const at = `第${ci + 1}章(${c.id}) 第${si + 1}页「${s && s.title}」`;
        if (!s || !s.title) { E.push(`第${ci + 1}章 第${si + 1}页：缺标题或为空`); return; }
        if (seen[s.title]) E.push(at + '：本章内标题重复'); seen[s.title] = 1;
        if (!txt(s.body).trim()) E.push(at + '：没有正文 body');
        if (!s.read && !s.task) E.push(at + '：既不是阅读页也没有任务 task');
        if (s.task && s.task.kind === 'ex' && !(s.task.parts || []).length) E.push(at + '：例题没有小题');
        if (s.task && s.task.kind === 'quiz' && !(s.task.ans >= 0 && s.task.ans < s.task.opts.length)) E.push(at + '：选择题答案越界');
        (s.task && s.task.kind === 'ex' ? s.task.parts : []).forEach((q, k) => { if (q.num === undefined && !(q.ans >= 0 && q.ans < q.opts.length)) E.push(at + `：例题第${k + 1}小题答案越界`); });
        if (!s.stage) E.push(at + '：没有 stage');
        if (s.stage === 'chart' && typeof s.chart !== 'function') E.push(at + '：stage=chart 但没有 chart');
      });
      const first = c.steps[0] && c.steps[0].body || '', last = c.steps.map(s => s.body || '').join('');
      if (ci > 0 && first.indexOf('上一章留下的问题') < 0) Wn.push(`第${ci + 1}章开篇没有 HOOK`);
      if (last.indexOf('nextq') < 0) Wn.push(`第${ci + 1}章没有 NEXTQ`);
    });
    return { E, Wn, pages: CH.reduce((a, c) => a + c.steps.length, 0), n };
  });
  // 逐页打开，画图，检查报错
  const n = r.n;
  for (let ci = 0; ci < n; ci++) {
    const cnt = await p.evaluate(ci => window.__CH[ci].steps.length, ci);
    for (let si = 0; si < cnt; si++) {
      await p.evaluate(([ci, si]) => { window.__open && window.__open(ci, si); }, [ci, si]);
      await p.waitForTimeout(60);
    }
  }
  await b.close();
  const E = errs.concat(r.E);
  r.Wn.forEach(w => console.log('提醒：' + w));
  if (E.length) { E.forEach(e => console.log('错误：' + e)); console.log(`校验失败：${E.length} 处`); process.exit(1); }
  console.log(`校验通过：${r.n} 章，${r.pages} 页`);
})();
