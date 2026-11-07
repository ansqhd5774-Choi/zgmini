import {parseCnnIndex} from '../lib/cnn-index.mjs';
const rows=values=>Array.isArray(values)&&values.some(p=>typeof p?.date==='string'&&Number.isFinite(p.value));
const required=['corePce','cpi','ppi','unemployment','payrolls','tenYear','oil'];
const blsIds=['CUUR0000SA0','WPSFD4','LNS14000000','CES0000000001'];
const fredIds=['corePce','tenYear','oil'];
const targets={
 'market-data':new Set([...required,...blsIds,'BLS_STATUS','SUMMARY']),
 'core-pce':new Set(['FRED_PCEPILFE','BEA_CORE_PCE','ACTUAL']),
 'fear-greed':new Set(['SCORE','HISTORY'])
};
export function safeFeedFailureTargets(key,value){
 if(!Array.isArray(value)||!Object.hasOwn(targets,key))return [];
 return [...new Set(value.filter(id=>targets[key].has(id)))];
}
function fail(key,reason,ids){
 const error=Error(reason);error.feedFailureTargets=safeFeedFailureTargets(key,ids);throw error;
}
export function missingFeedOutputTargets(key,body){
 if(key==='market-data')return [...required.filter(id=>!Number.isFinite(body?.indicators?.[id]?.currentValue)||!(body.indicators[id].chart?.length>0)),...(!body?.summary?.length?['SUMMARY']:[])];
 if(key==='core-pce')return !Array.isArray(body?.actual)||!body.actual.length?['ACTUAL']:[];
 if(key==='fear-greed')return [...(!Number.isFinite(body?.score)?['SCORE']:[]),...(!Array.isArray(body?.history)||!body.history.length?['HISTORY']:[])];
 return [];
}

export function assertFeedInput(key,body,now){
 if(key==='fear-greed'){parseCnnIndex(body,now);return;}
 if(key==='market-data'){
  const bls=new Map(Array.isArray(body?.blsRows)?body.blsRows:[]);
  const fred=new Map((Array.isArray(body?.fredResults)?body.fredResults:[]).map(r=>[r.name,r]));
  const missing=[...(body?.blsStatus!=='SUCCESS'?['BLS_STATUS']:[]),...blsIds.filter(id=>!rows(bls.get(id))),...fredIds.filter(id=>!(fred.get(id)?.status==='SUCCESS'&&rows(fred.get(id)?.data)))];
  if(missing.length)fail(key,'FEED_REQUIRED_INPUT_MISSING',missing);
 }
 if(key==='core-pce'){
  const missing=[...(!rows(body?.f?.rows)?['FRED_PCEPILFE']:[]),...(!Array.isArray(body?.b?.series?.[0]?.rows)||!body.b.series[0].rows.length?['BEA_CORE_PCE']:[])];
  if(missing.length)fail(key,'FEED_REQUIRED_INPUT_MISSING',missing);
 }
}
export function assertFeedOutput(key,body){
 const missing=missingFeedOutputTargets(key,body);if(missing.length)fail(key,'FEED_REQUIRED_OUTPUT_MISSING',missing);
}
