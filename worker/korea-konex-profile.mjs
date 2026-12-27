import {calculateKonexResearch} from './korea-rev7-konex-research.mjs';
export const KONEX_PROFILE_VERSION='kr-fg-konex-tradable-r1.0.0';
export const FOUR_MARKET_PROFILE_VERSION='kr-four-markets-2535-r1';
// Explicitly named tradable-subset model; never label turnover as credit/PCR.
export function calculateKonexProfile(snapshots){
 const result=calculateKonexResearch(snapshots,{minimumWeightCoverage:.5,liquidityVariant:'TURNOVER'});
 const history=result.history.map(p=>({...p,composite:p.score})),latest=history.at(-1),previous=history.at(-2),ready=history.filter(p=>p.status==='READY');
 const eligible=ready.length>=250&&latest?.status==='READY'&&Number.isFinite(latest.score)&&latest.score>=0&&latest.score<=100;
 return {id:'ZGMINI_KR_FG_KONEX_TRADABLE_R1',methodologyVersion:KONEX_PROFILE_VERSION,market:'KONEX',status:eligible?'READY':'WARMUP',score:eligible?latest.score:null,observationDate:eligible?latest.date:null,changePoints:eligible&&Number.isFinite(previous?.score)?latest.score-previous.score:null,weights:result.weights,history,historyMode:'RECONSTRUCTED_CURRENT_VINTAGE',pointInTimeVerified:false,researchOnly:!eligible,productionEligible:eligible,minimumWeightCoverage:.5,liquidityMethod:'TRADED_VALUE_TO_MARKET_CAP',coverage:result.returns.at(-1)?.weightCoverage??null,sourceAttribution:'금융위원회 공공데이터 · ZGmini 비교 가능 종목 집합 자체 가공',profileVersion:FOUR_MARKET_PROFILE_VERSION};
}
