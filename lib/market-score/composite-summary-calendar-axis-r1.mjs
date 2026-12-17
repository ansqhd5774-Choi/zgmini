// #2028 composite display-only calendar axis. Does not license a retained score.
// History lineage is not proven per point; never create or forward-fill observations.
const DAY=86400000;
export function compositeSummaryCalendarWindow(displayDay,periodDays){
 if(typeof displayDay!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(displayDay)
   ||![7,30,90,180,365].includes(periodDays))return null;
 const utcMidnight=Date.parse(displayDay+'T00:00:00.000Z');
 if(!Number.isFinite(utcMidnight)||new Date(utcMidnight).toISOString().slice(0,10)!==displayDay)return null;
 // Include genuine timestamps throughout the current KST day (UTC+09),
 // rather than truncating today's verified observations at UTC midnight.
 const end=utcMidnight+15*3600000-1;
 return {start:end-periodDays*DAY,end};
}
export function compositeSummaryCalendarPoints(data,window){
 if(!window)return null;
 if(!Array.isArray(data))return [];
 return data.filter(point=>{
  if(typeof point?.label!=='string'||typeof point?.value!=='number'
   ||!Number.isFinite(point.value)||point.value<0||point.value>100)return false;
  const at=Date.parse(point.label);
  if(!Number.isFinite(at)||at<window.start||at>window.end)return false;
  const day=point.label.slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day)
   &&new Date(Date.parse(day+'T00:00:00.000Z')).toISOString().slice(0,10)===day;
 });
}
