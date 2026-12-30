import CompanyV4,{type V4Snapshot,type V4TargetPrice,type V4TargetPriceSeries,type V4QuarterSeries,type V4Form4,type V4Periods,type V4PeerAxes} from './company-v4';
import Link from 'next/link';
import CompanyRpo from './company-rpo';
import SiteHeader from '@/components/site-header';
import {collectCompanyFilingReferences} from '../../lib/ionq-filing-references.mjs';
import CompanyOverview,{type SnapshotOverviewMetrics} from './company-overview';
import {companySecFilingUrl} from '../../lib/company-history-display.mjs';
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

function overviewFromFiling(storedFields:StoredField[]|undefined,fallback:CompanyFiling|null):SnapshotOverviewMetrics{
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
 const flat=fallback?.sections.flatMap(s=>s.facts)??[];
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

export default function CompanyDetail({company,stored=null,history=null,supplemental=null,fallback=null,submissions=null,rpo=null,v4=null,targetPrice=null,targetPriceSeries=[],quarterSeries=[],form4=null,quarters=[],years=[],peerAxes=null,exchange=''}:{v4?:V4Snapshot;targetPrice?:V4TargetPrice;targetPriceSeries?:V4TargetPriceSeries;quarterSeries?:V4QuarterSeries;form4?:V4Form4;quarters?:V4Periods;years?:V4Periods;peerAxes?:V4PeerAxes;exchange?:string;rpo?:unknown;company:{name:string;ticker:string;cik:string};stored?:StoredFiling|null;history?:HistoryData|null;supplemental?:SupplementalData|null;fallback?:CompanyFiling|null;submissions?:readonly {accession:string;filed:string;form:string;url:string}[]|null}){
 // Only a caller-provided company-specific fallback is allowed.
 if(stored&&(stored.cik!==company.cik||stored.ticker!==company.ticker))stored=null;
 if(fallback&&(fallback.cik!==company.cik||fallback.ticker!==company.ticker))fallback=null;
 if(history&&(history.cik!==company.cik||history.ticker!==company.ticker))history=null;
 if(company.cik!=='0001824920'||company.ticker!=='IONQ')supplemental=null;
 // Filing-list links are issuer-scoped even if a caller passes the wrong list.
 if(submissions&&!submissions.every(s=>typeof s.url==='string'&&s.url.startsWith('https://www.sec.gov/Archives/edgar/data/'+company.cik.replace(/^0+/,'')+'/'+s.accession.replace(/-/g,'')+'/')))submissions=null;
 const references=collectCompanyFilingReferences(history,supplemental);
 const form=stored?.form??(fallback?'10-Q':'—');
 const facts=(stored?.fields??[]).map((f:StoredField):Fact=>({label:f.id==='operatingCashFlow'?form.startsWith('10-K')?'영업현금흐름(연간)':'영업현금흐름(누적)':labels[f.id],value:f.value,unit:f.unit==='USD/shares'?'USD/share':f.unit==='shares'?'shares':'USD',period:f.start?f.start+' ~ '+f.end:f.end}));
 const filing=stored?{name:company.name,ticker:company.ticker,periodEnd:stored.periodEnd,filed:stored.filed,source:stored.source,sections:[{id:'earnings',title:'실적',facts:facts.slice(0,5)},{id:'financials',title:'재무',facts:facts.slice(5,11)},{id:'ownership',title:'발행주식',facts:facts.slice(11)}]}:fallback??{...company,periodEnd:history?.anchor.periodEnd??'—',filed:history?.anchor.filed??'—',source:companySecFilingUrl(company.cik,history?.anchor.accession),sections:[]};
 const overviewMetrics=overviewFromFiling(stored?.fields,fallback);
 return <><SiteHeader/><main className="zg-company-page"><section className="zg-container zg-company-frame zg-ionq-detail">
  <CompanyV4 name={company.name} ticker={company.ticker} exchange={exchange} snapshot={v4} targetPrice={targetPrice} targetPriceSeries={targetPriceSeries} quarterSeries={quarterSeries} form4={form4} quarters={quarters} years={years} peerAxes={peerAxes} filings={submissions??[]}/>
  {!v4&&<><CompanyOverview name={filing.name} ticker={filing.ticker} form={form} periodEnd={filing.periodEnd} source={filing.source} fallback={overviewMetrics} history={history as unknown as HistoryData|null} supplemental={supplemental as unknown as SupplementalData|null}/>
  {!stored&&!fallback&&!history&&<p>공개된 재무 자료가 없습니다.</p>}
  {filing.sections.length>0&&<details className="zg-ionq-snapshot-details">
   <summary>{filing.name} ({filing.ticker}) 확정 공시 스냅샷 ({form} · {filing.periodEnd})</summary>
   <div className="zg-ionq-sections">{filing.sections.map(section=><section key={section.id} className="zg-ionq-section" aria-labelledby={section.id}>
    <h2 id={section.id}>{section.title}</h2>
    <dl>{section.facts.map(fact=><div key={fact.label} className="zg-ionq-fact"><dt>{fact.label}<small>{fact.period}</small></dt><dd>{formatFact(fact)}</dd></div>)}</dl>
   </section>)}</div>
  </details>}
  {history&&<CompanyFinancialHistory history={history as unknown as HistoryData} supplemental={supplemental as unknown as SupplementalData|null}/> }
  </>}
  <CompanyRpo data={rpo} company={company}/>
  {!v4&&submissions&&<details className="zg-ionq-submissions">
   <summary>최근 SEC 공시 목록 ({submissions.length}건)</summary>
   <p>SEC에 제출된 최근 공시 목록입니다.</p>
   <ul>{submissions.map((s)=><li key={s.accession}><time dateTime={s.filed}>{s.filed}</time><a href={s.url} target="_blank" rel="noopener noreferrer">{s.form} · {s.accession}</a></li>)}</ul>
  </details>}
  {references.length>0&&<details className="zg-ionq-references">
   <summary>재무자료 출처 공시 ({references.length}건)</summary>
   <p>현재 재무자료에 사용된 공시입니다. 전체 공시 목록은 아닙니다.</p>
   <ul>{references.map(r=><li key={r.accession}><time dateTime={r.filed}>{r.filed}</time><a href={r.url}>{r.form} · {r.accession}</a></li>)}</ul>
  </details>}
  <footer className="zg-ionq-footer">
   <span>SEC CIK {company.cik} · 공시일 {filing.filed} · 확정 공시 시점의 자료입니다.</span>
   <div className="zg-ionq-footer-links">
    <Link href="/companies/">기업 목록</Link>
    {filing.source&&<a href={filing.source} target="_blank" rel="noopener noreferrer">SEC {form} 원문 ↗</a>}
   </div>
  </footer>
 </section></main></>;
}
