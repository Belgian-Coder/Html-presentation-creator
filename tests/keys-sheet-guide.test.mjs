// Round 302: the editor's keys sheet (Help › Keyboard shortcuts, SHORTCUT_GROUPS in src/js/20e-editor-help.js) and docs/GUIDE.md section 19
// name the same keys: every key combination on the sheet is in the guide's editor tables.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const help = readFileSync(new URL('src/js/20e-editor-help.js', root), 'utf8');
const texts = JSON.parse(readFileSync(new URL('src/data/ui-texts.html', root), 'utf8').match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]);
const guide = readFileSync(new URL('docs/GUIDE.md', root), 'utf8');
const editorPart = guide.slice(guide.indexOf('## 19. Keys'), guide.indexOf('## 20.')).split('\nEditor:')[1] || '';
const groups = help.slice(help.indexOf('const SHORTCUT_GROUPS'), help.indexOf('];', help.indexOf('const SHORTCUT_GROUPS')));
const names = [...groups.matchAll(/'([a-zA-Z0-9]+)'/g)].map(match => match[1]).filter(name => !name.startsWith('keys'));
const combos = text => [...text.matchAll(/(?:(?:Ctrl|Alt|Shift)\+)+(?:[A-Z0-9]\b|F\d+|Space|Enter|Tab|[↑↓←→.,\[\]])|\bF\d+\b/g)].map(match => match[0]);

test('keys sheet: every key name has its texts', () => {
  for (const name of names) {
    assert.ok(texts['editor.key_' + name], 'editor.key_' + name);
    assert.ok(texts['editor.key_' + name + 'Text'], 'editor.key_' + name + 'Text');
  }
  assert.ok(names.includes('listCopy') && names.includes('ctrlAltL') && names.includes('ctrlP'), 'the slide list, the lock and print keys are on the sheet');
});

test('keys sheet and GUIDE.md agree: each key combination of the sheet is in the guide', () => {
  const missing = names.flatMap(name => combos(texts['editor.key_' + name] || '').filter(combo => !editorPart.includes(combo)).map(combo => name + ': ' + combo));
  assert.deepEqual(missing, []);
});

test('GUIDE.md says exactly where H holds and where H stays the highlighter (round 307)', () => {
  assert.match(guide, /\| H or Shift\+H \| Hold screen for the audience \(presenter view[^|]*In a copy without the presenter view, H is still the highlighter \|/);
  assert.match(guide, /\| Shift\+D \| Highlighter \(works everywhere; H holds in the presenter view, and in a copy without it H is still the highlighter\) \|/);
});
