import {summarizeFunctionalProviders} from '../../lib/diagnostic-layer/functional-provider-counts.mjs';
// Explicit current audit roster. Roles are required functional outputs,
// not URL fingerprints. Historical audit inputs never authorize a live count.
export const providerRoleDefinitions=[
 ['API','api.bls.gov',['growth','employment','inflation']],
 ['API','api.census.gov',['growth']],['API','api.earningsapi.com',['earnings-calendar']],
 ['API','api.stlouisfed.org',['macro','inflation','consumption']],
 ['API','apps.bea.gov',['consumption','core-pce']],
 ['API','data-dbg.krx.co.kr',['korea']],['API','data.financialresearch.gov',['credit']],
 ['API','data.sec.gov',['earnings']],['API','ecos.bok.or.kr',['korea']],
 ['API','en.wikipedia.org',['earnings-universe']],['API','markets.newyorkfed.org',['rates']],
 ['API','production.dataviz.cnn.io',['fear-greed']],
 ['API','marketparquet.com',['paid-theme','paid-breadth']],
 ['API','www.treasurydirect.gov',['treasury-api']],
 ['API','getmarkethistory.com',['legacy-theme-history']],
 ['HTTP','marketparquet.com',['paid-raw-download']],
 ['HTTP','www.treasurydirect.gov',['treasury-calendar']],
 ['HTTP','cdn.www.census.gov',['growth-history']],['HTTP','data.bis.org',['bisdsr','bistc']],
 ['HTTP','home.treasury.gov',['tic-calendar']],['HTTP','ir.eia.gov',['eia-calendar']],
 ['HTTP','oui.doleta.gov',['employment']],['HTTP','raw.githubusercontent.com',['breadth-universe']],
 ['HTTP','thedocs.worldbank.org',['commodity-history']],['HTTP','www.bea.gov',['bea-calendar']],
 ['HTTP','www.bls.gov',['bls-calendar']],['HTTP','www.census.gov',['census-calendar']],
 ['HTTP','www.cftc.gov',['cftc-calendar']],['HTTP','www.eia.gov',['eia-epm-calendar','supply-r10']],
 ['HTTP','www.federalreserve.gov',['fed-calendar','fed-monthly-calendar','fed-fomc-calendar','macro']],
 ['HTTP','www.nass.usda.gov',['nass-calendar']],['HTTP','www.newyorkfed.org',['nyfed-calendar','gscpi']],
 ['HTTP','www.sec.gov',['fundflows']],['HTTP','www.usda.gov',['usda-calendar']],
 ['HTTP','www.frbsf.org',['supply-r10']],['HTTP','fred.stlouisfed.org',['supply-consumption']],
 ['HTTP','press.spglobal.com',['pit-universe']]
];
export const calendarRoleBindings={
 bls:['www.bls.gov','bls-calendar'],bea:['www.bea.gov','bea-calendar'],
 fed:['www.federalreserve.gov','fed-calendar'],fed_calendar:['www.federalreserve.gov','fed-monthly-calendar'],
 fed_fomc:['www.federalreserve.gov','fed-fomc-calendar'],census:['www.census.gov','census-calendar'],
 eia:['ir.eia.gov','eia-calendar'],usda:['www.usda.gov','usda-calendar'],
 usda_nass:['www.nass.usda.gov','nass-calendar'],cftc:['www.cftc.gov','cftc-calendar'],
 tic:['home.treasury.gov','tic-calendar'],eia_epm:['www.eia.gov','eia-epm-calendar'],
 nyfed:['www.newyorkfed.org','nyfed-calendar']
};
const timestamp=x=>typeof x==='number'?Math.floor(x):Date.parse(x??'');
const filed=(bundle,name)=>bundle?.files?.find(f=>f.name===name&&f.status==='READ');
export function joinProviderReceipts(routes,independent,unresolved,latest,{asOf=Date.now()}={}){
 if(!Number.isSafeInteger(asOf)||asOf<=0||asOf>Date.now())throw Error('AUDIT_AS_OF_INVALID');
 const now=asOf,roster=providerRoleDefinitions.map(([method,host,requiredRoles])=>({method,host,requiredRoles,lifecycle:'ACTIVE'})),evidence=[],links=[];
 // Deliberately short audit validity window; not a provider cadence or SLA.
 // These preserved receipts are a read-only replay, never live publication.
 const add=(host,method,role,verdict,at,receipt,verified=false)=>{
  const t=timestamp(at);if(!Number.isSafeInteger(t)||t<=0||t>now)return;
  evidence.push({host,method,role,verdict,observedAt:t,validThrough:t+48*3600000,outputVerified:verified});
  links.push({host,method,role,receipt,verdict,observedAt:t});
 };
 for(const c of routes?.calendar?.sources??[]){
  const def=calendarRoleBindings[c.id];if(!def)continue;
  if(c.id==='nyfed'&&latest?.calendar?.status==='SOURCE_FAILED')add(def[0],'HTTP',def[1],'FAILED',latest.calendar.attemptedAt,6099);
  else if(c.status==='READY')add(def[0],'HTTP',def[1],'NORMAL',c.checkedAt,6077,true);
 }
 // Treasury API and XML jointly READY is not an independent proof of either.
 // Stored input-only evidence cannot be promoted to final output success.
 const g=latest?.gmh?.find(x=>x.name==='R181_PRIMARY_LAST_RUN.json');
 if(g?.outcome==='STOP'&&g.providerCalls>0&&g.httpStatus>=400&&g.rawStored===0)add('getmarkethistory.com','API','legacy-theme-history','FAILED',g.modifiedAt,6099);
 if(latest?.sf?.status==='SOURCE_FAILED')add('www.frbsf.org','HTTP','supply-r10','FAILED',latest.sf.lastManifestAt,6099);
 const th=filed(independent,'marketparquet-paid/theme-last-run.json'),b=filed(independent,'marketparquet-paid/breadth-last-run.json');
 if(th?.value?.status==='UNCHANGED_READBACK_VERIFIED'&&th.value.provider==='MARKETPARQUET_PAID'&&th.value.expectedIds?.length>0&&th.value.expectedIds.every(id=>th.value.readyIds?.includes(id))&&th.value.pendingIds?.length===0)add('marketparquet.com','API','paid-theme','NORMAL',th.mtime,6080,true);
 if(b?.value?.status==='UNCHANGED_READBACK_VERIFIED'&&Number.isFinite(b.value.score)&&b.value.trendPoints>0)add('marketparquet.com','API','paid-breadth','NORMAL',b.mtime,6080,true);
 const u=unresolved?.universe?.[0],run=unresolved?.runs?.find(r=>r.trade_date===u?.trade_date&&r.status==='SUCCESS'&&r.coverage>=.98);
 if(u?.githubConstituents===true&&run&&routes?.routes?.some(r=>r.host==='raw.githubusercontent.com'&&r.id===unresolved.githubFingerprint))add('raw.githubusercontent.com','HTTP','breadth-universe','NORMAL',run.completed_at,6084,true);
 // A dependent partial result is not automatically a source error.
 // Remaining roles need source-specific evidence; do not use job co-occurrence
 // or a successful HTTP response as a substitute for an output receipt.
 const unknownHosts=(routes?.hosts??[]).filter(x=>!roster.some(r=>r.host===x.host)).map(x=>x.host);
 const summary=summarizeFunctionalProviders({roster,evidence,now,inventoryComplete:false});
 return {observedAt:new Date(now).toISOString(),historicalAudit:true,publicationEligible:false,scope:'preserved-receipt audit, strict linked proof only, not public projection',unknownHosts,links,summary,checks:[{id:'functional-provider-receipt-join',ok:true}]};
}
