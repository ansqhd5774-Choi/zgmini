import {dayMs} from './chart-time-window-r1.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';
import {EARNINGS_RISK_HISTORY_KIND} from './market-score/earnings-recession-history-r1.mjs';

const METHOD='EARNINGS_RECESSION_DIAGNOSTIC_R1';
const FISCAL_KIND='E1_R4_STORED_PERIOD_CURRENT_VINTAGE_NOT_PIT';
const finite=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100;
const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)
 &&Number.isFinite(Date.parse(value+'T00:00:00Z'))
 &&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const quarterEnd=value=>{
 if(!date(value))return false;
 const d=new Date(value+'T00:00:00Z');
 return [2,5,8,11].includes(d.getUTCMonth())
  &&value===new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).toISOString().slice(0,10);
};

/**
 * Calendar-only projection for the separate E1-R4 earnings-recession diagnostic.
 * Both supported histories retain their own date contract: matched evaluation
 * snapshots use asOfDate; fiscal reconstruction uses financialPeriodEnd.
 */
export function earningsRiskCalendarDisplayWindow(payload,displayDay,trend,period='1Y',failed=false){
 const score=payload?.score,asOf=payload?.asOfDate,method=payload?.methodologyVersion;
 if(payload?.status!=='READY'||method!==METHOD||!finite(score)||!date(asOf)
  ||!date(displayDay)||displayDay<asOf||dayMs(displayDay)===null
  ||payload.riskFactorsMethodologyVersion!==method||!Array.isArray(trend)
  ||trend.length<1)return null;

 const fiscal=payload.riskHistoryKind===FISCAL_KIND;
 const matched=payload.riskHistoryKind===EARNINGS_RISK_HISTORY_KIND;
 if(!fiscal&&!matched)return null;
 const endpoint=fiscal?payload.riskFinancialPeriodEnd:asOf;
 if(!date(endpoint)||endpoint>asOf||(fiscal&&(
  payload.riskHistoryMode!=='CURRENT_VINTAGE_NOT_PIT'||
  payload.riskFactorsSource!=='E1_R4_STORED_PC_REPLAY'||
  !quarterEnd(endpoint)||trend.length>5
 )))return null;
 if(matched&&trend.length>32)return null;

 let previous=null;
 for(const point of trend){
  if(!date(point?.date)||point.date>endpoint||(
   fiscal?(!quarterEnd(point.date)&&point.date!==endpoint):!finite(point.score)
  )||(point.score!==null&&!finite(point.score))||
   (previous!==null&&point.date<=previous))return null;
  previous=point.date;
 }
 const last=trend.at(-1);
 if(!last||last.date!==endpoint||!finite(last.score)||Math.abs(last.score-score)>1e-8)return null;
 if(fiscal&&!quarterEnd(endpoint))return null;

 const state=failed?'SOURCE_FAILED':'UNKNOWN';
 const window=calendarScoreDisplayWindow({
  key:fiscal?'EARNINGS_RECESSION_E1_R4_FISCAL_CURRENT_VINTAGE':'EARNINGS_RECESSION_DIAGNOSTIC_R1',
  rows:trend.map(point=>({date:point.date,score:point.score})),
  displayDay,
  period,
  state,
 });
 return window?{...window,tailState:state,historyKind:payload.riskHistoryKind,sourceEndpoint:endpoint}:null;
}
