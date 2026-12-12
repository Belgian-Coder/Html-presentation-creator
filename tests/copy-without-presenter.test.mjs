// A copy without the presenter view (Export without presenter view, shared copies) cuts every PRESENTER-ONLY block out of Presentation.html:
// what a slide's effects need must not sit inside one (the waterfall total rule once did), and the fonts block keeps the numbers font.
import test from 'node:test';
import assert from 'node:assert/strict';
import { builtPage, plainPage } from './page.mjs';

const html = plainPage(builtPage);   // (the style sheet as src/ holds it; tests/packed-page.test.mjs: a cut of the packed file keeps the same code)
const cutPresenter = text => text.replace(/\/\* PRESENTER-ONLY-START[\s\S]*?\/\* PRESENTER-ONLY-END \*\//g, '');

test('the effects CSS stays in a copy without the presenter view', () => {
  const kept = cutPresenter(html);
  assert.ok(kept.length < html.length, 'presenter blocks are cut');
  assert.match(kept, /\.fx-waterfall > ol > li\.is-total-fixed > span:not\(\.fx-waterfall-sum\):not\(\.fx-waterfall-count\) \{ display: none; \}/);
  const inside = [...html.matchAll(/\/\* PRESENTER-ONLY-START[\s\S]*?\/\* PRESENTER-ONLY-END \*\//g)].map(match => match[0]);
  const effectRules = inside.flatMap(block => block.split('\n').filter(line => /^\.fx-[a-z-]+\b[^{]*\{/.test(line) && !/presenter|confidence|prompter|operator|overlay/.test(line)));
  assert.deepEqual(effectRules, [], 'an effect rule sits inside a PRESENTER-ONLY block');
});
