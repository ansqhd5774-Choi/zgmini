import {notFound} from 'next/navigation';
import {env} from 'cloudflare:workers';
import {loadCompanies} from '../company-data';
import CompanyDetail from '../company-detail';
import type {HistoryData} from '../company-financial-history';
import {resolveCompanyDetailRoute} from '../../../lib/company-detail-route.mjs';
import {readCompanyHistory} from '../../../lib/ionq-financial-history-public.mjs';
import {readCompanySubmissions} from '../../../lib/ionq-submissions-public.mjs';
import {readCompanyRpo} from '../../../lib/company-rpo-public.mjs';
import '../companies.css';
import '../ionq/ionq.css';

export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:true}};
export default async function CompanyPage({params}:{params:Promise<{company:string}>}){
 const {company}=await params;
 const companies=await loadCompanies(env?.DB);
 const resolved=resolveCompanyDetailRoute(companies,company);
 if(!resolved||company==='ionq')notFound();
 const {entry,identity}=resolved;
 const [history,submissionsData,rpo]=await Promise.all([readCompanyHistory(env?.DB,identity),readCompanySubmissions(env?.DB,identity),readCompanyRpo(env?.DB,identity)]);
 return <CompanyDetail company={{name:entry.nameKo,ticker:identity.ticker,cik:identity.cik}} rpo={rpo} history={history as unknown as HistoryData|null} submissions={submissionsData?.filings??null}/>;
}
