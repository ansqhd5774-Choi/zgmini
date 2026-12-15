import test from 'node:test';
import assert from 'node:assert/strict';
import {QFR_ROUTE,QFR_SNAPSHOT_KEY,QFR_SCHEMA,validateQfrCompanionPayload,
  qfrCompanionFreshness,qfrCompanionWriter,readQfrCompanionResponse} from './earnings-companion-c-qfr-r1.mjs';

const NOW=Date.parse('2026-10-28T02:00:00.000Z');
const SOURCE=Date.parse('2026-10-27T14:52:13.108Z');
const points=['2025-Q2','2025-Q3','2025-Q4','2026-Q1','2026-Q2']
  .map((period,i)=>({period,value:[9,10,11,14.03708175763798,15.599418144173285][i]}));
const clone=x=>structuredClone(x);
const fixture=()=>({schemaVersion:QFR_SCHEMA,status:'READY',sourceVersion:'a'.repeat(64),
  sourceSha256:'b'.repeat(64),sourceStoredAt:SOURCE,
  generatedAt:'2026-10-27T15:05:00.000Z',historicalMode:'CURRENT_RETRIEVAL_NOT_PIT',
  observedThrough:'2026-Q2',coverage:{configured:1,ready:1,independentSources:1},
  rows:[{indicatorId:'census_qfr_manufacturing_after_tax_margin_nsa',
    name:'미국 제조업 세후이익률',category:'PROFITABILITY',kind:'DERIVED',
    provider:'CENSUS',publisher:'U.S. Census Bureau',dataset:'QFR_MFG_US_NSA_AFTER_TAX_MARGIN',
    sourceURL:'https://www.census.gov/econ_getzippedfile/?programCode=QFR',
    frequency:'QUARTERLY',adjustment:'NSA',unit:'PERCENT',
    value:points[4].value,previousValue:points[3].value,
    change:points[4].value-points[3].value,changeUnit:'PERCENTAGE_POINTS',
    observationPeriod:'2026-Q2',previousPeriod:'2026-Q1',
    retrievedAt:new Date(SOURCE).toISOString(),releaseDate:null,officialVintageId:null,
    method:'AFTER_TAX_PROFIT_DIVIDED_BY_NET_SALES',status:'READY',history:clone(points)}]});
function fakeD1({mismatch=false}={}){
  const records=new Map(),queries=[];
  return {records,queries,prepare(sql){return {bind(...args){return {
    async first(){queries.push({kind:'READ',sql,args});return records.get(args[0])??null;},
    async run(){queries.push({kind:'WRITE',sql,args});
      assert.match(sql,/^INSERT INTO market_public_snapshots_v1/);
      const [key,body,at,source,upTo]=args;
      const old=records.get(key);
      if(old&&!(JSON.parse(old.body).projection.sourceStoredAt<source&&old.stored_at<=upTo))
        return {meta:{changes:0}};
      records.set(key,{body:mismatch?'MISMATCH':body,stored_at:at});
      return {meta:{changes:1}};
    }
  };}};}};
}

test('dedicated Census schema, single source, immutable 5 quarters and fresh observation',()=>{
  const p=fixture();
  assert.equal(QFR_SNAPSHOT_KEY,'detail:earnings-recession-indicators:census-qfr-mfg-margin:v1');
  assert.equal(validateQfrCompanionPayload(p,{now:NOW}),p);
  assert.equal(qfrCompanionFreshness(p.rows[0],{now:NOW}).status,'FRESH');
  assert.equal(qfrCompanionFreshness(p.rows[0],{now:SOURCE+166*86_400_000}).status,'STALE');
});
test('reject forged schema, provenance, extra source, raw ZIP, and release/PIT claims',()=>{
  for(const mutate of [
    p=>{p.schemaVersion='earnings-companion-c-r4-v1';},
    p=>{p.rows[0].provider='BLS';},
    p=>{p.rows.push(clone(p.rows[0]));},
    p=>{p.rawZipBase64='not allowed';},
    p=>{p.rows[0].releaseDate='2026-10-27';},
    p=>{p.rows[0].officialVintageId='2026-10-27';},
    p=>{p.historicalMode='PIT';},
    p=>{p.sourceStoredAt=NOW+1000;},
    p=>{p.rows[0].history[2].period='2025-Q2';},
    p=>{p.rows[0].value=17;},
    p=>{p.rows[0].change=2;},
    p=>{p.rows[0].retrievedAt=new Date(SOURCE+1000).toISOString();},
  ]){
    const p=fixture();mutate(p);
    assert.throws(()=>validateQfrCompanionPayload(p,{now:NOW}),/^Error: QFR_D1_/);
  }
});
test('separate D1 key exact readback, idempotent replay; BLS/BEA untouched',async()=>{
  const db=fakeD1(),writer=qfrCompanionWriter(db),p=fixture();
  const first=await writer.write(p,{storedAt:NOW-1000});
  assert.equal(first.status,'READBACK_VERIFIED');
  assert.equal(first.key,QFR_SNAPSHOT_KEY);
  assert.deepEqual([...db.records.keys()],[QFR_SNAPSHOT_KEY]);
  const replay=await writer.write(p,{storedAt:NOW});
  assert.equal(replay.status,'ALREADY_STORED');
  assert.equal(db.queries.filter(x=>x.kind==='WRITE').length,1);
  assert.ok(db.queries.every(x=>x.args[0]===QFR_SNAPSHOT_KEY));
});
test('same checkpoint different SHA/content, older source and corrupt prior fail closed',async()=>{
  const db=fakeD1(),writer=qfrCompanionWriter(db),p=fixture();
  await writer.write(p,{storedAt:NOW-1000});
  let changed=fixture();changed.sourceVersion='c'.repeat(64);
  await assert.rejects(writer.write(changed,{storedAt:NOW}),/QFR_D1_CONFLICTING_VERSION/);
  changed=fixture();changed.rows[0].name='tampered';
  await assert.rejects(writer.write(changed,{storedAt:NOW}),/QFR_D1_ROW_INVALID/);
  changed=fixture();changed.sourceStoredAt=SOURCE-1000;
  changed.rows[0].retrievedAt=new Date(SOURCE-1000).toISOString();
  changed.generatedAt='2026-10-27T15:05:00.000Z';
  await assert.rejects(writer.write(changed,{storedAt:NOW}),/QFR_D1_SUPERSEDED/);
  db.records.set(QFR_SNAPSHOT_KEY,{body:'{}',stored_at:NOW-1000});
  await assert.rejects(writer.write(fixture(),{storedAt:NOW}),/QFR_D1_EXISTING_INVALID/);
  assert.equal(db.queries.filter(x=>x.kind==='WRITE').length,1);
});
test('QFR identical source hash recapture never advances D1 published/source time',async()=>{
  const db=fakeD1(),writer=qfrCompanionWriter(db),first=fixture();
  assert.equal((await writer.write(first,{storedAt:NOW-1000})).status,'READBACK_VERIFIED');
  const original=db.records.get(QFR_SNAPSHOT_KEY);
  const recaptured=fixture();
  recaptured.sourceStoredAt+=1000;
  recaptured.rows[0].retrievedAt=new Date(recaptured.sourceStoredAt).toISOString();
  assert.equal(validateQfrCompanionPayload(recaptured,{now:NOW}),recaptured);
  const repeat=await writer.write(recaptured,{storedAt:NOW});
  assert.equal(repeat.status,'ALREADY_STORED');
  assert.equal(repeat.sourceStoredAt,first.sourceStoredAt);
  assert.equal(db.records.get(QFR_SNAPSHOT_KEY).body,original.body);
  assert.equal(db.queries.filter(x=>x.kind==='WRITE').length,1);
  const drift=clone(recaptured);
  drift.rows[0].history[0].value+=0.1;
  assert.equal(validateQfrCompanionPayload(drift,{now:NOW}),drift);
  await assert.rejects(writer.write(drift,{storedAt:NOW}),/QFR_D1_CONFLICTING_CONTENT/);
  assert.equal(db.queries.filter(x=>x.kind==='WRITE').length,1);
  const changedVersion=clone(recaptured);
  changedVersion.sourceVersion='c'.repeat(64);
  changedVersion.sourceSha256='d'.repeat(64);
  assert.equal((await writer.write(changedVersion,{storedAt:NOW})).status,'READBACK_VERIFIED',
    'new source SHA and later capture must remain eligible');
  assert.equal(db.queries.filter(x=>x.kind==='WRITE').length,2);
});

test('D1 write acknowledgment without matching body is never a verified publication',async()=>{
  const db=fakeD1({mismatch:true});
  await assert.rejects(qfrCompanionWriter(db).write(fixture(),{storedAt:NOW}),
    /QFR_D1_READBACK_MISMATCH/);
});
test('stale source cannot write, even if schema itself remains structurally valid',async()=>{
  const oldNow=SOURCE+166*86_400_000;
  const p=fixture();
  assert.equal(validateQfrCompanionPayload(p,{now:oldNow}),p);
  const db=fakeD1();
  await assert.rejects(qfrCompanionWriter(db).write(p,{storedAt:oldNow}),/QFR_D1_SOURCE_STALE/);
  assert.equal(db.queries.filter(x=>x.kind==='WRITE').length,0);
});
test('public Census route serves only verified, fresh stored projections via read-only GET/HEAD',async()=>{
  assert.equal(QFR_ROUTE,'/api/earnings-recession-census-qfr-margin');
  const db=fakeD1(),request=new Request('https://zgmini.kr'+QFR_ROUTE);
  const missing=await readQfrCompanionResponse(request,db,{now:NOW});
  assert.equal(missing.status,503);
  assert.equal((await missing.json()).reason,'STORED_PROJECTION_PENDING');
  await qfrCompanionWriter(db).write(fixture(),{storedAt:NOW-1000});
  const before=db.queries.filter(x=>x.kind==='WRITE').length;
  const ready=await readQfrCompanionResponse(request,db,{now:NOW});
  assert.equal(ready.status,200);
  assert.equal(ready.headers.get('x-public-projection'),'STORED');
  const response=await ready.json();
  assert.equal(response.rows[0].value,points[4].value);
  assert.equal(response.rows[0].releaseDate,null);
  assert.equal(response.freshness.status,'FRESH');
  assert.equal(db.queries.filter(x=>x.kind==='WRITE').length,before);
  const head=await readQfrCompanionResponse(new Request(request.url,{method:'HEAD'}),db,{now:NOW});
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');
  assert.equal((await readQfrCompanionResponse(new Request(request.url,{method:'POST'}),db,{now:NOW})).status,405);
  assert.equal((await readQfrCompanionResponse(new Request(request.url+'?force=1'),db,{now:NOW})).status,400);
});
test('public Census route fails closed on stale, corrupt and inaccessible checkpoints',async()=>{
  const db=fakeD1(),request=new Request('https://zgmini.kr'+QFR_ROUTE);
  await qfrCompanionWriter(db).write(fixture(),{storedAt:NOW-1000});
  const stale=await readQfrCompanionResponse(request,db,{now:SOURCE+166*86_400_000});
  assert.equal(stale.status,503);
  assert.equal((await stale.json()).reason,'SOURCE_RETRIEVAL_EXPIRED');
  db.records.set(QFR_SNAPSHOT_KEY,{body:'{"unexpected":"content"}',stored_at:NOW-1000});
  const invalid=await readQfrCompanionResponse(request,db,{now:NOW});
  assert.equal(invalid.status,503);
  assert.equal((await invalid.json()).reason,'STORED_PROJECTION_INVALID');
  const unavailable=await readQfrCompanionResponse(request,null,{now:NOW});
  assert.equal(unavailable.status,503);
  assert.equal((await unavailable.json()).reason,'PROJECTION_READ_UNAVAILABLE');
  assert.equal(db.queries.filter(x=>x.kind==='WRITE').length,1);
});


test('QFR 2026 Q2 becomes observation-stale by 2026-12-16 without any freshness-policy relaxation',()=>{
  const p=fixture();
  const now=Date.parse('2026-12-16T00:00:00.000Z');
  const freshness=qfrCompanionFreshness(p.rows[0],{now});
  assert.equal(freshness.status,'STALE');
  assert.equal(freshness.reason,'OBSERVATION_EXPIRED');
  assert.equal(freshness.observedPeriodEnd,'2026-07-01T00:00:00.000Z');
  assert.deepEqual(freshness.policyDays,{observation:165,retrieval:165});
});

test('officially released QFR 2026 Q3 can be fresh on 2026-12-16 when retrieved after its 2026-12-07 release',()=>{
  const p=fixture();
  const retrievedAt=Date.parse('2026-12-07T15:00:00.000Z');
  p.sourceStoredAt=retrievedAt;
  p.generatedAt='2026-12-07T15:10:00.000Z';
  p.observedThrough='2026-Q3';
  p.rows[0].retrievedAt=new Date(retrievedAt).toISOString();
  p.rows[0].observationPeriod='2026-Q3';
  p.rows[0].previousPeriod='2026-Q2';
  p.rows[0].history=[
    {period:'2025-Q3',value:11},
    {period:'2025-Q4',value:12},
    {period:'2026-Q1',value:14},
    {period:'2026-Q2',value:15},
    {period:'2026-Q3',value:16},
  ];
  p.rows[0].previousValue=15;
  p.rows[0].value=16;
  p.rows[0].change=1;
  assert.equal(validateQfrCompanionPayload(p,{now:Date.parse('2026-12-16T00:00:00.000Z')}),p);
  const freshness=qfrCompanionFreshness(p.rows[0],{now:Date.parse('2026-12-16T00:00:00.000Z')});
  assert.equal(freshness.status,'FRESH');
  assert.equal(freshness.reason,null);
  assert.equal(freshness.observedPeriodEnd,'2026-10-01T00:00:00.000Z');
});
