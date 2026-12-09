// Only entries with an existing verified identity are routed. No provider lookup on GET.
// Add approved identities through the existing directory data, not new page files.
export function companyRouteIdentity(entry){
 if(!entry||!/^\d{10}$/.test(entry.cik??'')||!Number(entry.cik)||!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(entry.ticker??'')||!['NYSE','NASDAQ','NYSE AMERICAN'].includes(entry.exchange))return null;
 return {status:'RESOLVED',ticker:entry.ticker,cik:entry.cik,exchange:entry.exchange,securityKey:entry.exchange+'|'+entry.ticker,issuerKey:'SEC:'+entry.cik};
}
export function companyDetailHref(entry){
 const id=companyRouteIdentity(entry);if(!id)return null;
 return id.securityKey==='NYSE|IONQ'&&id.cik==='0001824920'?'/companies/ionq/':'/companies/'+id.exchange.toLowerCase().replace(/ /g,'-')+'-'+id.ticker.toLowerCase()+'-'+id.cik+'/';
}
export function resolveCompanyDetailRoute(entries,slug){
 if(typeof slug!=='string'||!/^[a-z0-9-]{1,60}$/.test(slug))return null;
 const matches=entries.filter(e=>companyDetailHref(e)==='/companies/'+slug+'/');
 if(matches.length!==1)return null;
 const entry=matches[0],identity=companyRouteIdentity(entry);
 return identity?{entry,identity}:null;
}
