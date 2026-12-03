import type {Metadata} from 'next';
import SiteHeader from '@/components/site-header';
import CompanyDirectory from './company-directory';
import {companies} from './company-data';
import './companies.css';

export const metadata:Metadata={
 title:'기업 | ZGmini',
 description:'기업 목록 및 기업 정보',
 alternates:{canonical:'/companies/'},
 robots:{index:false,follow:true},
};

export default function CompaniesPage(){
 return <><SiteHeader/><main className="zg-company-page"><section className="zg-company-frame">
  <h1>기업</h1><CompanyDirectory entries={companies}/>
 </section></main></>;
}
