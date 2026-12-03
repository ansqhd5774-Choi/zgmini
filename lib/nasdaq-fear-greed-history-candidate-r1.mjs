// Offline batch orchestration, preserving every requested session and missing-data gap.
import {calculateNasdaqFearGreed,LOOKBACK} from './nasdaq-fear-greed-candidate-r1.mjs';

const RAW_WINDOW=253;
const MIN_SESSIONS=RAW_WINDOW+LOOKBACK;
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;

export function buildNasdaqCandidateHistory({sessions,buildRaw,outputDays=250}={}){
 if(!Array.isArray(sessions)||sessions.some((d,i)=>!validDay(d)||(i>0&&d<=sessions[i-1]))||
    !Number.isSafeInteger(outputDays)||outputDays<1||outputDays>2000||typeof buildRaw!=='function')
  throw Error('NASDAQ_HISTORY_INPUT_INVALID');
 const minimumSessions=MIN_SESSIONS+outputDays-1;
 if(sessions.length<minimumSessions)return {status:'UNAVAILABLE',minimumSessions,availableSessions:sessions.length,points:[],reason:'INSUFFICIENT_SESSION_HISTORY'};
 const days=sessions.slice(-minimumSessions);
 const raw=[],points=[],reasons={};
 for(let i=RAW_WINDOW-1;i<days.length;i++){
  const date=days[i],window=days.slice(i-RAW_WINDOW+1,i+1);
  // One raw calculation per session. A missing session remains in the
  // normalization window, rather than silently moving the baseline backward.
  let observation;
  try{observation=buildRaw({date,sessions:window});}catch{observation=null;}
  const current=observation?.date===date&&observation.status==='CANDIDATE'
   ?{date,values:observation.values}:{date,values:null};
  if(i>=MIN_SESSIONS-1){
   const score=calculateNasdaqFearGreed(current,raw);
   const reason=score.score===null?(current.values===null?(observation?.reason||'RAW_INPUT_UNAVAILABLE'):score.reason):null;
   if(reason)reasons[reason]=(reasons[reason]??0)+1;
   points.push({date,score:score.score,status:score.status,reason});
  }
  raw.push(current);
  if(raw.length>LOOKBACK)raw.shift();
 }
 const ready=points.filter(p=>p.score!==null).length;
 return {status:ready===points.length?'CANDIDATE':ready?'PARTIAL':'UNAVAILABLE',minimumSessions,availableSessions:sessions.length,ready,points,reasons,publicationAllowed:false};
}
