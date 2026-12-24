import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('public homepage has no demonstration controls, sample messages, or pretend progress',()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const app=readFileSync(new URL('../public/app.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(html,/rewardPreview|demoTag|\bDEMO\b|معاينة|تخيلية|تجريب/i);
 assert.doesNotMatch(app,/rewardPreview|demoTag|\bDEMO\b|معاينة|demo-reward-only|وجودك يخلّي العالم ألطف/i);
 assert.match(app,/else\s*\{renderMessages\(\[\],false\)/);
 assert.match(html,/id="count">0<\/strong>/);
 assert.match(html,/id="rewardFx"/);
 assert.match(app,/if\(reward\)showReward\(reward\)/);
});
