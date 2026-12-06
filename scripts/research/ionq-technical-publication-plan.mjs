// #1883 D109: dry-run contract only. No D1 client, network, ledger, Writer or UI import.
// Simulation is an in-memory fixture, never an authorized publication path.
function canonicalTechnicalPreview(input,asOf){
 const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
 const keys=['ticker','asOf','momentum','movingAverageAlignment','returnDirection20','returnDirection60','returnDirection120','returnDirection250'];
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k)))return null;
 if(input.ticker!=='IONQ'||!date(asOf)||!date(input.asOf)||input.asOf>asOf||!['OVERSOLD','NEUTRAL','OVERBOUGHT'].includes(input.momentum)||!['BULLISH','BEARISH','MIXED'].includes(input.movingAverageAlignment)||keys.slice(4).some(k=>!['UP','DOWN','FLAT'].includes(input[k])))return null;
 return Object.fromEntries(keys.map(k=>[k,input[k]]));
}
export function planTechnicalSnapshot(candidate,existing,now){
 const key='public:company:ionq:technical:v1';
 const result=(status,simulation=null)=>({status,key,simulation,publicationAllowed:false,d1Writes:0,providerCalls:0});
 if(!Number.isSafeInteger(now)||now<1||now>8640000000000000)return result('INVALID_TIME');
 const asOf=new Date(now).toISOString().slice(0,10);
 if(candidate?.status!=='CANDIDATE'||candidate.publicationAllowed!==false)return result('CANDIDATE_INVALID');
 const preview=canonicalTechnicalPreview(candidate.preview,asOf);
 if(!preview)return result('CANDIDATE_INVALID');
 const body=JSON.stringify({schema:'ZGMINI_IONQ_TECHNICAL_V1',...preview});
 if(existing!==null){
  if(!existing||existing.key!==key||!Number.isSafeInteger(existing.storedAt)||existing.storedAt<1||existing.storedAt>now||typeof existing.body!=='string')return result('REMOTE_INVALID_PRESERVED');
  let old;try{old=JSON.parse(existing.body)}catch{return result('REMOTE_INVALID_PRESERVED')}
  if(old?.schema!=='ZGMINI_IONQ_TECHNICAL_V1')return result('REMOTE_INVALID_PRESERVED');
  const {schema,...oldPreview}=old;const canonical=canonicalTechnicalPreview(oldPreview,asOf);
  if(!canonical||JSON.stringify({schema,...canonical})!==existing.body)return result('REMOTE_INVALID_PRESERVED');
  if(canonical.asOf>preview.asOf)return result('REMOTE_NEWER_PRESERVED');
  if(canonical.asOf===preview.asOf)return result(existing.body===body?'UNCHANGED':'CONFLICT_PRESERVED');
  return result('DRY_RUN_UPDATE',{operation:'UPDATE_CAS',key,body,storedAt:now,expected:{body:existing.body,storedAt:existing.storedAt}});
 }
 return result('DRY_RUN_INSERT',{operation:'INSERT_IF_ABSENT',key,body,storedAt:now});
}
export function simulateTechnicalCas(rows,plan){
 if(!Array.isArray(rows))return {status:'NO_EFFECT',rows:null};
 const snapshot=rows.map(r=>({...r}));
 if(plan?.publicationAllowed!==false||plan.d1Writes!==0||!plan.simulation)return {status:'NO_EFFECT',rows:snapshot};
 const s=plan.simulation;
 if(s.key!=='public:company:ionq:technical:v1'||plan.key!==s.key)return {status:'KEY_REJECTED',rows:snapshot};
 const matches=snapshot.filter(r=>r.key===s.key);
 if(s.operation==='INSERT_IF_ABSENT'&&plan.status==='DRY_RUN_INSERT'&&matches.length===0){snapshot.push({key:s.key,body:s.body,storedAt:s.storedAt});return {status:'SIMULATED_INSERT',rows:snapshot};}
 if(s.operation==='UPDATE_CAS'&&plan.status==='DRY_RUN_UPDATE'&&matches.length===1&&matches[0].body===s.expected?.body&&matches[0].storedAt===s.expected?.storedAt){
  const i=snapshot.findIndex(r=>r.key===s.key);snapshot[i]={key:s.key,body:s.body,storedAt:s.storedAt};return {status:'SIMULATED_UPDATE',rows:snapshot};
 }
 return {status:'CAS_CONFLICT_PRESERVED',rows:snapshot};
}
export function runFixtures(){
const key="public:company:ionq:technical:v1",now=Date.parse('2026-12-06T06:00:00Z'),p={ticker:'IONQ',asOf:'2026-12-02',momentum:'NEUTRAL',movingAverageAlignment:'MIXED',returnDirection20:'UP',returnDirection60:'DOWN',returnDirection120:'FLAT',returnDirection250:'UP'},c={status:'CANDIDATE',publicationAllowed:false,preview:p};
const other=[{key:'public:company:ionq:filing:v1',body:'filing',storedAt:1},{key:'public:company:ionq:history:v1',body:'history',storedAt:2},{key:'market-score',body:'score',storedAt:3}];
const insert=planTechnicalSnapshot(c,null,now),first=simulateTechnicalCas(other,insert),old=first.rows.at(-1);
const newer={...c,preview:{...p,asOf:'2026-12-03'}},update=planTechnicalSnapshot(newer,old,now+1),second=simulateTechnicalCas(first.rows,update);
return [
['fixed unique key',insert.key===key&&!other.some(r=>r.key===key)],
['dry insert only',insert.status==='DRY_RUN_INSERT'&&insert.d1Writes===0&&insert.publicationAllowed===false],
['insert fixture',first.status==='SIMULATED_INSERT'&&first.rows.length===4],
['other rows preserved',JSON.stringify(first.rows.slice(0,3))===JSON.stringify(other)],
['input immutability',other.length===3],
['duplicate insert CAS',simulateTechnicalCas(first.rows,insert).status==='CAS_CONFLICT_PRESERVED'],
['same day no write',planTechnicalSnapshot(c,old,now+1).status==='UNCHANGED'],
['same day changed conflict',planTechnicalSnapshot({...c,preview:{...p,momentum:'OVERSOLD'}},old,now+1).status==='CONFLICT_PRESERVED'],
['new date update',update.status==='DRY_RUN_UPDATE'],
['update preserves unrelated',second.status==='SIMULATED_UPDATE'&&JSON.stringify(second.rows.slice(0,3))===JSON.stringify(other)],
['stale prior preserved',planTechnicalSnapshot(c,second.rows.at(-1),now+2).status==='REMOTE_NEWER_PRESERVED'],
['stale CAS rejects',simulateTechnicalCas(second.rows,update).status==='CAS_CONFLICT_PRESERVED'],
['wrong key',planTechnicalSnapshot(c,other[0],now).status==='REMOTE_INVALID_PRESERVED'],
['malformed existing',planTechnicalSnapshot(c,{...old,body:'{'},now).status==='REMOTE_INVALID_PRESERVED'],
['future existing time',planTechnicalSnapshot(c,{...old,storedAt:now+2},now).status==='REMOTE_INVALID_PRESERVED'],
['future candidate date',planTechnicalSnapshot({...c,preview:{...p,asOf:'2026-12-07'}},null,now).status==='CANDIDATE_INVALID'],
['extra raw field',planTechnicalSnapshot({...c,preview:{...p,close:12}},null,now).status==='CANDIDATE_INVALID'],
['invalid enum',planTechnicalSnapshot({...c,preview:{...p,momentum:'UNKNOWN'}},null,now).status==='CANDIDATE_INVALID'],
['invalid date',planTechnicalSnapshot({...c,preview:{...p,asOf:'2026-11-31'}},null,now).status==='CANDIDATE_INVALID'],
['authorization cannot be forged',planTechnicalSnapshot({...c,publicationAllowed:true},null,now).status==='CANDIDATE_INVALID'],
['no output on invalid',planTechnicalSnapshot(null,null,now).simulation===null],
['invalid clock',planTechnicalSnapshot(c,null,Infinity).status==='INVALID_TIME'],
['sim key tamper',simulateTechnicalCas(other,{...insert,simulation:{...insert.simulation,key:other[0].key}}).status==='KEY_REJECTED'],
['no operation unchanged',simulateTechnicalCas(first.rows,planTechnicalSnapshot(c,old,now+1)).status==='NO_EFFECT'],
['no numerical metric output',Object.values(JSON.parse(insert.simulation.body)).every(x=>typeof x==='string')]
];
}
