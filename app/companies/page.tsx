import type {Metadata} from 'next';
import {env} from 'cloudflare:workers';
import SiteHeader from '@/components/site-header';
import CompanyListView from './company-list-view';
import {loadCompanies} from './company-data';
import './companies.css';

export const metadata:Metadata={
 title:'기업 | ZGmini',
 description:'기업 목록',
 alternates:{canonical:'/companies/'},
 robots:{index:false,follow:true},
};

export const dynamic='force-dynamic';
export default async function CompaniesPage(){
 const db=(env as unknown as {DB_CORE?:D1Database;DB?:D1Database})?.DB_CORE??env?.DB;
 const companies=await loadCompanies(db);
 return <><SiteHeader/><main className="zg-company-page"><section className="zg-container zg-company-frame">
  <CompanyListView entries={companies}/>
 </section></main></>;
}
