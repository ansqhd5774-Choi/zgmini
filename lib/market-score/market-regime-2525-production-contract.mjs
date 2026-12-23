export const REGIME_LABELS=Object.freeze([
 '하락세 가속','하락세 진입','하락세 확산','하락 위험 증가',
 '하락 전환','하락 조짐','상승세 약화','방향성 불확실',
 '하락세 완화','회복 조짐','회복 시작','회복세 강화',
 '회복세 확산','상승세 진입','상승세 강화','상승세 가속'
]);

const isDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
 Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const isScore=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100;

export function parseMarketScoreResponse(text,contentType=''){
 if(!contentType.includes('application/x-ndjson'))return JSON.parse(text);
 const events=text.split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
 const complete=events.findLast(event=>event?.type==='complete');
 if(!complete?.body)throw new Error('MARKET_STREAM_INCOMPLETE');
 return complete.body;
}

export function inspectMarketScore(body){
 const errors=[];
 if(body?.status!=='SUCCESS')errors.push('API_STATUS_NOT_SUCCESS');
 if(!isDate(body?.asOfDate))errors.push('API_AS_OF_DATE_INVALID');
 if(body?.overall?.status!=='READY'||!isScore(body?.overall?.score))errors.push('OVERALL_SCORE_NOT_READY');

 const regime=body?.marketRegime;
 const current=regime?.current;
 if(regime?.status!=='READY')errors.push('REGIME_NOT_READY');
 if(!current||!isDate(current.date)||current.date!==body?.asOfDate)errors.push('REGIME_CURRENT_DATE_MISMATCH');
 if(!Number.isInteger(current?.displayState)||current.displayState<1||current.displayState>REGIME_LABELS.length)errors.push('REGIME_DISPLAY_STATE_INVALID');
 if(typeof current?.provisional!=='boolean')errors.push('REGIME_PROVISIONAL_INVALID');

 const points=regime?.points;
 if(!Array.isArray(points)||points.length<11){
  errors.push('REGIME_HISTORY_TOO_SHORT');
 }else{
  let previousDate='';
  for(const point of points){
   if(!isDate(point?.date)||point.date<=previousDate){
    errors.push('REGIME_HISTORY_DATE_ORDER_INVALID');
    break;
   }
   previousDate=point.date;
   if('displayState' in point&&point.displayState!==null&&(!Number.isInteger(point.displayState)||point.displayState<1||point.displayState>16))errors.push('REGIME_HISTORY_DISPLAY_STATE_INVALID');
   if('provisional' in point&&typeof point.provisional!=='boolean')errors.push('REGIME_HISTORY_PROVISIONAL_INVALID');
   if('sourceMode' in point&&!['ACTUAL','REFERENCE_NOT_PIT'].includes(point.sourceMode))errors.push('REGIME_HISTORY_SOURCE_MODE_INVALID');
   if(!['leading','lagging','q1','q3'].every(key=>isScore(point?.[key]))||point?.q1>point?.q3){
    errors.push('REGIME_HISTORY_SCORE_INVALID');
    break;
   }
  }
  if(previousDate!==body?.asOfDate)errors.push('REGIME_HISTORY_CURRENT_DATE_MISMATCH');
 }

 const trend=body?.overall?.trend;
 if(!Array.isArray(trend)||trend.length<2)errors.push('OVERALL_TREND_TOO_SHORT');
 return {
  ok:errors.length===0,
  errors,
  diagnostics:{
   apiStatus:body?.status??null,
   asOfDate:body?.asOfDate??null,
   overallStatus:body?.overall?.status??null,
   trendCount:Array.isArray(trend)?trend.length:0,
   regimeStatus:regime?.status??null,
   currentDate:current?.date??null,
   displayState:current?.displayState??null,
   provisional:typeof current?.provisional==='boolean'?current.provisional:null,
   pointCount:Array.isArray(points)?points.length:0
  },
  summary:errors.length===0?{
   asOfDate:body.asOfDate,
   displayState:current.displayState,
   provisional:current.provisional,
   pointCount:points.length,
   trendCount:trend.length
  }:null
 };
}
