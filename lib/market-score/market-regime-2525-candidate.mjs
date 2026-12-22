// Research candidate only. Thresholds are hypotheses, not validated predictions.
export function classifyRegime({l,c,spread,dl,dc,ds,al,ac,di,up,down},t=1){
 if(![l,c,spread,dl,dc,ds,al,ac,di,up,down,t].every(Number.isFinite)||t<=0)return null;
 if(dl<=-t&&dc<=-t&&al<=-t&&ac<=-t)return 1;
 if(spread<=0&&spread-ds>0)return 5;
 if(spread>=0&&spread-ds<0)return 11;
 if(dl>=t&&dc>=t&&al>=t&&ac>=t)return 16;
 if(l<50&&c<50&&dl<=-t&&dc<=-t)return 2;
 if(dl<=-t&&dc<=-t&&di<=-t&&down>=.5)return 3;
 if(spread<=-5&&ds<=-t&&dl<=-t)return 4;
 if(dl<=-t&&ds<=-t&&spread>=0)return 6;
 if(spread>0&&ds<=-t)return 7;
 if(l<50&&dl<0&&al>=t)return 9;
 if(spread<0&&ds>=t&&dl>=t)return 10;
 if(l>=50&&c>=50&&dl>=t&&dc>=t&&ds>=t)return 15;
 if(l>=50&&c>=50&&dl>=t&&dc>=t)return 14;
 if(dl>=t&&dc>=t&&di<=-t&&up>=.5)return 13;
 if(spread>=0&&ds>=t&&dl>=t)return 12;
 return 8;
}
export function evaluateRegimeSeries(points,{threshold=1,lag=5,requireLineage=false}={}){
 if(!Number.isInteger(lag)||lag<1)throw new RangeError('lag');
 const valid=p=>p&&typeof p.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&Number.isFinite(Date.parse(p.date))&&new Date(p.date).toISOString().slice(0,10)===p.date&&[p.l,p.c,p.iqr].every(v=>Number.isFinite(v)&&v>=0&&v<=100)&&Array.isArray(p.scores)&&p.scores.length===12&&p.scores.every(v=>Number.isFinite(v)&&v>=0&&v<=100);
 const counts=Array(16).fill(0),out=[];let prior=null,run=0,transitions=0;
 for(let i=2*lag;i<points.length;i++){
 if(!points.slice(i-2*lag,i+1).every(valid)){prior=null;run=0;continue;}
 const a=points[i],b=points[i-lag],c=points[i-2*lag];
 if(requireLineage&&(!a.lineage||points.slice(i-2*lag,i+1).some(p=>p.lineage!==a.lineage))){prior=null;run=0;continue}
 if(points.slice(i-2*lag+1,i+1).some((p,j)=>Date.parse(p.date)-Date.parse(points[i-2*lag+j].date)!==86400000)){prior=null;run=0;continue}
 const delta=(x,y)=>x-y,dl=delta(a.l,b.l),dc=delta(a.c,b.c);
 const changes=a.scores.map((s,j)=>s-b.scores[j]);
 const state=classifyRegime({l:a.l,c:a.c,spread:a.l-a.c,dl,dc,ds:dl-dc,al:dl-(b.l-c.l),ac:dc-(b.c-c.c),di:a.iqr-b.iqr,up:changes.filter(x=>x>=threshold).length/12,down:changes.filter(x=>x<=-threshold).length/12},threshold);
 if(state===null)continue;
 counts[state-1]++;if(prior!==null&&prior!==state)transitions++;run=prior===state?run+1:1;prior=state;out.push({date:a.date,state,run});
 }
 return {counts,transitions,points:out,eligible:out.length,requireLineage,threshold,lag};
}

// Research-only persistence: enter at the stronger threshold, retain at the weaker
// threshold. A missing observation clears both confirmed and pending state.
export function stabilizeRegimeSignals(signals,{confirmationDays=2}={}){
 if(![1,2,3].includes(confirmationDays))throw new RangeError('confirmationDays');
 let confirmed=null,pending=null,days=0,previous=null,run=0,transitions=0;
 const points=[];
 for(const s of signals){
  const valid=s&&Number.isInteger(s.enter)&&s.enter>=1&&s.enter<=16&&Number.isInteger(s.retain)&&s.retain>=1&&s.retain<=16&&Number.isFinite(Date.parse(s.date));
  if(!valid||!previous||Date.parse(s.date)-Date.parse(previous.date)!==86400000||s.lineage!==previous.lineage){confirmed=null;pending=null;days=0;run=0;}
  previous=valid?s:null;
  if(!valid)continue;
  const old=confirmed;
  const target=confirmed!==null&&s.retain===confirmed?confirmed:s.enter;
  let delay=null;
  if(target===confirmed){pending=null;days=0;}
  else {
   if(pending===target)days++;else{pending=target;days=1;}
   if(days>=confirmationDays){confirmed=target;delay=days-1;pending=null;days=0;}
  }
  if(confirmed!==null){if(old!==null&&old!==confirmed)transitions++;run=old===confirmed?run+1:1;}
  points.push({date:s.date,state:confirmed,pending,pendingDays:days,run,delay});
 }
 return {points,transitions,confirmationDays};
}
export function evaluateStableRegimeSeries(points,{entryThreshold=1,exitThreshold=.5,confirmationDays=2,lag=5,requireLineage=false}={}){
 if(!Number.isFinite(entryThreshold)||!Number.isFinite(exitThreshold)||exitThreshold<=0||entryThreshold<exitThreshold||!Number.isInteger(lag)||lag<1)throw new RangeError('threshold or lag');
 const signals=[];
 const valid=p=>p&&[p.l,p.c,p.iqr].every(Number.isFinite)&&Array.isArray(p.scores)&&p.scores.length===12&&p.scores.every(Number.isFinite);
 for(let i=2*lag;i<points.length;i++){
  const window=points.slice(i-2*lag,i+1),a=points[i];
  if(!window.every(valid)){signals.push(null);continue;}
  const entry=evaluateRegimeSeries(window,{threshold:entryThreshold,lag,requireLineage}).points[0];
  const retain=evaluateRegimeSeries(window,{threshold:exitThreshold,lag,requireLineage}).points[0];
  signals.push(entry&&retain?{date:a.date,lineage:requireLineage?a.lineage:undefined,enter:entry.state,retain:retain.state}:null);
 }
 return {...stabilizeRegimeSignals(signals,{confirmationDays}),entryThreshold,exitThreshold,lag,requireLineage};
}

// Experimental V2: provisional display is never counted as a confirmed regime.
export function stabilizeRegimeSignalsV2(signals,{confirmationDays=2,maxDisagreementDays=3}={}){
 if(![1,2,3].includes(confirmationDays)||!Number.isInteger(maxDisagreementDays)||maxDisagreementDays<confirmationDays)throw new RangeError('persistence');
 let confirmed=null,pending=null,days=0,disagreement=0,previous=null,transitions=0,expirations=0;
 const points=[];
 for(const s of signals){
  const valid=s&&[s.enter,s.retain].every(v=>Number.isInteger(v)&&v>=1&&v<=16)&&Number.isFinite(Date.parse(s.date));
  if(!valid||!previous||Date.parse(s.date)-Date.parse(previous.date)!==86400000||s.lineage!==previous.lineage){confirmed=null;pending=null;days=0;disagreement=0;}
  previous=valid?s:null;
  if(!valid)continue;
  const old=confirmed;
  disagreement=confirmed!==null&&s.enter!==confirmed?disagreement+1:0;
  if(confirmed!==null&&disagreement>=maxDisagreementDays){confirmed=null;expirations++;disagreement=0;}
  // Track strong evidence even while the weaker classifier retains the old state.
  if(s.enter===confirmed){pending=null;days=0;}
  else if(pending===s.enter)days++;
  else{pending=s.enter;days=1;}
  if(days>=confirmationDays&&(confirmed===null||s.retain!==confirmed)){
   confirmed=pending;pending=null;days=0;disagreement=0;
  }
  if(old!==null&&confirmed!==null&&old!==confirmed)transitions++;
  points.push({date:s.date,state:confirmed,displayState:confirmed??s.enter,provisional:confirmed===null,pending,pendingDays:days,disagreement});
 }
 return {points,transitions,expirations,confirmationDays,maxDisagreementDays};
}
