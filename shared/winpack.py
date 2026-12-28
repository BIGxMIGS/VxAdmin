from pathlib import Path
import sys,subprocess,shutil,zipfile,hashlib
src=Path('../desktop')
out=Path('windows')
gen=out/'gen';gen.mkdir(exist_ok=True)
test='test' in sys.argv
files=[]
def read(p):return p.read_text(encoding='utf-8-sig')
def cut(s,a,b,x=''):
 i=s.index(a);return s[:i]+x+s[s.index(b,i):]
def change(s,a,b):
 assert a in s,a
 return s.replace(a,b)
for p in list((src/'gen/desktop').glob('*.cs'))+[src/(x+'.cs') for x in 'Desktop Upgrade Launcher NetworkView Review StaffWeb Owner Welcome Storage Updater'.split()]+[out/'Shared.cs']+([src/'Test.cs'] if test else []):
 s=read(p)
 if p.stem=='Core':
  s=change(s,'const string Version="0.4.2", Repo=', 'static string Version="0.0.0"; const string Repo=')
 if p.stem=='Host':
  s=change(s,'Json(O("action","boot","node",node','Json(O("action","boot","sharedVersion",Version,"node",node')
 if p.stem=='Distribution':
  s=change(s,'Embedded("worker")','shared["VxAdmin.dll"]')
 if p.stem=='Launcher':
  s=cut(s,' static Dictionary<string,byte[]> Bundle',' static void Extract')
 if p.stem=='Desktop':
  s=change(s,'Directory.SetCurrentDirectory(Home);Extract();','Directory.SetCurrentDirectory(Home);LoadShared();Extract();')
 if p.stem=='Owner':
  s=cut(s,' static D ReadDesktopRelease',' static void DesktopCheck')
  s=change(s,'ReadDesktopRelease((L)Api(Repo,"releases?per_page=30"))','SharedLatest()')
 if p.stem=='Updater':
  s=change(s,'rel.S("name")=="Start-VxAdmin.exe"','rel.S("name")==PackageName(tag)')
  s=cut(s,'   var info=AssemblyName','   var helper=', '   VerifyShared(bytes,rel);\n')
  s=change(s,'string old=Digest(exe);','string old=Digest(SharedPath());')
  s=change(s,'Digest(helper)==old','Digest(helper)==Digest(exe)')
  s=change(s,'Digest(exe)==old&&Digest(Application.ExecutablePath)==old','Digest(SharedPath())==old&&Digest(Application.ExecutablePath)==Digest(exe)')
  s=s.replace('Digest(exe)==old','Digest(SharedPath())==old').replace('Digest(exe)==hash','Digest(SharedPath())==hash')
  s=change(s,'P(dir,"previous.exe")','P(dir,"previous.zip")')
  s=change(s,'File.Copy(exe,previous)','File.Copy(SharedPath(),previous)')
  s=s.replace('Swap(temp,exe,backup)','Swap(temp,SharedPath(),backup)').replace('Swap(backup,exe,null)','Swap(backup,SharedPath(),null)').replace('Digest(Application.ExecutablePath)==job.S("digest")','Digest(SharedPath())==job.S("digest")')
  s=s.replace('The new launcher did not start.','The updated panel did not start.')
 if test:
  s=s.replace('OwnerPort=40125','OwnerPort=49125').replace('OwnerAuthority="127.0.0.1:40125','OwnerAuthority="127.0.0.1:49125').replace('PanelPort=40124','PanelPort=49124')
  if p.stem=='Test':
   s=cut(s,'    Must(ReadDesktopRelease','    Must(!Multiple()')
   s=change(s,'Id()));Extract();','Id()));TestPackages();Extract();')
   s=s.replace('../../r315/public.zip',str(Path('../r315/public.zip').resolve().as_posix()))
  if p.stem=='Shared':
   s=change(s,'static D SharedLatest()',read(out/'fixture.cs')+'\n static D SharedLatest()')
   s=change(s,'progress.ShowDialog();','progress.ShowInTaskbar=false;progress.Opacity=0;progress.ShowDialog();')
  if p.stem=='Maintenance':
   s=change(s,'static byte[] Download(string url,int size){','''static byte[] Download(string url,int size){
  if(url=="https://api.github.com/repos/BIGxMIGS/VxAdmin/releases/latest")return U.GetBytes(Json(MockMetadata()));
  if(url=="https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.4.2/VxAdmin-v0.4.2.zip")return TestDownload();
''')
 dest=gen/p.name
 dest.write_text(s,encoding='utf-8-sig');files.append(str(dest))
exec(next(l for l in read(src/'build.py').splitlines() if l.startswith('csc=')))
exe=out/('test.exe' if test else 'Start VxAdmin.exe')
args=['/resource:'+str(src/'gen'/f)+','+key for f,key in [('translations.json','translations'),('stock.json','stock')]]
args+=['/target:exe','/main:BM.Test'] if test else ['/target:winexe','/main:BM','/win32icon:'+str(src/'vx.ico')]
(gen/'version.cs').write_text('[assembly:System.Reflection.AssemblyVersion("0.1.0.0")]')
subprocess.run(csc+args+['/out:'+str(exe),str(gen/'version.cs')]+files,check=True)
if test:
 shutil.copyfile(src/'browser.cjs',out/'browser.cjs')
 shutil.copyfile(src/'pages.cjs',out/'pages.cjs')
else:
 zpath=Path('dist/VxAdmin-Windows-Installer-v0.1.0.zip')
 with zipfile.ZipFile(zpath,'w',zipfile.ZIP_DEFLATED) as z:
  for f in [exe,out/'READ ME.txt',src.parent/'LICENSE.md']:z.write(f,'VxAdmin/'+f.name)
 print(zpath,hashlib.sha256(zpath.read_bytes()).hexdigest())
