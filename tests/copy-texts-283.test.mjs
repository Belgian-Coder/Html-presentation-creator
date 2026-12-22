// Round 283: the interface texts a lean copy drops (COPY_UNUSED_TEXTS, src/js/13-copy-texts.js) are only keys no code left in that copy can read.
// The built page is cut as serialize cuts it (the EDITOR-ONLY and PRESENTER-ONLY pieces), its remaining code is searched (tests/copy-texts.mjs),
// and COPY_POLICY's own rows are applied to the full table: every key the code can read must stay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';
import { analyse } from './copy-texts.mjs';

const base = load(['parseJsonOr', 'keptNamesOf', 'namesOf']);
const { applyCopyPolicy, copyDestinations, COPY_UNUSED_TEXTS } = load(
  [...DATA_BLOCK_PIECES, 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy', 'NARRATION_LANGUAGE', 'narrationLanguagesOf', 'ASSET_ATTRIBUTES', 'ASSET_SELECTOR'],
  { parseJsonOr: base.parseJsonOr, rehearsalAudio: { keptNamesOf: base.keptNamesOf } });

/** The texts left in a copy of `table` made with `options`, after COPY_POLICY. */
function keptTexts(table, options) {
  const doc = parseDocument('<div id="deck"><div id="stage"></div></div><script type="application/json" id="deckUiTexts">' + JSON.stringify(table).replace(/</g, '\\u003c') + '</script>');
  applyCopyPolicy(doc, copyDestinations(options));
  return new Set(Object.keys(JSON.parse(doc.getElementById('deckUiTexts').textContent)));
}

const COPIES = [
  ['view (no editor)', 'view', { withoutEditor: true }],
  ['no presenter view', 'noPresenter', { withoutPresenter: true }],
  ['no editor and no presenter view', 'view noPresenter', { withoutEditor: true, withoutPresenter: true }],
  ['review copy', 'view noPresenter', { review: true }],
  ['narrated copy', 'view noPresenter', { narrated: true }],
  ['slides only (with editor and presenter view)', '', { withoutNotes: true }],
];

for (const [name, cut, options] of COPIES) {
  test('copy texts: ' + name + ' keeps every interface text its code can read', () => {
    const { table, readable } = analyse(cut || '');
    const kept = keptTexts(table, options), lost = [...readable].filter(key => !kept.has(key));
    assert.deepEqual(lost, [], 'texts the code of this copy reads, dropped by COPY_POLICY: make the lists again with node tests/copy-texts.mjs (13-copy-texts.js)');
    if (cut) assert.ok(Object.keys(table).length - kept.size > (cut === 'noPresenter' ? 600 : 1000), 'the lists drop no texts any more');
  });
}

test('copy texts: the lists are prefixes of the table and the lean copy gets all three', () => {
  for (const list of Object.values(COPY_UNUSED_TEXTS)) assert.ok(list.split(' ').every(prefix => /^[A-Za-z0-9_-]+\.[A-Za-z0-9._-]*$/.test(prefix)), 'a prefix is a key or the start of keys');
  assert.ok(copyDestinations({ withoutEditor: true, withoutPresenter: true }).has('lean') && !copyDestinations({ withoutEditor: true }).has('lean'));
});

test('copy texts: every *Pointer and *Touch twin stays in each copy (the phone view asks key + "Pointer" with a mouse)', () => {
  for (const [name, cut, options] of COPIES) {
    const { table } = analyse(cut || ''), kept = keptTexts(table, options);
    const twins = Object.keys(table).filter(key => /(Pointer|Touch)$/.test(key) && /^(phone|share)\./.test(key) || key.startsWith('phone.') && key.endsWith('Pointer'));
    assert.ok(twins.some(key => key.endsWith('Pointer')), 'the table has *Pointer keys');
    assert.deepEqual(twins.filter(key => !kept.has(key)), [], name + ': a Pointer or Touch text of the phone view is gone');
  }
});
