// Round 336: pictures, copies and settings do what they say (round 20 review fixes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo, until, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const base = load(['parseJsonOr']);

test('copies: layer names leave a copy without the editor, the talk length leaves a copy without notes', () => {
  const { applyCopyPolicy, copyDestinations } = load([...DATA_BLOCK_PIECES, 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy'], { parseJsonOr: base.parseJsonOr });
  const copy = options => {
    const doc = parseDocument('<div id="deck" data-talk-minutes="20"><div id="stage"><section class="scene"><p data-editor-name="Old price">a</p></section></div></div>');
    applyCopyPolicy(doc, copyDestinations(options));
    return [doc.getElementById('stage').querySelectorAll('[data-editor-name]').length, doc.getElementById('deck').getAttribute('data-talk-minutes')];
  };
  assert.deepEqual(plain(copy({})), [1, '20']);
  assert.equal(copy({ withoutEditor: true })[0], 0);
  assert.equal(copy({ withoutNotes: true })[1], null);
});

test('icon search: a word that every object has, such as "constructor", finds nothing instead of failing', () => {
  const { iconTries } = load(['ICON_SYNONYMS', 'iconTries']);
  assert.deepEqual(plain(iconTries(['constructor'], () => true)), []);
});

test('downloads: the address of a saved file stays for a minute', () => {
  let wait = 0;
  const link = { click() {}, remove() {} };
  const { downloadFile } = load(['downloadFile'], {
    Blob: class { size = 1; }, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, CustomEvent: class {},
    document: { createElement: () => link, body: { appendChild() {} }, dispatchEvent() {} }, setTimeout: (run, ms) => { wait = ms; },
  });
  downloadFile('a.html', 'x', 'text/html');
  assert.ok(wait >= 60000, String(wait));
});

test('interface texts: a value that is no text counts as missing', () => {
  const { template } = load(['template'], { console: { warn() {} } });
  const table = { overrides: () => ({}), file: () => ({ 'sr.slide': null }), warnedKeys: new Set() };
  assert.equal(template.call(table, 'sr.slide'), 'sr.slide');
});

test('numbers: a copy saved in one other language reads its chart numbers as written', () => {
  const stage = { getAttribute: name => ({ 'data-written-lang': 'en' })[name] || null };
  const { writtenLanguage } = load(['writtenLanguage'], { document: { getElementById: () => stage }, numberLanguage: () => 'nl' });
  assert.equal(writtenLanguage(), 'en');
});

test('a cropped picture without a size or one the canvas may not read stays whole', () => {
  let picture, drawn = 0;
  const show = (w, draw) => {
    const image = { getAttribute: () => 'a.svg', setAttribute() {}, currentSrc: '' };
    const { showViewBox } = load(['showViewBox'], {
      VIEW_BOX_WORKS: false, viewBoxCuts: new Map(), viewBoxCutCache: new Map(), viewBoxPending: new Set(), viewBoxSides: () => [10, 0, 0, 0], wholePictureOf: () => ({ whole: 'a.svg' }),
      Image: class { constructor() { picture = this; } },
      document: { createElement: () => ({ getContext: () => ({ drawImage: draw }), toBlob() {} }) },
    });
    showViewBox(image);
    Object.assign(picture, { naturalWidth: w, naturalHeight: w });
    picture.onload();
  };
  show(0, () => drawn++);
  assert.equal(drawn, 0);
  assert.doesNotThrow(() => show(10, () => { throw new Error('SecurityError'); }));
});

test('picture from the web: an unreadable download tries the next rendition', async () => {
  let reads = 0;
  const { download } = load([['download', '19b-web-pictures.js']], {
    fetchOnline: async () => ({ ok: true, data: { type: 'image/png', size: 1 } }),
    blobToDataUrl: async () => { if (!reads++) throw new Error('read'); return 'data:image/png;base64,AA'; },
    pictureOptimiser: { shrink: async () => ({ changed: false }) },
  });
  const got = await download.call({ WIDTH: 1600 }, { downloads: ['a', 'b'], width: 4, height: 3 });
  assert.equal(got.dataUrl, 'data:image/png;base64,AA');
});

test('picture from the web: another source never gets words that were not sent by the Search button', () => {
  const source = readRepo('src/js/19b-web-pictures.js');
  assert.match(source, /if \(searched && input\.value\.trim\(\) === searched\) run\(\);/);
  assert.match(source, /searched = input\.value\.trim\(\);\n?\r?\s+this\.search\(searched,/);
});

/** imageSwaps.replace with stubbed page parts; returns what was kept and said. */
function replacing(decodes, earlierRecord) {
  const said = [], swapped = new Map(earlierRecord ? [['k', earlierRecord]] : []);
  const { replace } = load(['replace', 'fingerprintOf', 'djb2'], {
    showToast: text => said.push(text), ui: key => key, sendToPeer() {}, afterImagesChanged() {},
    Image: class { decode() { return decodes ? Promise.resolve() : Promise.reject(new Error('bad')); } },
    FileReader: class { readAsDataURL() { this.result = 'data:image/png;base64,NEW'; this.onload(); } },
  });
  replace.call({ swapped, useStore: async () => true }, { key: 'k', original: 'img/a.png|3', element: { setAttribute() {} } }, { type: 'image/png', name: 'n.png' });
  return { said, swapped };
}

test('presenter view: a picture the browser cannot show does not replace the old one', async () => {
  const { said, swapped } = replacing(false);
  await until(() => said.length);
  assert.deepEqual(said, ['toast.notAnImage']);
  assert.equal(swapped.size, 0);
});

test('replacing a picture twice: the second one also reaches a model that holds the first, and drops the old credit', async () => {
  const { said, swapped } = replacing(true, { original: 'x', dataUrl: 'data:image/png;base64,FIRST' });
  await until(() => said.length);
  const attributes = { 'data-asset': 'img/first.png', 'data-credit': 'Maker' };
  const element = { getAttribute: name => (name in attributes ? attributes[name] : null), setAttribute: (name, value) => { attributes[name] = value; },
    removeAttribute: name => { delete attributes[name]; }, closest: () => null };
  const { imageSwaps } = load(['imageSwaps', 'fingerprintOf', 'djb2', 'dropPictureCredit'], {
    collectImageItems: () => [{ key: 'k', original: 'img/first.png|27', element }], addAsset: () => 'img/second.png',
  });
  imageSwaps.swapped = swapped;
  imageSwaps.putInto({}, { 'img/first.png': 'data:image/png;base64,FIRST' });
  assert.equal(attributes['data-asset'], 'img/second.png');
  assert.equal(attributes['data-credit'], undefined);
});

for (const reopen of [false, true]) test('Save takes a replacement made after Reset, reopened ' + reopen, async () => {
  const page = parseDocument('<div><img id="live"><img id="model" data-asset="original"></div>');
  const model = page.getElementById('model'), assets = {}, sent = [];
  const live = () => ({ key: 'k', element: page.getElementById('live'), original: 'original', restoreSrc: 'original' });
  let item = live();
  const { imageSwaps } = load(['imageSwaps', 'fingerprintOf', 'djb2', 'dropPictureCredit'], {
    collectImageItems: () => [{ key: item.key, element: model, original: model.getAttribute('data-asset') }],
    addAsset: (files, url) => { files[url] = url; return url; },
    Image: class { async decode() {} },
    FileReader: class { readAsDataURL(file) { this.result = file.url; this.onload(); } },
    showToast() {}, ui: key => key, hasEditor: () => false, afterImagesChanged() {},
    sendToPeer: (kind, message) => { sent.push(message); },
  });
  imageSwaps.items = [item];
  const records = new Map();
  const store = { get: key => records.get(key), put: (record, key) => records.set(key, record), delete: key => records.delete(key) };
  imageSwaps.useStore = async (mode, action) => reopen ? action(store) : false;
  const swap = url => imageSwaps.replace(item, { type: 'image/png', name: 'picture.png', url });
  const first = 'data:image/png;base64,Zmlyc3Q=', second = 'data:image/png;base64,c2Vjb25k';
  swap(first);
  await until(() => sent.length === 1);
  imageSwaps.putInto({}, assets);
  assert.equal(model.getAttribute('data-asset'), first);
  await imageSwaps.reset(item);
  if (reopen) {
    imageSwaps.swapped.clear();
    item = live();
    imageSwaps.items = [item];
    await imageSwaps.loadSaved();
    assert.equal(imageSwaps.swapped.has(item.key), false);
  }
  swap(second);
  await until(() => sent.length === 3);
  imageSwaps.swapped.clear();
  if (reopen) await imageSwaps.loadSaved();
  else imageSwaps.onPeerMessage(sent[2]);
  imageSwaps.putInto({}, assets);
  assert.equal(model.getAttribute('data-asset'), second);
});

test('damaged ASSETS: a new caption file stays findable by data-asset and has its text in src', () => {
  const attributes = { 'data-asset': 'text/a.vtt' };
  const track = { localName: 'track', getAttribute: name => attributes[name] || null, setAttribute: (name, value) => { attributes[name] = value; }, removeAttribute: name => { delete attributes[name]; } };
  const { keepNewFilesOf } = load(['keepNewFilesOf'], { salvageJsonLines: () => ({}), assetRefsOf: () => [{ name: 'text/a.vtt', attribute: 'data-asset', element: track, where: 'stage' }] });
  keepNewFilesOf({}, { 'text/a.vtt': 'data:text/vtt,WEBVTT' }, '');
  assert.deepEqual(attributes, { 'data-asset': 'text/a.vtt', src: 'data:text/vtt,WEBVTT' });
});

test('start-up: damaged interface texts do not stop the main script', () => {
  const unpack = readRepo('src/shell/unpack.js');
  assert.match(unpack, /unpack\(element\)\.catch\(/);
  assert.match(unpack, /if \(done\[1\]\[i\] !== null\) unpacked\.set/);
});

test('a swap that does not fit the editor\'s picture is not reported as written, so Save keeps it', () => {
  const page = parseDocument('<div><img id="model" data-asset="first"></div>'), model = page.getElementById('model'), assets = { first: 'data:first' };
  const { imageSwaps } = load(['imageSwaps', 'fingerprintOf', 'djb2', 'dropPictureCredit'], {
    collectImageItems: () => [{ key: 'k', element: model, original: 'another' }], addAsset: (files, url) => { files[url] = url; return url; },
  });
  imageSwaps.swapped.set('k', { original: 'not this one', earlier: [], dataUrl: 'data:second', fileName: 'b.png' });
  assert.deepEqual(Array.from(imageSwaps.putInto({}, assets)), []);
  assert.equal(model.getAttribute('data-asset'), 'first');
});
