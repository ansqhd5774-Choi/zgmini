import test from 'node:test';
import assert from 'node:assert/strict';
import {reconstructCore8Year} from '../scripts/pc-writer/fund-flow-core8-history.mjs';
const ids=Array.from({length:8},(_,i)=>'C'+(i+1));
const result=(date,score=50)=>({mode:'core',score,rows:Object.fromEntries(ids.map(id=>[id,{observation_date:date,release_date:null,data_status:score===null?'MISSING':'RAW_PRESENT',weight_effective:score===null?0:1/8}]))});
test('Core8 year uses cached inputs, approved core mode, explicit vintage and no publication',async()=>{
 let reads=0;
 const store={readInput:async()=>{reads++;return {body:{}};}};
 const h=await reconstructCore8Year(store,{asOf:'2026-12-24',holidays:['2026-12-23'],evaluate:async(reader,{asOf,mode})=>{assert.equal(mode,'core');await reader.readInput('macro');return result(asOf,asOf==='2026-12-22'?null:50);}});
 assert.equal(reads,1);assert.equal(h.points[0].date,'2025-12-24');assert.equal(h.points.at(-1).date,'2026-12-24');
 assert.equal(h.points.find(p=>p.date==='2026-12-22').score,null);
 assert.ok(!h.points.some(p=>p.date==='2026-12-23'));
 assert.equal(h.historyMode,'CURRENT_VINTAGE_NOT_PIT');assert.equal(h.publicationAllowed,false);
});
test('Core8 history rejects future observations and invalid scores',async()=>{
 const store={readInput:async()=>null};
 await assert.rejects(reconstructCore8Year(store,{asOf:'2026-12-24',evaluate:async()=>result('2027-01-01')}),/CORE8_HISTORY_LINEAGE/);
 await assert.rejects(reconstructCore8Year(store,{asOf:'2026-12-24',evaluate:async({},{asOf})=>result(asOf,101)}),/CORE8_HISTORY_SCORE/);
 await assert.rejects(reconstructCore8Year(store,{asOf:'2026-02-30'}),/CORE8_HISTORY_DATE/);
});
