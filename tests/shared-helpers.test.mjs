// Unit tests of the helpers several features share: the browser database (openIdb, idbRun), the microphone and recorder
// (makeRecorder, releaseMicrophone, stopRecorder) and the cue-sheet table (cueTableHtml).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** A tiny stand-in for indexedDB: stores are Maps, a request finishes on a later tick, its transaction completes after it. */
function fakeIndexedDb() {
  const databases = new Map();
  return {
    databases,
    open(name, version) {
      const request = {};
      setTimeout(() => {
        const fresh = !databases.has(name);
        if (fresh) databases.set(name, { version, stores: new Map(), objectStoreNames: { contains(store) { return databases.get(name).stores.has(store); } } });
        const database = databases.get(name);
        request.result = Object.assign(database, {
          createObjectStore(store, options) { database.stores.set(store, { options, data: new Map() }); },
          transaction(names, mode) {
            const transaction = { mode, objectStore(store) { return { put(value, key) { database.stores.get(store).data.set(key ?? value.id, value); return { result: key }; }, get(key) { return { result: database.stores.get(store).data.get(key) }; } }; } };
            if (!names.every(store => database.stores.has(store))) throw new Error('no such store');
            setTimeout(() => transaction.oncomplete());   // (after the work has made its request)
            return transaction;
          },
        });
        if (fresh) request.onupgradeneeded();
        request.onsuccess();
      });
      return request;
    },
  };
}

test('openIdb makes the stores once, under the deck id; idbRun resolves with the request result when the transaction completes', async () => {
  const indexedDB = fakeIndexedDb();
  const { openIdb, idbRun } = load(['openIdb', 'idbRun'], { indexedDB, DECK_ID: 'deck1' });
  const database = await openIdb('deck-images', 1, { images: undefined, other: { keyPath: 'id' } });
  assert.deepEqual(plain([...indexedDB.databases.keys()]), ['deck1-deck-images']);
  assert.deepEqual(plain([...database.stores.keys()]), ['images', 'other']);
  assert.equal(database.stores.get('other').options.keyPath, 'id');
  await openIdb('deck-images', 1, { images: undefined });   // (again: nothing is made twice)
  assert.equal(database.stores.size, 2);
  assert.equal(await idbRun(database, 'images', 'readwrite', store => store.put('picture', 'a.png')), 'a.png');
  assert.equal(await idbRun(database, ['images'], 'readonly', store => store.get('a.png')), 'picture');
});

test('openIdb and idbRun reject where the browser has no database or the store is missing', async () => {
  const noDatabase = load(['openIdb', 'idbRun'], { DECK_ID: 'deck1' });
  await assert.rejects(noDatabase.openIdb('x', 1, {}));
  const indexedDB = fakeIndexedDb();
  const { openIdb, idbRun } = load(['openIdb', 'idbRun'], { indexedDB, DECK_ID: 'deck1' });
  const database = await openIdb('x', 1, { a: undefined });
  await assert.rejects(idbRun(database, 'missing', 'readonly', store => store.get(1)));
});

test('makeRecorder takes the best format the browser has, and frees the microphone when it cannot make a recorder', () => {
  const made = [], freed = [];
  const stream = { getTracks: () => [{ stop: () => freed.push('track') }] };
  const { makeRecorder, releaseMicrophone } = load(['makeRecorder', 'releaseMicrophone'], {
    MediaRecorder: class { static isTypeSupported(type) { return type === 'audio/mp4'; } constructor(source, options) { made.push(options); } },
  });
  assert.ok(makeRecorder(stream));
  assert.deepEqual(plain(made[0]), { mimeType: 'audio/mp4' });
  const broken = load(['makeRecorder', 'releaseMicrophone'], { MediaRecorder: class { static isTypeSupported() { return false; } constructor() { throw new Error('no'); } } });
  assert.equal(broken.makeRecorder(stream), null);
  assert.deepEqual(freed, ['track']);
  releaseMicrophone(null);   // (nothing to free)
});

test('stopRecorder stops a recording recorder once and leaves a stopped one alone', () => {
  const { stopRecorder } = load(['stopRecorder']);
  let stops = 0;
  stopRecorder({ state: 'recording', stop() { stops++; } });
  stopRecorder({ state: 'inactive', stop() { stops++; } });
  stopRecorder({ state: 'recording', stop() { throw new Error('had stopped'); } });
  assert.equal(stops, 1);
});

test('cueTableHtml: one table for the printout and the show pack, the speaker as a line under the heading where it changes (round 251 S2), a picture cell on request', () => {
  const ui = (key, values) => key + (values ? JSON.stringify(values) : '');
  const { cueTableHtml } = load(['cueTableHtml'], {
    ui, escapeHtml: text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;'), slidesNotEnglish: () => false, shownLanguage: () => 'en',
    slideWordsHtml: text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;'),
    formatMinutesSeconds: seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'),
    productionCues: { sheetHtml: cues => cues.length ? '<ul class="cue-cues"></ul>' : '' },
  });
  const row = { number: '1', title: 'A & B', speaker: '', clicks: ['Shows text', 'Hides box'], cues: [], notes: '<p>Say hi</p>', seconds: 75, by: '1:15' };
  const plain = cueTableHtml([row, { ...row, number: '2', clicks: [], notes: '' }], false);
  assert.match(plain, /<td class="cue-title">A &amp; B<\/td>/);
  assert.match(plain, /<ol><li><b>1<\/b> Shows text<\/li><li><b>2<\/b> Hides box<\/li><\/ol>/);
  assert.match(plain, /cuesheet\.noClicks/);
  assert.match(plain, /print\.noNotes/);
  assert.match(plain, /<b>1:15<\/b><span>cuesheet\.by\{"time":"1:15"\}<\/span>/);
  assert.doesNotMatch(plain, /cue-speaker|cue-thumb-cell/);
  const full = cueTableHtml([{ ...row, speaker: 'Ana' }, { ...row, number: '2', speaker: 'Ana' }, { ...row, number: '3', speaker: 'Bo' }], true);
  assert.match(full, /<td class="cue-title">A &amp; B<small class="cue-speaker">Ana<\/small><\/td>/);
  assert.equal((full.match(/class="cue-speaker">Ana</g) || []).length, 1, 'once, where Ana starts');
  assert.match(full, /<small class="cue-speaker">Bo<\/small>/);
  assert.doesNotMatch(full, /<t[dh] class="cue-speaker"|cue-speaker-col/, 'no speaker column: the notes get the room');
  assert.match(full, /<td class="cue-thumb-cell"><\/td>/);
  assert.equal((full.match(/<col /g) || []).length, 6);
});

test('the Needs internet mark: words and tooltip per kind, the globe only when compact, nothing for another kind', () => {
  const texts = { 'net.always': 'Needs internet', 'net.alwaysTip': 'Online only.', 'net.first': 'Internet once', 'net.firstTip': 'Download once.' };
  const n = load(['escapeHtml', 'internetBadge'], { ui: key => texts[key], uiIcon: name => '<svg ' + name + '>' });
  const always = n.internetBadge('always');
  assert.match(always, /data-net="always" title="Online only\."/);
  assert.match(always, /<svg globe><span>Needs internet<\/span>/);
  assert.match(n.internetBadge('first', true), /is-compact.*<span class="sr-only">Internet once<\/span>/);
  assert.equal(n.internetBadge(''), '');
  assert.equal(n.internetBadge(undefined), '');
});
