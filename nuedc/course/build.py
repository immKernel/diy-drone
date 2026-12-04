import re, subprocess, sys, os
D = os.path.dirname(os.path.abspath(__file__))
rd = lambda n: open(os.path.join(D, n), encoding='utf-8').read()
app = rd('app.orig.js'); shell = rd('shell.orig.html'); core = rd('core.js')
L = app.split('\n')
i0 = next(i for i, l in enumerate(L) if l.startswith('var CHAPTERS = ['))
i1 = next(i for i in range(i0, len(L)) if L[i] == '];')
L = L[:i0] + ['var CHAPTERS = [];'] + L[i1 + 1:]
app = '\n'.join(L)
def sub(a, b, s, n=1):
    assert s.count(a) >= 1, a[:60]
    return s.replace(a, b)
app = sub("var KEY = 'flight-viz-progress';", "var KEY = 'nuedc-skill-progress';", app)
app = sub("var TAGN = { ctl: '自动控制原理',", "var TAGN = { cv: '计算机视觉', com: '通信原理', mech: '机械设计', wr: '科技写作', emb: '嵌入式系统', nav: '导航与定位', ctl: '自动控制原理',", app)
H = rd('home.js')  # 定义 HOME_FEATS / HOME_TXT
app = sub("var feats = [['01', '先猜，再看'", "var feats = HOME_FEATS || [['01', '先猜，再看'", app)
app = sub('<span class="brand">飞控，看得见</span>', '<span class="brand">\' + HOME_TXT.brand + \'</span>', app)
app = re.sub(r'<p class="eyebrow">交互式教程 · 用一台小四轴串起五门课</p><h1 class="hero-title">让飞控<br><em>看得见</em></h1><p class="hero-lede">.*?</p>',
  lambda m: '<p class="eyebrow">\' + HOME_TXT.eyebrow + \'</p><h1 class="hero-title">\' + HOME_TXT.title + \'</h1><p class="hero-lede">\' + HOME_TXT.lede + \'</p>', app, count=1)
app = re.sub(r'<p class="hero-note">不需要注册，进度自动保存在这台设备的浏览器里。参数来自.*?</p>', lambda m: '<p class="hero-note">\' + HOME_TXT.note + \'</p>', app, count=1)
app = sub('<figcaption>阵风每隔几秒推它一下，PID 每 2 毫秒把它拉回来</figcaption>', '<figcaption>\' + HOME_TXT.cap + \'</figcaption>', app)
app = sub('<h2>一条主线：从一台会翻的飞机，到稳稳悬停</h2>', "<h2>' + HOME_TXT.road + '</h2>", app)
app = sub("<h2>' + CHAPTERS.length + ' 章，从让它飘起来到毕业挑战</h2>", "<h2>' + CHAPTERS.length + ' 章' + HOME_TXT.chs + '</h2>", app)
files = ['home.js', 'base.js'] + sorted(f for f in os.listdir(D) if re.match(r't\d+_.*\.js$', f))
content = '\n'.join(rd(f) for f in files)
mk = '/* ---------- 学习页 ---------- */'
assert app.count(mk) == 1
app = app.replace(mk, content + '\nif(typeof window!=="undefined"){window.__CH=CHAPTERS;window.__open=function(c,s){openChapter(c,s);};window.__T={motorRun:motorRun,stepInfo:stepInfo,posRun:posRun,gimbalRun:gimbalRun,windOS:windOS};}\n' + mk)
shell = sub('<title>飞控，看得见</title>', '<title>电赛基本功，看得见</title>', shell)
shell = sub('.tag.prob{background:#0f766e}', '.tag.prob{background:#0f766e}.tag.cv{background:#b4235a}.tag.com{background:#6d28d9}.tag.mech{background:#57534e}.tag.wr{background:#374151}.tag.emb{background:#0f766e}.tag.nav{background:#0369a1}', shell)
out = shell.replace('/*CORE*/', core).replace('/*APP*/', app)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(out)
print('built', len(out), files)
if os.environ.get('NOCHECK') != '1':
    rc = subprocess.call(['node', os.path.join(D, 'check.js')])
    if rc: sys.exit('check failed')
