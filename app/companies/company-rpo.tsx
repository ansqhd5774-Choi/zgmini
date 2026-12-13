import {companySecFilingUrl} from '../../lib/company-history-display.mjs';
type Point={end:string;filed:string;value:number|null;status:string;source:{accession:string;form:string}|null};
type Rpo={ticker:string;cik:string;unit:string;points:Point[]};
export default function CompanyRpo({data,company}:{data:unknown;company:{ticker:string;cik:string}}){
 const r=data as Rpo|null;
 const valid=r&&r.ticker===company.ticker&&r.cik===company.cik&&r.unit==='USD'&&Array.isArray(r.points)&&r.points.length>0;
 const latest=valid?r.points.at(-1):null;
 const format=(v:number|null)=>v===null?'—':new Intl.NumberFormat('ko-KR').format(v)+' USD';
 return <section className="zg-ionq-history" aria-labelledby="company-rpo-heading">
 <header><h2 id="company-rpo-heading">잔여 수행의무 (RPO)</h2><p>SEC 직접 공시 기준 · 전체 수주잔고 또는 확정 매출과 다릅니다.</p></header>
 {latest&&latest.status==='REPORTED'?<><p><strong>{format(latest.value)}</strong> · 기준일 {latest.end} · 공시일 {latest.filed}</p>
 <details className="zg-ionq-references"><summary>과거 공시 내역 ({r!.points.length}건)</summary><ul>{r!.points.slice().reverse().map(p=><li key={p.end}><span>{p.end} · {format(p.value)} · {p.filed}{p.status==='MISSING'?' · 공시 충돌':''}</span>{p.source&&<a href={companySecFilingUrl(company.cik,p.source.accession)??undefined}>SEC {p.source.form}</a>}</li>)}</ul></details></>:<p>공개된 검증 RPO 자료가 없습니다.</p>}
 </section>;
}
