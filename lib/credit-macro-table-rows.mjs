import {CREDIT_MACRO_GROUPS,CREDIT_MACRO_SERIES} from './credit-macro-registry.mjs';
import {validCreditMacroSnapshot} from './credit-macro-derived.mjs';

const finite=n=>typeof n==='number'&&Number.isFinite(n);
const cadence={DAILY:'일간',DAILY_7DAY:'매일',WEEKLY:'주간',MONTHLY:'월간',QUARTERLY:'분기'};
const descriptions={
 ofr:'OFR가 공개한 금융스트레스 지수와 부문·지역별 기여도입니다.',
 ebp:'연준 연구진의 회사채 스프레드·초과프리미엄·침체확률 자료입니다. 공식 통계 발표가 아니며 과거치가 수정될 수 있습니다.',
 cmt:'미 재무부의 만기별 국채 고정만기 수익률입니다.',
 hqm:'미 재무부의 고신용 회사채 수익률입니다. 월평균·월말 및 Par·Spot을 구분합니다.',
 cp:'연준이 공개한 비금융 기업어음의 만기·신용등급별 금리입니다.',
 iorb:'연준의 지급준비금 이자율입니다.',
 h8:'연준 H.8의 전체 상업은행 상공업 대출 잔액입니다. 계절조정 여부와 관측 주기를 구분합니다.',
 sloos:'대·중견기업 대출기준을 강화했다는 은행의 순비율입니다. 현재 빈티지의 분기 자료입니다.',
};
const familySources={CP_CREDIT:['cp'],YIELD_CURVE:['cmt'],HQM_CREDIT:['hqm','cmt'],POLICY_SPREAD:['cp','iorb'],BANK_CREDIT:['h8']};

// Display rows only: never insert these observations into the four-factor score domain.
export function creditMacroTableRows(snapshot){
 if(!validCreditMacroSnapshot(snapshot))return [];
 const datasets=new Map(snapshot.datasets.map(d=>[d.id,d]));
 const start=new Date(snapshot.asOfDate+'T00:00:00Z');start.setUTCFullYear(start.getUTCFullYear()-1);
 const firstDay=start.toISOString().slice(0,10);
 return [...snapshot.series,...snapshot.derived].map(item=>{
  const raw=CREDIT_MACRO_SERIES[item.id],groupIds=raw?[raw.group]:familySources[item.family]??[];
  const groups=groupIds.map(id=>CREDIT_MACRO_GROUPS[id]),sources=groupIds.map(id=>datasets.get(id));
  const failed=sources.some(d=>d?.status==='SOURCE_FAILED');
  const ready=item.status==='READY'&&!failed&&sources.every(d=>d?.status==='READY');
  const probability=item.id==='EBP_RECESSION_PROB',scale=probability?100:1;
  const value=finite(item.value)?item.value*scale:null;
  /** @type {'UNAVAILABLE'|'READY'|'STALE'} */
  const rawStatus=value===null?'UNAVAILABLE':ready?'READY':'STALE';
  const previous=item.trend.findLast(p=>p.date<item.observationDate&&finite(p.value));
  let gap=false;
  const trend=item.trend.filter(p=>p.date>=firstDay).flatMap(p=>{
   if(!finite(p.value)){gap=true;return [];}
   const point={date:p.date,value:p.value*scale,breakBefore:gap};gap=false;return [point];
  });
  const notes=[failed?'원천 수집 실패 · 마지막 저장 관측값 보존':ready?'':value===null?'저장 관측값 없음':'갱신 지연 · 과거 관측값',...groups.map(g=>g.lag),'공식 다음 발표일 미확인'].filter(Boolean);
  const sourceDate=sources.map(d=>d?.retrievedAt).filter(Boolean).sort()[0]??null;
  const flags=snapshot.flags.filter(f=>groupIds.includes('h8')&&f.code==='H8_FOOTNOTE_REVIEW');
  const description=[raw?descriptions[raw.group]:item.method,'보조 지표이며 Credit 종합점수에는 포함하지 않습니다. 과거 이력은 현재 빈티지입니다.',item.family==='YIELD_CURVE'?'2021-12-06 국채 수익률 추정 방법 변경.':'',flags.length?'주간 대출 증감이 ±0.5%를 넘어 H.8 공식 각주 확인이 필요합니다.':''].filter(Boolean).join(' ');
  return {
   id:'credit-macro-'+item.id,label:item.name,status:value===null?'UNAVAILABLE':'READY',
   rawStatus,score:null,
   value,unit:probability?'%':item.unit,observationDate:item.observationDate,
   previousValue:previous?previous.value*scale:null,previousObservationDate:previous?.date??null,
   criterionLabel:raw?'공식 원자료 · 점수 미포함':'저장 원자료 파생 · 점수 미포함',
   content:description,source:[...new Set(groups.map(g=>g.authority))].join(' / '),
   sourceUrl:raw?.sourceUrl??groups[0]?.url,retrievedAt:sourceDate,
   releaseCadence:cadence[item.frequency]??'—',releaseNotice:notes.join(' · '),
   releaseShortNotice:failed?'수집 실패 · 저장값 보존':!ready&&value!==null?'갱신 지연':'다음 발표일 미확인',
   releaseSourceUrl:raw?.sourceUrl??groups[0]?.url,trend,
  };
 });
}
