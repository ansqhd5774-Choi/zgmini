import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchRev7Date} from '../worker/korea-rev7-provider.mjs';

const date='20260915';
const response=body=>Response.json(body);
const rows=items=>({response:{header:{resultCode:'00'},body:{totalCount:items.length,pageNo:1,items:{item:items}}}});
const bok=value=>({StatisticSearch:{row:[{TIME:date,DATA_VALUE:String(value)}]}});

function fixtureFetch(calls) {
  return async url=>{
    const u=new URL(url);
    calls.push(u.pathname+u.search);
    if(u.hostname==='ecos.bok.or.kr') {
      if(u.pathname.endsWith('/010300000')) return response(bok(3.5));
      if(u.pathname.endsWith('/010320000')) return response(bok(5.5));
      throw Error('unexpected BOK');
    }
    if(u.pathname.endsWith('/getStockMarketIndex_V3')) return response(rows([{basDt:date,idxNm:'코스피',clpr:'3000'}]));
    if(u.pathname.endsWith('/getBondMarketIndex_V3')) return response(rows([
      {basDt:date,idxNm:'KTB 지수',totBnfIdxClpr:'15000'},
      {basDt:date,idxNm:'국고채프라임지수',totBnfIdxClpr:'200'},
    ]));
    if(u.pathname.endsWith('/getDerivationProductMarketIndex_V3')) return response(rows([{basDt:date,idxNm:'코스피 200 변동성지수',clpr:'22.5'}]));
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
test('exact FSC/BOK primary series and standard KOSPI200 option are selected',async()=>{
  const calls=[];
  const out=await fetchRev7Date(date,{fscKey:'k',bokKey:'b',fetchImpl:fixtureFetch(calls)});
  assert.equal(out.status,'SUCCESS');
  assert.equal(out.fscRequestCount,5);
  assert.equal(out.bokRequestCount,2);
  assert.equal(out.rows.length,501);
  assert.equal(out.series.kospiClose,3000);
  assert.equal(out.series.vkospi200Close,22.5);
  assert.equal(out.series.ktbTotalReturn,15000);
  assert.equal(out.series.putCallRatio,.75);
  assert.equal(out.series.junkSpread,2);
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

test('ECOS wrong observation date is never substituted',async()=>{
 const base=fixtureFetch([]);
 const out=await fetchRev7Date(date,{fscKey:'k',bokKey:'b',fetchImpl:async url=>new URL(url).hostname==='ecos.bok.or.kr'?response({StatisticSearch:{row:[{TIME:'20260914',DATA_VALUE:'4'}]}}):base(url)});
 assert.equal(out.series.aaMinus3Y,null);assert.equal(out.series.bbbMinus3Y,null);assert.equal(out.series.junkSpread,null);
});
test('FSC duplicate option identity rejects snapshot',async()=>{
 const base=fixtureFetch([]);
 await assert.rejects(fetchRev7Date(date,{fscKey:'k',bokKey:'b',fetchImpl:async url=>new URL(url).pathname.endsWith('/getOptionsPriceInfo_V3')?response(rows(Array.from({length:2},()=>({basDt:date,prdCtg:'파생 옵션 코스피200',itmsNm:'코스피200 P 202609 300',isinCd:'P1',trqu:'75'})))):base(url)}),/FSC_DUPLICATE_OR_MISSING_ID/);
});
