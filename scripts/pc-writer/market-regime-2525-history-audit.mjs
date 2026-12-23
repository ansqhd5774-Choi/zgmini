import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
export function inspectHistorySchema(base){
 const db=new DatabaseSync(path.join(base,'storage','history.sqlite'),{readOnly:true});
 try{
 const tables=db.prepare("SELECT name,sql FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
 return {tables,operationalWrites:0,providerCalls:0};
 }finally{db.close();}
}
