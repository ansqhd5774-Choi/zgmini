// Reviewed issuer IR notices; no automated provider calls or vendor data expansion.
// Dates are US Eastern calendar dates. Presentation publication and call are distinct.
const rows=Object.freeze([
 Object.freeze({ticker:'FDS',date:'2026-12-17',period:'FY2027-Q1',releaseAt:null,presentationAt:'2026-12-17T13:30:00.000Z',callAt:'2026-12-17T14:00:00.000Z',sourceUrl:'https://investor.factset.com/news-releases/news-release-details/factset-schedules-first-quarter-2027-earnings-call'}),
 Object.freeze({ticker:'MU',date:'2026-12-17',period:'FY2027-Q1',releaseAt:null,presentationAt:null,callAt:'2026-12-17T21:30:00.000Z',sourceUrl:'https://investors.micron.com/news/press-release/2026/Micron-Technology-to-Report-Fiscal-First-Quarter-Results-on-December-17-2026/default.aspx'})
]);
export function officialEarningsTiming(ticker,date){
 return rows.find(r=>r.ticker===ticker&&r.date===date)??null;
}
export function earningsTimingLabel(ticker,date,session){
 const official=officialEarningsTiming(ticker,date);
 return {official,at:official?.releaseAt??official?.presentationAt??null,timeKind:official?.releaseAt?'release':official?.presentationAt?'presentation':null,session};
}
