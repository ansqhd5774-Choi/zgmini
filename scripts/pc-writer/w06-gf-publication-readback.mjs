// Read-only evidence recovery for the existing G-F Core cycle.
// No provider calls, D1 writes, Core execution, or operational file changes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const markets=['nasdaq','dow','russell'];
const sha64=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const sha40=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const score=s=>typeof s==='number'&&Number.isFinite(s)&&s>=0&&s<=100;
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
function read(file,limit){
 const st=fs.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>limit)throw Error('GF_READBACK_FILE_INVALID');
 const raw=fs.readFileSync(file);
 if(raw.length!==st.size)throw Error('GF_READBACK_SIZE_CHANGED');
 return {raw,body:JSON.parse(raw.toString('utf8'))};
}
export function inspectGFPublicationReadback(base,{installedWriterSha,notBefore}={}){
 if(path.basename(base)!=='marketparquet-paid'||!sha40(installedWriterSha)||typeof notBefore!=='string'||!Number.isFinite(Date.parse(notBefore)))throw Error('GF_READBACK_SCOPE');
 const reports={};
 for(const market of markets){
  const revision=market.toUpperCase()+'_ETF_FG_GF_R1';
  try{
   const {body:r}=read(path.join(base,market+'-last-run.json'),128*1024);
   const c=r?.calculation??{};
   const current=r.schema==='ZGMINI_'+market.toUpperCase()+'_ETF_LAST_RUN_V1'&&r.source===installedWriterSha&&typeof r.at==='string'&&Number.isFinite(Date.parse(r.at))&&Date.parse(r.at)>=Date.parse(notBefore);
   const common={revision,checkpointAt:typeof r.at==='string'&&Number.isFinite(Date.parse(r.at))?new Date(r.at).toISOString():null,sourceMatches:current,calculationStatus:typeof c.status==='string'&&/^[A-Z0-9_]{1,96}$/.test(c.status)?c.status:null,observationDate:date(c.observationDate)?c.observationDate:null,reportedScore:score(c.score)?c.score:null,reportedPoints:Number.isInteger(c.points)?c.points:null};
   if(!current){reports[market]={...common,status:'CHECKPOINT_NOT_CURRENT',recordedCasVerified:false};continue;}
   if(c.status!=='ETF_FG_D1_CAS_READBACK_VERIFIED'||c.d1Writes!==1||c.providerCalls!==0||c.points!==250||!date(c.observationDate)||!score(c.score)||!sha64(c.sourceFileSha256)){
    reports[market]={...common,status:'CAS_SUCCESS_NOT_RECORDED',recordedCasVerified:false};continue;
   }
   const file=path.join(base,'derived',market+'-etf-gf-r1-'+c.sourceFileSha256+'.json');
   const {raw,body:v}=read(file,2*1024*1024);
   const hash=createHash('sha256').update(raw).digest('hex');
   const valid=hash===c.sourceFileSha256&&v.market===market&&v.revision===revision&&v.status==='CANDIDATE'&&v.ready===250&&Array.isArray(v.points)&&v.points.length===250&&v.points.every((p,i)=>date(p.date)&&score(p.score)&&(i===0||p.date>v.points[i-1].date))&&v.points.at(-1).date===c.observationDate&&v.points.at(-1).score===c.score;
   reports[market]={...common,status:valid?'RECORDED_CAS_AND_PRIVATE_HASH_VERIFIED':'PRIVATE_DERIVED_INVALID',recordedCasVerified:true,derivedHashVerified:hash===c.sourceFileSha256,sourceFileSha256:c.sourceFileSha256,points:valid?v.points:[]};
  }catch{reports[market]={revision,status:'CHECKPOINT_OR_DERIVED_UNAVAILABLE',recordedCasVerified:false};}
 }
 const ready=markets.filter(m=>reports[m].status==='RECORDED_CAS_AND_PRIVATE_HASH_VERIFIED').length;
 return {status:ready===3?'RECORDED_CAS_AND_LOCAL_READBACK_VERIFIED':'NOT_FULLY_VERIFIED',marketsReady:ready,reports,providerCalls:0,d1Writes:0,operationalWrites:0,liveD1ReadPerformed:false,liveApiReadPerformed:false,publicationAllowed:false};
}
