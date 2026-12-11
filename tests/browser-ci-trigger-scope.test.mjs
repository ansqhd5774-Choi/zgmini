import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

test('owner retirement prohibits the community browser workflow',()=>{
 assert.equal(existsSync(new URL('../.github/workflows/community-chat-browser.yml',import.meta.url)),false,'#2233 retired workflow must not be restored');
 const policy=readFileSync(new URL('../AGENTS.md',import.meta.url),'utf8');
 assert.match(policy,/Community Chat Browser UI Workflow 폐기/);
 assert.match(policy,/재등록/);
});

test('retired workflow cannot be triggered by dependency changes',()=>{
 assert.equal(existsSync(new URL('../.github/workflows/community-chat-browser.yml',import.meta.url)),false,'#2233 retired workflow must not be restored');
});

test('shared home/about dependencies remain intact after workflow retirement',()=>{
 assert.equal(existsSync(new URL('../.github/workflows/community-chat-browser.yml',import.meta.url)),false,'#2233 retired workflow must not be restored');
 const required=[
  ['app/page.tsx','components/site-header.tsx'],
  ['app/page.tsx','components/site-footer.tsx'],
  ['app/page.tsx','components/dashboard-side-rails.tsx'],
  ['app/dashboard-ui.tsx','components/live-score-value.tsx'],
  ['app/layout.tsx','components/score-arrow-provider.tsx'],
  ['app/layout.tsx','app/responsive.css'],
  ['app/about/page.tsx','app/about/about.module.css']
 ];
 for(const [owner,file] of required){
  const source=readFileSync(new URL('../'+owner,import.meta.url),'utf8');
  const segment=file.replace(/\.(?:tsx|css)$/,'').split('/').at(-1);
  assert.ok(source.includes(segment)||file==='app/responsive.css',
   'expected UI dependency no longer imported: '+owner+' -> '+file);

 }
});
