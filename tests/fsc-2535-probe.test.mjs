import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchFscRows,summarizeOptions,probeIndexHistory,probeEquities,probeOptionContinuity,probeKonexContinuity,summarizeKonexIndices} from '../scripts/pc-writer/fsc-2535-probe.mjs';
const env={FSC_API_KEY:'fixture%2Bkey'};
const date='20260807';
const row=(side,id,volume)=>({basDt:date,prdCtg:'파생 옵션 코스피200',itmsNm:'코스피200 '+side+' 202608 625.0',isinCd:id,trqu:volume});
const reply=(page,total,item)=>({ok:true,json:async()=>({response:{header:{resultCode:'00'},body:{pageNo:page,totalCount:total,items:{item}}}})});
test('pagination and key encoding',async()=>{const x=await fetchFscRows(env,'options',{basDt:date},{pageSize:1,fetchImpl:async u=>{assert.equal(u.searchParams.get('serviceKey'),'fixture+key');const p=Number(u.searchParams.get('pageNo'));return reply(p,2,row('C',String(p),'0'))}});assert.equal(x.rows.length,2);assert.equal(x.requests,2)});
test('missing page rejected',async()=>{await assert.rejects(fetchFscRows(env,'options',{}, {fetchImpl:async()=>reply(1,2,[])}),/FSC_INCOMPLETE/)});
test('changing total rejected',async()=>{await assert.rejects(fetchFscRows(env,'options',{}, {fetchImpl:async u=>{const p=Number(u.searchParams.get('pageNo'));return reply(p,p===1?2:3,row('C',String(p),'0'))}}),/FSC_PAGE_CONTRACT/)});
test('put call ratio and valid zero',()=>{assert.equal(summarizeOptions([row('P','p','0'),row('C','c','10')],date).ratio,0)});
test('zero denominator unavailable',()=>{assert.equal(summarizeOptions([row('P','p','1'),row('C','c','0')],date).ratio,null)});
test('duplicate rejected',()=>assert.throws(()=>summarizeOptions([row('P','p','1'),row('C','p','2')],date),/FSC_DUPLICATE/));
test('missing volume rejected',()=>assert.throws(()=>summarizeOptions([row('P','p',null)],date),/FSC_VOLUME_INVALID/));
test('unknown side blocks ratio',()=>assert.equal(summarizeOptions([row('X','x','1'),row('P','p','1'),row('C','c','2')],date).ratio,null));
test('wrong date rejected',()=>assert.throws(()=>summarizeOptions([row('P','p','1')],'20260806'),/FSC_DATE_MISMATCH/));
test('history counts valid dates',async()=>{const x=await probeIndexHistory(env,'bond','test','20260101','20270101',{fetchImpl:async()=>reply(1,1,{idxNm:'test',basDt:date,totBnfIdxClpr:'100'})});assert.equal(x.observations,1);assert.equal(x.meets1030,false)});
test('history missing value rejected',async()=>await assert.rejects(probeIndexHistory(env,'bond','test','20260101','20270101',{fetchImpl:async()=>reply(1,1,{idxNm:'test',basDt:date})}),/FSC_HISTORY_CONTRACT/));

test('FSC padded and grouped strikes preserve volume ratio',()=>{const p={...row('P','p','30'),itmsNm:'코스피200 P 202701   605.0'},c={...row('C','c','20'),itmsNm:'코스피200 C 202701 1,002.5'};const x=summarizeOptions([p,c],date);assert.equal(x.ratio,1.5);assert.equal(x.unknown.length,0)});
test('malformed grouping blocks ratio',()=>{const p={...row('P','p','30'),itmsNm:'코스피200 P 202701 1,00.0'};assert.equal(summarizeOptions([p,row('C','c','20')],date).ratio,null)});

const equity=(market,id)=>({basDt:date,mrktCtg:market,isinCd:id,clpr:'100',hipr:'110',lopr:'90',mkp:'100',trqu:'0',vs:'-1'});
test('equity pagination separates markets',async()=>{
 const x=await probeEquities(env,date,{pageSize:1,fetchImpl:async u=>{assert.match(u.pathname,/getStockPriceInfo_V3$/);const p=Number(u.searchParams.get('pageNo'));return reply(p,2,equity(p===1?'KOSPI':'KOSDAQ',String(p)))}});
 assert.deepEqual(x.markets,{KOSPI:1,KOSDAQ:1});assert.equal(x.requests,2);
});
test('equity missing market rejected',async()=>assert.rejects(probeEquities(env,date,{fetchImpl:async()=>reply(1,1,equity('KOSPI','a'))}),/FSC_EQUITY_MARKET_MISSING/));
test('equity duplicate rejected',async()=>assert.rejects(probeEquities(env,date,{fetchImpl:async()=>reply(1,2,[equity('KOSPI','a'),equity('KOSDAQ','a')])}),/FSC_EQUITY_ID_DATE/));
test('equity missing field rejected',async()=>assert.rejects(probeEquities(env,date,{fetchImpl:async()=>reply(1,1,{...equity('KOSPI','a'),hipr:null})}),/FSC_EQUITY_FIELD/));
const calendar=[{idxNm:'코스피',basDt:'20260806'},{idxNm:'코스피',basDt:date}];
test('option continuity counts missing day and requests',async()=>{
 const x=await probeOptionContinuity(env,'20260806','20260808',{fetchImpl:async u=>u.pathname.includes('getStockMarketIndex')?reply(1,2,calendar):u.searchParams.get('basDt')===date?reply(1,2,[row('P','p','1'),row('C','c','2')]):reply(1,0,[])});
 assert.equal(x.expected,2);assert.equal(x.observed,1);assert.deepEqual(x.missing,['20260806']);assert.equal(x.requests,3);
});
test('option continuity duplicate calendar rejected',async()=>assert.rejects(probeOptionContinuity(env,'20260806','20260808',{fetchImpl:async()=>reply(1,2,[calendar[0],calendar[0]])}),/FSC_CALENDAR_LIMIT/));
test('option continuity complete',async()=>{
 const x=await probeOptionContinuity(env,'20260806','20260808',{fetchImpl:async u=>u.pathname.includes('getStockMarketIndex')?reply(1,2,calendar):reply(1,2,[row('P','p','1'),row('C','c','2')].map(r=>({...r,basDt:u.searchParams.get('basDt')})))});
 assert.equal(x.observed,2);assert.deepEqual(x.missing,[]);
});

test('option continuity cumulative budget blocks extra HTTP request',async()=>{let calls=0;await assert.rejects(probeOptionContinuity(env,'20260806','20260808',{maxRequests:2,fetchImpl:async u=>{calls++;return u.pathname.includes('getStockMarketIndex')?reply(1,2,calendar):reply(1,0,[])}}),/FSC_REQUEST_BUDGET_EXHAUSTED/);assert.equal(calls,2)});
test('option continuity rejects excessive budget before network',async()=>{let calls=0;await assert.rejects(probeOptionContinuity(env,'20260806','20260808',{maxRequests:2001,fetchImpl:async()=>{calls++}}),/FSC_REQUEST_BUDGET/);assert.equal(calls,0)});

test('KONEX sample counts traded rows and field coverage without changing existing markets',async()=>{const k={...equity('KONEX','k'),trqu:'5',trPrc:'500',mrktTotAmt:'10000',lstgStCnt:'100'};const x=await probeEquities(env,date,{fetchImpl:async()=>reply(1,4,[equity('KOSPI','a'),equity('KOSDAQ','b'),k,equity('KONEX','l')])});assert.deepEqual(x.markets,{KOSPI:1,KOSDAQ:1});assert.equal(x.konex.count,2);assert.equal(x.konex.traded,1);assert.equal(x.konex.validFields.trPrc,1);assert.equal(x.konex.validFields.mrktTotAmt,1);assert.equal(x.other,0);assert.equal(x.publicationAllowed,false)});
test('absent KONEX does not block existing markets',async()=>{const x=await probeEquities(env,date,{fetchImpl:async()=>reply(1,2,[equity('KOSPI','a'),equity('KOSDAQ','b')])});assert.equal(x.konex.count,0);assert.equal(x.konex.validFields.clpr,0)});

test('KONEX rates separate missing, invalid and valid zero volume',async()=>{
 const rows=[equity('KOSPI','a'),equity('KOSDAQ','b'),
 {...equity('KONEX','k1'),trqu:'5',trPrc:'500'},
 {...equity('KONEX','k2'),trqu:'0',trPrc:'0'},
 {...equity('KONEX','k3'),trqu:null,trPrc:''},
 {...equity('KONEX','k4'),trqu:'-1',trPrc:'bad'}];
 const x=await probeEquities(env,date,{fetchImpl:async()=>reply(1,rows.length,rows)});
 assert.deepEqual(x.markets,{KOSPI:1,KOSDAQ:1});
 assert.equal(x.konex.count,4);assert.equal(x.konex.traded,1);
 for(const k of ['trqu','trPrc']){
  assert.equal(x.konex.validRates[k],0.5);assert.equal(x.konex.missingRates[k],0.25);assert.equal(x.konex.invalidRates[k],0.25);
  assert.equal(x.konex.missingFields[k],1);assert.equal(x.konex.invalidFields[k],1);
 }
 assert.equal(x.konex.zeroVolume,1);assert.equal(x.konex.zeroVolumeRate,0.5);
 assert.equal(x.publicationAllowed,false);
});
test('KONEX absent sample returns null rates',async()=>{
 const x=await probeEquities(env,date,{fetchImpl:async()=>reply(1,2,[equity('KOSPI','a'),equity('KOSDAQ','b')])});
 for(const rates of [x.konex.validRates,x.konex.missingRates,x.konex.invalidRates]){
  assert.equal(Object.keys(rates).length,8);assert.ok(Object.values(rates).every(v=>v===null));
 }
 assert.equal(x.konex.zeroVolume,0);assert.equal(x.konex.zeroVolumeRate,null);
});
test('KONEX unavailable volume is not zero volume',async()=>{
 const x=await probeEquities(env,date,{fetchImpl:async()=>reply(1,3,[equity('KOSPI','a'),equity('KOSDAQ','b'),{...equity('KONEX','k'),trqu:null}])});
 assert.equal(x.konex.missingRates.trqu,1);assert.equal(x.konex.validRates.trqu,0);
 assert.equal(x.konex.zeroVolume,0);assert.equal(x.konex.zeroVolumeRate,null);
});

test('KONEX continuity counts missing trading dates without proxy values',async()=>{
 const x=await probeKonexContinuity(env,'20260806','20260808',{fetchImpl:async u=>{
  if(u.pathname.includes('getStockMarketIndex'))return reply(1,2,calendar);
  const d=u.searchParams.get('basDt');
  const rows=[equity('KOSPI','a'),equity('KOSDAQ','b'),...(d===date?[equity('KONEX','k')]:[])].map(r=>({...r,basDt:d}));
  return reply(1,rows.length,rows);
 }});
 assert.equal(x.expected,2);assert.equal(x.observed,1);assert.deepEqual(x.missing,['20260806']);
 assert.equal(x.coverageRate,0.5);assert.equal(x.requests,3);assert.equal(x.observations[0].date,date);assert.equal(x.publicationAllowed,false);
});
test('KONEX continuity rejects duplicate calendar',async()=>{
 await assert.rejects(probeKonexContinuity(env,'20260806','20260808',{fetchImpl:async()=>reply(1,2,[calendar[0],calendar[0]])}),/FSC_CALENDAR_LIMIT/);
});
test('KONEX continuity enforces request budget',async()=>{
 let calls=0;
 await assert.rejects(probeKonexContinuity(env,'20260806','20260808',{maxRequests:1,fetchImpl:async()=>{calls++;return reply(1,2,calendar)}}),/FSC_REQUEST_BUDGET_EXHAUSTED/);
 assert.equal(calls,1);
});
test('KONEX index evidence distinguishes absent and invalid close',()=>{
 assert.deepEqual(summarizeKonexIndices([{name:'코스피',close:'100'}]),{provided:false,validCount:0,indices:[],publicationAllowed:false});
 const x=summarizeKonexIndices([{name:'코넥스',close:null},{name:'KONEX',close:'100'},{name:'코스닥',close:'200'}]);
 assert.equal(x.provided,true);assert.equal(x.validCount,1);assert.equal(x.indices.length,2);
});
