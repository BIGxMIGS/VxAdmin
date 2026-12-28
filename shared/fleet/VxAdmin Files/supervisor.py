import fcntl,os,re,signal,socket,subprocess,sys,threading,time,uuid
from pathlib import Path
import setup as s
import firewall
import updates as u
from setup import PRIVATE,CONFIG,BASE,HERE
from updates import read,write,version,nodefile
PANEL=PRIVATE/'panel.json'
PENDING=PRIVATE/'pending-panel.json'
REQUEST=PRIVATE/'request.json'
class Manager:
    def __init__(self):
        self.stop=threading.Event()
        self.workers={}
        self.primary=read(CONFIG)['id']
        self.files={self.primary:CONFIG}
        for file in (PRIVATE/'nodes').glob('*/private/server.json'):
            key=read(file)['id']
            if file!=nodefile(key) or key in self.files:raise ValueError('Duplicate server identity')
            self.files[key]=file
        self.message='';self.progress='';self.checks={};self.next=time.monotonic()+30
        if not PANEL.exists():raise ValueError('Missing panel metadata')
        self.policy=read(PRIVATE/'policies.json',{})
        self.restart=False
        self.network={}
    def ports(self,cfg,remove=False):
        self.progress='Checking game access. If Linux asks for a password, enter it in the launcher.'
        try:
            result=firewall.manage(cfg,remove)
        except (OSError,ValueError,firewall.Problem,subprocess.SubprocessError) as e:
            result='Firewall needs attention. '+str(e)
            if remove:raise ValueError(result+' Server kept so you can retry.')
        finally:self.progress=''
        self.network[cfg['id']]=result
        print(cfg['name'],result,flush=True)
        return result
    def configs(self):
        return [read(f) for f in self.files.values()]
    def launch(self,key,paused=False):
        file=self.files[key];priv=file.parent
        for name in ['control.json','heartbeat.json']:
            (priv/name).unlink(missing_ok=True)
        cmd=['mono','VxAdmin.dll']+([] if key==self.primary else [key])
        self.workers[key]=subprocess.Popen(cmd,stdin=subprocess.PIPE,env=dict(os.environ,VX_STOPPED=str(int(paused))),start_new_session=True)
    def halt(self,keys):
        for key in keys:
            p=self.workers[key]
            if p.poll() is None:
                try:p.stdin.write(b'/exit\n');p.stdin.flush()
                except BrokenPipeError:pass
        for key in keys:self.workers[key].wait(timeout=65)
    def status(self,key):
        if key not in self.workers or self.workers[key].poll()!=None:return {'failed':True}
        return read(self.files[key].parent/'heartbeat.json',{})
    def overview(self):
        nodes=[]
        for k,f in list(self.files.items()):
            cfg=read(f);priv=f.parent
            row=dict(id=k,firewallNote=self.network.get(k,''),public=cfg.get('public',False),name=cfg['name'],panelPort=cfg['panelPort'],bridgePort=cfg['bridgePort'],
                ports=cfg.get('gamePorts',[]),channel=cfg['channel'],folder=cfg['root'],mode=self.policy.get(k,'off'),
                pending=read(priv/'pending-game.json',{}).get('version'),**self.checks.get(k,{}))
            row.update(self.status(k))
            if row.get('version') and row.get('latest'):row['newer']=version(row['latest'])>version(row['version'])
            if (priv/'fault.json').exists():row['error']=read(priv/'fault.json')['error']
            nodes.append(row)
        return dict(multi=read(CONFIG).get('multi',False),nodes=nodes,message=self.progress or self.message,
            panel=dict(version=read(PANEL)['version'],pending=read(PENDING,{}).get('version'),
                       mode=self.policy.get('panel','off'),**self.checks.get('panel',{})))
    def add(self,a):
        if not read(CONFIG).get('multi') or len(self.files)>=32:raise ValueError('Enable Server Manager first or check the server limit')
        name=a['name'].strip();n=a['port'];channel=a['channel']
        if not re.fullmatch(r'[\w .:()-]{1,60}',name) or channel not in ('stable','beta') or n!=0 and not 1024<=n<=65535:raise ValueError('Check name, channel and port')
        reserved=set()
        for cfg in self.configs():
            if cfg['name'].casefold()==name.casefold():raise ValueError('Name already in use')
            reserved.update([cfg['panelPort'],cfg['bridgePort']])
            text=(Path(cfg['root'])/'server/server.cfg').read_text()
            reserved.update(int(x) for x in re.findall(r'(?im)^\s*endpoint_add_\w+.*?:(\d+)',text))
        if not n:n=firewall.choose(7788,reserved,True)
        if n in reserved:raise ValueError('Port already assigned')
        for kind in [socket.SOCK_DGRAM,socket.SOCK_STREAM]:
            with socket.socket(socket.AF_INET,kind) as sock:sock.bind(('0.0.0.0',n))
        reserved.add(n)
        ports=[]
        for v in range(40125,65536):
            if v in reserved:continue
            try:
                with socket.socket() as sock:sock.bind(('127.0.0.1',v))
            except OSError:continue
            ports.append(v)
            if len(ports)==2:break
        panel,bridge=ports
        k=uuid.uuid4().hex;file=nodefile(k);root=BASE/'servers'/k
        root.parent.mkdir(exist_ok=True)
        with s.tempfile.TemporaryDirectory(dir=root.parent) as tmp:
            stage=Path(tmp)/'game';stage.mkdir()
            tag=s.download(channel,os.environ['VX_ARCH'],stage)
            u.baseline(stage,file.parent)
            s.configure(stage,name,n,a['public'])
            stage.rename(root)
        write(file,dict(id=k,public=a['public'],name=name,root=str(root),gamePorts=[n],version=tag,channel=channel,attached=False,
                        language=read(CONFIG)['language'],panelPort=panel,bridgePort=bridge))
        self.files[k]=file;self.ports(read(file));self.launch(k)
        return 'Server created. '+self.network[k]
    def control(self,k,action):
        file=self.files[k].parent/'control.json'
        if self.workers[k].poll()!=None:
            if action=='start':self.launch(k);return
            raise ValueError('Panel offline. Start it first.')
        if file.exists():raise ValueError('Wait for the previous action')
        write(file,dict(action=action))
    def check(self,k,manual=False):
        if k=='panel':
            current=read(PANEL)['version']
            latest,asset=u.release()
            if version(latest)>version(current) and not asset:raise ValueError('Waiting for the shared VxAdmin ZIP')
            pending=PENDING
        else:
            cfg=read(self.files[k]);current=self.status(k).get('version') or cfg['version']
            if not current:raise ValueError('Start VI:MP to detect its version')
            latest=u.game_release(cfg['channel']);pending=self.files[k].parent/'pending-game.json'
        newer=version(latest)>version(current)
        self.checks[k]=dict(latest=latest,newer=newer,checked=int(time.time()))
        mode='now' if manual else self.policy.get(k,'off')
        if not newer or mode=='off':return
        if read(pending,{}).get('version')!=latest:
            if k=='panel':u.stage_panel(latest,asset)
            else:
                if cfg.get('attached') and not (self.files[k].parent/'stock.json').exists():u.attached_stock(self.files[k],current)
                u.stage_game(self.files[k],latest,current)
        if k!='panel':u.apply_game(k,verify=True)
        if mode=='now':
            if k=='panel':self.restart=True
            elif self.status(k).get('running'):self.control(k,'restart')
            elif self.status(k).get('running') is False and not self.status(k).get('busy'):self.control(k,'install')
    def request(self,a):
        k=a.get('id');action=a['action']
        if action=='enable':
            cfg=read(CONFIG);cfg['multi']=True;write(CONFIG,cfg)
            return 'Server Manager enabled'
        if action=='add':return self.add(a)
        if k not in self.files and k!='panel':raise ValueError('Unknown server')
        if k!='panel':
            f=self.files[k];cfg=read(f)
            (f.parent/'fault.json').unlink(missing_ok=True)
            if action in ('start','stop','restart'):
                self.control(k,action);return 'Power request sent'
            if action=='firewall':return self.ports(cfg)
            if action=='remove':
                status=self.status(k)
                if k==self.primary or status.get('running')!=False or status.get('retry'):raise ValueError('Stop a secondary server before removing it')
                if status.get('busy'):raise ValueError('Maintenance in progress. Try again when it finishes.')
                self.ports(cfg,True)
                self.halt([k])
                path=f.parent.parent
                archive=PRIVATE/'archived';archive.mkdir(exist_ok=True)
                del self.files[k];del self.workers[k]
                try:path.rename(archive/k)
                except OSError:
                    self.files[k]=f;self.ports(cfg);self.launch(k,True);raise
                return 'Removed from manager. Server files and credentials retained.'
        if action=='policy':
            mode=a['mode']
            if mode not in ('off','now','restart'):raise ValueError('Invalid timing')
            if k!='panel' and a['channel']!=cfg['channel']:
                if a['channel'] not in ('stable','beta'):raise ValueError('Invalid channel')
                cfg['channel']=a['channel'];write(f,cfg)
                self.control(k,'policy');self.checks.pop(k,None)
                (f.parent/'pending-game.json').unlink(missing_ok=True)
            self.policy[k]=mode;write(PRIVATE/'policies.json',self.policy)
            if mode=='off':(PENDING if k=='panel' else f.parent/'pending-game.json').unlink(missing_ok=True)
            self.next=min(self.next,time.monotonic()+10)
            return 'Update preferences saved'
        if action in ('check','apply'):
            try:self.check(k,action=='apply')
            except Exception as ex:
                self.checks[k]=dict(error=str(ex));raise
            return 'Update checked'
        raise ValueError('Unknown action')
    def loop(self):
        while not self.stop.wait(.35):
            try:
                if REQUEST.exists():
                    self.progress='Working…'
                    try:self.message=self.request(read(REQUEST))
                    finally:REQUEST.unlink(missing_ok=True)
                elif time.monotonic()>=self.next:
                    self.next=time.monotonic()+21600
                    for k in [*self.files,'panel']:
                        if self.stop.is_set():break
                        try:self.check(k)
                        except Exception as e:self.checks[k]=dict(error=str(e))
                if self.restart and not self.stop.is_set():
                    self.restart=False
                    states={k:self.status(k) for k in self.files}
                    if any('running' not in v or v.get('busy') for v in states.values()):raise ValueError('Update staged. Restart launcher when maintenance completes.')
                    self.progress='Restarting VxAdmin…'
                    u.apply_panel(self.configs(),verify=True)
                    self.halt(list(self.files))
                    try:u.apply_panel(self.configs());self.checks.pop('panel',None)
                    finally:
                        # Restore running games before starting idle panels on smaller hosts.
                        for k,v in sorted(states.items(),key=lambda pair:not pair[1]['running']):
                            self.launch(k,not v['running'])
                            if v['running']:
                                deadline=time.monotonic()+45
                                while time.monotonic()<deadline and not self.stop.wait(.25):
                                    if self.status(k):break
            except Exception as exc:self.message=str(exc)
            finally:self.progress=''
    def run(self):
        if PENDING.exists():
            try:u.apply_panel(self.configs())
            except Exception as e:self.message=str(e);print('Update deferred:',e)
        REQUEST.unlink(missing_ok=True)
        signal.signal(signal.SIGTERM,lambda *_:self.stop.set())
        signal.signal(signal.SIGHUP,lambda *_:self.stop.set())
        signal.signal(signal.SIGINT,lambda *_:self.stop.set())
        def listen():
            while not self.stop.wait(.1):
                with firewall.terminal:
                    if not firewall.select.select([sys.stdin],[],[],.15)[0]:continue
                    line=sys.stdin.readline()
                    if not line:return
                if line.strip()=='/exit':self.stop.set();break
        thread=threading.Thread(target=self.loop)
        try:
            for cfg in self.configs():self.ports(cfg)
            write(PRIVATE/'overview.json',self.overview())
            for key in self.files:self.launch(key)
            threading.Thread(target=listen,daemon=True).start()
            thread.start();previous=None
            while not self.stop.wait(.5):
                try:overview=self.overview()
                except (KeyError,FileNotFoundError):continue
                if overview!=previous:write(PRIVATE/'overview.json',overview);previous=overview
        finally:
            self.stop.set()
            if thread.is_alive():thread.join()
            self.halt(list(self.workers))
if __name__=='__main__':
    os.umask(0o077)
    if os.getuid()==0:sys.exit('Use a regular Linux account')
    PRIVATE.mkdir(exist_ok=True)
    with (PRIVATE/'manager.lock').open('a') as lock:
        try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:sys.exit('VxAdmin is already running')
        try:
            u.bootstrap()
            s.main()
            Manager().run()
        except (ValueError,KeyError,OSError,EOFError) as exc:sys.exit('VxAdmin: '+str(exc))
