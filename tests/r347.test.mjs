// Unit tests of round 347: on a touch screen the editor's words say tap, and a narrow screen's pin message names no edge tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

const texts = (() => { const file = readFileSync(new URL('../src/data/ui-texts.html', import.meta.url), 'utf8'); const at = file.indexOf('id="deckUiTexts">') + 17; return JSON.parse(file.slice(at, file.indexOf('</script>', at))); })();
const touch = key => {
  let text = texts[key + 'Touch'] || texts[key];
  texts['editor.touchWords'].split(' | ').map(rule => rule.split(' → ')).forEach(([from, to]) => { text = text.split(from).join(to); });
  return text;
};

test('the windows of the editor say tap on a touch screen', () => {
  for (const key of ['media.intro', 'editor.importNote', 'editor.designIdeasHint', 'editor.cutoutNote', 'editor.cutoutPad', 'editor.tableNote', 'editor.layersHint',
    'editor.sampleTextTooltip', 'editor.clickAgainToType', 'linkmap.intro', 'editor.morphPickNote', 'editor.htmlChangedMeanwhile', 'editor.pickColourTooltip']) {
    assert.doesNotMatch(touch(key), /\b[Cc]lick\b|Shift\+click|press Enter/, key);
  }
  assert.match(texts['editor.notTitleSize'] || texts['ai.notTitleSize'], /click/i, 'the rules are only for touch: the file keeps its words');
});

test('pinning on a screen with no edge tabs names the top bar button', () => {
  const shown = [];
  for (const compact of [true, false]) {
    const { pin } = load([['pin', '20c-commands-spelling.js']], { showToast: text => shown.push(text), ui: key => key, editorTouch: { compact }, localStorage: { setItem() {} }, LAYOUT_KEY: 'k', window: { innerWidth: 390 } });
    pin.call({ layout: {}, chosen: {}, closeDock() {}, applyLayout() {} }, 'left');
  }
  assert.deepEqual(shown, ['editor.pinNoRoomButton', 'editor.pinNoRoom']);
});
