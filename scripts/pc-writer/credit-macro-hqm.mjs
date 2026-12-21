import {read,utils} from './vendor/sheetjs-0.20.3.mjs';
import {normalizeCreditMacroRows} from '../../lib/credit-macro-parsers.mjs';
import {creditMacroNumber as number} from '../../lib/credit-macro-registry.mjs';
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const stop=()=>{throw Error('CREDIT_MACRO_HQM_SCHEMA_INVALID');};
const monthDate=(year,month)=>new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
export function parseCreditMacroHqm(bytes,kind,asOf){
 if(!['AVG','EOM','SPOT'].includes(kind)||!(bytes instanceof Uint8Array)||bytes.length<512||bytes.length>2_000_000||Buffer.from(bytes.subarray(0,8)).toString('hex')!=='d0cf11e0a1b11ae1')stop();
 const book=read(bytes,{type:'buffer',cellFormula:false,cellHTML:false,cellStyles:false,bookVBA:false,sheetRows:1200});
 if(book.SheetNames.length!==1||book.SheetNames[0]!=='Sheet1')stop();
 const rows=utils.sheet_to_json(book.Sheets.Sheet1,{header:1,raw:true,defval:null,blankrows:true});
 const title='The Treasury High Quality Market (HQM) Corporate Bond Yield Curve';
 const subtitle=kind==='AVG'?'Monthly Average Par Yields, Percent':kind==='EOM'?'End of Month Par Yields, Percent':'Monthly Average Spot Rates, Percent';
 if(rows[0]?.[0]!==title||rows[1]?.[0]!==subtitle)stop();const out=[];
 if(kind!=='SPOT'){
  if(rows[3]?.[0]!=='Date'||JSON.stringify(rows[4]?.slice(2,6))!==JSON.stringify(['2 Years','5 Years','10 Years','30 Years']))stop();
  for(const row of rows.slice(6)){
   if(row.every(v=>v===null))continue;const m=/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (19\d{2}|20\d{2})$/.exec(String(row[0]));if(!m)stop();
   const date=monthDate(Number(m[2]),months.indexOf(m[1])+1);
   [2,5,10,30].forEach((n,i)=>{const v=row[i+2];if(v!==null&&number(v)===null)stop();out.push({seriesId:'HQM_'+kind+'_'+n+'Y',observationDate:date,value:v===null?null:number(v)});});
  }
 }else{
  if(rows[4]?.[0]!=='Maturity')stop();let year;
  const columns=[];for(let c=2;c<rows[4].length;c++){if(rows[3]?.[c]!==null&&rows[3]?.[c]!==undefined)year=Number(rows[3][c]);const month=months.indexOf(rows[4][c])+1;if(!Number.isInteger(year)||year<1984||year>2100||!month)stop();columns.push({c,date:monthDate(year,month)});}
  for(const maturity of [2,5,10,30]){const matching=rows.slice(6).filter(row=>row[0]===maturity);if(matching.length!==1)stop();for(const {c,date}of columns){const v=matching[0][c]??null;if(v!==null&&number(v)===null)stop();out.push({seriesId:'HQM_SPOT_'+maturity+'Y',observationDate:date,value:v===null?null:number(v)});}}
 }
 return normalizeCreditMacroRows(out.filter(r=>r.value!==null),asOf);
}
