from pathlib import Path
import os, subprocess,tempfile,time,zipfile
exec(next(l for l in open("build.py",encoding="utf8") if l.startswith("csc=")))
for fail in [False,True]:
 root=Path(tempfile.mkdtemp(prefix='vxtrial-')).resolve()
 print(root,flush=True)
 if fail:(root/"fail").touch()
 cand=root/'candidate';cand.mkdir()
 for path in [root,cand]:
  files=[]
  for f in Path('gen').glob('test-*.cs'):
   t=path/f.name;s=f.read_text(encoding='utf-8-sig')
   if path==cand:s=s.replace('0.4.1','0.4.2')
   t.write_text(s,encoding='utf-8-sig');files.append(str(t))
  assets=path/'assets.zip'
  with zipfile.ZipFile('gen/assets.zip') as src,zipfile.ZipFile(assets,'w',8) as dst:
   for name in src.namelist():dst.writestr(name,src.read(name)+(b'\n//new' if path==cand and name.endswith('app.js') else b''))
  subprocess.run(csc+['/target:exe','/main:BM.Trial','/out:'+str(path/'Start VxAdmin.exe'),'/resource:gen/translations.json,translations','/resource:gen/web.zip,web','/resource:gen/stock.json,stock','/resource:gen/worker.dll,worker','/resource:'+str(assets)+',assets','Trial.cs']+files,check=True)
 exe=root/'Start VxAdmin.exe'
 old=exe.read_bytes()
 r=subprocess.run([exe],env={**os.environ,'VX_TRIAL':str(root)},timeout=35)
 assert r.returncode!=4
 for _ in range(300):
  if (root/'error').exists():raise Exception((root/'error').read_text())
  if (root/'result').exists():break
  time.sleep(.15)
 version,action,resource=(root/'result').read_text().split()
 assert (version,action)==(('0.4.1','--restored') if fail else ('0.4.2','--confirm'))
 assert (resource==(root/'initial').read_text())==fail
 assert exe.read_bytes()==(old if fail else (cand/exe.name).read_bytes())
 assert next(root.rglob('previous.exe')).read_bytes()==old
 print('PASS',version,action,'backup and resource',flush=True)
