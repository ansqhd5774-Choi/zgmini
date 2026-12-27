// Narrow SEC ownership XML reader. No external entities or network access.
function tree(xml){
 if(typeof xml!=='string'||xml.length>8_000_000||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('FORM4_XML_INVALID');
 const root={name:'',children:[],text:''}, stack=[root];
 const tokens=xml.match(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<[^>]+>|[^<]+/g)||[];
 if(tokens.join('')!==xml)throw Error('FORM4_XML_INVALID');
 for(const t of tokens){
  const n=stack.at(-1);
  if(t.startsWith('<!--')||t.startsWith('<?'))continue;
  if(t.startsWith('<![CDATA[')){n.text+=t.slice(9,-3);continue;}
  if(t.startsWith('</')){if(stack.length===1||t.slice(2,-1).trim()!==n.name)throw Error('FORM4_XML_INVALID');stack.pop();continue;}
  if(t.startsWith('<')){
   const m=t.match(/^<([A-Za-z_][\w:.-]*)(?:\s[^<>]*)?\s*\/?>$/);
   if(!m||stack.length>64)throw Error('FORM4_XML_INVALID');
   const child={name:m[1],children:[],text:''};n.children.push(child);
   if(!t.endsWith('/>'))stack.push(child);
  }else n.text+=t;
 }
 if(stack.length!==1||root.children.length!==1||root.text.trim())throw Error('FORM4_XML_INVALID');
 return root.children[0];
}
const children=(n,k)=>n?.children.filter(c=>c.name===k)??[];
const child=(n,k)=>children(n,k)[0];
const value=(n,...keys)=>keys.reduce(child,n)?.text.trim()??'';
const day=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const cik=s=>/^\d{1,10}$/.test(s)&&Number(s)>0?s.padStart(10,'0'):null;
export function parseForm4Xml(xml){
 const doc=tree(xml);
 if(doc.name!=='ownershipDocument')throw Error('FORM4_ROOT_INVALID');
 const form=value(doc,'documentType'),issuerCik=cik(value(doc,'issuer','issuerCik')),period=value(doc,'periodOfReport');
 if(!['4','4/A'].includes(form)||!issuerCik||!day(period))throw Error('FORM4_IDENTITY_INVALID');
 const owners=children(doc,'reportingOwner').map(n=>cik(value(n,'reportingOwnerId','rptOwnerCik')));
 if(!owners.length||owners.some(v=>!v))throw Error('FORM4_OWNER_INVALID');
 const transactions=children(child(doc,'nonDerivativeTable'),'nonDerivativeTransaction').map((n,index)=>{
  const code=value(n,'transactionCoding','transactionCode'),date=value(n,'transactionDate','value');
  const raw=value(n,'transactionAmounts','transactionShares','value'),shares=Number(raw);
  const direction=value(n,'transactionAmounts','transactionAcquiredDisposedCode','value');
  if(!/^[A-Z]$/.test(code)||!day(date)||!/^\d+(?:\.\d+)?$/.test(raw)||!Number.isFinite(shares)||shares<0||!['A','D'].includes(direction))throw Error('FORM4_TRANSACTION_INVALID');
  if((code==='P'&&direction!=='A')||(code==='S'&&direction!=='D'))throw Error('FORM4_DIRECTION_INVALID');
  return {index,code,date,shares,direction};
 });
 return {form,issuerCik,period,owners:[...new Set(owners)].sort(),transactions};
}

 // An amendment may change only selected rows. Never infer replacement from owner/date alone.
 // The upstream reconciler must supply verified full replacement linkage; otherwise fail closed.
export function aggregateForm4V4({issuerCik,asOf,filings,coverageComplete=false}={}){
 const missing={status:'MISSING',buy_count:null,sell_count:null,buy_shares:null,sell_shares:null,buy_pct:null};
 if(!coverageComplete||!day(asOf)||cik(issuerCik)!==issuerCik||!Array.isArray(filings))return missing;
 const cutoff=Date.parse(asOf)+86400000, start=cutoff-90*86400000;
 const known=new Map(), superseded=new Set();
 for(const f of filings){
  if(!f||typeof f.acceptedAt!=='string'||!/(Z|[+-]\d{2}:\d{2})$/.test(f.acceptedAt)||!Number.isFinite(Date.parse(f.acceptedAt)))return missing;
  if(Date.parse(f.acceptedAt)>=cutoff)continue;
  if(!/^\d{10}-\d{2}-\d{6}$/.test(f.accession)||f.parsed?.issuerCik!==issuerCik)return missing;
  if(known.has(f.accession)){if(JSON.stringify(known.get(f.accession))!==JSON.stringify(f))return missing;continue;}
  known.set(f.accession,f);
 }
 for(const f of known.values()){
  if(f.parsed.form==='4/A'){
   const original=known.get(f.replacesAccession);
   if(f.replacementVerified!==true||!original||Date.parse(original.acceptedAt)>=Date.parse(f.acceptedAt)||superseded.has(f.replacesAccession)||JSON.stringify(original.parsed.owners)!==JSON.stringify(f.parsed.owners))return missing;
   superseded.add(f.replacesAccession);
  }else if(f.parsed.form!=='4')return missing;
 }
 let buy_count=0,sell_count=0,buy_shares=0,sell_shares=0;
 for(const f of known.values()){
  if(superseded.has(f.accession))continue;
  if(!Array.isArray(f.parsed.transactions))return missing;
  for(const t of f.parsed.transactions){
   if(!day(t.date)||!Number.isFinite(t.shares)||t.shares<0)return missing;
   const date=Date.parse(t.date);if(date<start||date>=cutoff)continue;
   if(t.code==='P'){if(t.direction!=='A')return missing;buy_count++;buy_shares+=t.shares;}
   if(t.code==='S'){if(t.direction!=='D')return missing;sell_count++;sell_shares+=t.shares;}
  }
 }
 const total=buy_shares+sell_shares;if(!Number.isFinite(total))return missing;
 return {status:'READY',buy_count,sell_count,buy_shares,sell_shares,buy_pct:total>0?100*buy_shares/total:null};
}
