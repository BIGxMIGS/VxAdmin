"""Verified distribution files. Never extract archive paths over a running installation."""
import hashlib,io,json,os,re,shutil,sys,tempfile,uuid,zipfile
from pathlib import Path
from urllib.request import Request,urlopen
import setup as s
from setup import HERE,PRIVATE,CONFIG
UI=['fxmanifest.lua','client.lua','server.lua','config.lua','ui/index.html','ui/style.css','ui/app.js']
APP=['permissions.cfg','VxAdmin.dll','adapter.js','manager/app.js','manager/index.html','manager/style.css']+['resource/VxAdmin/'+n for n in UI]
REPO='BIGxMIGS/VxAdmin'
def read(p,default=None):
    if not p.exists() and default is not None:return default
    return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,obj):
    p.parent.mkdir(parents=True,exist_ok=True)
    temp=p.with_name('.'+uuid.uuid4().hex)
    with temp.open('x') as f:
        json.dump(obj,f)
        f.flush();os.fsync(f.fileno())
    temp.replace(p)
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def version(tag):
    m=re.fullmatch(r'v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-beta\.(\d{1,6}))?',tag)
    if not m:raise ValueError('Unknown version')
    return tuple(map(int,m.groups('9999999')))
def nodefile(key):
    if not re.fullmatch('[a-f0-9]{32}',key):raise ValueError('Invalid server')
    if read(CONFIG)['id']==key:return CONFIG
    return PRIVATE/'nodes'/key/'private/server.json'
def safe(root,name):
    p=root/name
    if p.resolve()!=p or not p.is_relative_to(root) or '..' in Path(name).parts:raise ValueError('Linked or invalid update path')
    return p
def relevant(n):
    return n in ('vimp-server','server.cfg.example','LICENSE','README-SERVER.txt','start.sh') or n.startswith(('cs/','licenses/','server/resources/')) and not re.search(r'(?i)(?:/VxAdmin/|/config(?:[./_-]|$)|\.cfg$|\.sqlite|\.db$|\.env$)',n)
def baseline(root,folder):
    write(folder/'stock.json',{p.relative_to(root).as_posix():digest(p) for p in root.rglob('*') if p.is_file() and relevant(p.relative_to(root).as_posix())})
def replace(src,dest):
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=dest.parent,delete=False) as f:
        with src.open('rb') as data:shutil.copyfileobj(data,f)
        f.flush();os.fsync(f.fileno())
    os.chmod(f.name,src.stat().st_mode&0o700)
    os.replace(f.name,dest)
def commit(changes,backup,verify=False):
    todo={}
    for src,dest,expected in changes:
        old=digest(dest) if dest.exists() else None
        if old==digest(src):continue
        if old!=expected:raise ValueError('Local changes protected: '+str(dest))
        todo[dest]=(src,old)
    if verify:return
    backup.mkdir(parents=True)
    entries=[]
    for i,(dest,(src,old)) in enumerate(todo.items()):
        save=backup/str(i)
        if old is not None:shutil.copy2(dest,save)
        entries.append([str(dest),old,digest(src)])
    write(backup/'files.json',entries)
    done=[]
    try:
        for i,(dest,(src,old)) in enumerate(todo.items()):
            if (digest(dest) if dest.exists() else None)!=old:raise ValueError('File changed during update')
            replace(src,dest);done.append((dest,backup/str(i)))
    except Exception:
        for dest,save in reversed(done):
            if save.exists():replace(save,dest)
            else:dest.unlink()
        raise
def game_release(channel):
    if channel not in ['stable','beta']:raise ValueError('Choose a release channel')
    obj=json.loads(s.get('/v1/latest/'+channel,2000000))
    tag=obj['tag_name']
    version(tag)
    if obj.get('draft') or channel=='stable' and ('-' in tag or obj.get('prerelease')):raise ValueError('Unexpected game release')
    return tag.lstrip('v')
def stage_game(file,latest,current):
    cfg=read(file);priv=file.parent
    if version(latest)<=version(current):raise ValueError('No newer version')
    folder=priv/('game-'+uuid.uuid4().hex);folder.mkdir()
    actual=s.download(cfg['channel'],os.environ['VX_ARCH'],folder)
    if actual!=latest:raise ValueError('Release changed. Check again.')
    baseline(folder,folder)
    manifest=read(folder/'stock.json')
    write(priv/'pending-game.json',dict(folder=folder.name,channel=cfg['channel'],version=actual,current=current,files=manifest))
def attached_stock(file,current):
    version(current)
    tag='v'+current.lstrip('v')
    name=f"VI-MP-server-{tag}-linux-{os.environ['VX_ARCH']}.tar.gz"
    origin='/download/'+tag+'/'
    checks=s.get(origin+'SHA256SUMS.txt',2000000).decode()
    match=re.search(r'(?m)^([a-fA-F0-9]{64})\s+\*?'+re.escape(name)+r'\s*$',checks)
    if not match:raise ValueError('No official checksums for installed server')
    data=s.get(origin+name,140000000)
    if hashlib.sha256(data).hexdigest()!=match[1].lower():raise ValueError('Installed build reference mismatch')
    with tempfile.TemporaryDirectory(dir=file.parent) as tmp:
        s.extract(data,Path(tmp),name,tag)
        baseline(Path(tmp),file.parent)
def apply_game(key,verify=False):
    file=nodefile(key);priv=file.parent;cfg=read(file);root=Path(cfg['root'])
    pending=priv/'pending-game.json';job=read(pending)
    if cfg['channel']!=job['channel'] or version(job['version'])<=version(cfg['version'] or job['current']):raise ValueError('Stale update')
    stage=safe(priv,job['folder'])
    stock=read(priv/'stock.json',{})
    changes=[]
    for n,h in job['files'].items():
        src=safe(stage,n);dest=safe(root,n)
        if not relevant(n) or digest(src)!=h:raise ValueError('Invalid staged file')
        changes.append((src,dest,stock.get(n)))
    if not any(n=='vimp-server' for n in job['files']):raise ValueError('Missing executable')
    if verify:return commit(changes,None,True)
    cfg['version']=job['version']
    write(stage/'server.json',cfg)
    changes.extend([(stage/'server.json',file,digest(file)),(stage/'stock.json',priv/'stock.json',digest(priv/'stock.json') if stock else None)])
    commit(changes,priv/'backups'/uuid.uuid4().hex)
    pending.unlink();shutil.rmtree(stage)
def fetch(url,limit):
    with urlopen(Request(url,headers={'User-Agent':'VxAdmin-Linux'}),timeout=35) as r:
        if not r.url.startswith('https://'):raise ValueError('Unexpected transport')
        data=r.read(limit+1)
        if len(data)>limit:raise ValueError('Download too large')
        return data
def release():
    r=json.loads(fetch('https://api.github.com/repos/'+REPO+'/releases/latest',2000000))
    tag=r['tag_name'];version(tag)
    if not tag.startswith('v') or '-' in tag or r.get('draft') or r.get('prerelease'):raise ValueError('Expected stable release')
    name='VxAdmin-'+tag+'.zip'
    asset=next((a for a in r['assets'] if a['name']==name),None)
    if not asset:return tag[1:],None
    if asset['browser_download_url']!='https://github.com/'+REPO+'/releases/download/'+tag+'/'+name or not re.fullmatch('sha256:[a-f0-9]{64}',asset.get('digest') or ''):raise ValueError('Cannot verify panel release')
    return tag[1:],asset
def panel_stock():
    return {n:digest(safe(HERE,n)) for n in APP}
def stage_panel(latest,asset):
    if not asset:raise ValueError('No shared package in the latest GitHub release.')
    data=fetch(asset['browser_download_url'],12000000)
    unpack_panel(data,latest,asset)
def unpack_panel(data,latest,asset):
    version(latest)
    if len(data)!=asset['size'] or 'sha256:'+hashlib.sha256(data).hexdigest()!=asset['digest']:raise ValueError('Panel checksum mismatch')
    folder=PRIVATE/('panel-'+uuid.uuid4().hex);folder.mkdir()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if sorted(z.namelist())!=sorted(APP+['manifest.json','LICENSE.md']) or sum(i.file_size for i in z.infolist())>30000000:raise ValueError('Unexpected panel package')
        m=json.loads(z.read('manifest.json'))
        if m['format']!=1 or m['version']!=latest or m['runtime']!=1:raise ValueError('Newer launcher required')
        for n in APP:
            p=folder/n;p.parent.mkdir(parents=True,exist_ok=True)
            p.write_bytes(z.read(n))
            if digest(p)!=m['files'][n]:raise ValueError('Invalid package contents')
    if "version '"+latest+"'" not in (folder/'resource/VxAdmin/fxmanifest.lua').read_text():raise ValueError('Version mismatch')
    write(PRIVATE/'pending-panel.json',dict(folder=folder.name,version=latest,files=m['files']))
def apply_panel(nodes,verify=False):
    pending=PRIVATE/'pending-panel.json';job=read(pending);folder=safe(PRIVATE,job['folder'])
    current=read(PRIVATE/'panel.json')
    if version(job['version'])<=version(current['version']):raise ValueError('Stale panel update')
    changes=[]
    for n in APP:
        src=safe(folder,n)
        if digest(src)!=job['files'][n]:raise ValueError('Staged panel changed')
        changes.append((src,safe(HERE,n),current['files'][n]))
        if n.startswith('resource/') and not n.endswith('/config.lua'):
            for cfg in nodes:
                root=Path(cfg['root'])/'server/resources'
                target=safe(root,n.removeprefix('resource/'))
                if (root/'VxAdmin/bridge.json').is_file():changes.append((src,target,current['files'][n]))
    write(folder/'panel.json',dict(version=job['version'],files=job['files']))
    changes.append((folder/'panel.json',PRIVATE/'panel.json',digest(PRIVATE/'panel.json')))
    commit(changes,PRIVATE/'backups'/uuid.uuid4().hex,verify)
    if verify:return
    pending.unlink();shutil.rmtree(folder)
def bootstrap():
    panel=PRIVATE/'panel.json'
    if panel.exists():return
    if (HERE/'resource/VxAdmin/fxmanifest.lua').exists():
        raise ValueError('Use a fresh folder for this preview. Keep your original installation.')
    write(panel,dict(version='0.0.0',files={n:None for n in APP}))
    try:
        latest,asset=release()
        stage_panel(latest,asset)
        apply_panel([])
    except Exception:
        panel.unlink(missing_ok=True)
        raise
if __name__=='__main__':
    try:apply_game(sys.argv[1])
    except Exception as exc:
        write(nodefile(sys.argv[1]).parent/'fault.json',dict(error=str(exc)))
        sys.exit(1)
