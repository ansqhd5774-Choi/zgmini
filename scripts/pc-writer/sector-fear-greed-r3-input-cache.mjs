// Stored daily inputs only. Inspect metadata before opening large price stores.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const schema='SECTOR_R3_INPUT_CACHE_V1';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const here=path.dirname(fileURLToPath(import.meta.url));
export function sectorInputFingerprint(base,{cutoffDate=null,sourceFiles=[path.join(here,'sector-fear-greed-r3-rolling-local.mjs'),fileURLToPath(import.meta.url)]}={}){
 const root=fs.realpathSync(base),hash=createHash('sha256').update(JSON.stringify({schema,cutoffDate,root}));
 const stamp=file=>{
  hash.update(path.relative(root,file));
  try{const s=fs.statSync(file,{bigint:true});hash.update(JSON.stringify([s.size,s.mtimeNs,s.ctimeNs,s.ino,s.dev].map(String)));}
  catch(e){if(e.code!=='ENOENT')throw e;hash.update('MISSING');}
 };
 for(const name of ['local-sector-fear-greed-r1-iex-price-history.json','local-sector-fear-greed-r21331-alpaca-sector-etf-backfill.json','local-sector-fear-greed-r21322-spy-gap-backfill.json','local-sector-fear-greed-r2133-local-benchmark-inventory.json','local-sector-fear-greed-r1-pit-gics.csv','local-sector-fear-greed-r3-etf-incremental.json','marketparquet-paid/connection.json'])stamp(path.join(root,name));
 const list=(dir,accept)=>fs.existsSync(dir)?fs.readdirSync(dir).filter(accept).sort().map(n=>path.join(dir,n)).filter(f=>fs.statSync(f).isFile()):[];
 for(const file of [...list(path.join(root,'asset-r10-alpaca'),n=>/^group-\d+\.json$/.test(n)),...list(path.join(root,'asset-r10-alpaca/incremental'),n=>!n.startsWith('.'))])stamp(file);
 for(const type of ['stock_daily','etf_daily'])for(const file of list(path.join(root,'marketparquet-paid',type),n=>/^\d{4}-\d{2}-\d{2}\.parquet(?:\.json|\.rows\.json)?$/.test(n)))stamp(file);
 // Include the local import graph, so dependency/formula updates invalidate reuse.
 const seen=new Set();
 const visit=file=>{
  file=fs.realpathSync(file);if(seen.has(file))return;seen.add(file);
  const bytes=fs.readFileSync(file);hash.update(path.relative(here,file));hash.update(bytes);
  for(const m of bytes.toString('utf8').matchAll(/\b(?:import|export)\s+(?:[^'";]*?\s+from\s*)?["'](\.[^"']+)["']/g))if(m[1].endsWith('.mjs'))visit(path.resolve(path.dirname(file),m[1]));
 };
 sourceFiles.forEach(visit);return hash.digest('hex');
}
function save(file,value){const temp=file+'.'+process.pid+'.tmp';try{fs.writeFileSync(temp,JSON.stringify(value)+'\n');fs.renameSync(temp,file);}finally{try{fs.unlinkSync(temp);}catch{}}}
export function cachedSectorSource({base,outputFile,build,fingerprint=()=>sectorInputFingerprint(base),onCache=()=>{}}){
 const cacheFile=outputFile+'.cache.json',before=fingerprint();
 try{
  const cache=JSON.parse(fs.readFileSync(cacheFile,'utf8')),bytes=fs.readFileSync(outputFile);
  if(cache.schema===schema&&cache.fingerprint===before&&cache.outputSha256===sha(bytes)){
   const result=JSON.parse(bytes);
   if(fingerprint()===before){onCache('REUSED_UNCHANGED_INPUT');return result;}
  }
 }catch{/* Absent/corrupt cache is a miss, never a successful calculation. */}
 const result=build();
 // A moving input cannot certify a reusable result. Keep the prior output.
 if(fingerprint()!==before)throw Error('SECTOR_FEAR_GREED_R3_INPUT_CHANGED_DURING_CALCULATION');
 save(outputFile,result);
 save(cacheFile,{schema,fingerprint:before,outputSha256:sha(fs.readFileSync(outputFile))});
 onCache('CALCULATED_CHANGED_INPUT');return result;
}
