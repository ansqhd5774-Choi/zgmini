// Pure calculation only. No collection, storage, publishing, or UI effects.
// Input rows use existing legacy keys and original research catalogue IDs.
// Each READY row is selected from evidence actually stored by the evaluation cutoff.
// Current-vintage reference history is not historical PIT evidence.
// yoy: year-on-year percentage change (monthly 12 periods, quarterly 4 periods;
// daily/weekly series use comparable aggregated periods). level: percentage
// points for expectations, native standard deviations for GSCPI.
// target: calibrated target in percentage points for CPI and expectations;
// core PCE target is fixed at 2. No invented calibration defaults.
// referenceYoy / reference3m: prior, same-definition observations; exclude the
// evaluated observation and future vintages. At least 12 finite observations.
// mode: 'yoy' or 'yoy+3m' (only seasonally adjusted monthly data); annualized3m
// is 100*((X_t/X_(t-3))**4-1). Missing required data never becomes zero.
// 16: ttmYoy is the trailing-12-month customs receipts growth, not a tariff rate.
// 29: alignedDemandYoy and referenceYoy use exact common observation months.
// 28: alignedProductionYoy/alignedDeflatorYoy use the inventory observation month;
// referenceYoy contains industrial-production growth minus real inventory
// growth (final-demand PPI used as an approximate deflator).
// 18: dollar appreciation reduces imported inflation pressure in this model.
// The caller must validate vintage, source rights, and freshness before READY.
export const INFLATION30_WEIGHTS=Object.freeze({
  "1": 3,
  "2": 2,
  "3": 2,
  "4": 1,
  "5": 1,
  "6": 1,
  "7": 1,
  "8": 1,
  "9": 1,
  "10": 1,
  "11": 1,
  "12": 4,
  "13": 5,
  "14": 4,
  "16": 1,
  "18": 2,
  "19": 3,
  "21": 2,
  "22": 4,
  "23": 4,
  "24": 4,
  "25": 2,
  "26": 3,
  "28": 1,
  "29": 2,
  "31": 5,
  "corePce": 14,
  "coreCpi": 10,
  "cpi": 6,
  "inflationExpectations": 9
});
const weights=INFLATION30_WEIGHTS;
const targetIds=["corePce","coreCpi","cpi","inflationExpectations","31"];
const yoyOnlyIds=["13","14","16","29","28"];
function finite(x){return typeof x==="number"&&Number.isFinite(x)}

function clip(x){return Math.min(100,Math.max(0,x))}

function median(xs){const sorted=[...xs].sort((a,b)=>a-b),i=Math.floor(sorted.length/2);return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2}

function robustZ(value,reference,minReference=12){if(!finite(value)||!Array.isArray(reference)||reference.length<minReference||!reference.every(finite))return null;const center=median(reference),scale=1.4826*median(reference.map(x=>Math.abs(x-center)));return finite(scale)&&scale>0?(value-center)/scale:null}

function targetScore(value,target){return finite(value)&&finite(target)?clip(100-30*Math.max(value-target,0)-50*Math.max(target-value,0)):null}

function pressureScore(row,yoy,forceYoy=false,direction=1,minReference=12){if(!row||!finite(yoy))return null;const a=robustZ(yoy,row.referenceYoy,minReference);if(a===null)return null;let z=a;if(!forceYoy){if(row.mode==="yoy+3m"){const b=robustZ(row.annualized3m,row.reference3m);if(b===null)return null;z=.6*a+.4*b}else if(row.mode!=="yoy")return null}return clip(75-25*direction*z)}

function inventoryGrowth(row,deflator){if(!finite(row)||!finite(deflator)||deflator<=-100)return null;return 100*((1+row/100)/(1+deflator/100)-1)}
// V2 inventory only: positive MAD, rather than a fixed 12-sample cutoff, determines whether the observed reference can be normalized. V1 and all other factors retain their original thresholds.
export function calculateInflation30(input,{inventoryAvailableReference=false}={}){const scores={},missing=[];const rows=input?.rows??{};for(const id of Object.keys(weights)){const row=rows[id];let s=null;if(row&&row.status==="READY"){if(targetIds.includes(id)){s=targetScore(id==="inflationExpectations"||id==="31"?row.level:row.yoy,id==="corePce"?2:row.target)}else if(id==="21"){s=finite(row.level)?clip(75-25*row.level):null}else if(id==="16"){s=pressureScore(row,row.ttmYoy,true)}else if(id==="29"){s=finite(row.alignedDemandYoy)&&finite(row.yoy)?pressureScore(row,row.alignedDemandYoy-row.yoy,true):null}else if(id==="28"){const real=inventoryGrowth(row.yoy,row.alignedDeflatorYoy);s=finite(row.alignedProductionYoy)&&finite(real)?pressureScore(row,row.alignedProductionYoy-real,true,1,inventoryAvailableReference?1:12):null}else{s=pressureScore(row,row.yoy,yoyOnlyIds.includes(id),id==="18"?-1:1)}}if(!finite(s)){missing.push(id);scores[id]=null}else scores[id]=s}const complete=missing.length===0;return {methodologyVersion:"CM_INFLATION_30_V1",status:complete?"READY":"PARTIAL",score:complete?Object.entries(weights).reduce((sum,[id,w])=>sum+w*scores[id],0)/100:null,indicators:Object.entries(weights).map(([id,w])=>({id,weight:w/100,score:scores[id]})),missingFactors:missing}}

// A separate, versioned historical display policy. Never changes the current
// score, the fixed weights, actual saved PIT history or the composite score.
export const INFLATION30_BACKCAST_POLICY='W01_BACKCAST_PARTIAL_R1';
const backcastAllowed=new Set(['22','23','28']);
const validBackcastScore=x=>finite(x)&&x>=0&&x<=100;
export function inflation30BackcastCoverage(missing){
 if(!Array.isArray(missing)||new Set(missing).size!==missing.length||
  missing.some(id=>!backcastAllowed.has(id)))return null;
 const coverage=100-missing.reduce((sum,id)=>sum+weights[id],0);
 return coverage>=90?coverage:null;
}
export function resolveInflation30BackcastScore(r){
 if(r?.methodologyVersion!=='CM_INFLATION_30_V2'||!['READY','PARTIAL'].includes(r.status)||
  !Array.isArray(r.indicators)||r.indicators.length!==30||!Array.isArray(r.missingFactors))return null;
 let total=0,coverage=0;const seen=new Set(),missing=[];
 for(const row of r.indicators){
  if(!row||!Object.hasOwn(weights,row.id)||seen.has(row.id)||row.weight!==weights[row.id]/100)return null;
  seen.add(row.id);
  if(row.score===null){missing.push(row.id);continue;}
  if(!validBackcastScore(row.score))return null;
  coverage+=weights[row.id];total+=row.score*weights[row.id];
 }
 if(r.missingFactors.length!==missing.length||new Set(r.missingFactors).size!==missing.length||
  missing.some(id=>!r.missingFactors.includes(id))||inflation30BackcastCoverage(missing)!==coverage)return null;
 if(!missing.length)return r.status==='READY'&&validBackcastScore(r.score)&&Math.abs(r.score-total/100)<1e-9
  ?{value:r.score,coverage,missingFactors:missing}:null;
 if(r.status!=='PARTIAL'||r.score!==null)return null;
 return {value:total/coverage,coverage,missingFactors:missing};
}
