import fs from 'node:fs';
import path from 'node:path';
export function inspectIonqStoredSubmission(root){
 const incoming=path.join(root,'manual-input','e1-r5','incoming');
 const doc=JSON.parse(fs.readFileSync(path.join(incoming,'company_tickers_exchange.json'),'utf8').replace(/^\uFEFF/,''));
 const rows=doc.data.filter(r=>r[2]==='IONQ');
 if(rows.length!==1)throw Error('IONQ_IDENTITY_AMBIGUOUS');
 const cik=String(rows[0][0]).padStart(10,'0');
 const file=path.join(incoming,'submissions','CIK'+cik+'.json');
 let exists=false,readable=false,errorCode=null,identityMatches=null;
 try{exists=fs.statSync(file).isFile();const raw=fs.readFileSync(file,'utf8');readable=true;const sub=JSON.parse(raw.replace(/^\uFEFF/,''));identityMatches=String(sub.cik).padStart(10,'0')===cik&&sub.tickers?.includes('IONQ');}catch(e){errorCode=e.code??e.name;}
 return {symbol:'IONQ',cik,exists,readable,errorCode,identityMatches,publicationAllowed:false};
}
