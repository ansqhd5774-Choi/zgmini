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
 try {
  const result=await db.prepare('SELECT cik,ticker,exchange,sector_code FROM company_universe_v4').all();
  const sectors=new Map<string,string>();
  for(const row of result.results??[]){
   if(typeof row.sector_code==='string'&&/^[A-Za-z0-9_-]{1,32}$/.test(row.sector_code))sectors.set([row.cik,row.ticker,row.exchange].join('|'),row.sector_code);
  }
  return entries.map(e=>({...e,sectorCode:sectors.get([e.cik,e.ticker,e.exchange].join('|'))}));
 }catch{return entries;}
}
