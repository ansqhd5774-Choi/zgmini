import type {CompanyEntry} from './company-model';
import {readCompanyPublicDirectory,mergeCompanyPublicDirectory} from '../../lib/company-public-directory.mjs';

// UI-only entry requested by the user. No score or financial data is supplied.
export const companies: readonly CompanyEntry[] = [
 {id:'IONQ',nameKo:'아이온큐',ticker:'IONQ',cik:'0001824920',exchange:'NYSE',logoPath:'https://www.google.com/s2/favicons?domain=ionq.com&sz=64',score:null},
];

// Both public routes consume the same validated, already published directory.
export async function loadCompanies(db: Parameters<typeof readCompanyPublicDirectory>[0]):Promise<readonly CompanyEntry[]> {
 const directory=await readCompanyPublicDirectory(db);
 const entries=mergeCompanyPublicDirectory(companies,directory) as CompanyEntry[];
 if(!db?.prepare)return entries;
 const sectors=new Map<string,string>();
 try {
  const result=await db.prepare('SELECT cik,ticker,exchange,sector_code FROM company_universe_v4').all();
  for(const row of result.results??[]){
   if(typeof row.sector_code==='string'&&/^[A-Za-z0-9_-]{1,32}$/.test(row.sector_code))sectors.set([row.cik,row.ticker,row.exchange].join('|'),row.sector_code);
  }
 }catch{}
 const scoresByCik=new Map<string,{score:number|null;grade:string|null;status:string|null;history:number[]}>();
 try {
  const scoreRes=await db.prepare("SELECT cik,as_of_date,status,final_score,survival_grade FROM company_scores_v4 WHERE engine_version='v4.0.0' ORDER BY cik ASC, as_of_date ASC").all();
  for(const row of scoreRes.results??[]){
   if(typeof row.cik!=='string'||!/^\d{10}$/.test(row.cik))continue;
   const slot=scoresByCik.get(row.cik)??{score:null,grade:null,status:null,history:[]};
   const validScore=typeof row.final_score==='number'&&Number.isFinite(row.final_score)&&row.final_score>=0&&row.final_score<=100&&!['MISSING','EXCLUDED'].includes(String(row.status))?row.final_score:null;
   if(validScore!==null)slot.history.push(validScore);
   slot.score=validScore;
   slot.grade=typeof row.survival_grade==='string'?row.survival_grade:null;
   slot.status=typeof row.status==='string'?row.status:null;
   scoresByCik.set(row.cik,slot);
  }
 }catch{}
 const targetsByCik=new Map<string,number>();
 try {
  const targetRes=await db.prepare("SELECT cik,as_of_date,status,target_price FROM company_target_prices_v4 WHERE engine_version='v4.0.0' AND currency='USD' AND status='READY' ORDER BY cik ASC, as_of_date ASC").all();
  for(const row of targetRes.results??[]){
   if(typeof row.cik!=='string'||!/^\d{10}$/.test(row.cik))continue;
   if(typeof row.target_price==='number'&&Number.isFinite(row.target_price)&&row.target_price>0)targetsByCik.set(row.cik,row.target_price);
  }
 }catch{}
 return entries.map(e=>{
  const key=[e.cik,e.ticker,e.exchange].join('|');
  const sc=e.cik?scoresByCik.get(e.cik):undefined;
  const tp=e.cik?targetsByCik.get(e.cik):undefined;
  return {
   ...e,
   ...(sectors.has(key)?{sectorCode:sectors.get(key)}:{}),
   ...(sc?{score:sc.score,survivalGrade:sc.grade,scoreStatus:sc.status,scoreHistory:sc.history.slice(-8)}:{}),
   ...(tp!==undefined?{targetPrice:tp}:{}),
  };
 });
}
