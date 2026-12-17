export async function verifyRotationPublicApi(){
 const response=await fetch('https://zgmini.kr/api/sector-rotation',{method:'GET',redirect:'error',signal:AbortSignal.timeout(12000),headers:{accept:'application/json','cache-control':'no-cache'}});
 const base={httpStatus:response.status,operationalWrites:0,publicationAllowed:false};
 if(!response.ok)return {...base,status:'UNAVAILABLE'};
 const reader=response.body.getReader();let size=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1000000)throw Error('RESPONSE_LIMIT');chunks.push(value);}}finally{await reader.cancel();}
 const x=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
 const validScore=s=>Number.isFinite(s)&&s>=0&&s<=100;
 const h=x.history;
 const valid=x.version==='SECTOR-ROTATION-R2-ACTIVITY-7-85-15'&&x.status==='READY'&&validDate(x.observationDate)&&validScore(x.score)&&Array.isArray(h)&&h.length>=713&&h.every((v,i)=>validDate(v.date)&&(!i||v.date>h[i-1].date)&&(v.status==='READY'?validScore(v.score):v.score===null))&&h.at(-1).date===x.observationDate&&h.at(-1).score===x.score;
 return {...base,status:valid?'VERIFIED':'INVALID',checks:[{valid:valid?1:0,historyPoints:Array.isArray(h)?h.length:0,observationDate:valid?x.observationDate:null,score:valid?x.score:null}]};
}
