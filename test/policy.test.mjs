import test from 'node:test'
import assert from 'node:assert/strict'
import {hidden,accessPolicy,loginPolicy} from '../policy.mjs'

test('VI:MP stats are hidden by default, warnings are visible',()=>{
 const line='[20:09:52] 0 player(s) [], 0 entities | in 16 pkt/s | out 16 pkt/s, 0.5 KB/s | loop: longest pass 8.9 ms, tick up to 17.0 ms late, up to 1 datagram(s) a pass'
 assert.equal(hidden(line,{}),true)
 assert.equal(hidden('20:09:52 '+line.replace('0 player(s) []','2 player(s) [A, B]'),{}),true)
 assert.equal(hidden(line,{console:{hidePeriodicStats:false}}),false)
 assert.equal(hidden('[warning] '+line,{}),false)
 assert.equal(hidden(line+' ERROR',{}),false)
 assert.equal(hidden('[20:09:52] 0 player(s) disconnected',{}),false)
})
test('Exact IP policy defaults to unrestricted and rejects malformed configuration',()=>{
 assert.equal(accessPolicy({})('192.0.2.1'),true)
 const allowed=accessPolicy({allowedIPs:['192.0.2.1']})
 assert.equal(allowed('::ffff:192.0.2.1'),true)
 assert.equal(allowed('192.0.2.2'),false)
 assert.throws(()=>accessPolicy({allowedIPs:['*']}))
})
test('Rate limits for IP, account, panel and simultaneous verification',()=>{
 let now=1000
 const admit=loginPolicy(()=>now)
 const fail=(ip,name)=>admit(ip,name).finish(false)
 for(let n=0;n<5;n++)fail('a','user'+n)
 assert.equal(admit('a','other').retry,300)
 for(let n=0;n<10;n++)fail('source'+n,'test')
 assert.equal(admit('different','test').retry,300)
 for(let n=0;n<25;n++)fail('peer'+n,'name'+n)
 assert.equal(admit('b','other').retry,60)
 now+=61000
 assert.equal(admit('a','other').retry,239)
 now+=240000
 const slots=[admit('a','test'),admit('a','test'),admit('a','test')]
 assert.equal(admit('b','other').retry,2)
 for(const s of slots)s.finish(true)
 for(let n=0;n<8;n++)admit('a','test').finish(true)
})

test('Automatic resource colours follow messages, script paths and lifecycle lines',async()=>{
 const {scriptPalette}=await import('../policy.mjs')
 const names=Array.from({length:200},(_,i)=>'script_'+i)
 const a=scriptPalette(names),b=scriptPalette([...names].reverse())
 const colours=names.map(name=>{
  const event=a('[20:34:24] resource '+name+': 1 server script(s)')
  assert.equal(event.source,name)
  assert.match(event.colour,/^#[0-9a-f]{6}$/)
  for(const msg of ['started '+name,'stopped '+name,'['+name+'] hello','[script:'+name+'] warning','SCRIPT ERROR: @'+name+'/server.lua:12',name+': hello']){
   assert.deepEqual(b(msg),event)
  }
  return event.colour
 })
 assert.equal(new Set(colours).size,names.length)
 assert.deepEqual(a('[private line hidden]'),{})
 assert.deepEqual(a('[20:11:22] VI:MP server is running'),{})
 assert.deepEqual(a('Starting VI:MP'),{})
})


test('24-hour session survives reload and expires without extending on use',async t=>{
 const {sessionStore}=await import('../policy.mjs')
 const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bm-session-test-'))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const p=path.join(dir,'sessions.json')
 const u={name:'staff',role:'moderator',salt:'test-salt',hash:'dummy-hash'}
 const c={origin:'https://example.test:40120',accounts:[u]}
 let time=10000
 const load=()=>sessionStore(p,c,()=>time)
 const id=load().issue(u)
 const content=fs.readFileSync(p,'utf8')
 assert.ok(!content.includes(id)&&!content.includes(u.hash))
 time+=86400000-1
 assert.equal(load().get(id).user.name,'staff')
 time++
 assert.equal(load().get(id),null)
 const second=load().issue(u)
 load().revoke(second)
 assert.equal(load().get(second),null)
 const third=load().issue(u)
 for(const change of [{role:'owner'},{hash:'new-hash'}]){
  const changed={...c,accounts:[{...u,...change}]}
  assert.equal(sessionStore(p,changed,()=>time).get(third),null)
 }
 assert.equal(sessionStore(p,{...c,accounts:[]},()=>time).get(third),null)
})


test('Server channel persists, rejects stale offers and skips downgrades',async t=>{
 const {maintenance}=await import('../maintenance.mjs')
 const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path')
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bm-channel-'))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 fs.mkdirSync(path.join(root,'resources'))
 fs.writeFileSync(path.join(root,'server.cfg'),'set jdm_server_update_channel beta')
 fs.writeFileSync(path.join(root,'vimp-server.exe'),'fixture')
 const release=tag=>({tag_name:tag,prerelease:tag.includes('-'),assets:[{name:'VI-MP-server-'+tag+'-win64.zip',digest:'sha256:'+'a'.repeat(64)}]})
 t.mock.method(globalThis,'fetch',async url=>url.includes('VI-MP/VI-MP')?Response.json([release('v1.0.1'),release('v1.1.0-beta.2')]):new Response(null,{status:404}))
 const c={manager:true,root,cwd:root,detectedVersion:'1.0.0'},prefs={}
 const m=maintenance(c,()=>false,prefs)
 await m.check()
 assert.equal(m.status().serverTag,'v1.1.0-beta.2')
 assert.throws(()=>m.channel('nightly'))
 m.channel('stable')
 assert.equal(m.status().serverTag,undefined)
 await m.check()
 assert.equal(m.status().serverTag,'v1.0.1')
 await assert.rejects(m.prepareServer('v1.1.0-beta.2'),/Check again/)
 const restarted=maintenance({...c,detectedVersion:'1.1.0-beta.2'},()=>false,JSON.parse(JSON.stringify(prefs)))
 await restarted.check()
 assert.equal(restarted.status().channel,'stable')
 assert.equal(restarted.status().serverTag,undefined)
})

test('Individual file selection, bulk protection, line endings and safe rollback',async t=>{
 const {updater}=await import('../updates.mjs')
 const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path')
 const {createHash}=await import('node:crypto')
 const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'bm-resource-'))
 t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}))
 const dir=path.join(cwd,'resources','[scripts]','sample')
 fs.mkdirSync(dir,{recursive:true})
 const write=(p,s)=>fs.writeFileSync(path.join(dir,p),s)
 const read=p=>fs.readFileSync(path.join(dir,p),'utf8')
 const hash=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')
 const local={'fxmanifest.lua':'version "1.0.0"','main.lua':'my edit','extra.js':'private','Config.lua':'keep','unchanged.lua':'a\r\nb\r\n','old.lua':'remove','stay.lua':'my second edit'}
 for(const [f,v] of Object.entries(local))write(f,v)
 const remote={...local,'fxmanifest.lua':'version "1.1.0"','main.lua':'new','Config.lua':'default','extra.js':'new','unchanged.lua':'a\nb\n','stay.lua':'upstream','new.lua':'added'}
 delete remote['old.lua']
 const link={name:'sample',repo:'test/sample',folder:'',extra:['EXTRA.js'],tag:'v1.0.0',files:Object.entries({...local,'main.lua':'initial','stay.lua':'original'}).map(([f,v])=>[f,hash(v)])}
 const up=updater({cwd},{links:[link]},()=>{},()=>true)
 t.mock.method(globalThis,'fetch',async url=>{
  if(url.endsWith('releases/latest'))return new Response(null,{status:302,headers:{location:'https://github.com/test/sample/releases/tag/v1.1.0'}})
  if(url.includes('/commits/'))return Response.json({sha:'a'.repeat(40)})
  if(url.includes('/git/trees/'))return Response.json({tree:Object.entries(remote).map(([path,v])=>({path,sha:hash(v),size:v.length,mode:'100644'}))})
  return new Response(remote[url.split('/').pop()])
 })
 const run=(op,args={})=>up.run({op,name:'sample',...args})
 const {rows,id}=await run('preview')
 const index=f=>rows.findIndex(r=>r.file===f)
 assert.equal(index('unchanged.lua'),-1)
 assert.equal(rows[index('main.lua')].kind,'conflict')
 assert.equal((await run('compare',{id,index:index('main.lua')})).rows[0][2],'my edit')
 for(const file of ['Config.lua','extra.js']){
  assert.ok(rows[index(file)].locked)
  await assert.rejects(run('compare',{id,index:index(file)}),/Protected/)
  assert.throws(()=>up.validate({name:'sample',id,selected:[index(file)]}),/unlocked/)
 }
 const selected=rows.map((r,i)=>r.locked||r.file==='stay.lua'?-1:i).filter(i=>i>=0)
 write('main.lua','late edit')
 assert.throws(()=>up.validate({name:'sample',id,selected}),/changed/)
 write('main.lua',local['main.lua'])
 await run('apply',{id,selected})
 assert.equal(read('Config.lua'),'keep')
 assert.equal(read('extra.js'),'private')
 assert.equal(read('stay.lua'),'my second edit')
 assert.equal(read('main.lua'),'new')
 assert.equal(read('new.lua'),'added')
 assert.equal(read('unchanged.lua'),'a\r\nb\r\n')
 assert.equal(fs.existsSync(path.join(dir,'old.lua')),false)
 assert.equal(link.partial,1)
 write('Config.lua','after update')
 await run('rollback')
 assert.equal(read('Config.lua'),'after update')
 assert.equal(read('main.lua'),'my edit')
 assert.equal(read('old.lua'),'remove')
 assert.equal(fs.existsSync(path.join(dir,'new.lua')),false)
})


test('Configuration edits preserve BOM, line endings and locked values, and reject stale saves',async t=>{
 const {configEditor,parseOptions}=await import('../maintenance.mjs')
 const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path')
 const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'bm-cfg-'))
 t.after(()=>fs.rmSync(cwd,{recursive:true,force:true}))
 const file=path.join(cwd,'server.cfg'),root=path.join(cwd,'private')
 const before='\ufeffset sv_password "restricted"\r\nset sv_maxclients 32\r\nensure bm_console\r\n// note'
 fs.writeFileSync(file,before)
 const read=()=>configEditor({cwd},{op:'cfgRead'},root)
 const data=read()
 assert.deepEqual(data.lines,[null,'set sv_maxclients 32',null,'// note'])
 const save=changes=>configEditor({cwd},{op:'cfgSave',revision:data.revision,changes},root)
 assert.throws(()=>save([{index:0,value:null}]),/Protected/)
 assert.throws(()=>save([{index:2,value:'# ensure bm_console'}]),/Protected/)
 assert.throws(()=>save([{index:1,value:'set sv_password "other"'}]),/Sensitive/)
 assert.throws(()=>save([{index:1,value:'set a b\nensure foo'}]),/one line/)
 const result=save([{index:1,value:'# set sv_maxclients 32'},{index:3,value:null},{index:-1,value:'set vimp_world_mode "local"'}])
 assert.equal(fs.readFileSync(path.join(root,'cfg-backups',result.backup),'utf8'),before)
 assert.equal(fs.readFileSync(file,'utf8'),'\ufeffset sv_password "restricted"\r\n# set sv_maxclients 32\r\nensure bm_console\r\nset vimp_world_mode "local"\r\n')
 assert.throws(()=>save([{index:1,value:null}]),/changed/)
 const options=parseOptions('# ---- Gameplay\n# World mode.\n#set vimp_world_mode "empty"\n#setr vimp_pose_hz 30\nensure chat\n# ---- Server console (not cfg lines)\n#ensure ignored')
 assert.equal(options.length,3)
 assert.match(options[0].tip,/World mode/)
 assert.equal(options[1].key,'vimp_pose_hz')
})

