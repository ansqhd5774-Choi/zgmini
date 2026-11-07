// Shared pure identity resolver. No I/O, provider calls, or publication.
export const normalizeCompanyTicker = value => typeof value === 'string' ? value.trim().toUpperCase().replace(/\./g, '-') : '';
export function normalizeCompanyExchange(value) {
 const key = typeof value === 'string' ? value.trim().toUpperCase() : '';
 return Object.hasOwn(EXCHANGES,key) ? EXCHANGES[key] : null;
}
const EXCHANGES = Object.freeze({NASDAQ:'NASDAQ',NYSE:'NYSE',AMEX:'NYSE AMERICAN','NYSE MKT':'NYSE AMERICAN','NYSE AMERICAN':'NYSE AMERICAN',NYSEAMERICAN:'NYSE AMERICAN'});
export function normalizeCompanyCik(value) {
 const raw = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : typeof value === 'string' ? value.trim() : '';
 return /^\d{1,10}$/.test(raw) && Number(raw)>0 ? raw.padStart(10,'0') : null;
}
function validDate(value) {
 return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
}
// The caller must supply a verified mapping snapshot, not infer identities from names.
export function createCompanyIdentityResolver(mapping,{asOf}={}) {
 if(!validDate(asOf)||!Array.isArray(mapping?.fields)||!Array.isArray(mapping?.data)) throw Error('IDENTITY_SNAPSHOT_INVALID');
 const fields=mapping.fields.map(x=>String(x).toLowerCase());
 const indexes=['cik','ticker','exchange'].map(k=>fields.indexOf(k));
 if(indexes.some(i=>i<0)||new Set(fields).size!==fields.length) throw Error('IDENTITY_FIELDS_INVALID');
 const index=new Map();
 for(const row of mapping.data){
  if(!Array.isArray(row))throw Error('IDENTITY_ROW_INVALID');
  const [rawCik,rawTicker,rawExchange]=indexes.map(i=>row[i]);
  const cik=normalizeCompanyCik(rawCik),ticker=normalizeCompanyTicker(rawTicker),exchange=normalizeCompanyExchange(rawExchange);
  if(!cik||!exchange||!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(ticker))continue;
  const key=exchange+'|'+ticker, matches=index.get(key)??new Map();
  const symbols=matches.get(cik)??new Set();symbols.add(rawTicker.trim());matches.set(cik,symbols);index.set(key,matches);
 }
 return Object.freeze({asOf,resolve(input){
  const ticker=normalizeCompanyTicker(input?.ticker),exchange=normalizeCompanyExchange(input?.exchange);
  if(!exchange||!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(ticker))return {status:'INVALID_IDENTITY'};
  const securityKey=exchange+'|'+ticker,matches=index.get(securityKey);
  if(!matches?.size)return {status:'MISSING',securityKey,asOf};
  if(matches.size!==1)return {status:'AMBIGUOUS',securityKey,asOf};
  const [[cik,symbols]]=matches;
  return {status:'RESOLVED',securityKey,ticker,exchange,cik,issuerKey:'SEC:'+cik,sourceSymbols:[...symbols].sort(),asOf};
 }});
}
