// Compatibility entry point for managers already installed before 0.2.
// The public Windows package uses the BAT and Windows PowerShell directly.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {migration} from './install.mjs'
import {createHash} from 'node:crypto'
const home=path.dirname(fileURLToPath(import.meta.url))
const older=path.basename(home)==='runtime'&&fs.existsSync(path.join(home,'../private/config.json'))
const manager=older?path.dirname(home):home
const priv=path.join(manager,'private')
if(!fs.existsSync(path.join(priv,'config.json')))throw Error('For new installs use the Windows bm_console.zip release.')
const writeNew=(p,bytes)=>fs.writeFileSync(p,bytes,{flag:'wx'})
const marker=path.join(priv,'native-020-installed')
if(!fs.existsSync(marker)){
 for(const [file,body] of Object.entries(migration)){
  if(!file.endsWith('.cs'))continue
  const dest=path.join(home,file)
  if(!fs.existsSync(dest))writeNew(dest,body)
  else if(fs.readFileSync(dest,'utf8')!==body)throw Error('Check existing '+file+' before migration')
 }
 const host=path.join(priv,'legacy-host.txt')
 if(!fs.existsSync(host))writeNew(host,process.execPath)
 const bat=path.join(manager,'Start BM Console.bat')
 if(!fs.existsSync(bat))writeNew(bat,migration.launcher)
 else if(migration.previous.includes(createHash('sha256').update(fs.readFileSync(bat)).digest('hex'))){
  fs.copyFileSync(bat,path.join(priv,'launcher-before-020.txt'),fs.constants.COPYFILE_EXCL)
  fs.writeFileSync(bat,migration.launcher)
 }else if(fs.readFileSync(bat,'utf8')!==migration.launcher){
  const fallback=path.join(manager,'Start BM Console 2.bat')
  if(!fs.existsSync(fallback))writeNew(fallback,migration.launcher)
 }
 writeNew(marker,'0.2.0')
}
if(process.env.BM_ACTION==='migrate-only')process.exit(0)
const mode=process.argv.includes('--desktop')?'desktop':process.argv.includes('--start')?'start':'panel'
const command="$ErrorActionPreference='Stop';$folder=[Environment]::CurrentDirectory;$source=@('Core','Access','Host','Panel','Maintenance','Resources','Editor','Legacy') | ForEach-Object { [IO.Path]::Combine($folder,$_+'.cs') };Add-Type -Path $source -ReferencedAssemblies System.Web.Extensions,System.Net.Http,System.IO.Compression,System.Security,System,System.Core,System.Xml;exit [BM]::Run($folder,$env:BM_ACTION)"
const ps=path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe')
const run=spawnSync(ps,['-NoProfile','-Command',command],{cwd:home,env:{...process.env,BM_ACTION:mode},stdio:'inherit',windowsHide:true})
process.exitCode=run.status??1
