// Round 252 final review: the times a browser kept for a talk version give way to the file's (timePlan.forgetVersionTimes, editor.writeEstimates with a version),
// Alt+R only where it works (readAloudKeyWorks, also in the ? list), the AI download's end always runs (Forget both files never waits forever).
// node --test tests/final-252.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, readRepo } from './helpers.mjs';

test('timePlan.forgetVersionTimes: drops only the named slides of that version; an empty key goes', () => {
  const kept = new Map([['k:v1', { a: 10, b: 20 }], ['k:v2', { a: 5 }]]);
  const self = { routeKey: id => 'k:' + id }, writes = [];
  const { forgetVersionTimes } = load([['forgetVersionTimes', '10-timer.js']], { hasOwn: (o, k) => Object.prototype.hasOwnProperty.call(o, k),
    storage: { read: key => (kept.has(key) ? JSON.parse(JSON.stringify(kept.get(key))) : null), write: (key, value) => { writes.push(key); if (value === null) kept.delete(key); else kept.set(key, value); } } });
  forgetVersionTimes.call(self, 'v1', ['a']);
  assert.deepEqual(kept.get('k:v1'), { b: 20 });
  forgetVersionTimes.call(self, 'v1', ['b']);
  assert.equal(kept.has('k:v1'), false);
  forgetVersionTimes.call(self, 'v2', ['z']);   // (nothing of it named: no write)
  assert.deepEqual(writes, ['k:v1', 'k:v1']);
  assert.deepEqual(kept.get('k:v2'), { a: 5 });
});

test('timePlan: with the editor open a version\'s times are the file\'s, and setMany writes no browser key (the file is the source)', () => {
  const own = sourceOf('ownTimes', '10-timer.js'), many = sourceOf('setMany', '10-timer.js');
  assert.match(own, /editorIsOpen\(\) \? Object\.assign\(\{\}, model && model\.times\)/);
  assert.match(many, /if \(editorIsOpen\(\)\) editor\.writeEstimates\(own, label, route\.id\);[^\n]*\n\s*else storage\.write\(this\.routeKey/);
  assert.doesNotMatch(sourceOf('timePlan', '10-timer.js'), /editorRoutes/, 'shared code never names the editor\'s parts');
  assert.match(sourceOf('writeTimes', '17-editor-routes.js'), /timePlan\.forgetVersionTimes\(id, Object\.keys\(secondsByName\)\)/);
  assert.match(sourceOf('applyPlan', '17-editor-ai-shorter.js'), /timePlan\.forgetVersionTimes\(target\.id, Object\.keys\(target\.times\)\)/);
});

test('readAloudKeyWorks: Alt+R works in the slides window, not in the audience window or the presenter view', () => {
  const run = (isAudience, presenter) => load(['readAloudKeyWorks'], { sync: { isAudience }, deck: { classList: { contains: name => name === 'is-presenter' && presenter } } }).readAloudKeyWorks();
  assert.equal(run(false, false), true);
  assert.equal(run(true, false), false);
  assert.equal(run(false, true), false);
  assert.match(sourceOf('shows', '21b-viewer-keys.js'), /readAloud'\) return speech\.supported\(\) && readAloudKeyWorks\(\)/, 'the ? list shows Alt+R only where it works');
  assert.match(sourceOf('keyTakenFirst', '09-controls-keys.js'), /KeyR' && readAloudKeyWorks\(\) && !narratedPlay\.on\)/, 'a narration that plays keeps its voice');
});

test('modelDownload.start: job.end() runs in an inner finally, so Forget both files never waits forever', () => {
  const file = readRepo('src/js/17-editor-ai-download.js'), text = file.slice(file.indexOf('    async start(id) {'), file.indexOf('    async checkSpace('));
  assert.match(text, /\} finally \{ job\.end\(\); \}/);
  assert.ok(text.indexOf('await this.init(true)') < text.indexOf('finally { job.end(); }'));
});
