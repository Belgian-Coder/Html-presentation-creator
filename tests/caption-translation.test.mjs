// Translated live captions (src/js/16-caption-translation.js): a translator made with a followed download stays usable after it is ready.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** captionTranslation with a fake browser Translator that ends a translator when the signal given to create() is aborted (as Chrome does). */
function setUp() {
  const made = [], asked = [];
  const Translator = {
    availability: async () => 'downloadable',
    create(options) {
      const translator = { ended: false, translate: async text => { if (translator.ended) throw new DOMException('signal is aborted without reason', 'AbortError'); asked.push(text); return text.toUpperCase(); }, destroy() { translator.ended = true; } };
      if (options.signal) options.signal.addEventListener('abort', () => { translator.ended = true; });
      made.push(options.targetLanguage);
      return Promise.resolve(translator);
    },
  };
  const liveCaptions = { on: true, shown: 'hello there', heardAt: 0, language: () => 'en-US', saved: () => ({ targets: ['nl', 'fr'] }), resend() {} };
  const h = load(['downloadStep', 'downloadFailure', 'downloadNeedsRetry', 'downloadNoteKey', 'downloadWatch', 'captionPairLines', 'captionTranslation'], {
    CONFIG: { captions: { stallMs: 45000, translateTimeoutMs: 6000, translateInterimMs: 0, maxTargets: 2, hideAfterMs: 4000 } },
    runSafely: (what, run) => { try { return run(); } catch (error) { return undefined; } },
    modelApiOf: () => Translator, captionBase: code => code.slice(0, 2), liveCaptions,
    deckLanguages: { originalCode: 'en', list: () => [] }, captionTargetChoices: () => ['nl', 'fr'], captionTargets: (source, saved) => saved,
    LANGUAGE_NAMES: {}, showToast() {}, ui: key => key, languageInText: name => name, interfaceLanguage: () => 'en', captionControls: { render() {} },
    window: {}, location: { protocol: 'file:' }, navigator: {}, performance: { now: () => 1000 }, setTimeout, clearTimeout, setInterval, clearInterval, DOMException, AbortController, Promise, Date,
  });
  return { h, made, asked };
}

test('a translator made after a followed download is never ended by its own download watch', async () => {
  const { h, made } = setUp();
  const item = h.captionTranslation.item('nl');
  item.state = 'downloadable';
  await h.captionTranslation.prepare('nl');
  assert.deepEqual(made, ['nl']);
  assert.equal(item.translator.ended, false, 'the signal given to create() was aborted: the translator is gone');
  assert.equal(await item.translator.translate('hi'), 'HI');
  assert.equal(h.downloadWatch.state('tr-nl'), null, 'no download note is left');
});

test('a translator that becomes ready translates the line on show at once', async () => {
  const { h, asked } = setUp();
  h.captionTranslation.item('nl').state = 'downloadable';
  await h.captionTranslation.prepare('nl');
  await new Promise(done => setTimeout(done, 20));
  assert.deepEqual(asked, ['hello there']);
  assert.deepEqual(JSON.parse(JSON.stringify(h.captionTranslation.pair.lines)), [{ lang: 'nl', text: 'HELLO THERE' }]);
});
