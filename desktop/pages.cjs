module.exports=async function(browser,page,errors){
 const nav=await page.locator('nav [data-page]').evaluateAll(nodes=>nodes.map(n=>n.dataset.page))
 for(const name of nav){
  const tab=page.locator('nav [data-page="'+name+'"]')
  await tab.click()
  await page.waitForFunction(name=>document.querySelector('nav .active')?.dataset.page===name,name)
  await page.waitForFunction(name=>document.querySelector('#content')?.dataset.page===name,name)
  if(name==='Staff')await page.locator('[data-op=webCreate]').waitFor()
  if(name==='Resources')await page.locator('#content input').first().waitFor()
  if(errors.length)throw Error(name+' '+errors.join(','))
 }
 console.log('PASS web navigation',nav.join(', '))
 const snap=await page.evaluate(()=>JSON.parse(JSON.stringify(state)))
 const staff={...snap,who:'F11 Test',rights:['view','players','moderate','reports','staffChat','resourceView','announce','open','noclip','teleport'],tools:{noclip:true,heal:true,teleport:true},desktop:null,maintenance:null,staff:null,community:null,live:true}
 const nui=await browser.newPage({viewport:{width:1366,height:768}})
 nui.on('pageerror',e=>errors.push(e.message))
 await nui.addInitScript(({staff})=>{
  window.GetParentResourceName=()=> 'VxAdmin'
  const old=window.fetch
  window.fetch=async(url,opts)=>{
   if(!String(url).startsWith('https://VxAdmin/'))return old(url,opts)
   const {id}=JSON.parse(opts.body)
   if(id)window.postMessage({kind:'reply',id,payload:JSON.stringify({data:staff})},'*')
   return new Response('{}')
  }
 },{staff})
 await nui.goto(page.url())
 await nui.evaluate(s=>window.postMessage({kind:'open',mini:true,payload:JSON.stringify({data:s})},'*'),staff)
 await nui.locator('#expand').click()
 await nui.locator('nav [data-page=Resources]').click()
 await nui.locator('#content[data-page=Resources]').waitFor()
 if(await nui.locator('nav [data-page="Server.cfg"],nav [data-page=Staff],[data-op=ownerManager],[data-op=ownerDownload]').count())throw Error('Owner actions on staff screen')
 await nui.locator('#collapse').click()
 await nui.locator('#expand').waitFor()
 await nui.close()
 const owner={...snap,who:'F11 Owner',desktop:null,live:true}
 const full=await browser.newPage({viewport:{width:1366,height:768}})
 full.on('pageerror',e=>errors.push(e.message))
 await full.addInitScript(({owner})=>{
  window.GetParentResourceName=()=> 'VxAdmin'
  const old=window.fetch
  window.fetch=async(url,opts)=>{
   if(!String(url).startsWith('https://VxAdmin/'))return old(url,opts)
   const {id}=JSON.parse(opts.body)
   if(id)window.postMessage({kind:'reply',id,payload:JSON.stringify({data:owner})},'*')
   return new Response('{}')
  }
 },{owner})
 await full.goto(page.url())
 await full.evaluate(s=>window.postMessage({kind:'open',mini:true,payload:JSON.stringify({data:s})},'*'),owner)
 await full.locator('#expand').click()
 await full.locator('#cmd input').waitFor({timeout:5000})
 const tabs=await full.locator('nav [data-page]').evaluateAll(ns=>ns.map(n=>n.dataset.page))
 for(const p of ['Overview','Players','Reports','Staff','Whitelist','Resources','Activity','Settings'])if(!tabs.includes(p))throw Error('Missing F11 page '+p)
 console.log('PASS F11 owner console and tabs',tabs.join(', '))
 await full.close()
 if(errors.length)throw Error(errors.join(','))
 console.log('PASS simulated F11 mini / full / Resources / mini')
}
