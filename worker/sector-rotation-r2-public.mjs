import {publicFeedStore} from './public-feed-store.mjs';
import {PUBLIC_DISPLAY_MAX_AGE_MS} from './public-display-freshness.mjs';
const key='sector-rotation-index-r2';
const version='SECTOR-ROTATION-R2-ACTIVITY-7-85-15';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const validScore=s=>typeof s==='number'&&Number.isFinite(s)&&s>=0&&s<=100;
export async function readSectorRotationR2(db,{now=Date.now(),store=publicFeedStore(db)}={}){
 const headers={'cache-control':'no-store','x-data-source':'STORED','x-robots-tag':'noindex','x-content-type-options':'nosniff'};
 let row;try{row=await store.readOutput(key)}catch{}
 const b=row?.body,h=b?.history;
 const valid=b?.version===version&&b.status==='READY'&&validDate(b.observationDate)&&validScore(b.score)&&Array.isArray(h)&&h.length>0&&h.every((r,i)=>validDate(r?.date)&&(!i||r.date>h[i-1].date)&&(r.status==='READY'?validScore(r.score):r.status==='INSUFFICIENT_HISTORY'&&r.score===null))&&h.at(-1).date===b.observationDate&&h.at(-1).score===b.score&&h.at(-1).status==='READY';
 if(!valid||!Number.isSafeInteger(row.storedAt)||row.storedAt>now||Date.parse(b.observationDate+'T00:00:00Z')>now||now-Date.parse(b.observationDate+'T23:59:59Z')>=PUBLIC_DISPLAY_MAX_AGE_MS)return Response.json({status:'unavailable',history:[]},{status:503,headers});
 return Response.json({version,status:'READY',observationDate:b.observationDate,score:b.score,history:h.map(({date,score,status})=>({date,score,status}))},{headers});
}
