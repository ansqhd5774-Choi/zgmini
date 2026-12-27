// Synthetic CI-only D1 fixture; never a production publisher.
import {readFileSync,writeFileSync} from 'node:fs';
import {quarterEndsV4} from '../lib/company-analysis-v4/public-read.mjs';
if(process.env.CI!=='true'||!process.env.RUNNER_TEMP)throw Error('CI only');
const now=Date.now(),day=new Date(now).toISOString().slice(0,10);
const quote=v=>typeof v==='number'?String(v):"'"+String(v).replaceAll("'","''")+"'";
const insert=(table,values)=>'INSERT OR REPLACE INTO '+table+' VALUES ('+values.map(quote).join(',')+');';
const sql=['CREATE TABLE IF NOT EXISTS market_public_snapshots_v1 (snapshot_key TEXT PRIMARY KEY, body TEXT NOT NULL, stored_at INTEGER NOT NULL);'];
for(const name of ['0001_public_tables','0002_target_prices','0003_form4','0004_financial_periods'])sql.push(readFileSync(new URL('../db/migrations/company-analysis-v4/'+name+'.sql',import.meta.url),'utf8'));
sql.push(insert('market_public_snapshots_v1',['public:company:directory:v1',JSON.stringify({schema:'ZGMINI_COMPANY_PUBLIC_DIRECTORY_V1',asOf:day,entries:[{ticker:'AAPL',cik:'0000320193',exchange:'NASDAQ'}]}),now]));
const ends=quarterEndsV4(day);
for(const [cik,score,target] of [['0001824920',73,123.45],['0000320193',81,234.56]]){
 const facts=i=>JSON.stringify({revenue:1000000+i*10000,gross_profit:600000,operating_income:200000,net_income:150000,ocf:250000,capex:50000,cash:900000,total_assets:2000000,total_debt:300000,stockholders_equity:1000000,current_assets:1000000,current_liabilities:500000,interest_expense:10000,shares_diluted:100000,research_and_development:100000,cost_of_revenue:400000,selling_general_administrative:200000,stock_based_compensation:20000,dividends_paid:10000,share_repurchases:5000,debt_repaid:1000});
 for(const [i,d] of [...ends,day].entries())sql.push(insert('company_scores_v4',[d,cik,'v4.0.0','READY','HIGH','Synthetic',0,score,75,'Normal',60,65,70,75,80,85,90,'[]',facts(i)]));
 sql.push(insert('company_target_prices_v4',[cik,day,'v4.0.0','USD','READY',target]));
 sql.push(insert('company_form4_v4',[cik,day,'READY',2,3,100,200]));
 sql.push(insert('company_peer_axes_v4',[cik,day,'v4.0.0',55,60,65,70,75,80,85]));
 for(const [i,end] of ends.entries()){
  const d=new Date(end+'T00:00:00Z');d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-2);
  sql.push(insert('company_financial_periods_v4',[cik,'Q',d.toISOString().slice(0,10),end,end,cik+'-26-'+String(i+1).padStart(6,'0'),facts(i)]));
 }
 for(let i=0;i<4;i++){const y=Number(day.slice(0,4))-4+i;sql.push(insert('company_financial_periods_v4',[cik,'Y',y+'-01-01',y+'-12-31',y+'-12-31',cik+'-26-'+String(i+101).padStart(6,'0'),facts(i)]));}
}
writeFileSync(process.env.RUNNER_TEMP+'/company-fixture.sql',sql.join('\n'));
