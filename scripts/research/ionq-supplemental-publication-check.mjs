// Actual production effect function, simulated D1 and ledger only (no filesystem writes).
import {publishSupplementalEffects,SUPPLEMENTAL_SELECT,SUPPLEMENTAL_INSERT,SUPPLEMENTAL_UPDATE} from '../../lib/ionq-supplemental-publication.mjs';
import {IONQ_SUPPLEMENTAL_KEY,readIonqSupplemental,parseIonqSupplemental} from '../../lib/ionq-supplemental-public.mjs';
export async function verifySupplementalPublication(prior){
 const body=prior.body,asOf=body.asOf,now=Date.parse(asOf+'T12:00:00Z'),clone=v=>JSON.parse(JSON.stringify(v));
 if(!parseIonqSupplemental(body,asOf))throw Error('TEST_BODY_INVALID');
 const key=IONQ_SUPPLEMENTAL_KEY,history='public:company:ionq:history:v1';
 function fixture({existing=null,ledger=null,candidate=body,fp='fp1',fault=null}={}){
  let state=ledger,source=fp,prepared=0,queries=0,writes=0,applied=0,ledgerWrites=0;
  const rows=new Map([[history,{body:'untouched',stored_at:1}]]);
  if(existing)rows.set(key,clone(existing));
  const remote={
   async query(db,sql,params){queries++;if(db!=='core'||sql!==SUPPLEMENTAL_SELECT||params.length!==1||params[0]!==key)throw Error('SCOPE');if(fault==='readback-lost'&&writes)throw Error('READBACK_LOST');return {results:rows.has(key)?[clone(rows.get(key))]:[]};},
   async request(db,batch){writes++;if(db!=='core'||batch.length!==1)throw Error('SCOPE');const {sql,params:p}=batch[0];if(fault==='no-effect')throw Error('UNKNOWN');if(fault==='race')rows.set(key,{body:'other-writer',stored_at:now});
    if(sql===SUPPLEMENTAL_INSERT&&p[0]===key&&p.length===3){if(!rows.has(key)){rows.set(key,{body:p[1],stored_at:p[2]});applied++;}}
    else if(sql===SUPPLEMENTAL_UPDATE&&p[2]===key&&p.length===5){const row=rows.get(key);if(row?.body===p[3]&&row.stored_at===p[4]){rows.set(key,{body:p[0],stored_at:p[1]});applied++;}}
    else throw Error('BAD_CAS');
    if(fault==='response-lost')throw Error('UNKNOWN');
   }
  };
  return {async run(){return publishSupplementalEffects({remote,coreDb:'core',now,readLedger:()=>state,saveLedger:v=>{state=clone(v);ledgerWrites++;},fingerprint:()=>source,prepare:()=>{prepared++;if(fault==='source-changed')source='fp2';return candidate;}});},clearFault(){fault=null;},get state(){return state;},get row(){return rows.get(key);},get untouched(){return rows.get(history)?.body==='untouched';},get stats(){return {prepared,queries,writes,applied,ledgerWrites};}};
 }
 const old={body:JSON.stringify(body),stored_at:now-10};
 const checks=[];const check=(id,ok)=>checks.push({id,verified:ok?1:null});
 let f=fixture();let r=await f.run();check('insert',r.status==='VERIFIED'&&f.stats.applied===1&&f.state.status==='VERIFIED'&&f.untouched);r=await f.run();check('unchanged-source',r.status==='UNCHANGED_SOURCE'&&f.stats.writes===1&&f.stats.prepared===1&&f.stats.queries===2);
 f=fixture({existing:old});r=await f.run();check('unchanged-body',r.status==='UNCHANGED'&&f.stats.writes===0);
 f=fixture({existing:{body:'{}',stored_at:now-1}});r=await f.run();check('invalid-remote',r.status==='REMOTE_INVALID_PRESERVED'&&f.stats.writes===0);
 f=fixture({fault:'response-lost'});r=await f.run();check('response-lost-readback',r.status==='VERIFIED'&&f.stats.writes===1&&f.stats.applied===1);
 f=fixture({fault:'readback-lost'});r=await f.run();check('readback-lost',r.status==='OUTCOME_UNKNOWN_PRESERVED'&&f.state.status==='SUBMITTING'&&f.stats.writes===1);f.clearFault();r=await f.run();check('reconcile-no-replay',r.status==='RECONCILED'&&f.stats.writes===1&&f.state.status==='VERIFIED');
 f=fixture({fault:'no-effect'});r=await f.run();f.clearFault();const r2=await f.run();check('unknown-no-replay',r.status==='OUTCOME_UNKNOWN_PRESERVED'&&r2.status==='OUTCOME_UNKNOWN_PRESERVED'&&f.stats.writes===1&&f.stats.applied===0);
 f=fixture({fault:'race'});r=await f.run();check('concurrent-insert',r.status==='OUTCOME_UNKNOWN_PRESERVED'&&f.stats.applied===0&&f.row.body==='other-writer'&&f.untouched);
 f=fixture({fault:'source-changed'});r=await f.run();check('source-changed',r.status==='SKIPPED_SOURCE_CHANGED'&&f.stats.writes===0&&f.stats.queries===0);
 f=fixture({fp:null});r=await f.run();check('source-missing',r.status==='SKIPPED_SOURCE_MISSING'&&f.stats.prepared===0&&f.stats.queries===0);
 f=fixture({candidate:{}});r=await f.run();check('bad-candidate',r.status==='SKIPPED_NOT_READY'&&f.stats.writes===0);
 f=fixture({ledger:{status:'SUBMITTING',body:'{}',storedAt:now,archiveFingerprint:'fp1'}});r=await f.run();check('bad-ledger',r.status==='LEDGER_INVALID_PRESERVED'&&f.stats.queries===0);
 // A later filing with unchanged values is a legitimate new vintage; update only the exact preimage.
 const next=clone(body);next.anchor.filed='2026-11-06';next.anchor.accession='0001193125-26-449830';
 for(const s of [...next.series,...next.inputs])for(const p of s.points)for(const x of p.sources)if(x.accession===body.anchor.accession){x.filed=next.anchor.filed;x.accession=next.anchor.accession;}
 if(!parseIonqSupplemental(next,asOf))throw Error('TEST_UPDATE_BODY_INVALID');
 f=fixture({existing:old,candidate:next});r=await f.run();check('exact-update',r.status==='VERIFIED'&&f.stats.applied===1&&f.untouched&&f.row.body===JSON.stringify(next));
 f=fixture({existing:old,candidate:next,fault:'race'});r=await f.run();check('concurrent-update',r.status==='OUTCOME_UNKNOWN_PRESERVED'&&f.stats.applied===0&&f.row.body==='other-writer');
 f=fixture({existing:{body:JSON.stringify(next),stored_at:now-1}});r=await f.run();check('stale-preserved',r.status==='REMOTE_NEWER_PRESERVED'&&f.stats.writes===0);
 const conflict=clone(body);conflict.series[0].points[0].value++;conflict.series[0].points[0].sources[0].value++;
 f=fixture({existing:old,candidate:conflict});r=await f.run();check('same-anchor-conflict',r.status==='CONFLICT_PRESERVED'&&f.stats.writes===0);
 const regressed=clone(next);regressed.series[0].points.shift();
 f=fixture({existing:old,candidate:regressed});r=await f.run();check('overlap-regression',r.status==='CONFLICT_PRESERVED'&&f.stats.writes===0);
 const db={prepare(sql){if(sql!==SUPPLEMENTAL_SELECT)throw Error('WRONG_SQL');return {bind(k){if(k!==key)throw Error('WRONG_KEY');return {first:async()=>old};}};}};
 check('reader-roundtrip',JSON.stringify(await readIonqSupplemental(db,now))===JSON.stringify(body));
 check('reader-error',await readIonqSupplemental({prepare(){throw Error('FAIL');}},now)===null);
 return {status:checks.every(x=>x.verified===1)?'CANDIDATE':'INVALID',checks,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
