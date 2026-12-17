import fs from 'node:fs';
export function inspectCheckpoints(...paths){
return {files:paths.map(p=>{const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>2000000)return {status:'SKIPPED'};const o=JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));return {at:o.at??null,lane:o.lane??null,status:o.status??null,coreCycleId:o.coreCycleId??null,coreCheckoutSourceSha:o.coreCheckoutSourceSha??null,hookStatus:o.researchEarningsRiskProvisionalR23?.status??null,hookReason:o.researchEarningsRiskProvisionalR23?.reason??null};}),operationalWrites:0,providerCalls:0};
}
