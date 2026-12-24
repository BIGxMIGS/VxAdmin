const assert=require('assert/strict'),fs=require('fs'),vm=require('vm')
const js=fs.readFileSync(require('path').join(__dirname,'../VxAdmin/VxAdmin Files/resource/VxAdmin/ui/app.js'),'utf8')
const ctx={}
vm.runInNewContext(js.slice(js.indexOf('function easySchema'),js.indexOf('function cfgChanges')),ctx)
function apply(lines,entries){
 const g=ctx.easySchema('0.3.9-beta.2');const scan=ctx.easyScan(lines,g)
 const plan=ctx.easyPlan(lines,g,scan,new Map(entries))
 const indices=new Set(plan.changes.filter(x=>x.index>=0).map(x=>x.index))
 const after=lines.filter((l,i)=>!indices.has(i)).concat(plan.changes.filter(x=>x.index<0).map(c=>c.value))
 return {scan,plan,after}
}
const a=['# Header','set vimp_worldsync "on"','ensure abc','set vimp_tick_hz 10','set vimp_tick_hz 30','setr vimp_builtin_ui off','set vimp_pvp "opt-in"','// set vimp_jacking off','set vimp_traffic_max 40','set vimp_traffic_radius 300',null,'set vimp_time_scale 9876','ensure other','set vimp_weather "am_sunny:30, am_rain:2"','set my_custom 123','set voice_range 10 # custom']
const {plan,after,scan}=apply(a,[['vimp_traffic_density','0.75'],['vimp_ui_badge','off'],['vimp_tick_hz','20']])
assert.equal(after.filter(l=>l?.includes('vimp_tick_hz')).length,1)
assert.equal(scan.known.get('voice_range').locked,true)
assert.deepEqual(after.slice(0,7),['# Header','ensure abc','// set vimp_jacking off',null,'ensure other','set my_custom 123','set voice_range 10 # custom'])
for(const line of ['set vimp_tick_hz 20','set vimp_traffic_density 0.75','setr vimp_ui_badge off','set vimp_weather "am_sunny:30, am_rain:2"','set vimp_time_scale 9876'])assert.ok(after.includes(line))
assert.equal(apply(after,[]).plan.changes.length,0)
assert.equal(apply(['set vimp_tick_hz 10','exec second.cfg'],[]).plan.changes.length,0)
assert(!ctx.easySchema('0.3.8').flatMap(x=>x.items).some(q=>q.key==='vimp_worldsync'))
assert(scan.known.has('vimp_worldsync'))
console.log('PASS build gating, protected rows, duplicates, comments, custom values, exec boundaries, idempotence')

