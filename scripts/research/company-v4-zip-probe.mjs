import fs from 'node:fs';
import path from 'node:path';
import {resolveCompanyIdentity,readStoredSubmission} from './company-v4-targeted.mjs';
export function verifyNewSymbolZip(root){
 const incoming=path.join(root,'manual-input','e1-r5','incoming');
 const mapping=JSON.parse(fs.readFileSync(path.join(incoming,'company_tickers_exchange.json'),'utf8').replace(/^\uFEFF/,''));
 for(const symbol of ['QBTS','ACHR','JOBY','LUNR','AMPX','ABCL']){
 const {cik}=resolveCompanyIdentity(mapping,symbol);
 try{fs.statSync(path.join(incoming,'submissions','CIK'+cik+'.json'));continue;}catch(e){if(e.code!=='ENOENT')throw e;}
 let doc;
 try{doc=readStoredSubmission(incoming,cik,symbol);}
 catch(e){return {symbol,cik,individualFileExists:false,zipFallbackVerified:false,diagnosticCode:/^[A-Z][A-Z0-9_]+$/.test(e.message)?e.message:(e.code??e.name),publicationAllowed:false};}
 return {symbol,cik,individualFileExists:false,zipFallbackVerified:true,filingCount:doc.filings.recent.accessionNumber.length,publicationAllowed:false};
 }
 throw Error('NO_MISSING_INDIVIDUAL_CANDIDATE');
}
