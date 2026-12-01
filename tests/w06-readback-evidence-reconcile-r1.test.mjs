import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileW06ObservedReadbacks as reconcile} from '../lib/w06-readback-evidence-reconcile-r1.mjs';
const p=(observedAt,score)=>({observedAt,score});
const original=[
 p('2026-11-30T12:00:00.000Z',20.125),
 p('2026-12-01T12:00:00.000Z',30.9875),
 p('2026-12-02T10:00:00.000Z',34.925)
];
const rows=points=>[...new Set(points.map(x=>x.observedAt.slice(0,10)))].map(day=>({
 snapshot_key:day,body:JSON.stringify({version:'CNN_OBSERVED_ARCHIVE_R1',date:day,
  observations:points.filter(p=>p.observedAt.startsWith(day))})
}));
const publicResult=(period,points)=>({status:'READY',period,version:'CNN_OBSERVED_ARCHIVE_R1',
 totalObservedPoints:points.length,sampled:false,checkTimeMeaning:'PC_VERIFIED_STORED_AT',
 range:{start:'2026-11-26',end:'2026-12-02'},points});
const valid=()=>({sqliteRows:rows(original),d1Rows:rows(original),
 current:{status:'verified',...original.at(-1)},
 oneDay:publicResult('1D',original.slice(-2)),
 oneWeek:publicResult('1W',original)
});
test('matching supplied SQLite D1 current 1D 1W preserves exact fractional score',()=>{
 const x=reconcile(valid());
 assert.equal(x.status,'PASS');assert.equal(x.score,34.925);
 assert.equal(x.observedAt,original.at(-1).observedAt);
 assert.equal(x.oneDayPoints,2);assert.equal(x.oneWeekPoints,3);
 assert.equal(x.readbackAcquisitionVerified,false);
 assert.deepEqual([x.operationalWrites,x.providerCalls],[0,0]);
});
test('missing source rows or incomplete newest D1 archive fail closed',()=>{
 const one=valid();one.d1Rows=rows(original.slice(0,2));
 assert.equal(reconcile(one).code,'SQLITE_D1_SOURCE_MISMATCH');
 assert.equal(reconcile({...valid(),sqliteRows:[]}).code,'ARCHIVE_ROWS_INVALID');
});
test('same displayed 34.9 does not conceal distinct original source score',()=>{
 const one=valid();one.d1Rows=rows([...original.slice(0,2),
  p(original.at(-1).observedAt,34.949)]);
 assert.equal(reconcile(one).code,'SQLITE_D1_SOURCE_MISMATCH');
 const two=valid();two.current={status:'verified',...original.at(-1),score:34.9};
 assert.equal(reconcile(two).code,'CURRENT_SOURCE_MISMATCH');
});
test('public 1D and 1W cannot forge missing, sampled or checked-at candles',()=>{
 const one=valid();one.oneDay.points=[p('2026-12-01T12:00:00.000Z',30.9875),
  p('2026-12-02T10:00:00.000Z',35)];
 assert.equal(reconcile(one).code,'PUBLIC_1D_SOURCE_MISMATCH');
 const two=valid();two.oneWeek.sampled=true;
 assert.equal(reconcile(two).code,'PUBLIC_CONTRACT_INVALID');
 const three=valid();three.oneDay.points=[...three.oneDay.points,
  {observedAt:'2026-12-02T10:01:00.000Z',score:34.925,checkedAt:'2026-12-02T10:01:00.000Z'}];
 three.oneDay.totalObservedPoints=3;
 assert.equal(reconcile(three).code,'PUBLIC_POINTS_INVALID');
});
test('range must be valid and full 1W archive subset must match',()=>{
 const a=valid();a.oneWeek.range.start='2026-02-31';
 assert.equal(reconcile(a).code,'PUBLIC_1W_RANGE_UNVERIFIED');
 const b=valid();b.oneWeek.points=[...original.slice(0,2)];b.oneWeek.totalObservedPoints=2;
 assert.equal(reconcile(b).code,'PUBLIC_1W_SOURCE_MISMATCH');
});
test('date duplicate conflicting source observations cannot produce PASS',()=>{
 const c=valid();c.sqliteRows[2].body=JSON.stringify({
 version:'CNN_OBSERVED_ARCHIVE_R1',date:'2026-12-02',
 observations:[original.at(-1),p(original.at(-1).observedAt,35)]});
 assert.equal(reconcile(c).code,'ARCHIVE_CONFLICT');
});
test('single source observation is not certified as one-minute trend',()=>{
 const only=[original.at(-1)];
 const d={sqliteRows:rows(only),d1Rows:rows(only),
 current:{status:'verified',...only[0]},
 oneDay:publicResult('1D',only),oneWeek:publicResult('1W',only)};
 assert.equal(reconcile(d).code,'INSUFFICIENT_1D_SOURCE_POINTS');
});
test('stable provider-free pure calculation does not mutate supplied readback',()=>{
 const e=valid(),before=structuredClone(e);
 reconcile(e);assert.deepEqual(e,before);
});

test('duplicate archive day row is not accepted even when its bytes are identical',()=>{
 const duplicate=valid();
 duplicate.sqliteRows=[...duplicate.sqliteRows,structuredClone(duplicate.sqliteRows.at(-1))];
 assert.equal(reconcile(duplicate).code,'ARCHIVE_DUPLICATE_DAY');
 const duplicateD1=valid();
 duplicateD1.d1Rows=[...duplicateD1.d1Rows,structuredClone(duplicateD1.d1Rows[0])];
 assert.equal(reconcile(duplicateD1).code,'ARCHIVE_DUPLICATE_DAY');
});

test('public source points reject PC checkedAt and sourceStoredAt metadata even at identical score/time',()=>{
 for(const extra of [
  {checkedAt:'2026-12-02T10:00:00.000Z'},
  {sourceObservedAt:'2026-12-02T10:00:00.000Z'},
  {sourceStoredAt:Date.parse(original.at(-1).observedAt)}
 ]){
  const fixture=valid();
  fixture.oneDay.points[1]={...fixture.oneDay.points[1],...extra};
  assert.equal(reconcile(fixture).code,'PUBLIC_POINTS_INVALID');
 }
});


test('duplicate exact timestamp and score in an archive fails closed rather than collapsing',()=>{
 for(const layer of ['sqliteRows','d1Rows']){
  const fixture=valid();
  const row=fixture[layer][2];
  const body=JSON.parse(row.body);
  body.observations.push({...body.observations[0]});
  row.body=JSON.stringify(body);
  assert.equal(reconcile(fixture).code,'ARCHIVE_DUPLICATE_OBSERVATION');
  assert.equal(reconcile(fixture).readbackAcquisitionVerified,false);
 }
});


test('SQLite and D1 original archive reject PC check metadata even for matching timestamps and scores',()=>{
 for(const layer of ['sqliteRows','d1Rows']){
  for(const extra of [
   {checkedAt:'2026-12-02T10:00:00.000Z'},
   {sourceObservedAt:'2026-12-02T10:00:00.000Z'},
   {sourceStoredAt:Date.parse(original.at(-1).observedAt)}
  ]){
   const fixture=valid();
   const body=JSON.parse(fixture[layer][2].body);
   body.observations[0]={...body.observations[0],...extra};
   fixture[layer][2].body=JSON.stringify(body);
   const result=reconcile(fixture);
   assert.equal(result.code,'ARCHIVE_POINT_METADATA_INVALID');
   assert.equal(result.readbackAcquisitionVerified,false);
  }
 }
});
