import type {Metadata} from 'next';
import {filing as fallback} from './filing-snapshot';
import {env} from 'cloudflare:workers';
import {readIonqPublic} from '../../../lib/ionq-filing-public.mjs';
import {readIonqSubmissions} from '../../../lib/ionq-submissions-public.mjs';
import {readIonqSupplemental} from '../../../lib/ionq-supplemental-public.mjs';
import {readIonqHistory} from '../../../lib/ionq-financial-history-public.mjs';
import CompanyDetail,{type StoredFiling} from '../company-detail';
import type {HistoryData,SupplementalData} from '../company-financial-history';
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
 const [stored,history,supplemental,submissionsData]=await Promise.all([readIonqPublic(env?.DB),readIonqHistory(env?.DB),readIonqSupplemental(env?.DB),readIonqSubmissions(env?.DB)]);
 return <CompanyDetail company={fallback} fallback={fallback} stored={stored as StoredFiling|null} history={history as unknown as HistoryData|null} supplemental={supplemental as unknown as SupplementalData|null} submissions={submissionsData?.filings??fallback.submissions}/>;
}
