import type {Metadata} from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import {filing,formatFact} from './filing-snapshot';
import '../companies.css';
import './ionq.css';

export const metadata:Metadata={
 title:'아이온큐(IONQ) | ZGmini',
 description:'아이온큐 기업 정보와 SEC 공시 기준 재무 정보',
 alternates:{canonical:'/companies/ionq/'},
 robots:{index:false,follow:true},
};

export default function IonqPage(){
 return <><SiteHeader/><main className="zg-company-page"><section className="zg-company-frame zg-ionq-detail">
  <Link href="/companies/" className="zg-ionq-back">기업 목록</Link>
  <header><h1>{filing.name} <span>{filing.ticker}</span></h1><p>SEC 10-Q · 결산일 {filing.periodEnd} · 공시일 {filing.filed}</p></header>
  <p className="zg-ionq-note">확정 공시 시점의 자료입니다. 실시간 주가 및 기업 평가 점수는 포함하지 않습니다.</p>
  <div className="zg-ionq-sections">{filing.sections.map(section=><section key={section.id} className="zg-ionq-section" aria-labelledby={section.id}>
   <h2 id={section.id}>{section.title}</h2>
   <dl>{section.facts.map(fact=><div key={fact.label} className="zg-ionq-fact"><dt>{fact.label}<small>{fact.period}</small></dt><dd>{formatFact(fact)}</dd></div>)}</dl>
  </section>)}</div>
  <footer className="zg-ionq-source">출처: <a href={filing.source}>SEC 10-Q 원문</a></footer>
 </section></main></>;
}
