// Research-only regression; run with node --test.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compareEtfMarketCandidates,evaluateCandidateRegimes} from '../lib/etf-market-fear-greed-r3-research.mjs';
import {marketEtfSymbols,calculateEtfMarketHistory} from '../lib/etf-market-fear-greed-r2.mjs';
const sessions=Array.from({length:753},(_,i)=>new Date(Date.UTC(2023,0,1+i)).toISOString().slice(0,10));
for(const market of ['nasdaq','dow','russell']){
 for(const scenario of ['flat','mixed','crash','missing']){
  test(market+' '+scenario,()=>{
   const symbols=marketEtfSymbols(market);
   const observations=new Map(sessions.map((d,i)=>[d,Object.fromEntries(symbols.map((s,j)=>[s,{close:scenario==='flat'?100:100*Math.exp(.0005*i+.03*Math.sin(i/13+j*.2)+(scenario==='crash'&&i>740?-.035*(i-740):0)),volume:1000+i%13*50}]))]));
   if(scenario==='missing')delete observations.get(sessions.at(-1))[symbols[0]];
   const input={sessions,observations,market},r=compareEtfMarketCandidates(input),old=calculateEtfMarketHistory(input);
   assert.equal(r.publicationAllowed,false);
   assert.equal(r.points.length,250);
   for(const [i,p] of r.points.entries()){
    assert.equal(p.A,old.points[i].score);
    for(const k of ['A','B','C','D','E'])assert.ok(p[k]===null||(Number.isFinite(p[k])&&p[k]>=0&&p[k]<=100));
    if(scenario==='flat')for(const k of ['A','B','C','D','E'])assert.equal(p[k],50);
   }
   if(scenario==='missing'){assert.equal(r.status,'PARTIAL');for(const k of ['A','B','C','D','E'])assert.equal(r.points.at(-1)[k],null);}
   else assert.equal(r.status,'CANDIDATE');
   if(scenario==='crash')assert.ok(r.points.at(-1).E<50);
   assert.deepEqual(compareEtfMarketCandidates({...input,sessions:sessions.slice(0,-1),outputDays:249}).points,r.points.slice(0,-1));
  });
 }
}

test('regime evaluation uses fixed chronological split, common valid rows and trailing prices',()=>{
 const points=sessions.slice(-250).map(date=>({date,A:20,B:30,C:40,D:50,E:60}));
 const observations=new Map(sessions.map((date,i)=>[date,{X:{close:100*Math.exp(i<630?i*.004:630*.004-(i-630)*.015)}}]));
 const result=evaluateCandidateRegimes(points,sessions,observations,'X');
 assert.equal(result.development.expected,150);
 assert.equal(result.holdout.expected,100);
 assert.equal(result.development.pairedCount,150);
 assert.equal(result.holdout.pairedCount,100);
 assert.ok(result.development.counts.riskOn>0);
 assert.ok(result.holdout.counts.stress>0);
 assert.equal(result.holdout.models.A.stressFearRate,1);
 assert.equal(result.holdout.models.B.stressFearRate,0);
 assert.equal(result.automaticSelection,false);
 points[0].E=null;
 assert.equal(evaluateCandidateRegimes(points,sessions,observations,'X').development.pairedCount,149);
});
test('flat regime evidence cannot select a winner',()=>{
 const points=sessions.slice(-250).map(date=>({date,A:50,B:50,C:50,D:50,E:50}));
 const observations=new Map(sessions.map(date=>[date,{X:{close:100}}]));
 const result=evaluateCandidateRegimes(points,sessions,observations,'X');
 assert.equal(result.holdout.counts.other,100);
 assert.equal(result.holdout.sufficientRegimeDays,false);
 assert.equal(result.holdout.models.A.regimeSeparation,null);
});
