// #1883 public display contract: IONQ recent SEC filings list.
export const IONQ_SUBMISSIONS_KEY='public:company:ionq:submissions:v1';
const sourceFor=(cik,accn,doc)=>`https://www.sec.gov/Archives/edgar/data/${cik.replace(/^0+/,'')}/${accn.replace(/-/g,'')}/${doc}`;

export function projectIonqSubmissions(input,asOf){
 if(input?.ticker!=='IONQ'||input.cik!=='0001824920'||!Array.isArray(input.filings?.recent?.accessionNumber))return null;
 const {recent}=input.filings;
 const count=recent.accessionNumber.length;
 const out=[];
 for(let i=0;i<count;i++){
  const filed=recent.filingDate[i];
  if(filed>asOf)continue;
  out.push({
   accession:recent.accessionNumber[i],
   filed,
   form:recent.form[i],
   doc:recent.primaryDocument[i],
   url:sourceFor(input.cik,recent.accessionNumber[i],recent.primaryDocument[i])
  });
  if(out.length>=20)break;
 }
 return {
  schema:'ZGMINI_IONQ_PUBLIC_SUBMISSIONS_V1',
  ticker:'IONQ',
  cik:'0001824920',
  asOf,
  filings:out
 };
}

export function parseIonqSubmissions(body,asOf){
 if(body?.schema!=='ZGMINI_IONQ_PUBLIC_SUBMISSIONS_V1')return null;
 // Simple validation for the projected structure
 if(!Array.isArray(body.filings))return null;
 return body;
}

export async function readIonqSubmissions(db,now=Date.now()){
 if(!db?.prepare||!Number.isSafeInteger(now)||now<1)return null;
 try{
  const row=await db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?').bind(IONQ_SUBMISSIONS_KEY).first();
  if(!row||!Number.isSafeInteger(Number(row.stored_at))||Number(row.stored_at)<1||Number(row.stored_at)>now)return null;
  return parseIonqSubmissions(JSON.parse(row.body),new Date(now).toISOString().slice(0,10));
 }catch{return null;}
}
