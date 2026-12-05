import test from 'node:test';
import assert from 'node:assert/strict';
import {buildIonqHistoryFromFacts} from '../lib/ionq-financial-history-source.mjs';
const asOf='2026-12-04',tag='RevenueFromContractWithCustomerExcludingAssessedTax';
const row=(start,end,val,filed,form='10-Q')=>({start,end,val,filed,form,accn:'0001193125-26-000001'});
const fixture=()=>({cik:1824920,facts:{'us-gaap':{
 [tag]:{units:{USD:[
 row('2025-01-01','2025-03-31',10,'2025-05-01'),
 row('2025-04-01','2025-06-30',20,'2025-08-01'),
 row('2025-07-01','2025-09-30',30,'2025-11-01'),
 row('2025-01-01','2025-09-30',60,'2025-11-01'),
 row('2025-01-01','2025-12-31',100,'2026-02-01','10-K'),
 row('2025-01-01','2025-09-30',60,'2026-11-01'),
 row('2025-01-01','2025-09-30',999,'2027-01-01'),
 row('2023-01-01','2023-12-31',15,'2024-02-01','10-K')
 ]}},
 CommonStockSharesOutstanding:{units:{shares:[row(undefined,'2025-12-31',90,'2026-02-01','10-K')]}}
},dei:{EntityCommonStockSharesOutstanding:{units:{shares:[row(undefined,'2026-01-25',100,'2026-02-01','10-K')]}}}}});
test('raw issuer history preserves older matching vintages and excludes future filings',()=>{
 const h=buildIonqHistoryFromFacts(fixture(),asOf),s=h.series.find(s=>s.id==='revenue');
 const q=s.quarterly.find(p=>p.end==='2025-12-31');
 assert.equal(q.value,40);assert.equal(q.sources[1].filed,'2025-11-01');
 assert.equal(s.annual.find(p=>p.end==='2023-12-31').value,15);
 assert.equal(h.series.find(s=>s.id==='coverShares').points[0].value,100);
 assert.equal(h.series.find(s=>s.id==='balanceShares').points[0].value,90);
 assert.equal(h.publicationAllowed,false);
});
test('raw source rejects changed issuer, invalid dates and later contradictory comparative',()=>{
 const d=fixture();assert.throws(()=>buildIonqHistoryFromFacts({...d,cik:1},asOf),/IONQ_HISTORY_SOURCE_INVALID/);
 assert.throws(()=>buildIonqHistoryFromFacts(d,'2026-02-31'),/IONQ_HISTORY_SOURCE_INVALID/);
 d.facts['us-gaap'][tag].units.USD[5].val=61;
 const h=buildIonqHistoryFromFacts(d,asOf);
 assert.equal(h.series[0].quarterly.find(p=>p.end==='2025-12-31').value,null);
});
