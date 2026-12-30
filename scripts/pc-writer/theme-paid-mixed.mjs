// Same R25/R32 arithmetic; explicit separate daily inputs for approved additions.
import {calculatePaidThemes} from './theme-paid-calculate.mjs';
import {PAID_DAILY_MODE,PAID_MIXED_MODE,hasDailyThemeInput} from '../../worker/theme-paid-contract.mjs';

export function calculateMixedPaidThemes(input){
 const daily=input.registry.themes.filter(t=>t.enabled&&hasDailyThemeInput(t));
 if(!daily.length)return calculatePaidThemes(input);
 const ids=new Set(daily.map(t=>t.id));
 const base=calculatePaidThemes({...input,registry:{...input.registry,
  themes:input.registry.themes.filter(t=>!ids.has(t.id))}});
 let extra;
 try{extra=calculatePaidThemes({...input,series:input.dailySeries??{},
  registry:{...input.registry,themes:daily}});}
 catch(error){
  const code=/^[A-Z0-9_]+$/.test(error?.code??'')?error.code:'PAID_THEME_DAILY_INPUT_UNAVAILABLE';
  extra={record:{themes:[],provisional:{points:[]}},privateRecords:[],privateResults:[],
   results:daily.map(t=>({id:t.id,public:t.public,status:'WAIT_SOURCE_OR_SCORE',code}))};
 }
 for(const t of [...extra.record.themes,...extra.privateRecords]){
  const prior=input.previousThemes?.find(p=>p.id===t.id);
  if(prior&&prior.sourcePriceMode!==PAID_DAILY_MODE)
   throw Object.assign(Error('PAID_THEME_PUBLISHED_INPUT_MODE_CHANGE'),{code:'PAID_THEME_PUBLISHED_INPUT_MODE_CHANGE'});
  t.sourcePriceMode=PAID_DAILY_MODE;
 }
 base.record.themes.push(...extra.record.themes);
 base.results.push(...extra.results);
 base.privateRecords.push(...extra.privateRecords);
 base.privateResults.push(...extra.privateResults);
 const points=new Map(base.record.provisional.points.map(p=>[p.date,p]));
 for(const p of extra.record.provisional.points){
  const point=points.get(p.date)??{date:p.date,scores:{}};
  Object.assign(point.scores,p.scores);points.set(p.date,point);
 }
 base.record.provisional.points=[...points.values()].sort((a,b)=>a.date.localeCompare(b.date));
 base.record.phase=points.size?'PROVISIONAL':'CONFIRMED';
 base.record.status=base.record.themes.length?'READY':'PENDING';
 if(extra.record.themes.length)base.record.sourcePriceMode=PAID_MIXED_MODE;
 const expected=input.registry.themes.filter(t=>t.enabled&&t.public).map(t=>t.id);
 const ready=base.record.themes.map(t=>t.id);
 base.record.dataQuality={expectedPublicIds:expected,readyPublicIds:ready,
  pendingPublicIds:expected.filter(id=>!ready.includes(id)),results:base.results.filter(r=>r.public)};
 return base;
}
