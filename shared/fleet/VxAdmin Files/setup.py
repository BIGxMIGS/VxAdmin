"""First-run setup for native VI:MP servers. Reuse the launcher to start again."""
import hashlib, json, os, re, secrets, shutil, socket, subprocess, sys, tarfile, tempfile
from pathlib import Path
from urllib.request import build_opener, HTTPRedirectHandler, Request
HERE=Path(__file__).resolve().parent
BASE=HERE.parent
PRIVATE=HERE/'private'
CONFIG=PRIVATE/'server.json'
ORIGIN='https://updates.vimp.app'
class Direct(HTTPRedirectHandler):
    def redirect_request(self,*args): raise ValueError('Unexpected redirect from the update service.')
def get(path,limit):
    with build_opener(Direct).open(Request(ORIGIN+path,headers={'User-Agent':'VxAdmin-Debian/0.1'}),timeout=45) as response:
        data=response.read(limit+1)
        if len(data)>limit: raise ValueError('Download too large')
        return data
def download(channel,arch,folder):
    release=json.loads(get('/v1/latest/'+channel,2000000))
    tag=release['tag_name']
    if not re.fullmatch(r'v\d+\.\d+\.\d+(-beta\.\d+)?',tag) or release.get('draft') or (channel=='stable' and ('-' in tag or release.get('prerelease'))):
        raise ValueError('Unexpected release version')
    name=f'VI-MP-server-{tag}-linux-{arch}.tar.gz'
    path=f'/download/{tag}/{name}'
    asset=next((x for x in release['assets'] if x['name']==name),None)
    if not asset or asset['browser_download_url']!=ORIGIN+path: raise ValueError('No official Linux server file for this version')
    print('Downloading VI:MP',tag,arch)
    data=get(path,140000000)
    if len(data)!=asset['size'] or 'sha256:'+hashlib.sha256(data).hexdigest()!=asset['digest'].lower(): raise ValueError('Server checksum mismatch')
    return extract(data,folder,name,tag)
def extract(data,folder,name,tag):
    import io
    with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz') as archive:
        total=0
        for index,entry in enumerate(archive):
            root,_,rel=entry.name.partition('/')
            total+=entry.size
            if index>5000 or total>400000000 or root!=name[:-7] or '..' in rel.split('/') or rel.startswith('/') or not(entry.isfile() or entry.isdir()):
                raise ValueError('Invalid server package')
            dest=folder/rel
            if entry.isdir(): dest.mkdir(parents=True,exist_ok=True)
            else:
                dest.parent.mkdir(parents=True,exist_ok=True)
                with dest.open('xb') as f: shutil.copyfileobj(archive.extractfile(entry),f)
                if entry.mode&0o111: dest.chmod(0o700)
    if not (folder/'server/server.cfg').is_file() or not os.access(folder/'vimp-server',os.X_OK): raise ValueError('Incomplete package')
    return tag[1:]
def ask(prompt,default,pattern):
    while True:
        value=input(prompt+' ['+default+'] ').strip() or default
        if re.fullmatch(pattern,value):return value
        print('Please check your answer.')
from firewall import choose
def shortcuts():
    if not (os.environ.get('DISPLAY') or os.environ.get('WAYLAND_DISPLAY')):return
    app=BASE/'Start VxAdmin.sh'
    if any(c in str(app) for c in '\n\r%$"\\' + chr(96)):return
    targets=[Path.home()/'.local/share/applications']
    desktop=Path.home()/'Desktop'
    if shutil.which('xdg-user-dir'):
        name=subprocess.run(['xdg-user-dir','DESKTOP'],capture_output=True,text=True).stdout.strip()
        if name:desktop=Path(name)
    if desktop.is_dir() and desktop!=Path.home():targets.append(desktop)
    for directory in targets:
        directory.mkdir(parents=True,exist_ok=True)
        file=directory/('VxAdmin-'+str(json.loads(CONFIG.read_text())['panelPort'])+'.desktop')
        if not file.exists():
            with file.open('x') as f:f.write(f'[Desktop Entry]\nType=Application\nName=Start VxAdmin\nExec=/bin/sh "{app}"\nTerminal=true\nIcon=utilities-terminal\n')
            file.chmod(0o700)
def configure(stage,name,n,public):
    cfg=stage/'server/server.cfg'
    host='0.0.0.0' if public else '127.0.0.1'
    text=cfg.read_text()
    for proto in ['udp','tcp']:
        text,count=re.subn(r'(?m)^endpoint_add_'+proto+r'\s+.*$',f'endpoint_add_{proto} "{host}:{n}"',text)
        if count!=1:raise ValueError('Unexpected endpoint defaults')
    text=re.sub(r'(?m)^set sv_hostname .*$',f'set sv_hostname "{name}"',text)
    cfg.write_text(text+'\nset sv_master '+('1' if public else '0')+'\n')
def setup():
    print('VxAdmin   /   Debian   /   First setup\nChoose the panel language')
    langs=['en','es','de','ru','fr','pt','it','pl','nl']
    print('1 English  2 Español  3 Deutsch  4 Русский  5 Français\n6 Português  7 Italiano  8 Polski  9 Nederlands')
    lang=langs[int(ask('Language','1','[1-9]'))-1]
    choice=ask('1 Single server   2 Multiple servers   3 Connect a stopped server','1','[123]')
    attach=choice=='3'
    multi=choice=='2' or (attach and ask('Enable Server Manager?','n','[ynYN]').lower()=='y')
    if multi:print('Set up your first server. Add the others from Server Manager.')
    channel='stable';version='';public=False
    if attach:
        root=Path(input('Folder containing vimp-server: ').strip()).expanduser().resolve(strict=True)
        cfg=root/'server/server.cfg'
        if not (root/'vimp-server').is_file() or not os.access(root/'vimp-server',os.X_OK) or not cfg.is_file() or cfg.is_symlink():raise ValueError('Check vimp-server and server/server.cfg')
        if any(p.is_symlink() or p.exists() for p in [root/'server/resources/VxAdmin',root/'server/resources/VxConsole']):raise ValueError('Already paired. Use the original VxAdmin folder.')
        text=cfg.read_text()
        if re.search(r'(?im)^\s*(ensure|start|stop|restart)\s+["\x27]?(VxAdmin|bm_console)\b',text):raise ValueError('VxAdmin is already configured.')
        print('Existing settings and ports stay in place. VxAdmin backs up server.cfg and appends its resource permissions.')
        if ask('Server stopped and backed up? Continue?','n','[ynYN]').lower()!='y':raise ValueError('Cancelled.')
        name=root.name
        gameports={int(s) for s in re.findall(r'(?im)^\s*endpoint_add_\w+.*?:(\d+)',text)} or {7788}
    else:
        name=ask('Server name','My VI:MP server',r'[\w .:()-]{1,60}')
        channel='beta' if ask('VI:MP   1 Stable   2 Beta','1','[12]')=='2' else 'stable'
        public=ask('Who can join?   1 Only me   2 Public (list the game and open its game port)','1','[12]')=='2'
        n=choose(7788,game=True);gameports={n}
        print('Game port:',n)
        root=BASE/'servers'/'main'
        if root.exists() or root.is_symlink():raise ValueError('The server folder already exists. Choose existing server instead.')
    panel=choose(40125,gameports)
    bridge=choose(40126,gameports|{panel})
    if not attach:
        root.parent.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=root.parent) as temp:
            stage=Path(temp)/'game';stage.mkdir()
            version=download(channel,os.environ['VX_ARCH'],stage)
            from updates import baseline
            baseline(stage,PRIVATE)
            configure(stage,name,n,public)
            stage.rename(root)
    with CONFIG.open('x') as f:
        json.dump(dict(root=str(root),multi=multi,public=public,gamePorts=sorted(gameports),attached=attach,name=name,id=secrets.token_hex(16),panelPort=panel,bridgePort=bridge,channel=channel,version=version,language=lang),f)
    if public:
        print('Check provider or router rules for your game port. The web panel stays private.')
def main():
    os.umask(0o077)
    if os.getuid()==0:raise ValueError('Use an ordinary Linux user')
    PRIVATE.mkdir(exist_ok=True,mode=0o700)
    if not CONFIG.exists():setup()
    try:shortcuts()
    except OSError:print('Desktop shortcut unavailable. Use Start VxAdmin.sh.')
    panel=json.loads(CONFIG.read_text())['panelPort']
    print(f'Open http://127.0.0.1:{panel}/ on the host. On a VPS use SSH local forwarding.')
if __name__=='__main__':
    try:main()
    except (ValueError,KeyError,OSError,EOFError,tarfile.TarError) as e:sys.exit('Setup stopped: '+str(e))
