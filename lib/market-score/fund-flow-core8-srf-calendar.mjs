// https://www.newyorkfed.org/medialibrary/media/markets/omo/omo2025-pdf.pdf
// https://www.newyorkfed.org/markets/opolicy/operating_policy_241219
// https://www.newyorkfed.org/markets/opolicy/operating_policy_250321
// https://www.newyorkfed.org/markets/opolicy/operating_policy_250528
// Known regular schedule only; exceptions must be supplied by caller.
export function srfExpectedSessions(date,exceptions={}){
 if(Object.hasOwn(exceptions,date))return exceptions[date];
 if(date<'2024-12-30')throw Error('CORE8_SRF_HISTORICAL_CALENDAR_UNVERIFIED');
 const dual=date<='2025-01-03'||(date>='2025-03-27'&&date<='2025-04-02')||date>='2025-06-26';
 return dual?['08:15','13:30']:['13:30'];
}
