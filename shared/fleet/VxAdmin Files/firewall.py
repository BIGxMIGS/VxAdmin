"""Manage only marked game openings. No changes to global policy or admin ports."""
import json,os,re,select,socket,subprocess,threading
from pathlib import Path

terminal=threading.Lock()
UFW='/usr/sbin/ufw'
NFT='/usr/sbin/nft'
SUDO='/usr/bin/sudo'
class Problem(Exception):pass

def free(n,game):
    try:
        for kind in ([socket.SOCK_STREAM,socket.SOCK_DGRAM] if game else [socket.SOCK_STREAM]):
            with socket.socket(socket.AF_INET,kind) as sock:
                sock.bind(('0.0.0.0' if game else '127.0.0.1',n))
        return True
    except OSError:return False

def choose(start,reserved=(),game=False):
    for n in range(start,65536):
        if n not in reserved and free(n,game):return n
    raise ValueError('No available port. Stop an unused server and try again.')

def run(*cmd):
    if cmd[0] not in (UFW,NFT):raise Problem('Unsupported firewall')
    result=subprocess.run([SUDO,'--',*cmd],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,
                          text=True,timeout=100,env={'PATH':'/usr/sbin:/usr/bin:/sbin:/bin','LC_ALL':'C'})
    if result.returncode:raise Problem('Permission or firewall check failed. Retry in the launcher.')
    return result.stdout

def ufw(n,label,remove):
    def rules():
        output=run(UFW,'status','numbered')
        if output.startswith('Status: inactive'):return None
        if not output.startswith('Status: active'):raise Problem('Unrecognised UFW status')
        return output.splitlines()
    rows=rules()
    if rows is None:return False
    def tagged(row):
        return re.match(r'^\[\s*(\d+)\]\s+'+str(n)+r'/(?:tcp|udp)(?: \(v6\))?\s+ALLOW IN\s+Anywhere(?: \(v6\))?\s+# '+label+r'\s*$',row)
    if remove:
        for _ in range(5):
            ids=[m[1] for line in rows if (m:=tagged(line))]
            if not ids:return True
            run(UFW,'--force','delete',ids[-1])
            rows=rules()
        raise Problem('Check remaining UFW rules')
    for proto in ['tcp','udp']:
        match=r'^\[\s*\d+\]\s+'+str(n)+r'(?:/'+proto+r')?\s+'
        present=[line for line in rows if re.match(match,line)]
        if present:
            if not re.search(r'\sALLOW IN\s+Anywhere\s*(?:#.*)?$',present[0]):
                raise Problem('Existing UFW restriction kept. Review game port '+str(n))
            continue
        run(UFW,'allow',str(n)+'/'+proto,'comment',label)
        rows=rules()
        if not any(tagged(line) and str(n)+'/'+proto+' ' in line and '(v6)' not in line for line in rows):
            raise Problem('Unable to verify UFW rules')
    return True

def nft(n,label,remove):
    def listing():return json.loads(run(NFT,'-j','list','ruleset'))['nftables']
    rows=listing()
    if any(x.get('table',{}).get('name')=='firewalld' for x in rows):
        raise Problem('Custom firewalld rules kept. Review game port '+str(n))
    chains=[x['chain'] for x in rows if x.get('chain',{}).get('hook')=='input' and x['chain']['family'] in ('inet','ip')]
    def owned(items):
        return [x['rule'] for x in items if x.get('rule',{}).get('comment')==label]
    def location(rule):
        parts=[rule['family'],rule['table'],rule.get('chain',rule.get('name'))]
        if parts[0] not in ('inet','ip') or not all(re.fullmatch('[a-zA-Z_][a-zA-Z0-9_]*',x) for x in parts):
            raise Problem('Unrecognised firewall layout')
        return parts
    if remove:
        for r in owned(rows):
            run(NFT,'delete','rule',*location(r),'handle',str(int(r['handle'])))
        if owned(listing()):raise Problem('Check remaining game rules')
        return True
    if not chains:return False
    if len(chains)!=1 or chains[0]['table']!='filter' or chains[0]['name']!='input':
        raise Problem('Custom firewall kept. Review TCP and UDP '+str(n))
    # Never jump ahead of an administrator's deny or reject rule.
    chain=location(chains[0])
    for item in rows:
        rule=item.get('rule',{})
        if [rule.get(k) for k in ('family','table','chain')]!=chain:continue
        if any('drop' in e or 'reject' in e or 'jump' in e or 'goto' in e for e in rule['expr']):
            raise Problem('Existing nftables restrictions kept. Review TCP and UDP '+str(n))
    for proto in ('tcp','udp'):
        def found(items):
            return any(location(r)==chain and {'accept':None} in r['expr'] and
                       any(e.get('match',{}).get('left',{}).get('payload',{}).get('protocol')==proto
                           and e['match']['right']==n for e in r['expr']) for r in owned(items))
        if not found(rows):
            run(NFT,'add','rule',*chain,'meta','nfproto','ipv4',proto,'dport',str(n),'accept','comment','"'+label+'"')
            rows=listing()
            if not found(rows):raise Problem('Unable to verify nftables rules')
    return True

def manage(cfg,remove=False):
    if not cfg.get('public') or cfg.get('attached'):return 'Existing network settings kept' if cfg.get('attached') else 'Local only'
    n,=cfg['gamePorts']
    if type(n)!=int or not 1024<=n<=65535 or n in (cfg['panelPort'],cfg['bridgePort']) or not re.fullmatch('[a-f0-9]{32}',cfg['id']):
        raise Problem('Invalid game port or server ID')
    if not remove:
        text=(Path(cfg['root'])/'server/server.cfg').read_text()
        for proto in ('udp','tcp'):
            entries=re.findall(r'(?mi)^[ \t]*endpoint_add_'+proto+r'[ \t]+["\x27]?([^"\x27\s]+)',text)
            if entries!=['0.0.0.0:'+str(n)]:raise Problem('Game address changed. Check server.cfg before opening ports.')
    label='vxadmin-'+cfg['id']+'-'+str(n)
    with terminal:
        print(('Removing' if remove else 'Checking')+' public game access on TCP and UDP '+str(n)+'. Linux may ask for your password here.',flush=True)
        if Path(UFW).is_file() and ufw(n,label,remove):return 'UFW · TCP and UDP '+str(n)
        if Path(NFT).is_file() and nft(n,label,remove):return 'nftables · TCP and UDP '+str(n)
        return 'No active input filter detected. Check provider or router for TCP and UDP '+str(n)
