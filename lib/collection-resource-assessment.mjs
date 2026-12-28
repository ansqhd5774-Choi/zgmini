// Bounded PC-local diagnostic only. Never changes transport verdict, collection
// status, calculation, retries or publication. Evidence is produced inside one
// collector invocation from its own receipts and existing stored readback.
import {createHash} from 'node:crypto';

const finite=x=>typeof x==='number'&&Number.isFinite(x);
const MONTHS=Object.freeze(['january','february','march','april','may','june','july','august','september','october','november','december']);
const endpointId=(host,pathname)=>createHash('sha256').update('GET\0'+host+'\0'+pathname).digest('hex').slice(0,32);
const futureMonth=(month,offset)=>{
 const [year,value]=month.split('-').map(Number),date=new Date(Date.UTC(year,value-1+offset,1));
 return date.toISOString().slice(0,7);
};
const orderedFutureMonths=(current,missing)=>{
 const allowed=[futureMonth(current,1),futureMonth(current,2)];
 return Array.isArray(missing)&&missing.every((m,i)=>
  allowed.includes(m)&&(i===0||allowed.indexOf(m)>allowed.indexOf(missing[i-1])));
};
const optionalRoute=(host,pathname)=>({host,id:endpointId(host,pathname)});
const month=m=>typeof m==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(m);
const shift=(m,n)=>{const [y,x]=m.split('-').map(Number);return new Date(Date.UTC(y,x-1+n,1)).toISOString().slice(0,7);};
const responseOk=s=>Number.isInteger(s)&&(s>=200&&s<300||s===304);
const statusCode=s=>Number.isInteger(s)&&s>=100&&s<=599;
const rawCounts=rows=>({ok:rows.filter(r=>responseOk(r.status)).length,failed:rows.filter(r=>statusCode(r.status)&&r.status>=400).length,unknown:rows.filter(r=>!responseOk(r.status)&&!(statusCode(r.status)&&r.status>=400)).length,total:rows.length});
const revenueTags=['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'];
const alternatives=new Set(revenueTags.slice(0,2));
const metrics=['epsGrowth','revenueGrowth','operatingMargin'];
const stable=v=>v===null||typeof v!=='object'?v:Array.isArray(v)?v.map(stable):Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])]));
const identical=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const result=(scope,rows,verified,counts)=>({version:1,scope,raw:rawCounts(rows),resource:verified?'OPTIONAL_UNAVAILABLE':'UNVERIFIED',...(verified?{verified:counts}: {})});

export function assessFedResource({currentMonth,attempts,outputVerified,source}={}){
 if(!month(currentMonth)||!Array.isArray(attempts)||attempts.length!==3)return null;
 const expected=[currentMonth,shift(currentMonth,1),shift(currentMonth,2)];
 if(attempts.some((a,i)=>!a||a.month!==expected[i]))return null;
 if(!attempts.slice(1).some(a=>a.status===404))return null;
 const current=attempts[0],missing=attempts.slice(1).filter(a=>a.status===404);
 const exactMonths=(actual,required)=>Array.isArray(actual)&&actual.length===required.length&&new Set(actual).size===actual.length&&required.every(m=>actual.includes(m));
 const covered=attempts.filter(a=>responseOk(a.status)&&a.inputVerified===true).map(a=>a.month);
 const valid=outputVerified===true&&source?.status==='READY'&&exactMonths(source.coveredMonths,covered)&&exactMonths(source.missingMonths,missing.map(a=>a.month))&&
  Array.isArray(source.coveredMonths)&&source.coveredMonths.includes(currentMonth)&&
  Array.isArray(source.missingMonths)&&missing.every(a=>source.missingMonths.includes(a.month))&&
  responseOk(current.status)&&current.inputVerified===true&&Number.isSafeInteger(current.eventCount)&&current.eventCount>0&&
  attempts.slice(1).every(a=>a.status===404||(responseOk(a.status)&&a.inputVerified===true&&source.coveredMonths.includes(a.month)));
 return result('fed_calendar',attempts,valid,{
   currentMonth,missingMonths:missing.map(a=>a.month),
   currentEvents:current.eventCount,optional404:missing.length
  });
}

export function assessFedHistoryResource({currentMonth,past404Months,outputVerified,source}={}){
 if(!month(currentMonth)||!Array.isArray(past404Months)||past404Months.length<1||past404Months.length>3)return null;
 if(new Set(past404Months).size!==past404Months.length||past404Months.some(m=>!month(m)||m>=currentMonth))return null;
 const rows=past404Months.map(m=>({month:m,status:404}));
 const valid=outputVerified===true&&source?.status==='READY'&&Array.isArray(source.coveredMonths)&&source.coveredMonths.includes(currentMonth);
 return result('fed_fomc_history',rows,valid,{
   currentMonth,missingMonths:[...past404Months].sort(),optional404:past404Months.length
  });
}

export function assessSecResource({frame,receipts,issuerRows,facts,retrievedAt}={}){
 if(!Array.isArray(receipts)||receipts.length!==9||!Array.isArray(issuerRows)||!Array.isArray(facts))return null;
 const match=typeof frame?.frame==='string'?/^CY(20\d\d)Q([1-4])$/.exec(frame.frame):null;
 if(!match||frame.priorFrame!=='CY'+(Number(match[1])-1)+'Q'+match[2])return null;
 const expectedEnd=match[1]+'-'+['03-31','06-30','09-30','12-31'][Number(match[2])-1];
 if(frame.end!==expectedEnd)return null;
 const expected=new Set();
 for(const tag of revenueTags)for(const [kind,period] of [['revenueCurrent',frame.frame],['revenuePrior',frame.priorFrame]])expected.add(kind+'|'+tag+'|'+period);
 expected.add('epsCurrent|EarningsPerShareDiluted|'+frame.frame);
 expected.add('epsPrior|EarningsPerShareDiluted|'+frame.priorFrame);
 expected.add('opCurrent|OperatingIncomeLoss|'+frame.frame);
 for(const r of receipts){const k=r?.kind+'|'+r?.tag+'|'+r?.frame;if(!expected.delete(k))return null;}
 if(expected.size)return null;
 const missing=receipts.filter(r=>r.tag==='SalesRevenueNet'&&r.status===404);
 if(!missing.length)return null;
 const allOtherOk=receipts.every(r=>(r.tag==='SalesRevenueNet'&&r.status===404)||responseOk(r.status));
 const unverified=()=>result('sec_earnings',receipts,false);
 if(!allOtherOk||!Number.isFinite(Date.parse(retrievedAt??''))||issuerRows.length<480||issuerRows.length>510)return unverified();
 // Existing upsert returns all stored facts; count only exact same invocation
 // values and provenance, not merged/stale previous observations.
 const byKey=new Map();for(const f of facts){
  if(!metrics.includes(f?.metric))continue;
  const key=f.cik+'|'+f.metric;if(byKey.has(key))return unverified();byKey.set(key,f);
 }
 const seen=new Set(),counts={epsGrowth:0,revenueGrowth:0,operatingMargin:0};
 for(const row of issuerRows){
  if(!/^\d{10}$/.test(row?.cik??'')||row.cik==='0000000000'||seen.has(row.cik))return unverified();seen.add(row.cik);
  for(const metric of metrics){
   if(!finite(row[metric]))continue;
   const f=byKey.get(row.cik+'|'+metric),p=row.provenance?.[metric];
   if(!f||f.retrieved_at!==retrievedAt||f.period_end!==frame.end||f.frame!==frame.frame||f.prior_frame!==frame.priorFrame||!finite(f.value)||f.value!==row[metric]||!p)return unverified();
   let saved;try{saved=JSON.parse(f.provenance_json);}catch{return unverified();}
   if(!identical(p,saved))return unverified();
   if(metric==='revenueGrowth'&&(!alternatives.has(p.tag)||!p.current||!p.prior||p.currentFrame!==frame.frame||p.priorFrame!==frame.priorFrame))return unverified();
   if(metric==='epsGrowth'&&(p.tag!=='EarningsPerShareDiluted'||!p.current||!p.prior||p.currentFrame!==frame.frame||p.priorFrame!==frame.priorFrame))return unverified();
   if(metric==='operatingMargin'&&(p.operatingTag!=='OperatingIncomeLoss'||!alternatives.has(p.revenueTag)||!p.operating||!p.revenue||p.currentFrame!==frame.frame))return unverified();
   counts[metric]++;
  }
 }
 const n=issuerRows.length;
 const valid=counts.epsGrowth/n>=0.8&&counts.revenueGrowth/n>=0.8&&counts.operatingMargin>0;
 return result('sec_earnings',receipts,valid,{
   frame:frame.frame,priorFrame:frame.priorFrame,missingFrames:missing.map(r=>r.frame),
   issuerCount:n,epsCount:counts.epsGrowth,revenueCount:counts.revenueGrowth,marginCount:counts.operatingMargin,optional404:missing.length
  });
}

// Only these fixed aggregate fields cross the existing local report/log boundary.
export function safeResourceAssessment(v){
 if(v?.version!==1||!['fed_calendar','fed_fomc_history','sec_earnings'].includes(v.scope)||!['OPTIONAL_UNAVAILABLE','UNVERIFIED'].includes(v.resource))return null;
 const r=v.raw,keys=['ok','failed','unknown','total'];
 const validTotal=v.scope==='fed_fomc_history'?r?.total>=1&&r?.total<=3:r?.total===(v.scope==='fed_calendar'?3:9);
 if(!r||!keys.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)||!validTotal||r.ok+r.failed+r.unknown!==r.total)return null;
 const out={version:1,scope:v.scope,raw:Object.fromEntries(keys.map(k=>[k,r[k]])),resource:v.resource};
 if(v.resource==='OPTIONAL_UNAVAILABLE'){
  const a=v.verified,fields=v.scope==='fed_calendar'?['currentEvents','optional404']:v.scope==='fed_fomc_history'?['optional404']:['issuerCount','epsCount','revenueCount','marginCount','optional404'];
  const maxOptional=v.scope==='fed_fomc_history'?3:2;
  if(!a||!fields.every(k=>Number.isSafeInteger(a[k])&&a[k]>0&&a[k]<=10000)||a.optional404>maxOptional||a.optional404!==r.failed||r.unknown!==0)return null;
  let routes=[];
  if(v.scope==='fed_calendar'){
   if(!month(a.currentMonth)||!Array.isArray(a.missingMonths)||a.missingMonths.length!==a.optional404||
      new Set(a.missingMonths).size!==a.missingMonths.length||
      !orderedFutureMonths(a.currentMonth,a.missingMonths))return null;
   routes=a.missingMonths.map(m=>{
    const [year,monthNumber]=m.split('-').map(Number);
    return optionalRoute('www.federalreserve.gov',`/newsevents/${year}-${MONTHS[monthNumber-1]}.htm`);
   });
  }else if(v.scope==='fed_fomc_history'){
   if(!month(a.currentMonth)||!Array.isArray(a.missingMonths)||a.missingMonths.length!==a.optional404||
      new Set(a.missingMonths).size!==a.missingMonths.length||
      a.missingMonths.some((m,i)=>!month(m)||m>=a.currentMonth||(i>0&&m<=a.missingMonths[i-1])))return null;
   routes=a.missingMonths.map(m=>{
    const [year,monthNumber]=m.split('-').map(Number);
    return optionalRoute('www.federalreserve.gov',`/newsevents/${year}-${MONTHS[monthNumber-1]}.htm`);
   });
  }else{
   const match=typeof a.frame==='string'?/^CY(20\d\d)Q([1-4])$/.exec(a.frame):null;
   if(!Array.isArray(a.missingFrames)||a.missingFrames.length!==a.optional404||
      new Set(a.missingFrames).size!==a.missingFrames.length||
      a.missingFrames.some(frame=>![a.frame,a.priorFrame].includes(frame)))return null;
   if(!match||a.priorFrame!=='CY'+(Number(match[1])-1)+'Q'+match[2]||
      a.issuerCount<480||a.issuerCount>510||a.epsCount/a.issuerCount<0.8||
      a.revenueCount/a.issuerCount<0.8||['epsCount','revenueCount','marginCount'].some(k=>a[k]>a.issuerCount))return null;
   routes=a.missingFrames.map(frame=>
    optionalRoute('data.sec.gov',`/api/xbrl/frames/us-gaap/SalesRevenueNet/USD/${frame}.json`));
  }
  if(routes.length!==a.optional404||routes.some(x=>!/^[a-f0-9]{32}$/.test(x.id)))return null;
  out.verified=Object.fromEntries([...fields,...(v.scope==='sec_earnings'?['frame','priorFrame','missingFrames']:['currentMonth','missingMonths'])].map(k=>[k,a[k]]));
  out.optionalUnavailableRoutes=routes;
 }
 return out;
}
