// Round 318: unit tests of small fixes: numbers with a decimal comma in Edit data; a language chosen over the one in the address; a language removed while it is being translated; the keys of a
// narrated copy behind Settings and on a focused button; a pause after the sound ended; captions turned off while their language is checked; a caption language being unticked; a guide whose drag is cancelled.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const wait = () => new Promise(done => setTimeout(done, 5));

test('Edit data reads a decimal comma: the number of a cell, the total and the order', () => {
  const { dataPlainNumber, dataTotal, dataSortOrder } = load(['dataPlainText', 'dataPlainNumber', 'dataTotal', 'dataSortOrder']);
  assert.equal(dataPlainNumber('12,5'), 12.5);
  assert.equal(dataPlainNumber('1.234,5'), 1234.5);
  assert.equal(dataPlainNumber('1.234,567'), 1234.567);
  assert.equal(dataPlainNumber('0,125'), 0.125);
  assert.equal(dataPlainNumber('1000,500'), 1000.5);
  assert.equal(dataPlainNumber('1.234.567,891'), 1234567.891);
  assert.equal(dataPlainNumber('€1,200.5'), 1200.5);
  assert.equal(dataPlainNumber('1,234,567'), 1234567);
  assert.equal(dataPlainNumber('2.500'), 2.5);
  assert.equal(dataTotal(['12,5', '7.25']), '19.75');
  assert.equal(dataTotal(['12,5', '7,5']), '20.0');
  assert.deepEqual(plain(dataSortOrder(['12,9', '12,1', '12,5'], 'asc')), [1, 2, 0]);
});

test('deckLanguages.choose: a language in the address behind the slide (#numbers?lang=nl) gives way to the choice', () => {
  const chosen = (address, now, wanted, opensIn = null) => {
    let shown = '';
    const { choose } = load(['choose'], { URL, document: { getElementById: () => ({ getAttribute: () => opensIn }) }, sync: { kind: {} }, storage: { write() {} }, sendToPeer() {}, CONFIG: { storageKeys: {} }, location: { href: 'file:///talk.html' + address, reload() {} }, history: { replaceState: (a, b, url) => { shown = url.replace('file:///talk.html', ''); } } });
    choose.call({ code: now, originalCode: 'en', find: code => code }, wanted);
    return shown;
  };
  assert.equal(chosen('#numbers?lang=nl', 'nl', ''), '#numbers');
  assert.equal(chosen('#numbers?lang=nl', 'nl', 'fr'), '?lang=fr#numbers');
  assert.equal(chosen('#numbers?lang=nl&route=a', 'nl', ''), '#numbers?route=a');
  assert.equal(chosen('#numbers?route=a&lang=nl', 'nl', ''), '#numbers?route=a');
  assert.equal(chosen('?lang=nl#numbers', 'nl', ''), '#numbers');
  assert.equal(chosen('#numbers?lang=nl&lang=fr', 'nl', ''), '#numbers');
  assert.equal(chosen('#numbers?lang=nl&route=a&lang=fr', 'nl', ''), '#numbers?route=a');
  assert.equal(chosen('#numbers', 'nl', '', 'nl'), '?lang=en#numbers', 'a copy that opens in Dutch: the address names the original, for a browser that keeps nothing');
});

test('machineTranslation.storeLive: a text of a language that was removed meanwhile is not stored', () => {
  const element = {}, stored = [];
  const run = list => {
    const { machineTranslation } = load(['machineTranslation'], { deckLanguages: { readUnit: () => 'Hello', translationOf: () => null }, translationMarks: { status: () => '' },
      editorLanguages: { list: () => list, store: () => { stored.push(1); return true; } }, editor: { model: { contains: () => true }, history: [], changedNodes: new Set(), edit: change => change(), changed() {} } });
    return machineTranslation.storeLive({ code: 'nl', before: new Map([[element, null]]) }, { element, id: 'a', kind: 'text' }, 'Hallo', 'Hello', 'x');
  };
  assert.equal(run([{ code: 'fr' }]), false);
  assert.equal(stored.length, 0);
  run([{ code: 'nl' }]);
  assert.equal(stored.length, 1);
});

/** narratedPlay.onKey with Settings `open` and the keyboard on `active` (a button with a visible focus, or nothing): [used, log]. */
function narratedKey(key, { open = false, active = false } = {}) {
  const log = [], button = { matches: selector => /:focus-visible/.test(selector) };
  const { onKey } = load([['onKey', '16-narrated-play.js']], { settingsPanel: { isOpen: () => open }, narratedTranscript: { onKey: () => false }, narratedLesson: { onKey: () => false }, textEditor: { isTyping: () => false }, document: { activeElement: active ? button : null } });
  const used = onKey.call({ on: true, cues: [1], togglePause: () => log.push('pause'), stop: () => log.push('stop'), stoppedKey: () => '', toggleCaptions: () => log.push('captions') }, { key, preventDefault: () => log.push('kept') });
  return [used, log.join(' ')];
}

test('narratedPlay.onKey: Settings over a narrated talk keeps its own keys; Space presses the focused button', () => {
  assert.deepEqual(narratedKey(' '), [true, 'kept pause']);
  assert.deepEqual(narratedKey('Escape'), [true, 'kept stop']);
  for (const key of [' ', 'Escape', 'c']) assert.deepEqual(narratedKey(key, { open: true }), [false, '']);
  assert.deepEqual(narratedKey(' ', { active: true }), [true, '']);
});

test('narratedPlay.togglePause: a sound that has ended does not start again after a pause', () => {
  const played = done => {
    let plays = 0;
    const { togglePause } = load([['togglePause', '16-narrated-play.js']], { performance, dropToasts() {}, ui: key => key });
    togglePause.call({ on: true, paused: true, audioDone: done, audio: { pause() {}, play() { plays++; } }, showStatus() {}, keyForDevice: key => key });
    return plays;
  };
  assert.equal(played(true), 0);
  assert.equal(played(false), 1);
});

test('liveCaptions.saveLanguage: captions turned off while the language is checked stay off', async () => {
  const { saveLanguage } = load(['saveLanguage'], { captionTranslation: { check() {} } });
  const run = async meanwhile => {
    let checked, starts = 0;
    const captions = { on: true, startToken: 1, save() {}, stop() { this.on = false; this.startToken++; }, start() { starts++; }, checkLocal: () => new Promise(done => { checked = done; }) };
    const work = saveLanguage.call(captions, 'nl');
    meanwhile(captions);
    checked();
    await work;
    return starts;
  };
  assert.equal(await run(captions => captions.stop()), 0);
  assert.equal(await run(() => {}), 1);
});

test('captionTranslation.armClick: the press that unticks a waiting language starts no download', async () => {
  const listeners = {}, prepared = [];
  const { armClick } = load(['armClick'], { captionControls: { render() {} }, document: { addEventListener: (type, run) => { listeners[type] = run; }, removeEventListener: type => { delete listeners[type]; } } });
  const item = { waiting: true }, captions = { armed: false, armClick, targets: () => ['nl'], item: () => item, prepare: code => { prepared.push(code); item.waiting = false; } };
  captions.armClick();
  const press = inside => listeners.pointerdown({ type: 'pointerdown', target: { closest: selector => (inside && selector.includes('.captions-target') ? {} : null) } });
  press(true);
  assert.deepEqual(prepared, []);
  press(false);
  await until(() => prepared.length);
  assert.deepEqual(prepared, ['nl']);
});

test('dragUserGuide: a drag the browser takes over leaves the guide where it was', () => {
  const run = last => {
    const listeners = {}, changes = [], line = { style: { left: '500px' }, classList: { toggle() {}, remove() {} } };
    const { dragUserGuide } = load(['dragUserGuide'], { CONFIG: { stage: { width: 1920, height: 1080 }, editor: { snapPx: 8, gridPx: 40 } }, window: { addEventListener: (type, run) => { listeners[type] = run; }, removeEventListener: type => { delete listeners[type]; } } });
    dragUserGuide.call({ scale: 1, stageElement: { getBoundingClientRect: () => ({ left: 0, top: 0 }) }, userGuides: () => [{ axis: 'x', at: 500 }], setUserGuides: guides => changes.push(guides) }, { button: 0, preventDefault() {}, stopPropagation() {}, currentTarget: line }, 0);
    listeners.pointermove({ clientX: -30 });
    listeners[last]();
    return { changes: plain(changes), left: line.style.left, listening: Object.keys(listeners).length };
  };
  assert.deepEqual(run('pointercancel'), { changes: [], left: '500px', listening: 0 });
  assert.deepEqual(run('pointerup').changes, [[]]);
});

test('stripTranslations: the canvas-only language mark goes with its sign, a language the author set stays', () => {
  const { stripTranslations } = load(['stripTranslations']);
  const page = parseDocument('<table><tr><td lang="nl" data-tr-marked="" data-tr-orig="Year" data-tr-nl="Jaar">Jaar</td><td lang="fr" data-tr-nl="x">Bonjour</td></tr></table>');
  stripTranslations(page.querySelector('tr'));
  const cells = page.querySelectorAll('td');
  assert.deepEqual([cells[0].hasAttribute('lang'), cells[0].hasAttribute('data-tr-marked'), cells[1].getAttribute('lang'), cells[1].hasAttribute('data-tr-nl')], [false, false, 'fr', false]);
});

test('proofDeck: stopped with nothing found yet, it never says that there are no mistakes', async () => {
  const run = async (stopAt, found) => {
    let calls = 0;
    const me = { apiFor: () => ({}), proofUnits: () => [{}], proofread: async () => { if (++calls === stopAt) me.proof.controller.abort(); return found; } };
    const { proofDeck } = load(['proofDeck'], { AbortController, editor: { modelScenes: () => [1, 2, 3], renderPanel() {} }, aiBaseLanguage: code => code, editorLanguages: { originalCode: () => 'en' }, ui: key => key, aiFailedText: String,
      aiProofUnit: () => ({ text: 'words', parts: [], nodes: [{ data: 'words' }] }), aiSplitCorrections: (lengths, list) => [list], aiProofInParts: (parts, list) => list, aiProofNarrow: item => item, aiProofSafe: () => true, aiProofSpelling: () => true });
    await proofDeck.call(me);
    return me.proof && [me.proof.running, me.proof.items.length];
  };
  assert.equal(await run(1, []), null);
  assert.deepEqual(await run(1, [{ part: 0 }]), [false, 1]);   // (what was found stays to fix)
  assert.deepEqual(await run(0, []), [false, 0]);
});
