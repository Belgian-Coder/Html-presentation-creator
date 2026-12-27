// I30-I33: operator GO card room, PowerPoint in the card title, checkbox after the cards, no idle Translate everything.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('I30: an active cue card comes above the slide picture, not on a phone, and without a parent selector', () => {
  const css = read('src/css/presenter-cues.css'), wide = css.indexOf('@media (min-width: 701px) { .operator:not(.is-waiting, .is-cueless) .op-now {');
  const order = css.indexOf('.op-now-pic { order: 1; }');
  assert.ok(wide >= 0 && order > wide && order < css.indexOf('.op-pics {'), 'only in the wide layout');
  assert.doesNotMatch(css, /:has\(/);
});
test('I31: PowerPoint is in the card title', () => {
  assert.match(read('src/data/ui-texts.html'), /"share\.images\.name": "Pictures and PowerPoint",/);
});
test('I32: the themes checkbox comes after the cards', () => {
  const js = read('src/js/20e-editor-share.js');
  assert.ok(js.indexOf('class="share-theme-only"') > js.indexOf('share-later-title'), 'after the cards');
  assert.match(read('src/css/editor-new-presentation.css'), /\.share-theme-only \{[^}]*font-size: var\(--fs-sm\); color: var\(--color-text-muted\);/);
});
test('I33: Done receives focus after setup or a run when no texts remain', async () => {
  assert.match(read('src/js/17-editor-translate-review.js'), /button\.hidden = !machineTranslation\.job && !need && !this\.openRows\(\)\.length;/);
  const document = { activeElement: null };
  const control = () => ({ classList: { toggle() {} }, focus() { document.activeElement = this; } });
  const go = control(), setup = control(), done = control();
  const box = {
    querySelector: selector => selector.includes('"machine"') ? go : selector.includes('"setup"') ? setup : null,
    closest: () => ({ querySelector: () => done }),
  };
  let need = 'Choose files';
  const machineTranslation = { has: () => !need, job: null };
  const part = '17-editor-translate-review.js';
  const { renderTools, focusMain } = load([['renderTools', part], ['focusMain', part]], {
    document, machineTranslation,
    onDeviceAI: { localPending: () => false, localSetUpNeeded: () => need },
    editorLanguages: { list: () => ['de'], nameOf: () => 'German' },
    ui: key => key, requestAnimationFrame: callback => callback(),
  });
  const review = { box, renderTools, focusMain, target: () => 'de', openRows: () => [], renderModel() {} };
  review.renderTools();
  review.focusMain();
  await Promise.resolve();
  assert.equal(document.activeElement, setup);
  need = '';
  review.renderTools();
  document.activeElement = null;
  review.focusMain();
  await Promise.resolve();
  assert.equal(document.activeElement, done);
  machineTranslation.job = {};
  review.renderTools();
  assert.equal(go.hidden, false);
  go.focus();
  machineTranslation.job = null;
  review.renderTools();
  assert.equal(go.hidden, true);
  assert.equal(document.activeElement, done);
});
test('I31 and I32: the guide names the card and the place of the checkbox as the window shows them', () => {
  const share = read('docs/GUIDE.md').split('## 15. Share and export')[1];
  assert.doesNotMatch(share, /\*Images\*|\*Images ›|\| Images \|/);
  assert.doesNotMatch(share, /at the top of \*Share and export\*, on by default/);
});
test('I31: the guide names the Texts drawer tab as the drawer shows it', () => {
  const tab = /"texts\.tabImages": "([^"]+)"/.exec(read('src/data/ui-texts.html'))[1];
  const guide = read('docs/GUIDE.md');
  assert.ok(guide.includes('Tab *' + tab + '* replaces pictures'), 'the table of drawers');
  assert.ok(guide.includes('tab **' + tab + '**, and click'), 'Replace a picture without the editor');
});
test('I30: the guide describes active Now cards above the slide picture', () => {
  assert.match(read('docs/GUIDE.md'), /active \*\*Now\*\* cards sit above a small live picture/);
});
