// https://www.newyorkfed.org/medialibrary/media/markets/omo/omo2025-pdf.pdf
// https://www.newyorkfed.org/markets/opolicy/operating_policy_241219
// https://www.newyorkfed.org/markets/opolicy/operating_policy_250321
// https://www.newyorkfed.org/markets/opolicy/operating_policy_250528
// Historical closures and documented small-value exercises (NY Fed operating notices).
const CLOSED=new Set(['2021-12-24','2022-04-15','2023-04-07','2024-03-29']);
const EXERCISES=Object.freeze({
 '2022-04-11':'10:30', // operating_policy_220404
 '2022-09-08':'10:30', // operating_policy_220830
 '2023-05-23':'10:30', // operating_policy_230509
 '2023-11-15':'10:30', // operating_policy_231103
 '2025-03-05':'08:15', // operating_policy_250220
});
export function isSrfExercise(date,time){return Object.hasOwn(EXERCISES,date)&&EXERCISES[date]===time;}
// Regular schedule; additional exceptions must be supplied by caller.
export function srfExpectedSessions(date,exceptions={}){
 if(Object.hasOwn(exceptions,date))return exceptions[date];
 if(date<'2021-07-29'||CLOSED.has(date))return [];
 if(date<'2024-12-30')return ['13:30'];
 const dual=date<='2025-01-03'||(date>='2025-03-27'&&date<='2025-04-02')||date>='2025-06-26';
 return dual?['08:15','13:30']:['13:30'];
}
