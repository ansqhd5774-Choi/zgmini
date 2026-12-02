import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readlinkSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const installer=fileURLToPath(new URL('../scripts/ci-browser-tools.sh',import.meta.url));

test('isolated browser tooling does not mutate the app dependency tree',()=>{
 for(const mode of ['community','viewport']){
  const root=mkdtempSync(join(tmpdir(),'zgmini-browser-tools-test-'));
  try{
   for(const dir of ['tests','scripts','temp','bin'])mkdirSync(join(root,dir));
   const envFile=join(root,'github.env');
   if(mode==='community'){
    mkdirSync(join(root,'node_modules'));
    writeFileSync(join(root,'node_modules','.package-lock.json'),'original-app-tree');
   }
   // Fake only the npm registry install. The actual installer, version check,
   // symlinks and GitHub environment output execute against isolated files.
   const fakeNpm=`#!/usr/bin/env bash
set -eu
case "$PWD" in "$RUNNER_TEMP"/zgmini-browser-tools.*) ;; *) exit 99 ;; esac
[[ "$1" == install && "$2" == --no-save && "$3" == --package-lock=false && "$4" == --ignore-scripts ]]
shift 4
printf '%s\\n' "$@" > "$RUNNER_TEMP/args"
mkdir -p node_modules/playwright node_modules/playwright-core
printf '%s' '{"name":"playwright","version":"1.56.1"}' > node_modules/playwright/package.json
printf '%s' '{"name":"playwright-core","version":"1.56.1"}' > node_modules/playwright-core/package.json
if [[ "$#" == 2 ]]; then
 mkdir -p node_modules/axe-core
 printf '%s' '{"name":"axe-core","version":"4.14.1"}' > node_modules/axe-core/package.json
fi
`;
   writeFileSync(join(root,'bin','npm'),fakeNpm,{mode:0o755});
   const result=spawnSync('bash',[installer,mode],{cwd:root,encoding:'utf8',
    env:{...process.env,CI:'true',RUNNER_TEMP:join(root,'temp'),GITHUB_ENV:envFile,PATH:join(root,'bin')+':'+process.env.PATH}});
   assert.equal(result.status,0,result.stderr);
   assert.match(result.stdout,/BROWSER_TOOL_VERSIONS_VERIFIED/);
   const toolDir=readFileSync(envFile,'utf8').trim().split('=')[1];
   assert.equal(readlinkSync(join(root,'tests','node_modules')),join(toolDir,'node_modules'));
   const args=readFileSync(join(root,'temp','args'),'utf8').trim().split('\n');
   assert.deepEqual(args,mode==='community'?['playwright@1.56.1','axe-core@4.14.1']:['playwright@1.56.1']);
   if(mode==='community'){
    assert.equal(readlinkSync(join(root,'scripts','node_modules')),join(toolDir,'node_modules'));
    assert.equal(readFileSync(join(root,'node_modules','.package-lock.json'),'utf8'),'original-app-tree');
   }else{
    assert.equal(existsSync(join(root,'node_modules')),false);
    assert.equal(existsSync(join(root,'scripts','node_modules')),false);
   }
  }finally{rmSync(root,{recursive:true,force:true});}
 }
});

test('existing browser workflows use isolated tools and keep application installation only where needed',()=>{
 const browser=readFileSync(new URL('../.github/workflows/community-chat-browser.yml',import.meta.url),'utf8');
 const viewport=readFileSync(new URL('../.github/workflows/w06-cnn-production-viewport-readonly.yml',import.meta.url),'utf8');
 for(const source of [browser,viewport]){
  assert.match(source,/'scripts\/ci-browser-tools\.sh'/);
  assert.doesNotMatch(source,/run: npm install --no-save/);
 }
 assert.match(browser,/node "\$ZGMINI_BROWSER_TOOLS_DIR\/node_modules\/playwright\/cli\.js" install --with-deps chromium/);
 assert.match(viewport,/node "\$cli" install chromium/);
 assert.match(viewport,/if ! probe > /);
 assert.match(viewport,/node "\$cli" install-deps chromium\s+probe/);
 assert.doesNotMatch(viewport,/install --with-deps chromium/);
 assert.match(browser,/run: npm ci/);
 assert.match(browser,/bash scripts\/ci-browser-tools\.sh community/);
 assert.doesNotMatch(viewport,/run: npm ci/);
 assert.match(viewport,/bash scripts\/ci-browser-tools\.sh viewport/);
});
