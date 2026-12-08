import {isMarketSession} from '../../lib/market-score/breadth-b1-r3-calendar.mjs';
import {priceWindowQuarantined} from '../../lib/market-score/asset-r10-price-quarantine.mjs';
import {ASSET_R10_B_CONTRACT} from '../../lib/market-score/asset-r10-breadth-contract.mjs';

const need=(ok,code)=>{if(!ok)throw Error(code);};
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&
 Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const session=d=>d!=='2025-01-09'&&isMarketSession(d);
const validPrice=p=>Number.isFinite(p)&&p>0;

// Only verified caller inputs. No collection, file access or publication authority.
export function buildMarketParquetR10QualityRows({calendar,eligibleUniverses,pricesByTicker,quarantinedWindows=[]}={}){
 need(Array.isArray(calendar)&&calendar.length>0&&calendar.every(validDate),'MP_R10_CALENDAR_INVALID');
 need(calendar.every((d,i)=>!i||d>calendar[i-1]),'MP_R10_CALENDAR_ORDER');
 need(Array.isArray(eligibleUniverses)&&pricesByTicker instanceof Map,'MP_R10_INPUT_INVALID');
 need(Array.isArray(quarantinedWindows)&&quarantinedWindows.every(q=>q&&typeof q.ticker==='string'&&q.ticker&&validDate(q.start)&&validDate(q.end)&&q.start<=q.end),'MP_R10_QUARANTINE_INVALID');
 const sessions=calendar.filter(session);
 const sessionSet=new Set(sessions);
 // A missing trading session must not silently become a shorter lookback.
 for(let d=new Date(calendar[0]+'T00:00:00Z');d.toISOString().slice(0,10)<=calendar.at(-1);d.setUTCDate(d.getUTCDate()+1)){
  const date=d.toISOString().slice(0,10);
  need(!session(date)||sessionSet.has(date),'MP_R10_CALENDAR_GAP');
 }
 let prior='';
 const rows=[];
 for(const u of eligibleUniverses){
  need(u&&validDate(u.tradeDate)&&u.tradeDate>prior,'MP_R10_UNIVERSE_DATE_ORDER');
  prior=u.tradeDate;
  need(Array.isArray(u.members)&&u.members.length>0&&u.members.every(t=>typeof t==='string'&&t.trim()===t&&t.length>0)&&new Set(u.members).size===u.members.length,'MP_R10_MEMBERS_INVALID');
  if(u.tradeDate==='2025-01-09')continue;
  need(sessionSet.has(u.tradeDate),'MP_R10_UNIVERSE_SESSION_INVALID');
  const window=sessions.slice(0,sessions.indexOf(u.tradeDate)+1).slice(-200);
  let valid200=0,above200=0;
  const missing=[];
  for(const ticker of u.members){
   const map=pricesByTicker.get(ticker);
   if(window.length!==200||priceWindowQuarantined(ticker,window)||
    quarantinedWindows.some(q=>q.ticker===ticker&&q.start<=window.at(-1)&&q.end>=window[0])||
    !(map instanceof Map)||!window.every(d=>validPrice(map.get(d)))){
    missing.push(ticker);continue;
   }
   valid200++;
   const average=window.reduce((sum,d)=>sum+map.get(d),0)/200;
   if(map.get(u.tradeDate)>average)above200++;
  }
  const members=u.members.length,coverage=valid200/members;
  rows.push({observationDate:u.tradeDate,members,valid200,above200,coverage,
   participation:coverage>=ASSET_R10_B_CONTRACT.coverageThreshold?above200/valid200:null,missing});
 }
 return rows;
}
