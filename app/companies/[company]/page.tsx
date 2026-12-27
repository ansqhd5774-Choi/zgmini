import {readCompanyV4,readTargetPriceV4,readTargetPriceSeriesV4,readCompanyQuarterSeriesV4,readForm4V4,readFinancialPeriodsV4,readPeerAxesV4} from '../../../lib/company-analysis-v4/public-read.mjs';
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
 const db=(env as unknown as {DB_CORE?:D1Database;DB?:D1Database})?.DB_CORE??env?.DB;
 const {company}=await params;
 const companies=await loadCompanies(db);
 const resolved=resolveCompanyDetailRoute(companies,company);
 if(!resolved||company==='ionq')notFound();
 const {entry,identity}=resolved;
 const [history,submissionsData,rpo]=await Promise.all([readCompanyHistory(db,identity),readCompanySubmissions(db,identity),readCompanyRpo(db,identity)]);
 const asOf=new Date().toISOString().slice(0,10);
 const [v4,targetPrice,targetPriceSeries,quarterSeries,form4]=await Promise.all([readCompanyV4(db,identity.cik,asOf),readTargetPriceV4(db,identity.cik,asOf),readTargetPriceSeriesV4(db,identity.cik,asOf),readCompanyQuarterSeriesV4(db,identity.cik,asOf),readForm4V4(db,identity.cik,asOf)]);
 const [quarters,years,peerAxes]=await Promise.all([readFinancialPeriodsV4(db,identity.cik,asOf,'Q'),readFinancialPeriodsV4(db,identity.cik,asOf,'Y'),v4?readPeerAxesV4(db,identity.cik,v4.as_of_date):null]);
 return <CompanyDetail quarters={quarters} years={years} peerAxes={peerAxes} v4={v4} targetPrice={targetPrice} targetPriceSeries={targetPriceSeries} quarterSeries={quarterSeries} form4={form4} exchange={identity.exchange} company={{name:entry.nameKo,ticker:identity.ticker,cik:identity.cik}} rpo={rpo} history={history as unknown as HistoryData|null} submissions={submissionsData?.filings??null}/>;
}
