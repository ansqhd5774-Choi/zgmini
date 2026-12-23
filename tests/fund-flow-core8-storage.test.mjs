import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCore8Fred,inspectCore8SavedInputs,saveCore8FredCandidate,CORE8_BATCH} from '../scripts/pc-writer/fund-flow-core8-storage.mjs';
const date='2026-12-16';
const payload={units:'lin',count:2,offset:0,observations:[{date:'2026-12-09',value:'.'},{date,value:'123.5'}]};
test('FRED preserves observation date and unknown release date',()=>{
 assert.deepEqual(parseCore8Fred(payload,date),[{observationDate:date,value:123.5,releaseDate:null}]);
});
test('FRED rejects incomplete and future observations',()=>{
 assert.throws(()=>parseCore8Fred({...payload,count:3},date),/INCOMPLETE/);
 assert.throws(()=>parseCore8Fred(payload,'2026-12-15'),/DATE/);
});
test('FRED rejects conflicting duplicates and invalid numbers',()=>{
 assert.throws(()=>parseCore8Fred({...payload,observations:[{date,value:'1'},{date,value:'2'}]},date),/CONFLICTING/);
 assert.throws(()=>parseCore8Fred({...payload,observations:[{date,value:'NaN'},{date,value:'2'}]},date),/VALUE/);
});
test('read-only evidence does not invent WALCL',async()=>{
 const result=await inspectCore8SavedInputs({readInput:async()=>null});
 assert.deepEqual(result.evidence.WALCL,{count:0,storedAt:null});
});
test('independent batch rejects partial and regressing candidates without writes',async()=>{
 const writes=[];
 const store={readInput:async()=>({body:{series:{WRMFNS:[{observationDate:'2026-12-17'}]}}}),writeInput:async(...args)=>writes.push(args)};
 await assert.rejects(saveCore8FredCandidate(store,{WRMFNS:payload},date),/SCHEMA/);
 await assert.rejects(saveCore8FredCandidate(store,{WRMFNS:payload,DPSACBW027SBOG:payload},date),/REGRESSION/);
 assert.equal(writes.length,0);
});
test('successful candidate writes only independent batch',async()=>{
 const writes=[];
 const store={readInput:async()=>null,writeInput:async(...args)=>writes.push(args)};
 await saveCore8FredCandidate(store,{WRMFNS:payload,DPSACBW027SBOG:payload},date);
 assert.equal(writes.length,1);
 assert.equal(writes[0][0],CORE8_BATCH);
});
