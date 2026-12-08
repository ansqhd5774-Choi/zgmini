import type {Metadata} from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import {filing as fallback,formatFact,type Fact,type Submission} from './filing-snapshot';
import {env} from 'cloudflare:workers';
import {readIonqPublic} from '../../../lib/ionq-filing-public.mjs';
import {readIonqSubmissions} from '../../../lib/ionq-submissions-public.mjs';
import {readIonqSupplemental} from '../../../lib/ionq-supplemental-public.mjs';
import {readIonqHistory} from '../../../lib/ionq-financial-history-public.mjs';
import {collectIonqFilingReferences} from '../../../lib/ionq-filing-references.mjs';
import IonqHistory,{type HistoryData,type SupplementalData} from './financial-history';
import IonqOverview,{type SnapshotOverviewMetrics} from './ionq-overview';
import '../companies.css';
import './ionq.css';

export const metadata:Metadata={
 title:'아이온큐(IONQ) | ZGmini',
 description:'아이온큐 기업 정보와 SEC 공시 기준 재무 정보',
 alternates:{canonical:'/companies/ionq/'},
 robots:{index:false,follow:true},
};

export const dynamic='force-dynamic';

type StoredField={id:string;value:number;unit:string;start:string|null;end:string};
const labels:Record<string,string>={revenue:'매출',operatingIncome:'영업손익',parentIncome:'지배기업 귀속 순이익',consolidatedIncome:'연결 순이익',basicEps:'기본 주당순이익',assets:'총자산',liabilities:'총부채',parentEquity:'지배기업 주주자본',totalEquity:'연결 총자본',cash:'현금 및 현금성 자산',shares:'발행주식 수(공시 표지 기준)'};

function overviewFromFiling(storedFields:StoredField[]|undefined):SnapshotOverviewMetrics{
 if(storedFields?.length){
  const byId=new Map(storedFields.map(f=>[f.id,f]));
  const num=(id:string)=>byId.get(id)?.value??null;
  return {
   revenue:num('revenue'),operatingIncome:num('operatingIncome'),parentIncome:num('parentIncome'),
   consolidatedIncome:num('consolidatedIncome'),basicEps:num('basicEps'),assets:num('assets'),
   liabilities:num('liabilities'),parentEquity:num('parentEquity'),totalEquity:num('totalEquity'),
   cash:num('cash'),operatingCashFlow:num('operatingCashFlow'),shares:num('shares'),
   sharesPeriod:byId.get('shares')?.end??null,
  };
 }
 const flat=fallback.sections.flatMap(s=>s.facts);
 const val=(label:string)=>flat.find(f=>f.label===label)?.value??null;
 const sharesFact=flat.find(f=>f.unit==='shares');
 return {
  revenue:val('매출'),operatingIncome:val('영업손익'),parentIncome:val('지배기업 귀속 순이익'),
  consolidatedIncome:val('연결 순이익'),basicEps:val('기본 주당순이익'),assets:val('총자산'),
  liabilities:val('총부채'),parentEquity:val('지배기업 주주자본'),totalEquity:val('연결 총자본'),
  cash:val('현금 및 현금성 자산'),operatingCashFlow:val('영업현금흐름(9개월 누적)'),
  shares:sharesFact?.value??null,sharesPeriod:sharesFact?.period??null,
 };
}

export default async function IonqPage(){
 const [stored,history,supplemental,submissionsData]=await Promise.all([
  readIonqPublic(env?.DB),
  readIonqHistory(env?.DB),
  readIonqSupplemental(env?.DB),
  readIonqSubmissions(env?.DB)
 ]);
 const submissions=submissionsData?.filings??fallback.submissions;
 const references=collectIonqFilingReferences(history,supplemental);
 const form=stored?.form??'10-Q';
 const facts=(stored?.fields??[]).map((f:StoredField):Fact=>({label:f.id==='operatingCashFlow'?form.startsWith('10-K')?'영업현금흐름(연간)':'영업현금흐름(누적)':labels[f.id],value:f.value,unit:f.unit==='USD/shares'?'USD/share':f.unit==='shares'?'shares':'USD',period:f.start?f.start+' ~ '+f.end:f.end}));
 const filing=stored?{name:fallback.name,ticker:fallback.ticker,periodEnd:stored.periodEnd,filed:stored.filed,source:stored.source,sections:[{id:'earnings',title:'실적',facts:facts.slice(0,5)},{id:'financials',title:'재무',facts:facts.slice(5,11)},{id:'ownership',title:'발행주식',facts:facts.slice(11)}]}:fallback;
 const overviewMetrics=overviewFromFiling(stored?.fields);
 return <><SiteHeader/><main className="zg-company-page"><section className="zg-company-frame zg-ionq-detail">
  <IonqOverview name={filing.name} ticker={filing.ticker} form={form} periodEnd={filing.periodEnd} source={filing.source} fallback={overviewMetrics} history={history as unknown as HistoryData|null} supplemental={supplemental as unknown as SupplementalData|null}/>
  <details className="zg-ionq-snapshot-details">
   <summary>{filing.name} ({filing.ticker}) 확정 공시 스냅샷 ({form} · {filing.periodEnd})</summary>
   <div className="zg-ionq-sections">{filing.sections.map(section=><section key={section.id} className="zg-ionq-section" aria-labelledby={section.id}>
    <h2 id={section.id}>{section.title}</h2>
    <dl>{section.facts.map(fact=><div key={fact.label} className="zg-ionq-fact"><dt>{fact.label}<small>{fact.period}</small></dt><dd>{formatFact(fact)}</dd></div>)}</dl>
   </section>)}</div>
  </details>
  {history&&<IonqHistory history={history as unknown as HistoryData} supplemental={supplemental as unknown as SupplementalData|null}/> }
  <details className="zg-ionq-submissions">
   <summary>최근 SEC 공시 목록 ({submissions.length}건)</summary>
   <p>SEC에 제출된 최근 공시 목록입니다.</p>
   <ul>{submissions.map((s:Submission)=><li key={s.accession}><time dateTime={s.filed}>{s.filed}</time><a href={s.url} target="_blank" rel="noopener noreferrer">{s.form} · {s.accession}</a></li>)}</ul>
  </details>
  {references.length>0&&<details className="zg-ionq-references">
   <summary>재무자료 출처 공시 ({references.length}건)</summary>
   <p>현재 재무자료에 사용된 공시입니다. 전체 공시 목록은 아닙니다.</p>
   <ul>{references.map(r=><li key={r.accession}><time dateTime={r.filed}>{r.filed}</time><a href={r.url}>{r.form} · {r.accession}</a></li>)}</ul>
  </details>}
  <footer className="zg-ionq-footer">
   <span>SEC CIK {fallback.cik} · 공시일 {filing.filed} · 확정 공시 시점의 자료이며 실시간 주가 및 기업 평가 점수는 포함하지 않습니다.</span>
   <div className="zg-ionq-footer-links">
    <Link href="/companies/">기업 목록</Link>
    <a href={filing.source} target="_blank" rel="noopener noreferrer">SEC {form} 원문 ↗</a>
   </div>
  </footer>
 </section></main></>;
}
