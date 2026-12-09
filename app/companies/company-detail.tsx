import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import {collectCompanyFilingReferences} from '../../lib/ionq-filing-references.mjs';
import CompanyFinancialHistory,{type HistoryData,type SupplementalData} from './company-financial-history';
export type Fact=Readonly<{label:string;value:number;unit:'USD'|'USD/share'|'shares';period:string}>;
export type CompanyFiling=Readonly<{name:string;ticker:string;cik:string;periodEnd:string;filed:string;source:string;sections:readonly {id:string;title:string;facts:readonly Fact[]}[]}>;
export type StoredFiling={ticker:string;cik:string;form:string;periodEnd:string;filed:string;source:string;fields:{id:string;value:number;unit:string;start:string|null;end:string}[]};
export function formatFact(fact:Fact):string{
 if(!Number.isFinite(fact.value))return '—';
 const format=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:fact.unit==='USD/share'?2:0,minimumFractionDigits:fact.unit==='USD/share'?2:0});
 const text=format.format(fact.value);
 return fact.unit==='shares'?text+'주':fact.unit==='USD/share'?text+' USD/주':text+' USD';
}
type StoredField={id:string;value:number;unit:string;start:string|null;end:string};
const labels:Record<string,string>={revenue:'매출',operatingIncome:'영업손익',parentIncome:'지배기업 귀속 순이익',consolidatedIncome:'연결 순이익',basicEps:'기본 주당순이익',assets:'총자산',liabilities:'총부채',parentEquity:'지배기업 주주자본',totalEquity:'연결 총자본',cash:'현금 및 현금성 자산',shares:'발행주식 수(공시 표지 기준)'};

export default function CompanyDetail({company,stored=null,history=null,supplemental=null,fallback=null}:{company:{name:string;ticker:string;cik:string};stored?:StoredFiling|null;history?:HistoryData|null;supplemental?:SupplementalData|null;fallback?:CompanyFiling|null}){
 // Only a caller-provided company-specific fallback is allowed.
 if(stored&&(stored.cik!==company.cik||stored.ticker!==company.ticker))stored=null;
 if(fallback&&(fallback.cik!==company.cik||fallback.ticker!==company.ticker))fallback=null;
 if(history&&(history.cik!==company.cik||history.ticker!==company.ticker))history=null;
 if(company.cik!=='0001824920'||company.ticker!=='IONQ')supplemental=null;
 const references=collectCompanyFilingReferences(history,supplemental);
 const form=stored?.form??(fallback?'10-Q':'—');
 const facts=(stored?.fields??[]).map((f:StoredField):Fact=>({label:f.id==='operatingCashFlow'?form.startsWith('10-K')?'영업현금흐름(연간)':'영업현금흐름(누적)':labels[f.id],value:f.value,unit:f.unit==='USD/shares'?'USD/share':f.unit==='shares'?'shares':'USD',period:f.start?f.start+' ~ '+f.end:f.end}));
 const filing=stored?{name:company.name,ticker:company.ticker,periodEnd:stored.periodEnd,filed:stored.filed,source:stored.source,sections:[{id:'earnings',title:'실적',facts:facts.slice(0,5)},{id:'financials',title:'재무',facts:facts.slice(5,11)},{id:'ownership',title:'발행주식',facts:facts.slice(11)}]}:fallback??{...company,periodEnd:history?.anchor.periodEnd??'—',filed:history?.anchor.filed??'—',source:null,sections:[]};
 return <><SiteHeader/><main className="zg-company-page"><section className="zg-company-frame zg-ionq-detail">
  <Link href="/companies/" className="zg-ionq-back">기업 목록</Link>
  <header><h1>{filing.name} <span>{filing.ticker}</span></h1><p>SEC CIK {company.cik} · {form} · 결산일 {filing.periodEnd} · 공시일 {filing.filed}</p></header>
  <p className="zg-ionq-note">확정 공시 시점의 자료입니다. 실시간 주가 및 기업 평가 점수는 포함하지 않습니다.</p>
  {!stored&&!fallback&&!history&&<p>공개된 재무 자료가 없습니다.</p>}
  <div className="zg-ionq-sections">{filing.sections.map(section=><section key={section.id} className="zg-ionq-section" aria-labelledby={section.id}>
   <h2 id={section.id}>{section.title}</h2>
   <dl>{section.facts.map(fact=><div key={fact.label} className="zg-ionq-fact"><dt>{fact.label}<small>{fact.period}</small></dt><dd>{formatFact(fact)}</dd></div>)}</dl>
  </section>)}</div>
  {filing.source&&<footer className="zg-ionq-source">출처: <a href={filing.source}>SEC {form} 원문</a></footer>}
  {history&&<CompanyFinancialHistory history={history as unknown as HistoryData} supplemental={supplemental as unknown as SupplementalData|null}/> }
  {references.length>0&&<details className="zg-ionq-references">
   <summary>재무자료 출처 공시 ({references.length}건)</summary>
   <p>현재 재무자료에 사용된 공시입니다. 전체 공시 목록은 아닙니다.</p>
   <ul>{references.map(r=><li key={r.accession}><time dateTime={r.filed}>{r.filed}</time><a href={r.url}>{r.form} · {r.accession}</a></li>)}</ul>
  </details>}
 </section></main></>;
}

