import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveSecIdentity,parseSymbolArg,runIonqGoldenCase,runCompanyGoldenCase} from '../scripts/research/ionq-v4-golden-case.mjs';
const doc={fields:['cik','name','ticker','exchange'],data:[[1824920,'IonQ','IONQ','NYSE'],[1838359,'Rigetti Computing','RGTI','Nasdaq'],[123,'Other','OTHER','OTC']]};
test('SEC identity resolves IONQ and RGTI without hardcoded RGTI mapping',()=>{
 assert.deepEqual(resolveSecIdentity(doc,'rgti'),{cik:'0001838359',symbol:'RGTI',exchange:'NASDAQ',name:'Rigetti Computing'});
 assert.deepEqual(resolveSecIdentity(doc,'IONQ'),{cik:'0001824920',symbol:'IONQ',exchange:'NYSE',name:'IonQ'});
});
test('SEC identity rejects ambiguous, unknown, unsupported and malformed mappings',()=>{
 assert.throws(()=>resolveSecIdentity(doc,'UNKNOWN'),/SEC_SYMBOL_UNRESOLVED/);
 assert.throws(()=>resolveSecIdentity(doc,'OTHER'),/SEC_IDENTITY_INVALID/);
 assert.throws(()=>resolveSecIdentity({...doc,data:[...doc.data,doc.data[1]]},'RGTI'),/SEC_SYMBOL_UNRESOLVED/);
 assert.throws(()=>resolveSecIdentity({data:doc.data},'RGTI'),/SEC_MAPPING_INVALID/);
 assert.throws(()=>resolveSecIdentity(doc,'../RGTI'),/INVALID_SYMBOL/);
});
test('CLI defaults to IONQ and rejects malformed or repeated symbol arguments',()=>{
 assert.equal(parseSymbolArg([]),'IONQ');
 assert.equal(parseSymbolArg(['--symbol=rgti']),'RGTI');
 for(const args of [['--symbol'],['--symbol='],['--symbol=IONQ','--symbol=RGTI']])assert.throws(()=>parseSymbolArg(args),/INVALID_SYMBOL/);
});
test('legacy IONQ entry and generic entry use identical SEC requests and identity guard',async t=>{
 const original=globalThis.fetch;
 t.after(()=>{globalThis.fetch=original;});
 const urls=[];
 globalThis.fetch=async url=>{urls.push(url);return new Response(JSON.stringify({cik:1,tickers:['IONQ'],exchanges:['NYSE']}));};
 await assert.rejects(runIonqGoldenCase({symbol:'RGTI'}),/SEC_IDENTITY_MISMATCH/);
 const legacy=urls.splice(0);
 await assert.rejects(runCompanyGoldenCase(),/SEC_IDENTITY_MISMATCH/);
 assert.deepEqual(urls,legacy);
 assert.deepEqual(legacy,['https://data.sec.gov/submissions/CIK0001824920.json','https://data.sec.gov/api/xbrl/companyfacts/CIK0001824920.json']);
});
