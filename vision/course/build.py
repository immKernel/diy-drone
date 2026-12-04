import re, subprocess, sys, os
D = os.path.dirname(os.path.abspath(__file__))
rd = lambda n: open(os.path.join(D, n), encoding='utf-8').read()
app = rd('app.orig.js'); shell = rd('shell.orig.html'); core = rd('core.js')
L = app.split('\n')
i0 = next(i for i, l in enumerate(L) if l.startswith('var CHAPTERS = ['))
i1 = next(i for i in range(i0, len(L)) if L[i] == '];')
L = L[:i0] + ['var CHAPTERS = [];'] + L[i1 + 1:]
app = '\n'.join(L)
def sub(a, b, s):
    assert s.count(a) >= 1, a[:60]
    return s.replace(a, b)
app = sub("var KEY = 'flight-viz-progress';", "var KEY = 'drone-vision-progress';", app)
app = sub("var TAGN = { ctl: '自动控制原理',", "var TAGN = { cv: '计算机视觉', com: '通信原理', emb: '嵌入式系统', ctl: '自动控制原理',", app)
app = sub("var feats = [['01', '先猜，再看'", "var feats = HOME_FEATS || [['01', '先猜，再看'", app)
app = sub('<span class="brand">飞控，看得见</span>', '<span class="brand">\' + HOME_TXT.brand + \'</span>', app)
app = re.sub(r'<p class="eyebrow">交互式教程 · 用一台小四轴串起五门课</p><h1 class="hero-title">让飞控<br><em>看得见</em></h1><p class="hero-lede">.*?</p>',
  lambda m: '<p class="eyebrow">\' + HOME_TXT.eyebrow + \'</p><h1 class="hero-title">\' + HOME_TXT.title + \'</h1><p class="hero-lede">\' + HOME_TXT.lede + \'</p>', app, count=1)
app = re.sub(r'<p class="hero-note">不需要注册，进度自动保存在这台设备的浏览器里。参数来自.*?</p>', lambda m: '<p class="hero-note">\' + HOME_TXT.note + \'</p>', app, count=1)
app = sub('<figcaption>阵风每隔几秒推它一下，PID 每 2 毫秒把它拉回来</figcaption>', '<figcaption>\' + HOME_TXT.cap + \'</figcaption>', app)
app = sub('<h2>一条主线：从一台会翻的飞机，到稳稳悬停</h2>', "<h2>' + HOME_TXT.road + '</h2>", app)
app = sub("<h2>' + CHAPTERS.length + ' 章，从让它飘起来到毕业挑战</h2>", "<h2>' + CHAPTERS.length + ' 章' + HOME_TXT.chs + '</h2>", app)
# 首页右边换成“下视相机 + 真识别”的动画
app = sub("hero.sim.advance(dt); hero.t += dt; if (hero.t > 3.2) { hero.t = 0; hero.sim.push(); }\n    hg.clearRect(0, 0, hw, hh); drawDrone(hg, hw, hh, hero.sim);", "heroDraw(hg, hw, hh, hero, dt);", app)
app = sub("hero = { cv: $('#herocv'), sim: new Sim({ mode: 'pid', scopeLim: 30 }, { kp: .12, kd: .02, ki: .15, turb: .0006 }), t: 1.5 };", "hero = { cv: $('#herocv'), t: 0, k: -1 };", app)
files = ['vis.js', 'vbase.js'] + sorted(f for f in os.listdir(D) if re.match(r'c\d+_.*\.js$', f))
content = '\n'.join(rd(f) for f in files)
mk = '/* ---------- 学习页 ---------- */'
assert app.count(mk) == 1
app = app.replace(mk, content + '\nif(typeof window!=="undefined"){window.__CH=CHAPTERS;window.__open=function(c,s){openChapter(c,s);};window.VIS=VIS;window.__ev=function(s){return eval(s);};}\n' + mk)
shell = sub('<title>飞控，看得见</title>', '<title>飞行器视觉，看得见</title>', shell)
shell = sub('.tag.prob{background:#0f766e}', '.tag.prob{background:#0f766e}.tag.cv{background:#b4235a}.tag.com{background:#6d28d9}.tag.emb{background:#0f766e}', shell)
out = shell.replace('/*CORE*/', core).replace('/*APP*/', app)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(out)
print('built', len(out), files)
if os.environ.get('NOCHECK') != '1':
    rc = subprocess.call(['node', os.path.join(D, 'check.js')])
    if rc: sys.exit('check failed')
