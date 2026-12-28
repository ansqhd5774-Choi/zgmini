import fs from 'node:fs';
import path from 'node:path';
export function probeDirectoryPermission(base){
 const dir=path.join(base,'manual-input','e1-r5','incoming','submissions');
 const file=path.join(dir,'CIK0001824920.json');
 const probe=fn=>{try{return {ok:true,value:fn()};}catch(e){return {ok:false,code:e.code??e.name};}};
 return {node:process.version,platform:process.platform,permissionEnabled:!!process.permission,normalized:path.normalize(dir)===dir,directoryPermission:probe(()=>process.permission.has('fs.read',dir)),filePermission:probe(()=>process.permission.has('fs.read',file)),stat:probe(()=>fs.statSync(dir).isDirectory()),listing:probe(()=>fs.readdirSync(dir).length),fileRead:probe(()=>fs.readFileSync(file).length),publicationAllowed:false};
}
