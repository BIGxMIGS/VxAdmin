import sys,os,tempfile,time
sys.argv.append('test')
exec(open('winpack.py').read().split('subprocess.run(csc+args')[0])
p=gen/'Trial.cs'
s=read(src/'Trial.cs').replace('C=NewProfile();Extract();','C=NewProfile();LoadShared();Extract();').replace('P(root,"candidate","Start VxAdmin.exe")','P(root,"fixture.zip")').replace('O("tag","v0.4.3","digest",Hash(bytes),"name","Start-VxAdmin.exe")','TestRelease(bytes,"v0.4.3")')
s=cut(s,'     if(!File.Exists(P(root,"fail")))','     ApplyJob')
p.write_text(s)
subprocess.run(csc+[a for a in args if not a.startswith('/main:')]+['/main:BM.Trial','/out:windows/trial.exe',str(p),str(gen/'version.cs')]+files,check=True)
for fail in (False,True):
 root=Path(tempfile.mkdtemp(prefix='vxtrial-')).resolve()
 exe=root/'Start VxAdmin.exe'
 shutil.copyfile('windows/trial.exe',exe)
 shutil.copyfile('fixture.zip',root/'fixture.zip')
 cache=root/'VxAdmin Files/private/VxAdmin.zip'
 cache.parent.mkdir(parents=True)
 old=Path('dist/VxAdmin-v0.4.2.zip').read_bytes()
 cache.write_bytes(old)
 if fail:(root/'fail').touch()
 proc=subprocess.run([str(exe)],cwd=root,env=dict(os.environ,VX_TRIAL=str(root)),timeout=55)
 for _ in range(260):
  if (root/'error').exists():raise Exception((root/'error').read_text())
  if (root/'result').exists():break
  time.sleep(.2)
 version,action,resource=(root/'result').read_text().split()
 assert (version,action)==(('0.4.2','--restored') if fail else ('0.4.3','--confirm'))
 assert (resource==(root/'initial').read_text())==fail
 assert exe.read_bytes()==Path('windows/trial.exe').read_bytes()
 assert next(root.rglob('previous.zip')).read_bytes()==old
 assert cache.read_bytes()==(old if fail else Path('fixture.zip').read_bytes())
 print('PASS package handoff',version,action,'unchanged exe, resource and backup',flush=True)