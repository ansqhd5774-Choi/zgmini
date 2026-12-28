import {paidDates,readPaidDaily,readPaidProjection} from '../pc-writer/marketparquet-paid-store.mjs';
import {isMarketSession} from '../../lib/market-score/breadth-b1-r3-calendar.mjs';
import {parquetReadObjects} from 'hyparquet';
export async function collectIonqReplayInput(base){
 const from='2025-10-01',to='2026-12-24';
 const available=new Set(paidDates(base,'stock_daily'));
 const sessions=[],candles=[],proofs=[],missing=[];
 for(let ms=Date.parse(from);ms<=Date.parse(to);ms+=86400000){
  const date=new Date(ms).toISOString().slice(0,10),open=isMarketSession(date);
  sessions.push({date,open});
  if(!open){if(available.has(date))missing.push({date,code:'UNEXPECTED_ARCHIVE_SESSION'});continue;}
  if(!available.has(date)){missing.push({date,code:'ARCHIVE_MISSING'});continue;}
  const rows=readPaidProjection(base,'stock_daily',date);
  const projected=rows.find(r=>r.symbol==='IONQ');
  const {bytes,receipt}=readPaidDaily(base,'stock_daily',date);
  const raw=await parquetReadObjects({file:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)});
  const matches=raw.filter(r=>r.symbol==='IONQ');
  const row=matches.length===1?matches[0]:null;
  if(!projected||!row||row.close!==projected.close||row.volume!==projected.volume){missing.push({date,code:'IONQ_PROJECTION_MISMATCH'});continue;}
  if(!row||![row.open,row.high,row.low,row.close].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(row.volume)||row.volume<0){missing.push({date,code:'IONQ_OHLCV_MISSING'});continue;}
  candles.push({date,timestamp:date+'T22:00:00.000Z',open:row.open,high:row.high,low:row.low,close:row.close,volume:row.volume,currency:'USD'});
  proofs.push({date,sha256:receipt.sha256,projectionSha256:receipt.projectionSha256});
 }
 return {calendar:{source:'ZGMINI breadth-b1-r3-calendar (rule-based; independent exchange verification pending)',sessions},candles,proofs,missing,complete:missing.length===0};
}
