from pathlib import Path
import sys,tempfile,zipfile,hashlib,json
sys.path.insert(0,'fleet/VxAdmin Files')
import updates as u
src=Path('../desktop/gen')
with zipfile.ZipFile('dist/VxAdmin-v0.4.2.zip') as z:
    for file,folder in [('assets.zip',''),('web.zip','manager/')]:
        with zipfile.ZipFile(src/file) as old:
            for n in old.namelist():assert z.read(folder+n.lstrip('/'))==old.read(n)
    assert not any(n.lower().endswith(('.exe','.bat','.ps1','.sh','.py')) for n in z.namelist())
    m=json.loads(z.read('manifest.json'))
    assert all(hashlib.sha256(z.read(n)).hexdigest()==m['files'][n] for n in u.APP)
    print('PASS stock panel, manager, resources, hashes and ZIP contents')
with tempfile.TemporaryDirectory() as tmp:
    tmp=Path(tmp).resolve()
    files=[]
    for name in ('a','b','c'):
        dst=tmp/name;dst.write_bytes(b'old')
        src=tmp/(name+'2');src.write_bytes(b'new')
        files.append((src,dst,u.digest(dst)))
    real=u.replace
    def failure(src,dst):
        if src.name=='c2':raise OSError('simulated disk fault')
        real(src,dst)
    u.replace=failure
    try:u.commit(files,tmp/'backup')
    except OSError:pass
    else:raise AssertionError
    assert all(d.read_bytes()==b'old' for _,d,_ in files)
    u.replace=real
    print('PASS rollback after mid-write failure')
    for data in [b'invalid',Path('fixture.zip').read_bytes()]:
        try:u.unpack_panel(data,'0.4.3',dict(size=len(data),digest='sha256:'+'0'*64))
        except ValueError:pass
        else:raise AssertionError
    assert u.version('0.4.0')>u.version('0.4.0-beta.10')>u.version('0.4.0-beta.2')
    print('PASS rejected bad digest and sorted beta versions')
    u.PRIVATE=tmp/'private'
    u.HERE=tmp/'install'
    archive=Path('dist/VxAdmin-v0.4.2.zip').read_bytes()
    url='https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.4.2/VxAdmin-v0.4.2.zip'
    def fake(path,limit):
        if path==url:return archive
        assert path=='https://api.github.com/repos/BIGxMIGS/VxAdmin/releases/latest'
        return json.dumps(dict(tag_name='v0.4.2',assets=[dict(name=url.split('/')[-1],browser_download_url=url,size=len(archive),digest='sha256:'+hashlib.sha256(archive).hexdigest())])).encode()
    u.fetch=fake
    u.bootstrap()
    assert u.panel_stock()==m['files']
    u.fetch=lambda *_:sys.exit(1)
    u.bootstrap()
    print('PASS simulated GitHub install and offline reuse')
