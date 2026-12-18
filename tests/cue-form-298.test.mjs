// Unit tests of round 298's production cue form: a data-cues line to the form's fields (cueFormRow) and back (cueFormLine),
// checked against productionCues.parse so the form writes lines that mean what the fields say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['cueFormRow', 'cueFormLine', 'cueFormMerge', 'parseJsonOr', 'productionCues'], {
  deckLanguages: { code: 'en', originalCode: 'en', list: () => [{ code: 'nl', name: 'Nederlands' }] },
  ui: key => key, escapeHtml: text => String(text), scenes: [], deck: { getAttribute: () => null }, hasOwn: (object, key) => Object.prototype.hasOwnProperty.call(object, key),
});

/** The meaning of a line: what productionCues.parse reads from it. */
const meaning = line => { const cue = plain(ctx.productionCues.parse(line))[0]; return { kind: cue.kind, text: cue.text, click: cue.click, standN: cue.standN, standUnit: cue.standN ? cue.standUnit : '', problems: cue.problems.length }; };

test('cueFormLine(cueFormRow(line)): a line in the form\'s own words comes back as it was', () => {
  for (const line of [
    'Sound: intro music | at start | stand by 1 click before',
    'Light: blackout | at click 2 | stand by 1 slide before',
    'Video: demo clip | at end | no stand by',
    'Lower third: Anna / CEO | at click 3 | stand by 2 clicks before',
    'Sound: soft intro music | at start | stand by 1 slide before | nl = Geluid: zachte muziek | fr = Son : musique douce',
  ]) assert.equal(ctx.cueFormLine(ctx.cueFormRow(line)), line);
});

test('cueFormRow: the fields of a line; parts the form has no field for are kept', () => {
  assert.deepEqual(plain(ctx.cueFormRow('Sound: intro | at click 4 | stand by 2 slides before | nl = Geluid: intro')),
    { kind: 'Sound', text: 'intro', when: 'click', click: 4, standN: 2, standUnit: 'slide', extra: ['nl = Geluid: intro'] });
  assert.deepEqual(plain(ctx.cueFormRow('Just words')), { kind: '', text: 'Just words', when: 'start', click: 1, standN: 1, standUnit: 'click', extra: [] });
  assert.equal(ctx.cueFormRow('Sound: x | no standby').standN, 0);
});

test('a line written by hand, read by the form and written again, means the same to productionCues.parse', () => {
  for (const line of ['Sound: intro music', 'Light: dim | at click 2', 'Mic: on | stand by 3 clicks before', 'Cue without kind | at end', 'Video: x | standby 1 step', 'Overlay: | at click 1']) {
    assert.deepEqual(meaning(ctx.cueFormLine(ctx.cueFormRow(line))), meaning(line), line);
  }
});

test('cueFormLine: fields as the form gives them (strings from the controls) make a clean line; bars and line breaks in a field cannot break it', () => {
  assert.equal(ctx.cueFormLine({ kind: 'Light', text: 'spot | on\nstage', when: 'click', click: '3', standN: '2', standUnit: 'slide', extra: [] }), 'Light: spot on stage | at click 3 | stand by 2 slides before');
  assert.equal(ctx.cueFormLine({ kind: '', text: 'Go', when: 'end', click: '', standN: 0, standUnit: 'click' }), 'Go | at end | no stand by');
  assert.equal(ctx.cueFormLine({ kind: 'Sound', text: 'x', when: 'click', click: '0', standN: '1', standUnit: 'click' }), 'Sound: x | at click 1 | stand by 1 click before');
  assert.equal(meaning(ctx.cueFormLine({ kind: 'Sound', text: 'music', when: 'click', click: 2, standN: 1, standUnit: 'slide' })).problems, 0);
});

test('cueFormMerge: fields that still describe the line keep it byte for byte; a changed When or Stand by drops kept parts that said the old one', () => {
  const same = { kind: 'Sound', text: 'intro', when: 'click', click: '2', standUnit: 'slide', standN: '1' };
  const odd = 'Sound: intro  |  at click 2 | stand by 1 slide before | nl = Geluid';
  assert.equal(ctx.cueFormMerge(odd, same), odd);
  assert.equal(ctx.cueFormMerge('Sound: x | at click 2 | stand by 1 click before | at  later | nl = X', Object.assign({}, same, { text: 'x', standUnit: 'click', when: 'end' })), 'Sound: x | at end | stand by 1 click before | nl = X');
  assert.equal(ctx.cueFormMerge('Sound: x | stand by soon | nl = X', { kind: 'Sound', text: 'x', when: 'start', click: '1', standUnit: 'click', standN: 0 }), 'Sound: x | at start | no stand by | nl = X');
  assert.equal(ctx.cueFormMerge('Sound: x | nl = X', { kind: 'Sound', text: 'y', when: 'start', click: '1', standUnit: 'click', standN: '1' }), 'Sound: y | at start | stand by 1 click before | nl = X');
});
