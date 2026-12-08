// #1883 D047 candidate: independent public SEC 10-Q facts, not private research output.
// Fixed, dated filing snapshot for UI verification only; not a live feed.
export type Fact = Readonly<{label:string; value:number; unit:'USD'|'USD/share'|'shares'; period:string}>;
export type Submission = Readonly<{accession:string; filed:string; form:string; doc:string; url:string}>;
const usd=(label:string,value:number,period:string):Fact=>({label,value,unit:'USD',period});
const quarter='2026-07-01 ~ 2026-09-30', balance='2026-09-30', ytd='2026-01-01 ~ 2026-09-30';
export const filing = {
 name:'아이온큐',ticker:'IONQ',cik:'0001824920',periodEnd:balance,filed:'2026-11-05',
 source:'https://www.sec.gov/Archives/edgar/data/1824920/000119312526449829/ionq-20260930.htm',
 sections:[
 {id:'earnings',title:'실적',facts:[
 usd('매출',173831000,quarter),usd('영업손익',-433075000,quarter),
 usd('지배기업 귀속 순이익',563957000,quarter),usd('연결 순이익',563114000,quarter),
 {label:'기본 주당순이익',value:1.42,unit:'USD/share',period:quarter}]},
 {id:'financials',title:'재무',facts:[
 usd('총자산',7852952000,balance),usd('총부채',2828513000,balance),
 usd('지배기업 주주자본',4990373000,balance),usd('연결 총자본',5024439000,balance),
 usd('현금 및 현금성 자산',209454000,balance),
 usd('영업현금흐름(9개월 누적)',-570318000,ytd)]},
 {id:'ownership',title:'발행주식',facts:[
 {label:'발행주식 수(공시 표지 기준)',value:432462651,unit:'shares',period:'2026-10-28'}]},
 ],
 submissions:[
  {accession:'0001560814-26-000022',filed:'2026-12-04',form:'4',doc:'xslF345X06/ownership.xml',url:'https://www.sec.gov/Archives/edgar/data/1824920/000156081426000022/xslF345X06/ownership.xml'},
  {accession:'0001560814-26-000021',filed:'2026-12-04',form:'3',doc:'xslF345X06/ownership.xml',url:'https://www.sec.gov/Archives/edgar/data/1824920/000156081426000021/xslF345X06/ownership.xml'},
  {accession:'0001950047-26-011708',filed:'2026-12-01',form:'144',doc:'xsl144X01/primary_doc.xml',url:'https://www.sec.gov/Archives/edgar/data/1824920/000195004726011708/xsl144X01/primary_doc.xml'},
  {accession:'0001193125-26-461016',filed:'2026-11-13',form:'8-K',doc:'ionq-20261110.htm',url:'https://www.sec.gov/Archives/edgar/data/1824920/000119312526461016/ionq-20261110.htm'},
  {accession:'0001193125-26-461012',filed:'2026-11-13',form:'424B7',doc:'ionq-20261113.htm',url:'https://www.sec.gov/Archives/edgar/data/1824920/000119312526461012/ionq-20261113.htm'}
 ]
} as const satisfies Readonly<{name:string;ticker:string;cik:string;periodEnd:string;filed:string;source:string;sections:readonly {id:string;title:string;facts:readonly Fact[]}[] ; submissions:readonly Submission[]}>;
export function formatFact(fact:Fact):string{
 if(!Number.isFinite(fact.value))return '—';
 const format=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:fact.unit==='USD/share'?2:0,minimumFractionDigits:fact.unit==='USD/share'?2:0});
 const text=format.format(fact.value);
 return fact.unit==='shares'?text+'주':fact.unit==='USD/share'?text+' USD/주':text+' USD';
}
