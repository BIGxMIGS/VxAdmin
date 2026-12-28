from pathlib import Path
import hashlib,sys,zipfile,json,re
sys.path.insert(0,'fleet/VxAdmin Files')
import updates as u
dest=Path('dist');dest.mkdir(exist_ok=True)
def pack(file,items):
    with zipfile.ZipFile(file,'w') as z:
        for n,b in items.items():
            i=zipfile.ZipInfo(n)
            i.create_system=3;i.external_attr=(0o100755 if n.endswith('.sh') else 0o100644)<<16
            z.writestr(i,b,compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(file) as z:assert z.testzip()==None
    print(file,u.digest(file))
def shared(file,tag,fixture=False):
    files={n:(u.HERE/n).read_bytes() for n in u.APP}
    key='resource/VxAdmin/fxmanifest.lua'
    files[key],count=re.subn(rb"(?m)^version '[0-9.]+'",("version '"+tag+"'").encode(),files[key])
    if count!=1:raise ValueError('Expected one VxAdmin resource version')
    if fixture:
        files['manager/app.js']+=b'\n// manager test\n'
        files['resource/VxAdmin/ui/app.js']+=b'\n// test change\n'
    files['manifest.json']=json.dumps(dict(version=tag,format=1,runtime=1,files={k:hashlib.sha256(v).hexdigest() for k,v in files.items()})).encode()
    files['LICENSE.md']=(u.HERE.parent/'LICENSE.md').read_bytes()
    pack(file,files)
tag=sys.argv[1] if len(sys.argv)==2 else '0.4.3'
if not re.fullmatch(r'\d{1,6}\.\d{1,6}\.\d{1,6}',tag):raise ValueError('Expected a stable version, e.g. 0.4.3')
shared(dest/('VxAdmin-v'+tag+'.zip'),tag)
if tag=='0.4.2':shared(Path('fixture.zip'),'0.4.3',True)
items={'VxAdmin/'+n:(u.HERE.parent/n).read_bytes() for n in ['LICENSE.md','READ ME.txt','Start VxAdmin.sh']+['VxAdmin Files/'+x for x in ['setup.py','supervisor.py','updates.py','firewall.py']]}

pack(dest/'VxAdmin-Debian-Installer-v0.1.0.zip',items)
