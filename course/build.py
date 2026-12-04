s=open('shell.html').read();app=open('app.js').read();core=open('core.js').read()
ex=open('extra.js').read();dp=open('deepbase.js').read()+'\n'+open('book1.js').read()+'\n'+open('deepbase2.js').read()+'\n'+open('book2.js').read()+'\n'+open('book3.js').read()+'\n'+open('book4.js').read()+'\n'+open('book5.js').read()+'\n'+open('book6.js').read()+'\n'+open('book7.js').read()+'\n'+open('patch.js').read()
mk='/* ---------- 学习页 ---------- */'
assert app.count(mk)==1
app=app.replace(mk,ex+'\n'+dp+'\nif(typeof window!=="undefined")window.__CH=CHAPTERS;\n'+mk)
open('index.html','w').write(s.replace('/*CORE*/',core).replace('/*APP*/',app))
open('/tmp/bundle.js','w').write(core+'\n'+app)
import subprocess,sys,os
if os.environ.get('NOCHECK')!='1':
    rc=subprocess.call(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'check.js')])
    if rc!=0: sys.exit('构建校验没有通过')
