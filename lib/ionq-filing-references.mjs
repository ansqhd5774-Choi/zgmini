// #1883: references used by the existing validated public financial history.
// This is not an SEC submissions feed or a complete filing inventory.
import {companySecFilingUrl} from './company-history-display.mjs';
const CIK='0001824920';
const forms=new Set(['10-Q','10-K','10-Q/A','10-K/A']);
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const keys=['quarterly','annual','cumulative','points'];
/** @param {any} history - validated canonical financial history
 * @param {{schema?:string,ticker?:string,asOf?:string,anchor?:{accession?:string,periodEnd:string,filed:string},series:{points:unknown[]}[],inputs:{points:unknown[]}[]}|null} [supplemental] - validated supplemental snapshot
 */
export function collectCompanyFilingReferences(history,supplemental=null){
 const legacy=history?.schema==='ZGMINI_IONQ_PUBLIC_HISTORY_V1'&&history.ticker==='IONQ'&&history.cik===CIK;
 if(!(legacy||history?.schema==='ZGMINI_COMPANY_PUBLIC_HISTORY_V1'&&/^\d{10}$/.test(history.cik??''))||!day(history.asOf)||!Array.isArray(history.series))return [];
 const found=new Map(),conflicts=new Set();
 const aligned=legacy&&supplemental?.schema==='ZGMINI_IONQ_SUPPLEMENTAL_V1'&&supplemental.ticker==='IONQ'&&day(supplemental.asOf)&&history.anchor?.accession===supplemental.anchor?.accession&&history.anchor?.periodEnd===supplemental.anchor?.periodEnd&&history.anchor?.filed===supplemental.anchor?.filed&&Array.isArray(supplemental.series)&&Array.isArray(supplemental.inputs);
 const groups=[{series:history.series,asOf:history.asOf},...(aligned?[{series:[...supplemental.series,...supplemental.inputs],asOf:supplemental.asOf}]:[])];
 for(const group of groups)for(const s of group.series)for(const key of keys)for(const p of s[key]??[]){
  if(p.method==='MISSING'||!Array.isArray(p.sources))continue;
  for(const src of p.sources){
   if(!/^\d{10}-\d{2}-\d{6}$/.test(src?.accession??'')||!forms.has(src.form)||!day(src.filed)||src.filed>group.asOf)continue;
   const {accession,filed,form}=src;
   const prev=found.get(accession);
   if(prev&&(prev.filed!==filed||prev.form!==form)){conflicts.add(accession);continue;}
   if(!prev)found.set(accession,{accession,filed,form,url:companySecFilingUrl(history.cik,accession)});
  }
 }
 return [...found.values()].filter(r=>!conflicts.has(r.accession)).sort((a,b)=>b.filed.localeCompare(a.filed)||b.accession.localeCompare(a.accession));
}

export function collectIonqFilingReferences(history,supplemental=null){
 if(history?.schema!=='ZGMINI_IONQ_PUBLIC_HISTORY_V1')return [];
 return collectCompanyFilingReferences(history,supplemental);
}
