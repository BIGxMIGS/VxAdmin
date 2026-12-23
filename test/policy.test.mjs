import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {migration} from '../install.mjs'
for(const [file,data] of Object.entries(migration)){
 if(file.endsWith('.cs')&&file!=='Legacy.cs')assert.equal(data,readFileSync(new URL('../'+file,import.meta.url),'utf8'))
}
assert.equal(migration.launcher.replaceAll('\r',''),readFileSync(new URL('../Start BM Console.bat',import.meta.url),'utf8').replaceAll('\r',''))
