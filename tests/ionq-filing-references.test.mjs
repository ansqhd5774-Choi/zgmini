import test from 'node:test';
import assert from 'node:assert/strict';
import {collectIonqFilingReferences} from '../lib/ionq-filing-references.mjs';
const recent={accession:'0001193125-26-449829',filed:'2026-11-05',form:'10-Q'};
const prior={accession:'0001193125-26-071562',filed:'2026-02-25',form:'10-K'};
const history=(sources)=>({schema:'ZGMINI_IONQ_PUBLIC_HISTORY_V1',ticker:'IONQ',cik:'0001824920',asOf:'2026-12-04',series:[{quarterly:[{method:'DERIVED_DIFFERENCE',sources}],annual:[{method:'REPORTED',sources:[prior]}],cumulative:[],points:[]}]});
test('references are unique, date sorted and use fixed SEC issuer index links',()=>{
 const r=collectIonqFilingReferences(history([recent,prior,recent]));
 assert.equal(r.length,2);assert.deepEqual(r.map(x=>x.accession),[recent.accession,prior.accession]);
 assert.equal(r[0].url,'https://www.sec.gov/Archives/edgar/data/1824920/000119312526449829/0001193125-26-449829-index.htm');
});
test('invalid issuer, unsupported forms, future dates and unsafe accession are excluded',()=>{
 assert.deepEqual(collectIonqFilingReferences(null),[]);
 assert.deepEqual(collectIonqFilingReferences({...history([recent]),cik:'0000000001'}),[]);
 const r=collectIonqFilingReferences(history([{...recent,accession:'../../bad'},{...recent,form:'8-K'},{...recent,filed:'2027-01-01'},{...recent,filed:'2026-02-30'}]));
 assert.deepEqual(r.map(x=>x.accession),[prior.accession]);
});
test('conflicting accession metadata is not silently reconciled',()=>{
 const r=collectIonqFilingReferences(history([recent,{...recent,filed:'2026-11-06'},recent]));
 assert.deepEqual(r.map(x=>x.accession),[prior.accession]);
});

test('supplemental references are included only for the matching financial anchor',()=>{
 const anchor={accession:recent.accession,filed:recent.filed,periodEnd:'2026-09-30'};
 const base={...history([recent]),anchor};
 const extra={accession:'0001193125-24-000001',filed:'2024-05-01',form:'10-Q'};
 const supplemental={schema:'ZGMINI_IONQ_SUPPLEMENTAL_V1',ticker:'IONQ',asOf:'2026-12-06',anchor,series:[{points:[{method:'REPORTED',sources:[recent,extra]}]}],inputs:[{points:[{method:'REPORTED',sources:[extra]}]}]};
 assert.deepEqual(collectIonqFilingReferences(base,supplemental).map(x=>x.accession),[recent.accession,prior.accession,extra.accession]);
 assert.deepEqual(collectIonqFilingReferences(base,{...supplemental,anchor:{...anchor,filed:'2026-11-06'}}),collectIonqFilingReferences(base));
});
