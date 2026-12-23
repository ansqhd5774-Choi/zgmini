import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeKosdaqOptions} from '../worker/korea-rev7-fsc.mjs';
test('KOSDAQ PCR excludes KOSPI and rejects duplicates and zero denominator',()=>{
 const date='20261218';
 const row=(id,name,trqu)=>({basDt:date,isinCd:id,itmsNm:name,trqu});
 const p=row('P','코스닥150 P 202612 1200',20),c=row('C','코스닥150 C 202612 1200',40);
 assert.equal(summarizeKosdaqOptions([p,c,row('X','코스피200 P 202612 300',100)],date),.5);
 assert.equal(summarizeKosdaqOptions([p,p,c],date),null);
 assert.equal(summarizeKosdaqOptions([p,{...c,trqu:0}],date),null);
});
