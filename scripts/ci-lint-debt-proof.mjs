// #5648: narrow, fail-closed eligibility proof for existing test-only naming debt.
// This module does not change the original lint exit status.
import ts from 'typescript';
import {unchangedLines} from './ci-lint-shadow.mjs';
export const RULE='@next/next/no-assign-module-variable';
const TEST=/^tests\/[^/]+\.test\.mjs$/;
const SHA=/^[a-f0-9]{40}$/;
export function sameLintInputs({base,head,git}){
 if(!SHA.test(base??'')||!SHA.test(head??'')||base===head)return false;
 // A conservative path inventory: configuration, dependency locks, scripts,
 // workflow or test helpers outside the candidate files must not change.
 const names=git(['diff','--name-only','--no-renames','-z',base,head]).split('\0');
 if(names.pop()!==''||!names.length)return false;
 return names.every(p=>TEST.test(p)||/^(?:app|components|hooks|lib|worker)\/[^\\\0]+$/.test(p)&&!/(?:^|\/)(?:package\.json|package-lock\.json|tsconfig[^/]*\.json|jsconfig[^/]*\.json|eslint[^/]*|\.eslintrc[^/]*|\.eslintignore|\.npmrc)$/.test(p));
}
function functionScope(path,text,d){
 const ast=ts.createSourceFile(path,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
 if(ast.parseDiagnostics.length||!Number.isInteger(d.line)||!Number.isInteger(d.column)||d.line<1||d.column<1)return null;
 const lines=text.split('\n');
 if(d.line>lines.length||d.column>lines[d.line-1].length+1)return null;
 const pos=ast.getPositionOfLineAndCharacter(d.line-1,d.column-1);
 // Only an unchanged top-level named function declaration may qualify.
 const fn=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name&&n.body&&n.getStart(ast)<=pos&&pos<n.end);
 if(!fn)return null;
 const first=ast.getLineAndCharacterOfPosition(fn.getStart(ast)).line+1;
 const last=ast.getLineAndCharacterOfPosition(fn.end-1).line+1;
 return {first,last,text:fn.getText(ast),name:fn.name.text};
}
const eligible=d=>d?.ruleId===RULE&&d.severity===2&&!d.fatal&&typeof d.message==='string'&&Number.isInteger(d.line)&&Number.isInteger(d.column)&&Number.isInteger(d.endLine??d.line);
export function classifyTestDebt({path,baseText,headText,diff,baseMessages,headMessages,inputsVerified}){
 const result={eligible:0,blocking:0};
 const errors=headMessages.filter(d=>d.severity===2||d.fatal);
 const allBlocking=()=>({eligible:0,blocking:errors.length});
 if(inputsVerified!==true||!TEST.test(path))return allBlocking();
 let map;try{map=unchangedLines(baseText,headText,diff);}catch{return allBlocking();}
 const used=new Set();
 for(const d of errors){
  if(!eligible(d)){result.blocking++;continue;}
  const current=functionScope(path,headText,d);
  if(!current){result.blocking++;continue;}
  const first=map.get(current.first);
  let exact=Number.isInteger(first);
  for(let i=current.first;exact&&i<=current.last;i++)exact=map.get(i)===first+i-current.first;
  if(!exact){result.blocking++;continue;}
  const index=baseMessages.findIndex((b,i)=>{
   if(used.has(i)||!eligible(b)||b.message!==d.message||b.messageId!==d.messageId||b.nodeType!==d.nodeType||b.column!==d.column||b.endColumn!==d.endColumn||b.line!==map.get(d.line)||(b.endLine??b.line)!==map.get(d.endLine??d.line))return false;
   const old=functionScope(path,baseText,b);
   return old&&old.first===first&&old.last===map.get(current.last)&&old.name===current.name&&old.text===current.text;
  });
  if(index<0){result.blocking++;continue;}
  used.add(index);result.eligible++;
 }
 return result;
}
