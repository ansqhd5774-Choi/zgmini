import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateRev7,REV7_FACTORS} from '../worker/korea-rev7-engine.mjs';
import {fetchRev7Date} from '../worker/korea-rev7-provider.mjs';

const date='20260915';
const response=body=>Response.json(body);
const rows=items=>({response:{header:{resultCode:'00'},body:{totalCount:items.length,pageNo:1,items:{item:items}}}});
const bok=value=>({StatisticSearch:{list_total_count:1,row:[{TIME:date,DATA_VALUE:String(value)}]}});

function fixtureFetch(calls) {
  return async url=>{
    const u=new URL(url);
    calls.push(u.pathname+u.search);
    if(u.hostname==='ecos.bok.or.kr')throw Error('unexpected ECOS call');
    if(u.pathname.endsWith('/getGrantingOfCreditBalanceInfo'))return response(rows([{basDt:date,crdTrFingScrs:'100',crdTrFingKosdaq:'50'}]));
    if(u.pathname.endsWith('/getSecuritiesMarketTotalCapitalInfo'))return response(rows([{basDt:date,invrDpsgAmt:'200',ucolMnyVsOppsTrdRlImpt:'0'}]));
    if(u.pathname.endsWith('/getStockMarketIndex_V3')) return response(rows([{basDt:date,idxNm:'코스피',clpr:'3000',lstgMrktTotAmt:'700000000'},{basDt:date,idxNm:'코스닥',clpr:'800',lstgMrktTotAmt:'200000000'}]));
    if(u.pathname.endsWith('/getBondMarketIndex_V3')) return response(rows([
      {basDt:date,idxNm:'KTB 지수',totBnfIdxClpr:'15000'},
      {basDt:date,idxNm:'국고채프라임지수',totBnfIdxClpr:'200'},
    ]));
    if(u.pathname.endsWith('/getDerivationProductMarketIndex_V3')) return response(rows([{basDt:date,idxNm:'코스피 200 변동성지수',clpr:'22.5'}]));
    if(u.pathname.endsWith('/getOptionsPriceInfo_V3')&&u.searchParams.get('prdCtg')==='파생 옵션 코스닥150')return response(rows([
      {basDt:date,prdCtg:'파생 옵션 코스닥150',itmsNm:'코스닥150 P 202609 1200',isinCd:'KP',trqu:'20'},
      {basDt:date,prdCtg:'파생 옵션 코스닥150',itmsNm:'코스닥150 C 202609 1200',isinCd:'KC',trqu:'40'},
    ]));
    if(u.pathname.endsWith('/getOptionsPriceInfo_V3')) return response(rows([
      {basDt:date,prdCtg:'파생 옵션 코스피200',itmsNm:'코스피200 C 202609 300',isinCd:'C1',trqu:'100'},
      {basDt:date,prdCtg:'파생 옵션 코스피200',itmsNm:'코스피200 P 202609 300',isinCd:'P1',trqu:'75'},
      {basDt:date,prdCtg:'미니 옵션',itmsNm:'mini',isinCd:'M1',trqu:'999'},
    ]));
    if(u.pathname.endsWith('/getStockPriceInfo_V3')) return response(rows(Array.from({length:501},(_,i)=>({
      basDt:date,mrktCtg:'KOSPI',isinCd:String(i).padStart(6,'0'),clpr:'100',hipr:'105',lopr:'95',
      vs:i%2?'1':'-1',trqu:'1000'
    }))));
    throw Error('unexpected '+u);
  };
}
test('exact FSC/KOFIA primary series and standard KOSPI200 option are selected',async()=>{
  const calls=[];
  const out=await fetchRev7Date(date,{fscKey:'k',bokKey:'b',fetchImpl:fixtureFetch(calls)});
  assert.equal(out.status,'SUCCESS');
  assert.equal(out.fscRequestCount,8);
  assert.equal(out.marketInputs.KOSDAQ.putCallRatio,.5);
  assert.equal(out.marketInputs.KOSPI.listedMarketCap,700000000);
  assert.equal(out.marketInputs.KOSDAQ.listedMarketCap,200000000);
  assert.equal(out.bokRequestCount,0);
  assert.equal(out.rows.length,501);
  assert.equal(out.series.kospiClose,3000);
  assert.equal(out.series.vkospi200Close,22.5);
  assert.equal(out.series.ktbTotalReturn,15000);
  assert.equal(out.series.putCallRatio,.75);
  assert.equal(out.kofia.ucolMnyVsOppsTrdRlImpt,0);
  assert.equal(out.researchOnly,true);
  assert.equal(out.productionEligible,false);
});
test('non-trading day stops after KOSPI index probe',async()=>{
  const calls=[];
  const out=await fetchRev7Date('20260913',{fscKey:'k',bokKey:'b',fetchImpl:async url=>{calls.push(String(url));return response(rows([]));}});
  assert.equal(out.status,'NO_TRADING_OBSERVATION');
  assert.equal(calls.length,1);
  assert.equal(out.fscRequestCount,1);
  assert.equal(out.bokRequestCount,0);
});

test('KOFIA wrong observation date is never substituted',async()=>{const base=fixtureFetch([]);await assert.rejects(fetchRev7Date(date,{fscKey:'k',fetchImpl:async url=>new URL(url).pathname.endsWith('/getGrantingOfCreditBalanceInfo')?response(rows([{basDt:'20260914',crdTrFingScrs:100,crdTrFingKosdaq:50}])):base(url)}),/KOFIA_DATE_OR_DUPLICATE/);});
test('FSC duplicate option identity rejects snapshot',async()=>{
 const base=fixtureFetch([]);
 await assert.rejects(fetchRev7Date(date,{fscKey:'k',bokKey:'b',fetchImpl:async url=>new URL(url).pathname.endsWith('/getOptionsPriceInfo_V3')?response(rows(Array.from({length:2},()=>({basDt:date,prdCtg:'파생 옵션 코스피200',itmsNm:'코스피200 P 202609 300',isinCd:'P1',trqu:'75'})))):base(url)}),/FSC_DUPLICATE_OR_MISSING_ID/);
});

test('FSC normalized units preserve all seven legacy factor calculations',async()=>{
 const out=await fetchRev7Date(date,{fscKey:'k',bokKey:'b',fetchImpl:fixtureFetch([])});
 assert.deepEqual(out.rows[0],{date,securityId:'000000',shortCode:'000000',close:100,high:105,low:95,changeAmount:-1,shareVolume:1000});
 assert.equal(out.series.standardPutVolume,75);
 assert.equal(out.series.standardCallVolume,100);
 assert.equal(out.series.aaMinus3Y,undefined);
 assert.equal(out.series.bbbMinus3Y,undefined);
 const legacy={kospiClose:3000,vkospi200Close:22.5,ktbTotalReturn:15000,governmentPrimeTotalReturn:200,standardPutVolume:75,standardCallVolume:100,putCallRatio:.75,aaMinus3Y:3.5,bbbMinus3Y:5.5,junkSpread:2};
 const build=(fsc)=>{
  const marketRows=[],dailySeries=[];
  for(let i=0;i<800;i++){
   const d=new Date(Date.UTC(2022,0,1+i)).toISOString().slice(0,10).replaceAll('-','');
   const base=fsc?{...out.series,junkSpread:2}:legacy;
   dailySeries.push({...base,date:d,kospiClose:base.kospiClose+i+Math.sin(i),vkospi200Close:base.vkospi200Close+Math.sin(i),ktbTotalReturn:base.ktbTotalReturn+i*2,putCallRatio:base.putCallRatio+Math.sin(i)/10,junkSpread:base.junkSpread+Math.cos(i)/10});
   const row=fsc?out.rows[0]:{securityId:'000000',shortCode:'000000',close:100,high:105,low:95,changeAmount:-1,shareVolume:1000};
   marketRows.push({...row,date:d,close:row.close+i%20,high:row.high+i%20,low:row.low+i%20,changeAmount:i%3?row.changeAmount:1,shareVolume:row.shareVolume+i});
  }
  return calculateRev7({marketRows,dailySeries});
 };
 const old=build(false),next=build(true);
 assert.equal(old.status,'READY');assert.equal(next.status,'READY');
 for(const id of REV7_FACTORS){assert.ok(Number.isFinite(next.history.at(-1).factors[id].score));assert.deepEqual(next.history.map(x=>x.factors[id]),old.history.map(x=>x.factors[id]));}
 assert.deepEqual(next,old);
});

test('zero volume remains zero with valid KOFIA observations',async()=>{
 const base=fixtureFetch([]);
 const out=await fetchRev7Date(date,{fscKey:'k',bokKey:'b',fetchImpl:async url=>{
 const u=new URL(url);
 if(u.hostname==='ecos.bok.or.kr')return base(url);
 if(u.pathname.endsWith('/getStockPriceInfo_V3'))return response(rows(Array.from({length:501},(_,i)=>({basDt:date,mrktCtg:'KOSPI',isinCd:String(i),clpr:'100',hipr:'105',lopr:'95',vs:'0',trqu:'0'}))));
 return base(url);
 }});
 assert.equal(out.rows[0].shareVolume,0);assert.equal(out.rows[0].changeAmount,0);assert.equal(out.kofia.ucolMnyVsOppsTrdRlImpt,0);
});
test('duplicate daily series rejects and future observations cannot alter prior factor history',()=>{
 const series=Array.from({length:800},(_,i)=>({date:new Date(Date.UTC(2022,0,1+i)).toISOString().slice(0,10).replaceAll('-',''),kospiClose:3000+i,vkospi200Close:20+i%7,ktbTotalReturn:15000+i,putCallRatio:.75+i%5/10,junkSpread:2+i%3/10}));
 const marketRows=series.map((s,i)=>({date:s.date,securityId:'A',close:100+i%20,high:105+i%20,low:95+i%20,changeAmount:i%2?1:-1,shareVolume:1000+i}));
 assert.throws(()=>calculateRev7({dailySeries:[series[0],series[0]]}),/DUPLICATE_DAILY_SERIES_DATE/);
 const prefix=calculateRev7({dailySeries:series.slice(0,780),marketRows:marketRows.slice(0,780)});
 const full=calculateRev7({dailySeries:series,marketRows});
 assert.equal(prefix.status,'READY');assert.deepEqual(full.history.slice(0,780),prefix.history);
 const missing=calculateRev7({dailySeries:series.map((s,i)=>i===799?{...s,junkSpread:null}:s),marketRows});
 assert.equal(missing.history.at(-1).factors.junkBond.raw,null);assert.equal(missing.history.at(-1).composite,null);
});

test('missing KTB cannot be replaced by prime index',async()=>{const base=fixtureFetch([]);await assert.rejects(fetchRev7Date(date,{fscKey:'k',bokKey:'b',fetchImpl:async url=>new URL(url).pathname.endsWith('/getBondMarketIndex_V3')?response(rows([{basDt:date,idxNm:'국고채프라임지수',totBnfIdxClpr:'200'}])):base(url)}),/KTB_TOTAL_RETURN_MISSING/);});
test('blank KOFIA value cannot become successful snapshot',async()=>{const base=fixtureFetch([]);await assert.rejects(fetchRev7Date(date,{fscKey:'k',fetchImpl:async url=>new URL(url).pathname.endsWith('/getGrantingOfCreditBalanceInfo')?response(rows([{basDt:date,crdTrFingScrs:'',crdTrFingKosdaq:50}])):base(url)}),/KOFIA_MISSING/);});

 test('KONEX collection reuses equity response and remains research only',async()=>{
 const {calculateRev7Konex}=await import('../worker/korea-rev7-market-engine.mjs');
 const base=fixtureFetch([]);
 const out=await fetchRev7Date(date,{fscKey:'k',bokKey:'b',fetchImpl:async url=>{
 if(!new URL(url).pathname.endsWith('/getStockPriceInfo_V3'))return base(url);
 const json=await (await base(url)).json();const items=json.response.body.items.item;
 return response(rows([...items,{basDt:date,mrktCtg:'KONEX',isinCd:'KX1',clpr:'100',hipr:'100',lopr:'100',vs:'0',trqu:'0',mrktTotAmt:'100000'}]));
 }});
 assert.equal(out.fscRequestCount,8);assert.equal(out.rows.length,501);
 assert.equal(out.marketInputs.KONEX.rows[0].marketCap,100000);
 assert.equal(out.marketInputs.KONEX.rows[0].shareVolume,0);
 const result=calculateRev7Konex([out]);assert.equal(result.score,null);assert.equal(result.productionEligible,false);assert.equal(result.missingFactor,'putCall');
 });
