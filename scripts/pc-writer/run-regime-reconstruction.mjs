import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {read,client,credential} from './d1.mjs';
import {publishRegimeReconstruction} from './publish-regime-reconstruction.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const home='E:/ZGmini/data/pc-writer';
if(process.argv.length!==3||process.argv[2]!=='--publish-27-regime-days')throw Error('EXPLICIT_APPROVAL_REQUIRED');
const db=new DatabaseSync(path.join(home,'storage/core.sqlite'),{readOnly:true});
try{
 const config=read(path.join(home,'config.json'));
 const remote=client(config,()=>credential(root));
 const local={prepare:sql=>({bind:(...params)=>({first:async()=>db.prepare(sql).get(...params)})})};
 const result=await publishRegimeReconstruction(local,remote,config.core,{approved:true});
 console.log(JSON.stringify(result));
}finally{db.close();}
