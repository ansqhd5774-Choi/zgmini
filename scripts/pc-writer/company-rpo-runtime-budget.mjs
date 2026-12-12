export function createCompanyRpoRuntimeBudget({
 clock=()=>process.uptime()*1000,
 writerStartedMs=0,
 maxElapsedMs=120000,
 maxItems=20,
 maxWriterAgeMs=1200000,
 reservePerItemMs=800000
}={}){
 for(const value of [
  maxElapsedMs,maxItems,
  maxWriterAgeMs,reservePerItemMs
 ]){
  if(!Number.isSafeInteger(value)||value<1)
   throw Error('RPO_BUDGET_INVALID');
 }

 const started=clock();

 if(!Number.isFinite(writerStartedMs)||writerStartedMs<0||
    !Number.isFinite(started)||started<writerStartedMs)
  throw Error('RPO_CLOCK_INVALID');

 let admitted=0;

 return {
  admit(){
   const current=clock();

   if(!Number.isFinite(current)||
      current<started)
    return 'CLOCK_INVALID';

   const elapsed=current-started;

   if(admitted>=maxItems)
    return 'ITEM_LIMIT';

   if(elapsed>=maxElapsedMs)
    return 'LANE_TIME_LIMIT';

   // run-local is a dedicated process; its monotonic uptime starts at zero.
   const writerAge=current-writerStartedMs;
   if(writerAge+reservePerItemMs>maxWriterAgeMs)
    return 'WRITER_TIME_RESERVE';

   admitted++;

   return null;
  },

  snapshot(){
   return {
    admitted,
    maxItems,
    maxElapsedMs,
    maxWriterAgeMs,
    reservePerItemMs
   };
  }
 };
}
