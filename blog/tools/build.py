import os, re, glob, shutil, html, markdown
SRC = '/home/user/blog/posts'
OUT = '/home/user/immkernel.github.io/drone'
os.makedirs(OUT + '/posts', exist_ok=True)

CSS = r"""
:root{--bg:#fbfaf7;--fg:#1d1d1f;--mut:#6b6b70;--line:#e4e1da;--acc:#0b6bcb;--code:#f2efe8;--card:#fff}
@media(prefers-color-scheme:dark){:root{--bg:#141517;--fg:#e8e6e1;--mut:#9a9aa0;--line:#2c2e33;--acc:#5aa9ff;--code:#1e2024;--card:#1a1c1f}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.8 -apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif}
.wrap{max-width:780px;margin:0 auto;padding:24px 20px 80px}
header.top{border-bottom:1px solid var(--line);font-size:15px}
header.top .wrap{padding:14px 20px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
header.top a{color:var(--fg);text-decoration:none}header.top b{font-weight:700}
a{color:var(--acc)}
h1{font-size:30px;line-height:1.35;margin:28px 0 12px}
h2{font-size:23px;margin:40px 0 10px;padding-top:8px;border-top:1px solid var(--line)}
h3{font-size:19px;margin:28px 0 8px}
blockquote{margin:16px 0;padding:10px 16px;border-left:4px solid var(--acc);background:var(--code);color:var(--fg);border-radius:0 6px 6px 0}
blockquote p{margin:4px 0}
code{font:14px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--code);padding:1px 5px;border-radius:4px}
pre{background:var(--code);padding:14px 16px;border-radius:8px;overflow-x:auto;border:1px solid var(--line)}
pre code{padding:0;background:none;font-size:13.5px}
table{border-collapse:collapse;width:100%;margin:16px 0;font-size:15px;display:block;overflow-x:auto}
th,td{border:1px solid var(--line);padding:7px 10px;text-align:left;vertical-align:top}
th{background:var(--code)}
img{max-width:100%;height:auto;border-radius:8px;border:1px solid var(--line);display:block;margin:18px auto;background:#fff}
.pn{display:flex;justify-content:space-between;gap:12px;margin-top:48px;padding-top:20px;border-top:1px solid var(--line);font-size:15px}
.pn a{text-decoration:none;max-width:48%}
.list{list-style:none;padding:0}.list li{margin:0 0 14px;padding:14px 16px;border:1px solid var(--line);border-radius:10px;background:var(--card)}
.list li a{font-weight:700;text-decoration:none;font-size:18px}.list li p{margin:4px 0 0;color:var(--mut);font-size:15px;line-height:1.6}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.grid a{display:block;padding:14px;border:1px solid var(--line);border-radius:10px;background:var(--card);text-decoration:none;color:var(--fg)}
.grid a b{color:var(--acc)}.grid a span{display:block;color:var(--mut);font-size:14px;line-height:1.5;margin-top:4px}
.mut{color:var(--mut);font-size:15px}
footer{color:var(--mut);font-size:14px;border-top:1px solid var(--line);margin-top:40px;padding-top:16px}
"""

def page(title, body, depth, desc=''):
    up = '../' * depth
    return f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)} · 从零做一架四轴</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="stylesheet" href="{up}style.css">
</head><body>
<header class="top"><div class="wrap"><a href="{up}"><b>从零做一架四轴</b></a><a href="{up}#posts">文章</a><a href="{up}#labs">互动实验室</a></div></header>
<main class="wrap">
{body}
</main></body></html>
"""

posts = []
for f in sorted(glob.glob(SRC + '/*.md')):
    txt = open(f, encoding='utf-8').read()
    m = re.match(r'#\s+(.+)\n', txt)
    title = m.group(1).strip()
    q = re.search(r'^>\s*(.+)$', txt, re.M)
    desc = q.group(1).strip() if q else ''
    slug = os.path.basename(f)[:-3]
    posts.append((slug, title, desc, txt))

md = markdown.Markdown(extensions=['tables', 'fenced_code', 'sane_lists'])
for i, (slug, title, desc, txt) in enumerate(posts):
    md.reset()
    body = md.convert(txt)
    body = re.sub(r'<li>\[ \] ', '<li>☐ ', body)
    body = body.replace('<img ', '<img loading="lazy" ')
    nav = '<nav class="pn">'
    nav += f'<a href="{posts[i-1][0]}.html">← {html.escape(posts[i-1][1])}</a>' if i > 0 else '<span></span>'
    nav += f'<a href="{posts[i+1][0]}.html" style="text-align:right">{html.escape(posts[i+1][1])} →</a>' if i + 1 < len(posts) else '<a href="../">回到目录 →</a>'
    nav += '</nav>'
    open(f'{OUT}/posts/{slug}.html', 'w', encoding='utf-8').write(page(title, body + nav, 1, desc))

LABS = [
    ('flight-course', '飞控，看得见', '交互课：从会翻的飞机到稳稳悬停，PID、混控、姿态解算一步一步拖滑块'),
    ('sim3d', '3D 飞行模拟器', '真飞控固件编译成 WebAssembly，用手柄 / 键盘 / 手机飞，还能注入故障'),
    ('solder', '焊接与上电排错', '手机上能勾选的现场清单，带焊点缺陷示意图'),
    ('nuedc-route', '电赛控制类训练路线', '2017–2025 真题拆解、规律、PID 调参台、训练路线'),
    ('nuedc-course', '电赛基本功，看得见', '交互课：八个技能专题，每章都有可拖的仿真'),
    ('vision-course', '飞行器视觉，看得见', '交互课：下视相机找起降区、沿线飞、认 AprilTag'),
    ('mspm0-course', 'MSPM0 小车，看得见', '交互课：PWM、编码器、PID、巡线、陀螺仪、跑 2024H'),
    ('nuedc-sim', '电赛模拟赛题 3D 仿真', '一键起飞、蛇形巡查、识别包裹、投放、派小车'),
]
items = ''.join(f'<li><a href="posts/{s}.html">{html.escape(t)}</a><p>{html.escape(d)}</p></li>' for s, t, d, _ in posts)
labs = ''.join(f'<a href="lab/{s}/"><b>{html.escape(t)}</b><span>{html.escape(d)}</span></a>' for s, t, d in LABS)
home = f"""
<h1>从零做一架四轴：自制飞控、电路板和电赛训练</h1>
<p>这是一个学习项目的完整记录：用 ESP32 自己写飞控、自己画 PCB、用 Python 和 ngspice 做仿真，把飞控固件编译进浏览器里飞；然后先复刻一台开源小四轴练焊接，最后把这些东西接到电子设计竞赛的训练上。</p>
<p>每一篇都尽量讲清楚<b>为什么这样做</b>，而不只是“照着做”。</p>
<img src="img/exp7_flight.gif" alt="仿真里的一次完整飞行">
<h2 id="posts">文章（建议按顺序读）</h2>
<ul class="list">{items}</ul>
<h2 id="labs">互动实验室</h2>
<p class="mut">都是纯网页，电脑和手机都能打开。</p>
<div class="grid">{labs}</div>
<h2>下载</h2>
<p><a href="downloads/drone-src.zip">项目源码包</a>：飞控和遥控器固件（PlatformIO）、Xbox 手柄中转、Python 仿真、ngspice 电路仿真、飞控板和遥控器板的 KiCad 工程与嘉立创打样文件。</p>
<footer>价格、元件编号是写作时的参考，下单前请自己核对。仿真用的电机、电池、惯量参数都是估算值，真机一定需要再调。</footer>
"""
open(f'{OUT}/index.html', 'w', encoding='utf-8').write(page('目录', home, 0, '用 ESP32 自制四轴飞控：原理、电路、PCB、仿真、复刻、电赛训练'))
open(f'{OUT}/style.css', 'w').write(CSS)
print(len(posts), 'posts')
