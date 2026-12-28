import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCompanyIdentity,parseSymbolArg} from '../scripts/research/company-v4-targeted.mjs';
import {convertCompanyFacts} from '../scripts/research/company-analysis-v4-readonly.mjs';
const registry={data:[[1838359,'Rigetti Computing','RGTI','Nasdaq'],[1824920,'IonQ','IONQ','NYSE']]};
test('targeted symbol resolves without IONQ hardcoding',()=>{
 assert.equal(resolveCompanyIdentity(registry,parseSymbolArg(['--symbol=RGTI'])).cik,'0001838359');
 assert.equal(resolveCompanyIdentity(registry,'IONQ').cik,'0001824920');
});
test('missing, ambiguous and invalid symbols fail closed',()=>{
 assert.throws(()=>parseSymbolArg([]));
 assert.throws(()=>parseSymbolArg(['--symbol=RGTI','--symbol=IONQ']));
 assert.throws(()=>resolveCompanyIdentity(registry,'UNKNOWN'));
 assert.throws(()=>resolveCompanyIdentity({data:[...registry.data,registry.data[0]]},'RGTI'));
});
test('existing instant share contract ignores duration diluted shares and uses cover fallback',()=>{
 const cik='0001838359',accn='0001838359-26-000001',filed='2026-11-10',end='2026-09-30',form='10-Q';
 const row={accn,filed,end,form,val:100};
 const sub={cik,filings:{recent:{accessionNumber:[accn],acceptanceDateTime:[filed+'T12:00:00Z'],form:[form],filingDate:[filed]}}};
 const doc={cik,facts:{'us-gaap':{WeightedAverageNumberOfDilutedSharesOutstanding:{units:{shares:[{...row,start:'2026-07-01',val:80}]}},CommonStockSharesOutstanding:{units:{shares:[row]}}},dei:{EntityCommonStockSharesOutstanding:{units:{shares:[{...row,val:110}]}}}}};
 const read=()=>convertCompanyFacts(doc,sub,cik,'2026-12-01T00:00:00Z').filter(x=>x.metric_key==='shares_diluted').map(x=>x.value_num);
 assert.deepEqual(read(),[100]);
 delete doc.facts['us-gaap'].CommonStockSharesOutstanding;
 assert.deepEqual(read(),[110]);
});

import {readFileSync} from 'node:fs';
const adapterSource=readFileSync(new URL('../scripts/research/company-v4-targeted.mjs',import.meta.url),'utf8');
test('peer loader uses retained ZIP rather than extracted directory',()=>{
 const body=adapterSource.slice(adapterSource.indexOf('function loadLocalPeerBasket'),adapterSource.indexOf('const PERIOD_FLOW_TAGS'));
 assert.match(body,/withCompanyFactsArchive\(cfArchive, read =>/);
 assert.match(body,/companyfacts\.zip/);
 assert.match(body,/const companyfacts = read\(cik\)/);
 assert.doesNotMatch(body,/cfDir|cfPath/);
});
test('historical peer share fallback is bounded by acceptance and period dates',()=>{
 assert.match(adapterSource,/latestSharesFromFacts\(p\.rawFacts\.filter\(f => Date\.parse\(f\.acceptance_at\) <= Date\.parse\(qeIso\) && f\.period_end <= qe\)\)/);
});

test('distinct securities under one CIK do not invalidate the requested unique ticker',()=>{
 const multi={data:[...registry.data,[1838359,'Rigetti Computing','RGTIW','Nasdaq']]};
 assert.equal(resolveCompanyIdentity(multi,'RGTI').cik,'0001838359');
 assert.equal(resolveCompanyIdentity(multi,'RGTI').symbol,'RGTI');
 assert.throws(()=>resolveCompanyIdentity({data:[...multi.data,[999999,'Other','RGTI','NYSE']]},'RGTI'));
 assert.throws(()=>resolveCompanyIdentity({data:[[1838359,'Rigetti Computing','RGTI','OTC']]},'RGTI'));
});

import {readStoredSubmission} from '../scripts/research/company-v4-targeted.mjs';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('stored submission validates identity and fails closed on missing file',()=>{
 const root=mkdtempSync(join(tmpdir(),'v4-submission-'));
 try {
 const cik='0001838359';
 mkdirSync(join(root,'submissions'));
 assert.throws(()=>readStoredSubmission(root,cik,'RGTI'),/V4_SUBMISSION_MISSING/);
 const file=join(root,'submissions','CIK'+cik+'.json');
 writeFileSync(file,JSON.stringify({cik:1838359,tickers:['RGTI','RGTIW']}));
 assert.equal(readStoredSubmission(root,cik,'RGTI').cik,1838359);
 assert.throws(()=>readStoredSubmission(root,cik,'IONQ'),/V4_SUBMISSION_IDENTITY_MISMATCH/);
 writeFileSync(file,JSON.stringify({cik:1824920,tickers:['RGTI']}));
 assert.throws(()=>readStoredSubmission(root,cik,'RGTI'),/V4_SUBMISSION_IDENTITY_MISMATCH/);
 } finally {rmSync(root,{recursive:true,force:true});}
});
