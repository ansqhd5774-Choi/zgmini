import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateInflation30,INFLATION30_WEIGHTS} from '../lib/market-score/inflation30-v1.mjs';
import {normalizeInflation30Inputs} from '../lib/market-score/inflation30-inputs-v1.mjs';
const now=Date.parse('2026-12-03T12:00:00Z'),asOf='2026-12-03';
const seq=(n,start=2010)=>Array.from({length:n},(_,i)=>({date:new Date(Date.UTC(start,i,1)).toISOString().slice(0,10),value:100+i/3+Math.sin(i)*2}));
const source=(series,observations)=>({series,observations,sourceStoredAt:'2026-12-03T01:00:00Z'});
test('30 weights unchanged, missing data is not reweighted',()=>{
 assert.equal(Object.keys(INFLATION30_WEIGHTS).length,30);
 assert.equal(Object.values(INFLATION30_WEIGHTS).reduce((a,b)=>a+b,0),100);
 const out=calculateInflation30({rows:{}});
 assert.equal(out.score,null);assert.equal(out.missingFactors.length,30);
});
test('exact observation month alignment, insufficient inventory history never becomes a score',()=>{
 const sources={'28':source('MTM/TI',seq(21,2025)),'29':source('GMF',seq(200)),'24':source('WPSFD4',seq(200)),'26':source('DPCERA3M086SBEA',seq(200))};
 const out=normalizeInflation30Inputs({sources,now,asOf});
 assert.ok(out.rows['28'].referenceYoy.length<12);
 assert.ok(out.result.missingFactors.includes('28'));
 assert.equal(out.result.score,null);
});
test('short reference, exact lag gap, future storage and duplicate rows remain missing',()=>{
 const short=seq(21,2025),good=seq(200);
 const sources={'28':source('MTM/TI',short),'29':source('GMF',good),'24':source('WPSFD4',good),
 '5':source('WPU1017',[...good,good.at(-1)]),'6':{...source('WPU102502',good),sourceStoredAt:'2026-12-04T00:00:00Z'}};
 const out=normalizeInflation30Inputs({sources,now,asOf});
 assert.ok(out.result.missingFactors.includes('28'));assert.ok(out.result.missingFactors.includes('5'));assert.ok(out.result.missingFactors.includes('6'));
});
test('aligned dependency input is explicit; unrelated latest values cannot alter factor',()=>{
 const ref=Array.from({length:12},(_,i)=>i-6);
 const rows={'29':{status:'READY',yoy:2,alignedDemandYoy:3,referenceYoy:ref},'26':{status:'READY',yoy:100}};
 const a=calculateInflation30({rows}).indicators.find(x=>x.id==='29').score;
 rows['26'].yoy=-100;
 assert.equal(calculateInflation30({rows}).indicators.find(x=>x.id==='29').score,a);
 delete rows['29'].alignedDemandYoy;
 assert.equal(calculateInflation30({rows}).indicators.find(x=>x.id==='29').score,null);
});
