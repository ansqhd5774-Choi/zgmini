import {PEER_MIN} from './registry.mjs';
const quantile=(a,p)=>{const i=(a.length-1)*p,l=Math.floor(i),h=Math.ceil(i);return a[l]+(a[h]-a[l])*(i-l);};
export function midRank(value,sample,direction=1){
 const a=sample.filter(Number.isFinite).sort((x,y)=>x-y);
 if(!Number.isFinite(value)||!a.length)return null;
 const lo=quantile(a,.01),hi=quantile(a,.99);
 const clip=x=>Math.max(lo,Math.min(hi,x));
 const v=clip(value);
 let below=0,equal=0;
 for(const x of a){const y=clip(x);if(y<v)below++;else if(y===v)equal++;}
 const p=100*(below+equal/2)/a.length;
 return direction===-1?100-p:p;
}
export function peerScore(value,id,sector,peers,direction=1){
 const valid=peers.filter(p=>p.profile==='GENERAL'&&Number.isFinite(p.values?.[id]));
 const local=valid.filter(p=>sector!=null&&p.sector===sector);
 const peerFallback=local.length<PEER_MIN;
 return {score:midRank(value,(peerFallback?valid:local).map(p=>p.values[id]),direction),peerFallback};
}
