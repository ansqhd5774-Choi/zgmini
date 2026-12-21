// #2307: supplementary official observations; never inputs to the Credit score.
export const CREDIT_MACRO_SCHEMA='ZGMINI_CREDIT_MACRO_STRESS_V1';
export const CREDIT_MACRO_KEY='detail:credit-macro-stress:v1';
export const CREDIT_MACRO_METHOD='CREDIT_MACRO_SPREADS_R1';
const groups={
 ofr:{name:'OFR 금융스트레스',authority:'Office of Financial Research',url:'https://www.financialresearch.gov/financial-stress-index/',frequency:'DAILY',maxAgeDays:7,lag:'2영업일 지연'},
 ebp:{name:'초과채권프리미엄',authority:'Federal Reserve Board',url:'https://www.federalreserve.gov/econres/notes/feds-notes/updating-the-recession-risk-and-the-excess-bond-premium-20161006.html',frequency:'MONTHLY',maxAgeDays:75,lag:'월간 연구자료 · 과거치 수정 가능'},
 cmt:{name:'국채 수익률 곡선',authority:'U.S. Department of the Treasury',url:'https://home.treasury.gov/treasury-daily-interest-rate-xml-feed',frequency:'DAILY',maxAgeDays:7,lag:'미국 영업일'},
 hqm:{name:'HQM 회사채 수익률',authority:'U.S. Department of the Treasury',url:'https://home.treasury.gov/data/treasury-coupon-issues-and-corporate-bond-yield-curve/corporate-bond-yield-curve',frequency:'MONTHLY',maxAgeDays:75,lag:'월평균·월말을 구분'},
 cp:{name:'기업어음 금리',authority:'Federal Reserve Board / FRED',url:'https://www.federalreserve.gov/releases/cp/',frequency:'DAILY',maxAgeDays:7,lag:'발표 지연 가능'},
 iorb:{name:'지급준비금 이자율',authority:'Federal Reserve Board / FRED',url:'https://fred.stlouisfed.org/series/IORB',frequency:'DAILY_7DAY',maxAgeDays:7,lag:'달력일 금리 · FRED 단일 정본'},
 h8:{name:'은행 기업대출',authority:'Federal Reserve Board / FRED',url:'https://www.federalreserve.gov/releases/h8/',frequency:'WEEKLY',maxAgeDays:21,lag:'수요일 종료 주간 · 벤치마크 개정 가능'},
 sloos:{name:'은행 대출태도',authority:'Federal Reserve Board / FRED',url:'https://fred.stlouisfed.org/series/DRTSCILM',frequency:'QUARTERLY',maxAgeDays:160,lag:'분기별 · 비계절조정'},
};
export const CREDIT_MACRO_GROUPS=Object.freeze(Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,Object.freeze(v)])));
const rows=[
 ['ofr','OFR_FSI','OFR 금융스트레스지수','지수'],['ofr','OFR_CREDIT','신용 기여도','지수'],['ofr','OFR_EQUITY','주식 가치평가 기여도','지수'],['ofr','OFR_SAFE','안전자산 기여도','지수'],['ofr','OFR_FUNDING','자금조달 기여도','지수'],['ofr','OFR_VOLATILITY','변동성 기여도','지수'],['ofr','OFR_US','미국 기여도','지수'],['ofr','OFR_AE','기타 선진국 기여도','지수'],['ofr','OFR_EM','신흥국 기여도','지수'],
 ['ebp','GZ_SPREAD','GZ 회사채 스프레드','%p'],['ebp','EBP','초과채권프리미엄','%p'],['ebp','EBP_RECESSION_PROB','연준 모형 12개월 침체확률','비율'],
 ...[3,2,5,10,30].map(n=>['cmt','CMT_'+(n===3?'3M':n+'Y'),'미국 국채 '+(n===3?'3개월':n+'년'),'%']),
 ...[2,5,10,30].flatMap(n=>[['hqm','HQM_AVG_'+n+'Y','HQM '+n+'년 월평균 Par','%'],['hqm','HQM_EOM_'+n+'Y','HQM '+n+'년 월말 Par','%'],['hqm','HQM_SPOT_'+n+'Y','HQM '+n+'년 월평균 Spot','%']]),
 ['cp','RIFSPPNAAD30NB','30일 AA 비금융 CP','%'],['cp','RIFSPPNA2P2D30NB','30일 A2/P2 비금융 CP','%'],['cp','DCPN3M','90일 AA 비금융 CP','%'],['cp','RIFSPPNA2P2D90NB','90일 A2/P2 비금융 CP','%'],
 ['iorb','IORB','IORB','%'],['h8','TOTCI','전체 상업은행 C&I 대출 · 계절조정','십억 달러'],['h8','TOTCINSA','전체 상업은행 C&I 대출 · 비계절조정','십억 달러'],['sloos','DRTSCILM','대·중견기업 대출기준 강화 순비율','%'],
];
export const CREDIT_MACRO_SERIES=Object.freeze(Object.fromEntries(rows.map(([group,id,name,unit])=>[id,Object.freeze({id,group,unit,...groups[group],name,sourceUrl:['cp','iorb','h8','sloos'].includes(group)?'https://fred.stlouisfed.org/series/'+id:groups[group].url})])));
export const CREDIT_MACRO_FRED_IDS=Object.freeze(rows.filter(r=>['cp','iorb','h8','sloos'].includes(r[0])).map(r=>r[1]));
export function creditMacroDate(value){
 return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
}
export function creditMacroNumber(value){
 if(typeof value==='number')return Number.isFinite(value)?value:null;
 if(typeof value!=='string'||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(value.trim()))return null;
 const n=Number(value);return Number.isFinite(n)?n:null;
}
