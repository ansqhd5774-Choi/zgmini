import {CAPS} from './registry.mjs';
const finite=Number.isFinite;
export function cashRunway(cash,fcf){
 if(!finite(fcf))return null;
 if(fcf>=0)return Infinity;
 return finite(cash)&&cash>=0?cash/(-fcf/12):null;
}
export function survival(f,fcf){
 const runway=cashRunway(finite(f.cash)&&finite(f.short_term_investments)?f.cash+f.short_term_investments:null,fcf);
 const flags=[];
 let grade='Normal';
 const flag=(g,code,value)=>{flags.push({code,value});if(CAPS[g]===null||(CAPS[grade]!==null&&CAPS[g]<CAPS[grade]))grade=g;};
 if(f.profile==='EXCLUDED'||f.revenue===0||f.delisted===true||f.no_filings_two_years===true)flag('Excluded','OUT_OF_SCOPE',true);
 if(runway!==null&&runway<18)flag(runway<6?'Severe':runway<12?'Danger':'Caution','CASH_RUNWAY',runway);
 if(Array.isArray(f.quarterly_operating_income)&&f.quarterly_operating_income.length===4&&f.quarterly_operating_income.every(x=>finite(x)&&x<0))flag('Caution','OPERATING_LOSSES',4);
 if(finite(f.operating_income)&&finite(f.interest_expense)&&f.interest_expense>0){
 const coverage=f.operating_income/f.interest_expense;
 if(coverage<1.5)flag(coverage<1?'Danger':'Caution','INTEREST_COVERAGE',coverage);
 }
 if(finite(f.share_dilution_yoy)&&f.share_dilution_yoy>.1)flag('Caution','DILUTION',f.share_dilution_yoy);
 if(finite(f.stockholders_equity)){
 if(f.stockholders_equity<=0)flag('Severe','EQUITY_NON_POSITIVE',f.stockholders_equity);
 else if(finite(f.total_assets)&&f.total_assets>0&&f.stockholders_equity/f.total_assets<.05)flag('Danger','EQUITY_RATIO',f.stockholders_equity/f.total_assets);
 }
 if(f.going_concern===true||f.audit_emphasis===true)flag('Danger','AUDIT_FLAG',true);
 if(finite(f.stale_days)&&f.stale_days>400)flag('Severe','STALE_FILING',f.stale_days);
 return {grade,cap:CAPS[grade],flags,runway};
}
