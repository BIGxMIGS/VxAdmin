import fs from 'node:fs'
const root=fs.existsSync(new URL('./runtime/service.mjs',import.meta.url))?'./runtime/':'./'
if(['setup','account','remove','deploy'].includes(process.argv[2])){
 if(process.argv[2]==='setup')process.argv.splice(2,1)
 await import(root+'setup.mjs')
}else{
 if(!process.argv.includes('--panel-only'))process.argv.push('--start')
 await import(root+'service.mjs')
}
