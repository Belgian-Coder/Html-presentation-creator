// Unit tests of the on-device model helpers (16-model-helpers.js): language codes, the browser's answers read as a state, that state
// in plain words with its button, and the APIs found under the names of Chrome and Edge 127 to 158 (stubs of each variant).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const m = load(['modelLanguageTag', 'modelLanguageTries', 'modelAnswerState', 'modelAnswerText', 'modelSaysGroups', 'modelSizeText', 'modelStateView', 'modelButtonKey', 'modelApiOf', 'speechModelApi', 'modelIsGemini', 'modelSharedDownload', 'modelQueueAdd', 'modelQueueNext', 'modelGroupState', 'modelSubjectName']);
const error = (name, message) => Object.assign(new Error(message), { name });

test('modelLanguageTag: the usual form of a code, region in capitals, script in title case', () => {
  assert.equal(m.modelLanguageTag('nl_be'), 'nl-BE');
  assert.equal(m.modelLanguageTag('NL-be'), 'nl-BE');
  assert.equal(m.modelLanguageTag(' fr '), 'fr');
  assert.equal(m.modelLanguageTag('zh-hant-tw'), 'zh-Hant-TW');
  assert.equal(m.modelLanguageTag('es-419'), 'es-419');
  assert.equal(m.modelLanguageTag(''), '');
  assert.equal(m.modelLanguageTag('123'), '');
});

test('modelLanguageTries: the base code first, then the region', () => {
  assert.deepEqual(plain(m.modelLanguageTries('nl-BE')), ['nl', 'nl-BE']);
  assert.deepEqual(plain(m.modelLanguageTries('nl_be')), ['nl', 'nl-BE']);
  assert.deepEqual(plain(m.modelLanguageTries('fr')), ['fr']);
  assert.deepEqual(plain(m.modelLanguageTries('')), []);
});

test('modelAnswerState: new words, the old ones, booleans, no answer and throws', () => {
  for (const word of ['available', 'downloadable', 'downloading', 'unavailable']) assert.equal(m.modelAnswerState(word), word);
  assert.equal(m.modelAnswerState('readily'), 'available', 'Chrome 127 to 137');
  assert.equal(m.modelAnswerState('after-download'), 'downloadable');
  assert.equal(m.modelAnswerState('no'), 'unavailable');
  assert.equal(m.modelAnswerState(' Available '), 'available');
  assert.equal(m.modelAnswerState(true), 'available', 'an old availableOnDevice');
  assert.equal(m.modelAnswerState(false), 'unknown', 'false may still download');
  assert.equal(m.modelAnswerState(undefined), 'unknown', 'no availability(): a try is offered');
  assert.equal(m.modelAnswerState('maybe'), 'unknown');
  assert.equal(m.modelAnswerState(error('RangeError', 'Invalid language tag: nl_BE')), 'unknown');
  assert.equal(m.modelAnswerState(error('SecurityError', 'file')), 'unknown', 'not a file page');
  assert.equal(m.modelAnswerState(error('SecurityError', 'file'), true), 'blocked');
  assert.equal(m.modelAnswerState(error('NotAllowedError', 'file'), true), 'blocked');
});

test('modelAnswerText and modelSaysGroups: the browser\'s own words, grouped by answer', () => {
  assert.equal(m.modelAnswerText('unavailable'), 'unavailable');
  assert.equal(m.modelAnswerText(undefined), '');
  assert.equal(m.modelAnswerText(error('RangeError', 'Invalid language tag: nl_BE')), 'RangeError: Invalid language tag: nl_BE');
  assert.equal(m.modelAnswerText({ available: 'no' }), '{"available":"no"}');
  assert.deepEqual(plain(m.modelSaysGroups([{ subject: 'nl-BE', raw: 'unavailable' }, { subject: 'fr-FR', raw: 'downloadable' }, { subject: 'nl-NL', raw: 'unavailable' }, { subject: 'x', raw: undefined }])),
    [{ answer: 'unavailable', subjects: ['nl-BE', 'nl-NL'] }, { answer: 'downloadable', subjects: ['fr-FR'] }, { answer: '', subjects: ['x'] }]);
  assert.deepEqual(plain(m.modelSaysGroups([])), []);
});

test('modelSizeText: MB and GB, nothing when unknown', () => {
  assert.equal(m.modelSizeText(850e6), '850 MB');
  assert.equal(m.modelSizeText(2.2e9), '2.2 GB');
  assert.equal(m.modelSizeText(1), '');
  assert.equal(m.modelSizeText(undefined), '');
});

test('modelStateView: every state in plain words, a button whenever a download is possible', () => {
  const view = item => plain(m.modelStateView(item));
  assert.deepEqual(view({ state: 'available' }), { key: 'models.ready', button: '', tone: 'ready' });
  assert.deepEqual(view({ state: 'downloadable' }), { key: 'models.download', button: 'download', tone: 'download' });
  assert.equal(view({ state: 'downloadable', size: 2e9 }).key, 'models.downloadSize');
  assert.deepEqual(view({ state: 'downloading' }), { key: 'models.downloadingBrowser', button: 'download', tone: 'busy' }, 'the browser downloads, perhaps stuck: Download stays');
  assert.deepEqual(view({ state: 'downloadable', following: true, share: 0.4 }), { key: 'models.downloadingShare', button: '', tone: 'busy' });
  assert.deepEqual(view({ state: 'downloadable', following: true }), { key: 'models.downloading', button: '', tone: 'busy' }, 'no share told (speech)');
  assert.deepEqual(view({ state: 'unavailable' }), { key: 'models.unavailable', button: '', tone: 'no' });
  assert.deepEqual(view({ state: 'missing' }), { key: 'models.missing', button: '', tone: 'no' });
  assert.deepEqual(view({ state: 'blocked' }), { key: 'models.blocked', button: '', tone: 'no' });
  assert.deepEqual(view({ state: 'unknown' }), { key: 'models.unknown', button: 'try', tone: 'unknown' });
  assert.deepEqual(view({}), { key: 'models.unknown', button: 'try', tone: 'unknown' });
  assert.deepEqual(view({ state: 'downloadable', failed: true }), { key: 'models.failed', button: 'retry', tone: 'no' });
  assert.equal(view({ state: 'available', failed: true }).key, 'models.ready', 'there after all');
  assert.equal(m.modelButtonKey('download'), 'download.now');
  assert.equal(m.modelButtonKey('try'), 'models.tryDownload');
  assert.equal(m.modelButtonKey('retry'), 'download.retry');
  assert.equal(m.modelButtonKey(''), '');
});

/** A stub API: availability answers `answer` (a function of the options, a value, or a throw), create records its call. */
function stubApi(answer, calls) {
  return {
    availability: options => { if (answer instanceof Error) throw answer; return Promise.resolve(typeof answer === 'function' ? answer(options) : answer); },
    create: options => { calls.push(options); return Promise.resolve({ destroy() {} }); },
  };
}

test('modelApiOf: Chrome and Edge 138+ globals (LanguageModel, Translator, …)', async () => {
  const calls = [];
  const scope = { LanguageModel: stubApi('downloadable', calls), Translator: stubApi(o => (o.sourceLanguage === 'nl' && o.targetLanguage === 'fr' ? 'downloadable' : 'unavailable'), calls), Summarizer: { create() {} } };
  const prompt = m.modelApiOf(scope, 'prompt');
  assert.equal(prompt.name, 'LanguageModel');
  assert.equal(prompt.legacy, false);
  assert.equal(await prompt.availability({}), 'downloadable');
  const translator = m.modelApiOf(scope, 'translator');
  assert.equal(await translator.availability({ sourceLanguage: 'nl', targetLanguage: 'fr' }), 'downloadable');
  assert.equal(await translator.availability({ sourceLanguage: 'nl', targetLanguage: 'de' }), 'unavailable');
  assert.equal(await m.modelApiOf(scope, 'summarizer').availability({}), undefined, 'no availability(): no answer, so unknown');
  assert.equal(m.modelApiOf(scope, 'writer'), null);
  translator.create({ sourceLanguage: 'nl', targetLanguage: 'fr' });
  assert.equal(calls.length, 1, 'create() is called at once, inside the click (no await before it)');
});

test('modelApiOf: a throw of availability() comes back as a rejected promise, never a throw', async () => {
  const api = m.modelApiOf({ Translator: stubApi(error('RangeError', 'Invalid language tag: nl_BE'), []) }, 'translator');
  const raw = await api.availability({ sourceLanguage: 'nl_BE', targetLanguage: 'fr' }).catch(e => e);
  assert.equal(raw.name, 'RangeError');
  assert.equal(m.modelAnswerState(raw), 'unknown');
});

test('modelApiOf: Chrome 131 to 137 window.ai.* with capabilities() and the old words', async () => {
  const calls = [];
  const scope = { ai: {
    languageModel: { capabilities: async () => ({ available: 'after-download' }), create: options => { calls.push(options); return Promise.resolve({}); } },
    summarizer: { capabilities: async () => ({ available: 'readily', languageAvailable: code => (code === 'en' ? 'readily' : 'no') }), create() {} },
    translator: { capabilities: async () => ({ languagePairAvailable: (s, t) => (s === 'nl' && t === 'fr' ? 'after-download' : 'no') }), create() {} },
    languageDetector: { capabilities: async () => ({ available: 'readily' }), create() {} },
    writer: { availability: async () => 'downloadable', create() {} },   // (Chrome 137: the old place, the new method)
  } };
  const prompt = m.modelApiOf(scope, 'prompt');
  assert.equal(prompt.name, 'ai.languageModel');
  assert.equal(prompt.legacy, true);
  assert.equal(m.modelAnswerState(await prompt.availability({})), 'downloadable');
  const summarizer = m.modelApiOf(scope, 'summarizer');
  assert.equal(m.modelAnswerState(await summarizer.availability({ expectedInputLanguages: ['nl'] })), 'unavailable');
  assert.equal(m.modelAnswerState(await summarizer.availability({ expectedInputLanguages: ['en'] })), 'available');
  const translator = m.modelApiOf(scope, 'translator');
  assert.equal(m.modelAnswerState(await translator.availability({ sourceLanguage: 'nl', targetLanguage: 'fr' })), 'downloadable');
  assert.equal(m.modelAnswerState(await translator.availability({ sourceLanguage: 'fr', targetLanguage: 'nl' })), 'unavailable');
  assert.equal(m.modelAnswerState(await m.modelApiOf(scope, 'detector').availability({})), 'available');
  assert.equal(await m.modelApiOf(scope, 'writer').availability({}), 'downloadable');
  prompt.create({ x: 1 });
  assert.equal(calls.length, 1);
});

test('modelApiOf: Chrome 129 and 130 translation.* and Chrome 127 ai.createTextSession', async () => {
  const made = [];
  const scope = {
    translation: { canTranslate: async () => 'after-download', createTranslator: options => { made.push(options); return Promise.resolve({}); }, canDetect: async () => 'readily', createDetector: () => Promise.resolve({}) },
    ai: { canCreateTextSession: async () => 'readily', createTextSession: () => Promise.resolve({}) },
  };
  const translator = m.modelApiOf(scope, 'translator');
  assert.equal(translator.name, 'translation.createTranslator');
  assert.equal(m.modelAnswerState(await translator.availability({ sourceLanguage: 'nl', targetLanguage: 'fr' })), 'downloadable');
  translator.create({ sourceLanguage: 'nl', targetLanguage: 'fr' });
  assert.equal(made.length, 1);
  assert.equal(m.modelApiOf(scope, 'detector').name, 'translation.createDetector');
  assert.equal(m.modelAnswerState(await m.modelApiOf(scope, 'detector').availability()), 'available');
  const prompt = m.modelApiOf(scope, 'prompt');
  assert.equal(prompt.name, 'ai.createTextSession');
  assert.equal(m.modelAnswerState(await prompt.availability()), 'available');
  assert.equal(m.modelApiOf({}, 'prompt'), null);
  assert.equal(m.modelApiOf(null, 'translator'), null);
  assert.equal(m.modelApiOf({ ai: 'no object' }, 'prompt'), null);
});

test('speechModelApi: available()/install() with processLocally (139+), the older availableOnDevice(), or none', async () => {
  const asked = [];
  class Modern { static available(options) { asked.push(options); return Promise.resolve(options.langs[0].startsWith('nl') ? 'unavailable' : 'downloadable'); } static install(options) { asked.push(options); return Promise.resolve(true); } }
  Modern.prototype.processLocally = false;
  const modern = m.speechModelApi(Modern);
  assert.equal(modern.name, 'SpeechRecognition.available');
  assert.equal(await modern.available('nl-BE'), 'unavailable');
  assert.equal(await modern.available('fr-FR'), 'downloadable');
  assert.deepEqual(plain(asked[0]), { langs: ['nl-BE'], processLocally: true });
  modern.install('fr-FR');
  assert.equal(asked.length, 3, 'install() at once, inside the click');
  const recognition = new Modern();
  modern.setLocal(recognition, true);
  assert.equal(recognition.processLocally, true);

  class Old { static availableOnDevice(lang) { return Promise.resolve(lang === 'en-US'); } static installOnDevice() { return Promise.resolve(true); } }
  Old.prototype.mode = 'cloud-only';
  const old = m.speechModelApi(Old);
  assert.equal(old.name, 'SpeechRecognition.availableOnDevice');
  assert.equal(m.modelAnswerState(await old.available('en-US')), 'available');
  assert.equal(m.modelAnswerState(await old.available('nl-BE')), 'unknown', 'false: not there yet, a try may still work');
  const oldRecognition = new Old();
  old.setLocal(oldRecognition, true);
  assert.equal(oldRecognition.mode, 'ondevice-only');

  class Throws { static available() { throw error('NotAllowedError', 'file page'); } }
  const raw = await m.speechModelApi(Throws).available('nl-BE').catch(e => e);
  assert.equal(m.modelAnswerState(raw, true), 'blocked');
  assert.equal(await m.speechModelApi(Throws).install('nl-BE').catch(e => e.message), 'SpeechRecognition.install is missing');

  class Server {}
  assert.equal(m.speechModelApi(Server), null, 'Edge and Firefox: server only');
  assert.equal(m.speechModelApi(undefined), null);
});

test('modelStateView: waiting for the other download, and no model for a language', () => {
  const view = item => plain(m.modelStateView(item));
  assert.deepEqual(view({ state: 'downloadable', waiting: true }), { key: 'models.waiting', button: '', tone: 'busy' });
  assert.equal(view({ state: 'downloadable', waiting: true, share: 0.2 }).key, 'models.downloadingShare', 'a running download wins');
  assert.equal(view({ state: 'unavailable', language: true }).key, 'models.unavailableLanguage');
  assert.equal(view({ state: 'unavailable', language: true, speech: true }).key, 'models.unavailableSpeech');
  assert.equal(view({ state: 'unavailable' }).key, 'models.unavailable');
});

test('modelSharedDownload: Gemini Nano rows show the progress of a sibling in the same language', () => {
  const rows = [{ id: 'prompt en', api: 'prompt', subject: 'en' }, { id: 'summarizer en', api: 'summarizer', subject: 'en' }, { id: 'summarizer nl', api: 'summarizer', subject: 'nl' }, { id: 'translator en', api: 'translator', subject: 'en' }];
  const progress = map => id => map[id];
  assert.equal(m.modelSharedDownload(rows, rows[1], progress({ 'prompt en': 0.2 })), 0.2);
  assert.equal(m.modelSharedDownload(rows, rows[1], progress({ 'prompt en': null })), null, 'downloading, no share yet');
  assert.equal(m.modelSharedDownload(rows, rows[1], progress({})), undefined);
  assert.equal(m.modelSharedDownload(rows, rows[2], progress({ 'prompt en': 0.2 })), undefined, 'another language');
  assert.equal(m.modelSharedDownload(rows, rows[3], progress({ 'prompt en': 0.2 })), undefined, 'not a Gemini row');
  assert.equal(m.modelIsGemini('writer'), true);
  assert.equal(m.modelIsGemini('speech'), false);
});

test('modelQueueAdd and modelQueueNext: one download at a time, the rest wait in order', () => {
  assert.deepEqual(plain(m.modelQueueAdd([], 'a', false)), { start: true, queue: [] });
  assert.deepEqual(plain(m.modelQueueAdd([], 'a', true)), { start: false, queue: ['a'] });
  assert.deepEqual(plain(m.modelQueueAdd(['a'], 'b', true)), { start: false, queue: ['a', 'b'] });
  assert.deepEqual(plain(m.modelQueueAdd(['a'], 'a', true)), { start: false, queue: ['a'] }, 'no repeats');
  assert.deepEqual(plain(m.modelQueueNext(['a', 'b', 'c'], id => id !== 'a')), { id: 'b', queue: ['c'] }, 'skips one that is gone or ready');
  assert.deepEqual(plain(m.modelQueueNext(['a'], () => false)), { id: '', queue: [] });
  assert.deepEqual(plain(m.modelQueueNext([], () => true)), { id: '', queue: [] });
});

test('modelGroupState: a group is busy while one of its rows runs or waits, and lists the ones that can start', () => {
  const rows = [{ id: 'a', api: 'prompt', start: () => 1, state: 'downloadable' }, { id: 'b', api: 'writer', start: () => 1, state: 'downloadable' }, { id: 'c', api: 'speech', start: () => 1, state: 'downloadable' }, { id: 'd', api: 'prompt', start: () => 1, state: 'available' }];
  const gemini = row => m.modelIsGemini(row.api);
  assert.deepEqual(plain(m.modelGroupState(rows, gemini, () => false)), { pending: ['a', 'b'], busy: false });
  assert.deepEqual(plain(m.modelGroupState(rows, gemini, id => id === 'a')), { pending: ['b'], busy: true });
  assert.deepEqual(plain(m.modelGroupState(rows, row => row.api === 'speech', id => id === 'a')), { pending: ['c'], busy: false });
});

test('modelSubjectName: a language or pair in words of the interface language, an unknown code stays', () => {
  assert.equal(m.modelSubjectName('en-US', 'en'), 'English (United States)');
  assert.equal(m.modelSubjectName('nl-BE', 'en'), 'Dutch (Belgium)');
  assert.equal(m.modelSubjectName('nl \u2192 fr', 'en'), 'Dutch \u2192 French');
  assert.equal(m.modelSubjectName('nl', 'fr'), 'néerlandais');
  assert.equal(m.modelSubjectName('', 'en'), '');
  assert.equal(m.modelSubjectName('x-not-a-code!', 'en'), 'x-not-a-code!');
});
