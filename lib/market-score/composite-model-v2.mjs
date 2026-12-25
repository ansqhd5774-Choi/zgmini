import { DOMAIN_WEIGHTS, buildCompositeMarketScore } from './composite-model-r1.mjs';

export const COMPOSITE_MODEL_VERSION = 'CM-V2';
const leadIds = new Set(['rates','credit','liquidity','fundFlows','breadth','dollarFx']);
const leadSpecs = DOMAIN_WEIGHTS.filter(d => leadIds.has(d.id));
const lagSpecs = DOMAIN_WEIGHTS.filter(d => !leadIds.has(d.id));
const weight = specs => specs.reduce((s,d)=>s+d.weight,0);
if (leadSpecs.length !== 6 || lagSpecs.length !== 6 || weight(leadSpecs)!==51 || weight(lagSpecs)!==49) throw new Error('CM-V2 domain contract mismatch');
const valid = v => Number.isFinite(v) && v>=0 && v<=100;
const dateKey = v => typeof v==='string' ? v.match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? null : null;
function axis(specs, values) {
  const usable=specs.filter(d=>valid(values.get(d.id)));
  return usable.length ? usable.reduce((s,d)=>s+d.weight*values.get(d.id),0)/weight(usable) : null;
}
function combine(values) {
  const lead=axis(leadSpecs,values), lag=axis(lagSpecs,values);
  const usable=DOMAIN_WEIGHTS.filter(d=>valid(values.get(d.id)));
  return {lead,lag,score:lead===null?lag:lag===null?lead:usable.length===12?usable.reduce((s,d)=>s+d.weight*values.get(d.id),0)/100:0.51*lead+0.49*lag,missingDomains:DOMAIN_WEIGHTS.filter(d=>!valid(values.get(d.id))).map(d=>d.id),coverage:{count:usable.length,total:12,weight:weight(usable),leadWeight:weight(leadSpecs.filter(d=>valid(values.get(d.id)))),lagWeight:weight(lagSpecs.filter(d=>valid(values.get(d.id))))}};
}
export function buildCompositeMarketScoreV2(domainResults,{updatedAt=null}={}) {
  const baseline=buildCompositeMarketScore(domainResults,{updatedAt});
  const domains=baseline.domains.map(d=>({...d,status:d.status==='READY'&&!valid(d.score)?'PARTIAL':d.status}));
  const values=new Map(domains.map(d=>[d.id,d.status==='READY'?d.score:null]));
  const series=new Map(domains.map(d=>[d.id,d.trend.map(p=>({
    date:dateKey(p?.label)??dateKey(p?.date)??dateKey(p?.observationDate)??dateKey(p?.asOfDate),
    value:p?.status && p.status!=='READY'?null:valid(p?.value)?p.value:valid(p?.score)?p.score:null
  })).filter(p=>p.date).sort((a,b)=>a.date.localeCompare(b.date))]));
  const end=dateKey(updatedAt);
  function latestAtOrBefore(rows,label){
    let value=null;
    for(const p of rows){if(p.date>label)break;if(valid(p.value))value=p.value;}
    return value;
  }
  const carriedDomains=[];
  if(end) for(const [id,rows] of series) if(!valid(values.get(id))){
    const value=latestAtOrBefore(rows,end);
    if(valid(value)){values.set(id,value);carriedDomains.push(id);}
  }
  const current=combine(values);
  const anchors=new Set(end?[end]:[]);
  if(end) for(const rows of series.values()) for(const p of rows) if(p.date<=end) anchors.add(p.date);
  const trend=[...anchors].sort().slice(-370).map(label=>{
    if(label===end)return {label,...current};
    const historical=new Map();
    for(const [id,rows] of series) {
      historical.set(id,latestAtOrBefore(rows,label));
    }
    return {label,...combine(historical)};
  });
  const project=key=>trend.map(p=>({label:p.label,value:p[key],missingDomains:p.missingDomains,coverage:p.coverage}));
  const staleDomains=domains.filter(d=>d.status==='STALE').map(d=>d.id);
  return {modelVersion:COMPOSITE_MODEL_VERSION,updatedAt,domains,
    lead:{score:current.lead,status:current.lead===null?'PARTIAL':'READY',trend:project('lead')},
    lag:{score:current.lag,status:current.lag===null?'PARTIAL':'READY',trend:project('lag')},
    overall:{score:current.score,status:current.score===null?'PARTIAL':'READY',state:null,trend:project('score')},
    trend,dataQuality:{...baseline.dataQuality,staleDomains,missingDomains:domains.filter(d=>d.status!=='READY'||!valid(d.score)).map(d=>d.id),unresolvedDomains:current.missingDomains,carriedDomains,coverage:current.coverage,reweighted:current.coverage.count<12}};
}
