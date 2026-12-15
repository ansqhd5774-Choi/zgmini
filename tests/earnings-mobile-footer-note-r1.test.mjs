import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css=readFileSync('app/earnings-recession/earnings-inflation-layout.css','utf8');

test('earnings detail mobile source note wraps without clipping at narrow content widths',()=>{
 const block=css.match(/@media\(max-width:767px\)\{([\s\S]*?)\n\}/)?.[1];
 assert.ok(block,'earnings mobile media block exists');
 assert.match(block,/\.earnings-recession-target-card \.fg-footer-slot\{[^}]*height:auto;min-height:32px/);
 assert.match(block,/\.earnings-recession-target-card \.cnn-panel-note\{[^}]*flex-wrap:wrap/);
 assert.match(block,/\.earnings-recession-target-card \.cnn-panel-note>span\{[^}]*white-space:normal/);
 assert.match(block,/\.earnings-recession-target-card \.cnn-panel-note strong\{[^}]*white-space:normal;overflow-wrap:anywhere/);
 assert.doesNotMatch(block,/cnn-panel-note[^}]*white-space:nowrap/);
});

test('mobile footer fix remains scoped to earnings detail and leaves desktop rules alone',()=>{
 assert.match(css,/\.fg-card\.fg-shared-shell\.earnings-recession-target-card/);
 assert.doesNotMatch(css,/^\.fg-card \.cnn-panel-note\s*\{/m);
 assert.match(css,/@media\(max-width:767px\)/);
 assert.match(css,/\.earnings-recession-target-card \.earnings-r2-chart-identity/);
});
