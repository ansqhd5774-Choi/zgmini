import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=fs.readFileSync(new URL('../app/companies/ionq/filing-snapshot.ts',import.meta.url),'utf8');
const m={exports:{}};
new Function('module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports);
const {filing,formatFact}=m.exports;
const facts=filing.sections.flatMap(s=>s.facts);
const value=label=>facts.find(f=>f.label===label).value;
test('only the dated IONQ SEC filing is used, not prices or estimated scores',()=>{
 assert.equal(filing.ticker,'IONQ');
 assert.equal(filing.cik,'0001824920');
 assert.equal(filing.periodEnd,'2026-09-30');
 assert.equal(filing.filed,'2026-11-05');
 assert.match(filing.source,/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/1824920\//);
 assert.equal(facts.length,12);
 assert.ok(facts.every(f=>Number.isFinite(f.value)));
});
test('consolidated accounting and parent attribution remain separate',()=>{
 assert.equal(value('총자산'),value('총부채')+value('연결 총자본'));
 assert.equal(value('연결 총자본')-value('지배기업 주주자본'),34066000);
 assert.equal(value('지배기업 귀속 순이익')-value('연결 순이익'),843000);
});
test('dates, signs and units are explicit',()=>{
 assert.equal(facts.find(f=>f.label==='발행주식 수(공시 표지 기준)').period,'2026-10-28');
 assert.equal(facts.find(f=>f.label==='영업현금흐름(9개월 누적)').period,'2026-01-01 ~ 2026-09-30');
 assert.equal(formatFact(facts.find(f=>f.label==='영업손익')),'-433,075,000 USD');
 assert.equal(formatFact(facts.find(f=>f.label==='기본 주당순이익')),'1.42 USD/주');
 assert.equal(formatFact(facts.find(f=>f.unit==='shares')),'432,462,651주');
});
