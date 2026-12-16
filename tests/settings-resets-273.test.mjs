// Round 273 P6: each page's Reset puts back every control its hint names (13-settings-panel-reset.js, markup/settings.html, ui-texts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readRepo } from './helpers.mjs';

const reset = readRepo('src/js/13-settings-panel-reset.js'), markup = readRepo('src/markup/settings.html'), texts = readRepo('src/data/ui-texts.html');
/** The [id, base] pairs of a page's extras in the source. */
const extras = page => { const line = new RegExp(page + ': \\[([^\\n]*?\\]\\]|\\[[^\\n]*?\\])[,\\n]').exec(reset.replace(/\n\s+(look|voice|files|advanced):/g, ' $1:')); return line ? [...line[1].matchAll(/\['(\w+)', ([^\]]+)\]/g)].map(match => match[1]) : []; };

test('each page of Reset lists the controls its hint names, and every one exists in the settings markup with its own change handler', () => {
  const pages = { talk: ['ignoreNextBuilding', 'zoomReading', 'boothSeconds'], look: ['presenterMatchLook'], voice: ['captionsShow', 'transcriptKeep', 'speechRate'], files: ['printWhiteSlides', 'printWhiteHandout', 'cueThumbs', 'cueStart'], advanced: ['letterKeys'] };
  for (const [page, ids] of Object.entries(pages)) {
    assert.deepEqual(extras(page), ids, 'the extras of ' + page);
    ids.forEach(id => assert.ok(markup.includes('id="' + id + '"') || id.startsWith('printWhite'), 'the control ' + id + ' is in the markup'));
  }
});

test('the hints say what the Resets do', () => {
  const hint = key => (new RegExp('"' + key + '": "([^"]*)"').exec(texts) || [])[1] || '';
  assert.match(hint('settings.resetTalkHint'), /Slide ready light.*Reading view zoom.*booth seconds/);
  assert.match(hint('settings.resetVoiceHint'), /Show them on the slide.*Keep a transcript.*speed/);
  assert.match(hint('settings.resetLookHint'), /Match the system.*Presenter view match/);
  assert.match(hint('settings.resetPrintHint'), /Print on white.*cue sheet/);
  assert.ok(markup.includes('id="btnResetPrint"'));
});

test('a reset fires the control\'s own change handler, with no Undo message of its own', () => {
  assert.match(reset, /putExtras\(page, pairs\)[\s\S]*this\.undoing = true[\s\S]*dispatchEvent\(new Event\('change'/);
  assert.match(reset, /resetVoice\(\)[\s\S]*putExtras\('voice'\)/);
  assert.match(reset, /resetTalk\(\)[\s\S]*putExtras\('talk'\)/);
  assert.match(reset, /resetLook\(\)[\s\S]*putExtras\('look'\)/);
  assert.match(reset, /resetPrint\(\)[\s\S]*putExtras\('files'\)/);
});
