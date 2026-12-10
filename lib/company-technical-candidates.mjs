// #1883 D245-4: exact prior D105/D106 candidate arithmetic, extracted from research blob 85a67d85790460f9116382c1790fe05d4f954c8c.
// Private calculation only; no I/O, provider, publication or new formula.
export function buildTechnicalCandidates(rows,expected){
 const defs=[['RSI14',15],['SMA20',20],['SMA50',50],['SMA200',200],['VOLUME20',20],['RETURN20',21],['RETURN60',61],['RETURN120',121],['RETURN250',251]];
 const unavailable=reason=>({status:'INVALID',reason,metrics:defs.map(([id,required])=>({id,required,value:null}))});
 if(!Array.isArray(rows)||!Array.isArray(expected)||expected.length<251||rows.length!==expected.length||expected.some((d,i)=>i>0&&d<=expected[i-1]))return unavailable('CALENDAR_COVERAGE');
 if(rows.some((r,i)=>!r||r.date!==expected[i]||!Number.isFinite(r.close)||r.close<=0||!Number.isFinite(r.volume)||r.volume<0))return unavailable('INPUT_INVALID_OR_GAP');
 const prices=rows.map(r=>r.close),volumes=rows.map(r=>r.volume),last=prices.at(-1);
 const avg=(a,n)=>a.slice(-n).reduce((sum,v)=>sum+v/n,0);
 let gain=0,loss=0;
 for(let i=1;i<=14;i++){const delta=prices[i]-prices[i-1];gain+=Math.max(delta,0)/14;loss+=Math.max(-delta,0)/14;}
 for(let i=15;i<prices.length;i++){const delta=prices[i]-prices[i-1];gain=gain*13/14+Math.max(delta,0)/14;loss=loss*13/14+Math.max(-delta,0)/14;}
 const rsi=gain===0&&loss===0?50:loss===0?100:gain===0?0:100-100/(1+gain/loss);
 const values=[rsi,avg(prices,20),avg(prices,50),avg(prices,200),avg(volumes,20),...([20,60,120,250].map(n=>100*(last/prices.at(-n-1)-1)))];
 if(values.some(x=>!Number.isFinite(x)))return unavailable('NONFINITE_METRIC');
 return {status:'CANDIDATE',reason:null,metrics:defs.map(([id,required],i)=>({id,required,value:values[i]}))};
}

export function referenceTechnicalValues(rows){
 const p=rows.map(r=>r.close),last=p[p.length-1],n=p.length-1,q=13/14;
 let g=0,l=0;
 for(let i=1;i<=n;i++){const d=p[i]-p[i-1];const weight=i<=14?q**(n-14)/14:q**(n-i)/14;if(d>0)g+=weight*d;else l-=weight*d;}
 const mean=(key,k)=>{let sum=0;for(let i=rows.length-k;i<rows.length;i++)sum+=rows[i][key];return sum/k;};
 const result={RSI14:g+l===0?50:100*g/(g+l),SMA20:mean('close',20),SMA50:mean('close',50),SMA200:mean('close',200),VOLUME20:mean('volume',20)};
 for(const k of [20,60,120,250]){const prev=p[p.length-1-k];result['RETURN'+k]=100*(last-prev)/prev;}
 return result;
}

export function compareTechnicalCandidates(rows,expected){
 const result=buildTechnicalCandidates(rows,expected);
 const ids=['RSI14','SMA20','SMA50','SMA200','VOLUME20','RETURN20','RETURN60','RETURN120','RETURN250'];
 const ref=result.status==='CANDIDATE'?referenceTechnicalValues(rows):{};
 const comparisons=ids.map(id=>{
  const a=ref[id],b=result.metrics.find(m=>m.id===id)?.value;
  const ok=Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));
  return {id,matched:ok,verified:ok?1:null};
 });
 return {result,comparisons,matched:comparisons.filter(c=>c.matched).length};
}
