// Round 278 quality A: unit tests of pure helpers of the settings panel (13-settings-panel.js) and the AI routing (17-editor-ai-route-plan.js) that had none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('selectedText and switchState: the chosen option text (empty without one), On or Off as the switch stands', () => {
  const fields = { sel: { selectedOptions: [{ text: 'Dutch' }] }, none: { selectedOptions: [] }, on: { checked: true }, off: { checked: false } };
  const s = load(['selectedText', 'switchState'], { byId: id => fields[id] || null, ui: key => key });
  assert.equal(s.selectedText('sel'), 'Dutch');
  assert.equal(s.selectedText('none'), '');
  assert.equal(s.selectedText('missing'), '');
  assert.equal(s.switchState('on'), 'settings.stateOn');
  assert.equal(s.switchState('off'), 'settings.stateOff');
});

test('withinOneEdit: one typo, one missing or extra letter or one swap counts; two edits do not', () => {
  const { withinOneEdit } = load(['withinOneEdit']);
  assert.ok(withinOneEdit('caption', 'caption'));
  assert.ok(withinOneEdit('caption', 'captoin'), 'a swap');
  assert.ok(withinOneEdit('caption', 'captin'), 'a missing letter');
  assert.ok(withinOneEdit('caption', 'captions'), 'an extra letter');
  assert.ok(withinOneEdit('caption', 'kaption'), 'a changed letter');
  assert.ok(!withinOneEdit('caption', 'captoon' + 'x'));
  assert.ok(!withinOneEdit('caption', 'cap'));
});

test('estimateGroups: a slide opens a chapter when its title differs from the slide before', () => {
  const { estimateGroups } = load(['estimateGroups']);
  assert.deepEqual(estimateGroups([]), []);
  assert.deepEqual(estimateGroups([{ title: 'A' }, { title: 'A' }, { title: 'B' }, { title: 'A' }]), [true, false, true, true]);
});

test('aiNotesWords: the words of one slide\'s notes follow its seconds (130 words a minute, steps of 5, 40 to 180), 60 without a time', () => {
  const { aiNotesWords } = load(['aiNotesWords']);
  assert.equal(aiNotesWords(0), 60);
  assert.equal(aiNotesWords('x'), 60);
  assert.equal(aiNotesWords(10), 40, 'short slides keep 40 words');
  assert.equal(aiNotesWords(60), 130);
  assert.equal(aiNotesWords(600), 180, 'long slides stop at 180 words');
});

test('aiRouteFixKey and aiRememberFix: the key ignores case, spacing and the closing stop; a fix is kept once, newest first, at most 20', () => {
  const { aiRouteFixKey, aiRememberFix } = load(['aiRouteFixKey', 'aiRememberFix']);
  assert.equal(aiRouteFixKey('  Make   it SHORTER! '), 'make it shorter');
  assert.equal(aiRouteFixKey(null), '');
  const route = { slide: 2, scope: 'slide', kinds: ['rewrite'] };
  const once = aiRememberFix([], 'Shorter.', route, []);
  assert.equal(once.length, 1);
  assert.equal(once[0].request, 'shorter');
  const twice = aiRememberFix(once, 'shorter!', { slide: 3, scope: 'slide' }, []);
  assert.equal(twice.length, 1, 'the same request replaces the old fix');
  assert.equal(twice[0].route.slide, 3);
  let list = [];
  for (let n = 0; n < 25; n++) list = aiRememberFix(list, 'request ' + n, route, []);
  assert.equal(list.length, 20);
  assert.equal(list[0].request, 'request 24');
});
