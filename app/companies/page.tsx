import type {Metadata} from 'next';
import {env} from 'cloudflare:workers';
import SiteHeader from '@/components/site-header';
import CompanyDirectory from './company-directory';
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
 const companies=await loadCompanies(env?.DB);
 return <><SiteHeader/><main className="zg-company-page"><section className="zg-company-frame">
  <h1>기업</h1><CompanyDirectory entries={companies}/>
 </section></main></>;
}
