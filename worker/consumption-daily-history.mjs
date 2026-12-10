// #2168: project only genuinely stored evaluation days, never backdate a new score.
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export function attachConsumptionDailyHistory(consumption,history,day,start){
 if(consumption?.methodologyVersion!=='CONSUMPTION_R65'||consumption.status!=='READY'||!Number.isFinite(consumption.score)||consumption.score<0||consumption.score>100||!validDay(day)||!validDay(start)||start>day)return consumption;
 const points=new Map();
 // Preserve the current-vintage monthly curve separately; never relabel it as daily PIT history.
 const monthly=Array.isArray(consumption.monthlyTrend)?consumption.monthlyTrend:consumption.trend;
 for(const snapshot of history){
  const date=snapshot.date;
  const d=snapshot.body?.domains?.find(x=>x.id==='consumption');
  if(!validDay(date)||date<start||date>=day||!Number.isSafeInteger(snapshot.storedAt)||Math.abs(snapshot.storedAt)>8640000000000000||new Date(snapshot.storedAt).toISOString().slice(0,10)!==date||
     d?.status!=='READY'||d.methodologyVersion!=='CONSUMPTION_R65'||snapshot.body?.asOfDate!==date||
     !Number.isFinite(d.score)||d.score<0||d.score>100)continue;
  points.set(date,{date,value:d.score,status:'READY'});
 }
 points.set(day,{date:day,value:consumption.score,status:'READY'});
 consumption.monthlyTrend=monthly;
 consumption.trend=[...points.values()].sort((a,b)=>a.date.localeCompare(b.date));
 consumption.updatedAt=day;
 consumption.historyMode='STORED_DAILY_R65';
 return consumption;
}
