import test from 'node:test';
import assert from 'node:assert/strict';
import {displayFinancialFacts} from '../lib/company-analysis-v4/public-financial-ratios.mjs';
test('SEC financial ratios and FCF',()=>{const r=displayFinancialFacts({revenue:100,gross_profit:60,operating_income:20,net_income:-10,ocf:30,capex:10,cost_of_revenue:40,research_and_development:5,selling_general_administrative:15,current_assets:100,current_liabilities:50,stockholders_equity:80,total_assets:200,total_debt:40,interest_expense:5});assert.deepEqual(r,{fcf:20,gross_margin:60,operating_margin:20,net_margin:-10,cost_ratio:40,rd_ratio:5,sga_ratio:15,current_ratio:2,equity_ratio:40,debt_asset_ratio:20,interest_coverage:4});});
test('missing and invalid denominators are null',()=>{assert.ok(Object.values(displayFinancialFacts({})).every(v=>v===null));assert.equal(displayFinancialFacts({ocf:10,capex:-5}).fcf,null);assert.equal(displayFinancialFacts({revenue:0,net_income:5}).net_margin,null);});
test('market inputs do not enter display contract',()=>assert.deepEqual(displayFinancialFacts({price:100,market_cap:500,ev:600}),displayFinancialFacts({})));
