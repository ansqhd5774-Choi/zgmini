// Public aggregates only. This module is shared by the client and its boundary tests.
export function functionalConnectionDisplay(value,now=Date.now()){
 if(!value||typeof value!=='object'||Array.isArray(value)||
  Object.keys(value).length!==6||!['version','source','inventoryComplete','observedAt','api','http'].every(k=>Object.hasOwn(value,k))||
  value.version!==1||value.source!=='PC_FUNCTIONAL_PROVIDER_V1'||value.inventoryComplete!==true)return null;
 const at=Date.parse(value.observedAt);
 if(!Number.isFinite(at)||!Number.isFinite(now)||at>now||now-at>2*3600000)return null;
 const line=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===5&&
  ['normal','failed','partial','unknown','total'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0&&x[k]<=128)&&
  x.total>0&&x.normal+x.failed+x.partial+x.unknown===x.total;
 if(!line(value.api)||!line(value.http))return null;
 const pick=x=>({normal:x.normal,failed:x.failed,partial:x.partial,unknown:x.unknown,total:x.total});
 return {api:pick(value.api),http:pick(value.http),checkedAt:new Date(at).toISOString(),
  status:[value.api,value.http].some(x=>x.failed||x.partial)?'partial':[value.api,value.http].some(x=>x.unknown)?'unknown':'healthy'};
}
