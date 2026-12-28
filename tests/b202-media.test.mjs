
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

for (const fails of [false, true]) test('41: batch shrink releases the canvas ' + (fails ? 'when drawing fails' : 'after encoding'), async () => {
  let closed = false;
  const canvas = {
    getContext: () => ({ drawImage() { if (fails) throw new Error('draw failed'); } }),
    toBlob(callback) { callback(new Blob(['picture'], { type: 'image/webp' })); },
  };
  const { encode } = load([['encode', '17-editor-shrink.js']], {
    fetch: async () => ({ blob: () => new Blob(['original']) }),
    pictureOptimiser: { colourProfileOf: () => '' },
    createImageBitmap: async () => ({ width: 2000, height: 1000, close() { closed = true; } }),
    document: { createElement: () => canvas },
    blobToDataUrl: async () => 'encoded',
  });
  const result = encode.call({ mimeOf: () => 'image/png', isAnimated: () => false }, 'source', { format: 'webp', width: 1000, quality: 80 });
  if (fails) await assert.rejects(result, /draw failed/);
  else assert.equal((await result).after, 'encoded');
  assert.deepEqual([canvas.width, canvas.height], [0, 0]);
  assert.equal(closed, true);
});

test('42: a rejected translator from the old spoken language leaves the new download alone', async () => {
  let source = 'en', rejectEnglish, resolveDutch;
  const watches = [];
  const { captionTranslation } = load(['captionTranslation'], {
    downloadWatch: { begin(id) {
      const watch = { id, failed: false, current: () => true, fail() { this.failed = true; }, done() {} };
      watches.push(watch);
      return watch;
    } },
    captionControls: { render() {} }, liveCaptions: { on: false, resend() {} }, showToast() {}, ui: key => key,
  });
  Object.assign(captionTranslation, {
    source: () => source, nameOf: code => code,
    api: () => ({ create({ sourceLanguage }) { return new Promise((resolve, reject) => {
      if (sourceLanguage === 'en') rejectEnglish = reject;
      else resolveDutch = resolve;
    }); } }),
  });
  captionTranslation.item('fr').state = 'available';
  const english = captionTranslation.prepare('fr');
  source = 'nl';
  captionTranslation.items = {};
  captionTranslation.item('fr').state = 'downloadable';
  const dutch = captionTranslation.prepare('fr');
  rejectEnglish(new Error('old translator failed'));
  await english;
  assert.equal(watches.length, 1);
  assert.equal(watches[0].failed, false);
  assert.equal(captionTranslation.item('fr').state, 'downloading');
  resolveDutch({});
  await dutch;
  assert.equal(captionTranslation.item('fr').state, 'available');
});

test('43: ending the default track during a standalone microphone test restarts it', async () => {
  let debounce, ended, restarts = 0;
  const { microphone } = load(['microphone'], {
    liveCaptions: { on: false, track: null, useMicrophone() {} },
    clearTimeout() {}, setTimeout: fn => { debounce = fn; },
  });
  const track = { readyState: 'live', addEventListener(type, fn) { if (type === 'ended') ended = fn; } };
  const stream = { getAudioTracks: () => [track] }, box = {};
  Object.assign(microphone, {
    using: 'default', test: { stream, box }, list: async () => {}, pick: () => ({ state: 'default' }),
    noteChange() {}, stopTest() { this.test = null; },
    toggleTest(picker) { assert.equal(picker, box); restarts++; },
  });
  microphone.watchTrack(stream);
  track.readyState = 'ended';
  ended();
  await debounce();
  assert.equal(restarts, 1);
});

test('45: refreshing a linked chart fills a missing value cell and moves the callout with its label', () => {
  const { DATA_KINDS } = load([
    'DATA_KINDS', 'chartHeaderRow', 'dataLabelSources', 'dataLabelWriter', 'dataRowMarks', 'fxWriteItems',
  ], { Node: { TEXT_NODE: 3 }, chartText: node => node.textContent, fxSetText(node, text) { if (node) node.textContent = text; } });
  const doc = parseDocument('<figure class="chart"><table><tr><th>One</th></tr>' +
    '<tr class="is-highlight"><th>Two</th><td data-note="Callout" data-tr-fr="Note">2</td></tr></table></figure>');
  const chart = doc.querySelector('.chart');
  for (const row of chart.querySelectorAll('tr')) {
    row.classList = {
      contains: name => row.getAttribute('class') === name,
      toggle: (name, on) => row.setAttribute('class', on ? name : ''),
    };
  }
  DATA_KINDS.find(kind => kind.id === 'chart').write(chart, { rows: [
    { label: 'Two', cells: ['3'] }, { label: 'One', cells: ['4'] },
  ] });
  const [first, second] = chart.querySelectorAll('tr');
  assert.equal(first.querySelector('td').textContent, '3');
  assert.equal(first.querySelector('td').getAttribute('data-note'), 'Callout');
  assert.equal(first.querySelector('td').getAttribute('data-tr-fr'), 'Note');
  assert.equal(first.classList.contains('is-highlight'), true);
  assert.equal(second.querySelector('td').textContent, '4');
  assert.equal(second.querySelector('td').hasAttribute('data-note'), false);
});

test('58: Check my slides reports tracks whose caption file is missing or has no cues', () => {
  let assets = {}, readable = true;
  const doc = parseDocument('<div id="deck"><section class="scene" data-name="clip" data-title="Clip">' +
    '<video class="slide-video" data-asset="clip.mp4"><track data-asset="clip.vtt"></video></section></div>');
  const scene = doc.querySelector('section'), track = doc.querySelector('track');
  const query = scene.querySelectorAll.bind(scene);
  scene.querySelectorAll = selector => selector === '[data-editor-note]:not([data-editor-note-done])' ? [] : query(selector);
  scene.querySelector('video').closest = () => null;
  const { deckFindings } = load(['deckFindings', 'mediaCaptions', 'assetUrl'], {
    editor: { model: doc, modelScenes: () => [scene], modelAssets: () => assets, presentedScenes: () => [], fitSlides: () => [] },
    dataBlocks: { readable: () => readable }, fitMinimum: () => ({}), editorRoutes: { problems: () => [] },
    wordCount: () => 0, editorLanguages: { findings: () => [] }, ui: key => key,
  });
  const checks = { measureScenes: () => new Map(), starterTips: () => [], advanceNeededOf: () => 0,
    negativePartsOf: () => [], isSampleElement: () => false, sampleInTranslation: () => '', emptyTextsOf: () => [] };
  const kinds = () => plain(deckFindings.call(checks).map(row => row[4]));
  assert.deepEqual(kinds(), ['captions']);
  const url = text => 'data:text/vtt,' + encodeURIComponent(text);
  assets['clip.vtt'] = url('WEBVTT\n\n');
  assert.deepEqual(kinds(), ['captions']);
  const valid = url('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHello\n');
  assets['clip.vtt'] = valid;
  assert.deepEqual(kinds(), []);
  delete assets['clip.vtt'];
  track.setAttribute('src', valid);
  assert.deepEqual(kinds(), []);
  track.removeAttribute('src');
  readable = false;
  assert.deepEqual(kinds(), []);
});
