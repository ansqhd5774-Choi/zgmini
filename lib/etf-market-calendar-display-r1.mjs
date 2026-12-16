// #2028 daily ETF public-score display adapter; no source/DB/collector changes.
import {dayMs} from './chart-time-window-r1.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';
import {isMarketSession,latestCompletedSession} from './market-score/breadth-b1-r3-calendar.mjs';
const revisions=Object.freeze({nasdaq:['NASDAQ_ETF_FG_R2','NASDAQ_ETF_FG_GF_R1'],dow:['DOW_ETF_FG_R1','DOW_ETF_FG_GF_R1'],russell:['RUSSELL_ETF_FG_R1','RUSSELL_ETF_FG_GF_R1']});
const DAY=86400000,date=t=>new Date(t).toISOString().slice(0,10);
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
const periods=Object.freeze({'1W':'week','1M':'month','3M':'threeMonth','6M':'sixMonth','1Y':'year'});
/** @param {any} payload @param {string|null|undefined} displayDay @param {string} period @param {boolean} [failed] */
export function etfMarketCalendarDisplayWindow(payload,displayDay,period,failed=false){
 if(dayMs(displayDay)===null||!Object.hasOwn(periods,period)||payload?.status!=='READY'||!Object.hasOwn(revisions,payload.market)||!revisions[payload.market].includes(payload.revision)||dayMs(payload.observationDate)===null||!valid(payload.score)||payload.observationDate>displayDay||!Array.isArray(payload.history)||payload.history.length<1||payload.history.length>250)return null;
 const history=payload.history,last=history.at(-1);
 if(last?.date!==payload.observationDate||last.score!==payload.score||history.some((p,i)=>dayMs(p?.date)===null||!isMarketSession(p.date)||(p.score!==null&&!valid(p.score))||(i>0&&p.date<=history[i-1].date)))return null;
 // Match the same completed-session calendar used by the existing public reader.
 // End-of-KST-day bound is conservative: no current hold certification if a
 // new completed session is expected on that day but not yet published.
 const settled=latestCompletedSession(new Date(dayMs(displayDay)+15*3600000-1));
 const state=failed?'SOURCE_FAILED':last.date===settled?'MARKET_CLOSED':'UNKNOWN';
 const rows=[];
 for(let i=0;i<history.length;i++){
  const p=history[i],at=dayMs(p.date),next=history[i+1];
  let cursor=at+DAY;
  while(!isMarketSession(date(cursor)))cursor+=DAY;
  rows.push(p.score===null?{date:p.date,score:null}:{date:p.date,score:p.score,holdUntil:date(cursor-DAY)});
  // Missing sessions are null display breaks, never fabricated numeric values.
  if(next&&cursor<dayMs(next.date))rows.push({date:date(cursor),score:null});
 }
 const result=calendarScoreDisplayWindow({key:payload.market+':'+payload.revision,rows,displayDay,period,state});
 if(!result)return null;
 // Preserve short-period day labels. Long periods retain sparse month labels.
 const count=period==='1W'?4:period==='1M'?5:period==='3M'?4:7;
 const [start,end]=result.timeAxis.domain;
 const ticks=[...new Set(Array.from({length:count},(_,i)=>i===count-1?end:Math.floor((start+(end-start)*i/(count-1))/DAY)*DAY))];
 const year=displayDay.slice(0,4);
 const labels=new Map(ticks.map(t=>{const d=date(t);return [t,period==='1W'||period==='1M'?d.slice(5).replace('-','.'):period==='1Y'&&d.slice(0,4)!==year&&d.slice(5,7)==='12'?d.slice(2,4)+'.12':d.slice(5,7)];}));
 return {...result,timeAxis:{domain:result.timeAxis.domain,ticks,labels},periodDelta:result.periods[periods[period]]};
}
