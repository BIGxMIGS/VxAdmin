import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {migration} from '../install.mjs'
for(const [file,data] of Object.entries(migration)){
 if(file.endsWith('.cs')&&file!=='Legacy.cs')assert.equal(data,readFileSync(new URL('../'+file,import.meta.url),'utf8'))
}
assert.equal(migration.launcher.replaceAll('\r',''),readFileSync(new URL('../Start BM Console.bat',import.meta.url),'utf8').replaceAll('\r',''))

// The repair payload must stay pinned to the exact Maintenance.cs published for 0.2.2.
import {createHash} from 'node:crypto'
const launcher=readFileSync(new URL('./Repair BM Console.bat',import.meta.url),'utf8')
if(readFileSync(new URL('../maintenance.mjs',import.meta.url),'utf8').includes("current='0.2.2'")){
 const digest=createHash('sha256').update(readFileSync(new URL('../Maintenance.cs',import.meta.url))).digest('hex')
 assert.ok(launcher.includes(digest))
}
