import type {CSSProperties} from 'react';
import {companyHref,companyTone,rankCompanies,validCompanyScore,type CompanyEntry} from './company-model';

export function CompanyCard({company}:{company:CompanyEntry}){
 const score=validCompanyScore(company.score);
 const style={'--company-hue':companyTone(score)} as CSSProperties;
 return <a className="zg-company-card" href={companyHref(company.id)} style={style}
  data-score-state={score===null?'missing':'available'}
  aria-label={company.nameKo+' '+company.ticker+' '+(score===null?'점수 미제공':score.toFixed(1)+'점')}>
  <span className="zg-company-logo" aria-hidden="true">
   {/* eslint-disable-next-line @next/next/no-img-element */}
   {company.logoPath&&<img src={company.logoPath} alt="" width={28} height={28} loading="lazy" decoding="async"/>}
  </span>
  <span className="zg-company-identity">
   <strong>{company.nameKo}</strong>
   <span className="zg-company-ticker">{company.ticker}</span>
  </span>
  <span className="zg-company-score">{score===null?'—':score.toFixed(1)}</span>
 </a>;
}

export default function CompanyDirectory({entries}:{entries:readonly CompanyEntry[]}){
 const ordered=rankCompanies(entries);
 return ordered.length===0?<p className="zg-company-empty">기업 데이터 준비 중</p>:
  <div className="zg-company-grid">{ordered.map(company=><CompanyCard key={company.id} company={company}/>)}</div>;
}
