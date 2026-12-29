from pathlib import Path
import zipfile,subprocess,hashlib,shutil
src=Path('windows/gen')
d=Path('batpreview')
out=d/'VxAdmin'
folder=out/'VxAdmin Files/Launcher'
folder.mkdir(parents=True,exist_ok=True)
files=[str(d/'Bat.cs')]
for p in src.glob('*.cs'):
 if p.stem in ['Test','Trial']:continue
 t=p.read_text(encoding='utf-8-sig')
 if p.stem=='Shared':assert 'MockMetadata' not in t
 if p.stem=='Updater':
  t=t[:t.index(' static Process LaunchCopy')]+t[t.index(' partial class PreviewWindow'):]
 if p.stem=='Desktop':
  t=t[:t.index(' [STAThread] public static void Main')]+t[t.index(' partial class PreviewWindow'):]
  t=t.replace('Icon.ExtractAssociatedIcon(Application.ExecutablePath)','new Icon(typeof(BM).Assembly.GetManifestResourceStream("icon"))')
 if p.stem=='Storage':
  t=t.replace('!File.Exists(P(dir,"Start VxAdmin.bat"))','File.Exists(P(dir,"Start VxAdmin.bat"))&&!File.Exists(P(dir,"VxAdmin Files","Start.ps1"))').replace('Application.ExecutablePath','LauncherPath')
 if p.stem=='Upgrade':
  t=t.replace('System.Windows.Forms.Application.ExecutablePath','LauncherPath').replace('Use this EXE','Use this launcher')
 if p.stem=='Welcome':
  t=t.replace('Application.ExecutablePath','LauncherPath').replace('Start VxAdmin.lnk','Start VxAdmin BAT.lnk').replace('link.IconLocation=target+",0";','link.IconLocation=typeof(BM).Assembly.Location+",0";')
 if p.stem!='Upgrade':t=t.replace('Start VxAdmin.exe','Start VxAdmin.bat')
 f=d/p.name
 f.write_text(t,encoding='utf-8-sig')
 files.append(str(f))
base=Path('../desktop')
exec(next(l for l in (base/'build.py').read_text(encoding='utf-8').splitlines() if l.startswith('csc=')))
args=['/resource:'+str(base/'gen'/f)+','+key for f,key in [('translations.json','translations'),('stock.json','stock')]]
dll=folder/'VxAdmin.Windows.dll'
subprocess.run(csc+args+['/target:library','/win32icon:../desktop/vx.ico','/resource:../desktop/vx.ico,icon','/out:'+str(dll)]+files,check=True)
bat=out/'Start VxAdmin.bat'
bat.write_bytes((d/bat.name).read_text().replace('\n','\r\n').encode())
shutil.copyfile(d/'Start.ps1',folder/'Start.ps1')
shutil.copyfile('../LICENSE.md',out/'LICENSE.md')
shutil.copyfile(d/'READ ME.txt',out/'READ ME.txt')
dest=Path('dist')/'VxAdmin-Windows-BAT-v0.1.0.zip'
with zipfile.ZipFile(dest,'x',zipfile.ZIP_DEFLATED) as z:
 for f in [bat,folder/'Start.ps1',dll,out/'LICENSE.md',out/'READ ME.txt']:z.write(f,f.relative_to(d))
print(dest,hashlib.sha256(dest.read_bytes()).hexdigest())
