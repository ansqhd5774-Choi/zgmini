import {readCompanyV4,readTargetPriceV4,readTargetPriceSeriesV4,readCompanyQuarterSeriesV4,readForm4V4,readFinancialPeriodsV4,readPeerAxesV4} from '../../../lib/company-analysis-v4/public-read.mjs';
import type {Metadata} from 'next';
import {filing as fallback} from './filing-snapshot';
import {env} from 'cloudflare:workers';
import {readIonqPublic} from '../../../lib/ionq-filing-public.mjs';
import {readIonqSubmissions} from '../../../lib/ionq-submissions-public.mjs';
import {readIonqSupplemental} from '../../../lib/ionq-supplemental-public.mjs';
import {readIonqHistory} from '../../../lib/ionq-financial-history-public.mjs';
import CompanyDetail,{type StoredFiling} from '../company-detail';
import type {HistoryData,SupplementalData} from '../company-financial-history';
import {readCompanyRpo} from '../../../lib/company-rpo-public.mjs';
import {companyRouteIdentity} from '../../../lib/company-detail-route.mjs';
import '../companies.css';
import './ionq.css';

export const metadata:Metadata={
 title:'아이온큐(IONQ) | ZGmini',
 description:'아이온큐 기업 정보와 SEC 공시 기준 재무 정보',
 alternates:{canonical:'/companies/ionq/'},
 robots:{index:false,follow:true},
};

export const dynamic='force-dynamic';

export default async function IonqPage(){
 const db=(env as unknown as {DB_CORE?:D1Database;DB?:D1Database})?.DB_CORE??env?.DB;
 const identity=companyRouteIdentity({ticker:fallback.ticker,cik:fallback.cik,exchange:'NYSE'});
 const [stored,history,supplemental,submissionsData,rpo]=await Promise.all([readIonqPublic(db),readIonqHistory(db),readIonqSupplemental(db),readIonqSubmissions(db),readCompanyRpo(db,identity)]);
 const asOf=new Date().toISOString().slice(0,10);
 const [v4,targetPrice,targetPriceSeries,quarterSeries,form4]=await Promise.all([readCompanyV4(db,fallback.cik,asOf),readTargetPriceV4(db,fallback.cik,asOf),readTargetPriceSeriesV4(db,fallback.cik,asOf),readCompanyQuarterSeriesV4(db,fallback.cik,asOf),readForm4V4(db,fallback.cik,asOf)]);
 const [quarters,years,peerAxes]=await Promise.all([readFinancialPeriodsV4(db,fallback.cik,asOf,'Q'),readFinancialPeriodsV4(db,fallback.cik,asOf,'Y'),v4?readPeerAxesV4(db,fallback.cik,v4.as_of_date):null]);
 return <CompanyDetail quarters={quarters} years={years} peerAxes={peerAxes} v4={v4} targetPrice={targetPrice} targetPriceSeries={targetPriceSeries} quarterSeries={quarterSeries} form4={form4} exchange="NYSE" company={fallback} rpo={rpo} fallback={fallback} stored={stored as StoredFiling|null} history={history as unknown as HistoryData|null} supplemental={supplemental as unknown as SupplementalData|null} submissions={submissionsData?.filings??fallback.submissions}/>;
}
