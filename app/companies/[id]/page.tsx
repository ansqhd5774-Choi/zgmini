import {notFound} from 'next/navigation';
import SiteHeader from '@/components/site-header';
import {companies} from '../company-data';
import {validCompanyScore} from '../company-model';
import '../companies.css';

export const metadata={title:'기업 정보 | ZGmini',robots:{index:false,follow:true}};

export default async function CompanyDetailPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const company=companies.find(item=>item.id===id);
 if(!company)notFound();
 const score=validCompanyScore(company.score);
 return <><SiteHeader/><main className="zg-company-page"><section className="zg-company-frame zg-company-detail">
  <h1>{company.nameKo}</h1>
  <p>{company.ticker}</p>
  <p>기업 점수: {score===null?'미제공':score.toFixed(1)}</p>
  {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
  <a href="/companies/">기업 목록</a>
 </section></main></>;
}
