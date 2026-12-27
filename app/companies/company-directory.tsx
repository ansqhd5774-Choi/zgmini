'use client';

import {useState,type CSSProperties} from 'react';
import Link from 'next/link';
import {companyDetailHref} from '../../lib/company-detail-route.mjs';
import {companyTone,rankCompanies,validCompanyScore,type CompanyEntry} from './company-model';

export function CompanyCard({company}:{company:CompanyEntry}){
 const [imageFailed,setImageFailed]=useState(false);
 const score=validCompanyScore(company.score);
 const style={'--company-hue':companyTone(score)} as CSSProperties;
 const attributes={className:"zg-company-card",style,"data-score-state":score===null?"missing":"available","aria-label":company.nameKo+' '+company.ticker+' '+(score===null?'점수 미제공':score.toFixed(1)+'점')};
 const content=<>
  <span className="zg-company-logo" aria-hidden="true">
   {/* eslint-disable-next-line @next/next/no-img-element */}
   {company.logoPath&&!imageFailed?<img src={company.logoPath} alt="" width={28} height={28} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setImageFailed(true)}/>:<span className="zg-company-logo-fallback">{company.ticker.slice(0,2)}</span>}
  </span>
  <span className="zg-company-identity">
   <strong>{company.nameKo}</strong>
   <span className="zg-company-ticker">{company.ticker}</span>
  </span>
  <span className="zg-company-score">{score===null?'—':score.toFixed(1)}</span>
 </>;
 const href=companyDetailHref(company);
 return href?<Link href={href} {...attributes}>{content}</Link>:<article {...attributes}>{content}</article>;
}

export default function CompanyDirectory({entries}:{entries:readonly CompanyEntry[]}){
 const [sector,setSector]=useState('');
 const sectors=[...new Set(entries.flatMap(e=>e.sectorCode?[e.sectorCode]:[]))].sort();
 const ordered=rankCompanies(entries.filter(e=>!sector||e.sectorCode===sector));
 return <><label>섹터 <select value={sector} onChange={e=>setSector(e.target.value)}><option value="">전체</option>{sectors.map(s=><option key={s} value={s}>{s}</option>)}</select></label>{ordered.length===0?<p className="zg-company-empty">기업 데이터 준비 중</p>:
  <div className="zg-company-grid">{ordered.map(company=><CompanyCard key={company.id} company={company}/>)}</div>}</>;
}
