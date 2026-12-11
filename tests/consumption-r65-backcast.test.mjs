import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateConsumptionBackcast,consumptionBackcastStart} from '../lib/market-score/consumption-r65-backcast.mjs';
import {calculateConsumptionR65} from '../lib/market-score/consumption-r65.mjs';
const end='2026-12-11';
const ids=['realPce','realPcePerCapita','realIncome','employmentRatio','realPayroll','savingRate','consumerDebtService','consumerDelinquency','realGoods','realServices',...Array.from({length:16},(_,i)=>'category'+i)];
function fixture(){
 return {categoryIds:ids.slice(10),series:Object.fromEntries(ids.map((id,k)=>[id,Array.from({length:227},(_,j)=>{
 const observationDate=new Date(Date.UTC(2008,j,1)).toISOString().slice(0,10);
 const availableDate=new Date(Date.UTC(2008,j+1,4)).toISOString().slice(0,10);
 return {observationDate,availableDate,value:id==='employmentRatio'?60+Math.sin(j/8)+j*.002:100*Math.exp(.002*j+.02*Math.sin(j/7+k))};
 }).filter((_,j)=>!['consumerDebtService','consumerDelinquency'].includes(id)||j%3===0)]))};
}
test('bounded release date reconstruction matches unchanged daily R65 evaluation',()=>{
 const input=fixture(),before=JSON.stringify(input),current=calculateConsumptionR65(input,{asOfDate:end});
 assert.equal(current.status,'READY');
 const b=calculateConsumptionBackcast(input,{asOf:end,sourceStoredAt:Date.parse(end+'T01:00:00Z'),currentScore:current.score});
 assert.ok(b);assert.equal(b.points.length,365);assert.equal(b.points[0].date,'2025-12-11');assert.equal(b.points.at(-1).date,'2026-12-10');
 assert.equal(b.lookAheadSafe,false);
 assert.ok(b.points.every(p=>p.status==='READY'));
 assert.ok(new Set(b.points.map(p=>p.value)).size>1);
 for(const p of b.points.filter(p=>p.date.endsWith('-04')||p.date.endsWith('-05'))){
  const direct=calculateConsumptionR65(input,{asOfDate:p.date});assert.equal(p.value,direct.score);
 }
 assert.equal(JSON.stringify(input),before);
 assert.equal(calculateConsumptionBackcast(input,{asOf:end,sourceStoredAt:Date.parse(end),currentScore:current.score+1}),null);
 assert.equal(calculateConsumptionBackcast(input,{asOf:end,sourceStoredAt:Date.parse('2026-12-12'),currentScore:current.score}),null);
});
test('leap day lookback clamps to valid calendar date',()=>assert.equal(consumptionBackcastStart('2024-02-29'),'2023-02-28'));
