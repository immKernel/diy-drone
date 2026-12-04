/* 构建时校验：python3 build.py 会自动调用。有错误时退出码非 0。 */
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('页面脚本错误：' + e.message));
  await p.goto('file://' + path.join(__dirname, 'index.html')); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const E = [], Wn = [], CH = window.__CH, n = CH.length;
    const txt = h => { const d = document.createElement('div'); d.innerHTML = h || ''; return d.innerText; };
    CH.forEach((c, ci) => {
      const seen = {};
      c.steps.forEach((s, si) => {
        const at = `第${ci + 1}章(${c.id}) 第${si + 1}页「${s.title}」`;
        if (!s || !s.title) { E.push(`第${ci + 1}章 第${si + 1}页：缺标题或为空`); return; }
        if (seen[s.title]) E.push(at + '：本章内标题重复'); seen[s.title] = 1;
        if (!txt(s.body).trim()) E.push(at + '：没有正文 body');
        if (!s.read && !s.task) E.push(at + '：既不是阅读页也没有任务 task');
        if (s.task && s.task.kind === 'ex' && !(s.task.parts || []).length) E.push(at + '：例题没有小题');
        if (s.task && s.task.kind === 'quiz' && !(s.task.ans >= 0 && s.task.ans < s.task.opts.length)) E.push(at + '：选择题答案越界');
        if (!s.stage) E.push(at + '：没有 stage');
        if (s.stage === 'chart' && typeof s.chart !== 'function') E.push(at + '：stage=chart 但没有 chart');
        const all = [s.body, s.ok, s.task && s.task.goal, s.task && s.task.q].concat(s.hints || []).concat(s.task && s.task.parts ? s.task.parts.map(x => x.q + ' ' + (x.reveal || '')) : []).map(txt).join(' ');
        (all.match(/第\s*(\d+)\s*[~～\-到至]\s*(\d+)\s*章|第\s*(\d+)\s*章/g) || []).forEach(m => {
          m.match(/\d+/g).forEach(k => { k = +k; if (k < 1 || k > n) E.push(at + `：引用了不存在的「${m}」`); });
        });
      });
      const first = c.steps[0] && c.steps[0].body || '', last = c.steps.map(s => s.body || '').join('');
      if (ci > 0 && first.indexOf('上一章留下的问题') < 0) Wn.push(`第${ci + 1}章开篇没有 HOOK（上一章留下的问题）`);
      if (ci < n - 1 && last.indexOf('nextq') < 0 && last.indexOf('留给下一章') < 0) Wn.push(`第${ci + 1}章没有 NEXTQ（留给下一章的问题）`);
    });
    return { E, Wn, pages: CH.reduce((a, c) => a + c.steps.length, 0), n };
  });
  await b.close();
  const E = errs.concat(r.E);
  r.Wn.forEach(w => console.log('提醒：' + w));
  if (E.length) { E.forEach(e => console.log('错误：' + e)); console.log(`校验失败：${E.length} 处`); process.exit(1); }
  console.log(`校验通过：${r.n} 章，${r.pages} 页`);
})();
