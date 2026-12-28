import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css=readFileSync('app/economic-indicators/economic-detail.css','utf8');
const panel=readFileSync('app/economic-indicators/economic-detail-panel.tsx','utf8');
const block=css.match(/\/\* E1-R5 mobile disclosure:[\s\S]*?@media\(max-width:767px\)\{([\s\S]*?)\n\}/)?.[1];

test('E1-R5 earnings detail mobile disclosure has an auto-height wrapping footer',()=>{
 assert.ok(block,'E1-R5 earnings-only mobile rule exists');
 assert.match(block,/--fg-shared-footer-h:auto/);
 assert.match(block,/\.economic-target-card \.fg-footer-slot\{[^}]*height:auto;min-height:40px;flex:0 0 auto/);
 assert.match(block,/\.economic-target-card \.fg-footer-slot \.cnn-panel-note\{[^}]*height:auto;min-height:40px/);
 assert.match(block,/\.cnn-panel-note\{[^}]*flex-wrap:wrap;white-space:normal/);
 assert.match(block,/\.cnn-panel-note>strong\{[^}]*white-space:normal;overflow-wrap:anywhere/);
});

test('mobile disclosure override is restricted to the 12-domain earnings detail',()=>{
 assert.match(block,/\.economic-detail-page\[data-economic-domain="earnings"\]/);
 assert.doesNotMatch(block,/\.earnings-recession-target-card|\.fg-card\.fg-shared-shell\s+\.cnn-panel-note/);
 assert.match(panel,/data-testid=\{\"economic-\"\+id\+\"-hero\"\}/);
 assert.match(panel,/earningsReferenceComparisons\?\"실제 저장 E1-R5 점수 우선 · 과거 참조 이력은 현재 빈티지 관측기간 재구성\(NOT PIT\) · 점선은 결측 구간 연결\"/);
});
