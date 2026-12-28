import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
const cik='0001838359';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function verifyRgtiIntake(root,archive){
 const sub=fs.readFileSync(path.join(root,'submissions','CIK'+cik+'.json'));
 const facts=fs.readFileSync(path.join(root,'companyfacts','CIK'+cik+'.json'));
 const submissionSHA256=hash(sub),companyfactsSHA256=hash(facts);
 if(submissionSHA256!=='ba9ee67644db463810aafddcb54ec62efe16547b4f9e294b8f6541747667868b'||companyfactsSHA256!=='1bd924f9f5014c7d265fe0a0da60f375728e0c6180fca277a26a3d02a3dad430')throw Error('INTAKE_HASH_MISMATCH');
 const s=JSON.parse(sub.toString('utf8').replace(/^\uFEFF/,'')), f=JSON.parse(facts.toString('utf8').replace(/^\uFEFF/,''));
 if(String(s.cik).padStart(10,'0')!==cik||String(f.cik).padStart(10,'0')!==cik||!s.tickers?.includes('RGTI'))throw Error('INTAKE_IDENTITY_MISMATCH');
 const old=withCompanyFactsArchive(archive,read=>read(cik));
 if(!old)throw Error('RETAINED_FACTS_MISSING');
 const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
 const digest=v=>hash(JSON.stringify(canonical(v)));
 return {submissionSHA256,companyfactsSHA256,hashesVerified:true,identityVerified:true,retainedFactsPresent:true,semanticEqual:digest(old)===digest(f),retainedCanonicalSHA256:digest(old),stagedCanonicalSHA256:digest(f),operationalWrites:0,publicationAllowed:false};
}
