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
