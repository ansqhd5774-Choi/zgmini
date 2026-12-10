// #2168: project only genuinely stored evaluation days, never backdate a new score.
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export function attachConsumptionDailyHistory(consumption,history,day,start){
 if(consumption?.methodologyVersion!=='CONSUMPTION_R65'||consumption.status!=='READY'||!Number.isFinite(consumption.score)||consumption.score<0||consumption.score>100||!validDay(day)||!validDay(start)||start>day)return consumption;
 const points=new Map();
 // Monthly observations are a separate current-vintage series, not past PIT scores.
 // Keep their original dates, values and nulls. Actual stored daily scores take precedence.
 const monthly=Array.isArray(consumption.monthlyTrend)?consumption.monthlyTrend:consumption.trend;
 const observed=new Map();
 for(const p of Array.isArray(monthly)?monthly:[]){
  if(!validDay(p?.date)||!p.date.endsWith('-01')||p.date<start||p.date>=day)continue;
  if(p.status==='READY'&&Number.isFinite(p.value)&&p.value>=0&&p.value<=100)observed.set(p.date,{date:p.date,value:p.value,status:'READY'});
  else if(p.status==='PARTIAL'&&p.value===null)observed.set(p.date,{date:p.date,value:null,status:'PARTIAL'});
 }
 for(const snapshot of history){
  const date=snapshot.date;
  const d=snapshot.body?.domains?.find(x=>x.id==='consumption');
  if(!validDay(date)||date<start||date>=day||!Number.isSafeInteger(snapshot.storedAt)||Math.abs(snapshot.storedAt)>8640000000000000||new Date(snapshot.storedAt).toISOString().slice(0,10)!==date||
     d?.historyMode!=='STORED_DAILY_R65'||d.updatedAt!==date||d.status!=='READY'||d.methodologyVersion!=='CONSUMPTION_R65'||
     !Number.isFinite(d.score)||d.score<0||d.score>100)continue;
  points.set(date,{date,value:d.score,status:'READY'});
 }
 points.set(day,{date:day,value:consumption.score,status:'READY'});
 consumption.monthlyTrend=monthly;
 consumption.dailyTrend=[...points.values()].sort((a,b)=>a.date.localeCompare(b.date));
 for(const [date,point] of points)observed.set(date,point);
 consumption.trend=[...observed.values()].sort((a,b)=>a.date.localeCompare(b.date));
 consumption.updatedAt=day;
 consumption.historyMode='STORED_DAILY_R65';
 return consumption;
}
