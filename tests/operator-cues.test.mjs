// Unit tests of the production cues at the desk (operatorDesk.plan, operatorDesk.stateOf), the speakers of the chapters
// (speakers.namesOf, planOf, handoffAfter) and the lines of a lower third (broadcastOverlay.linesFor).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, slideStub } from './helpers.mjs';

/** A slide stand-in: its name, its click steps and its attributes. */
function slide(name, steps, attributes = {}) {
  return { ...slideStub(name, attributes), dataset: { name, title: attributes['data-title'] }, steps, querySelector: () => null };
}

/** The talk a, b, c, e (e skipped) and the backup slide d, with their cues. */
function desk() {
  const scenes = [
    slide('a', 2, { 'data-cues': 'Sound: one | at end\nLight: two | at click 5 | stand by 3 clicks before' }),
    slide('b', 0, { 'data-cues': 'Video: three | stand by 1 slide before' }),
    slide('c', 1, { 'data-cues': 'Mic: four | no stand by\nMic: five | stand by 5 slides before' }),
    slide('e', 0, { 'data-skip': '', 'data-cues': 'Sound: skipped' }),
    slide('d', 1, { 'data-cues': 'Sound: solo | at click 1' }),
  ];
  const mainSlideCount = 4;
  return load(['parseJsonOr', 'productionCues', 'operatorDesk'], {
    DECK_ID: 'test', scenes, mainSlideCount, runSkips: new Set(),
    talkRoutes: { printOrder: () => scenes.map((scene, index) => index), activeId: () => '' },
    isBackupSlide: index => index >= mainSlideCount,
    isSkipped: scene => scene.hasAttribute('data-skip'),
    stepsOf: scene => scene.steps,
  });
}

test('plan: clicks and "at end" are kept to the slide\'s steps; stand by counts clicks or slides and stops at the start', () => {
  const { items, stops } = desk().operatorDesk.plan();
  assert.equal(stops.length, 6);   // (a: 3 stops, b: 1, c: 2; the skipped and the backup slide have none)
  const of = id => items.find(item => item.id === id);
  assert.deepEqual([of('a#1').step, of('a#1').goAt, of('a#1').standAt], [2, 2, 1]);
  assert.deepEqual([of('a#2').step, of('a#2').goAt, of('a#2').standAt], [2, 2, 0]);
  assert.deepEqual([of('b#1').goAt, of('b#1').standAt], [3, 0]);
  assert.deepEqual([of('c#1').goAt, of('c#1').standAt], [4, 4]);   // (no stand by: it stands by when it goes)
  assert.deepEqual([of('c#2').goAt, of('c#2').standAt], [4, 0]);
});

test('plan: a cue of a backup or skipped slide is solo, last; the rest in play order', () => {
  const { items } = desk().operatorDesk.plan();
  assert.deepEqual(plain(items.map(item => item.id)), ['a#1', 'a#2', 'b#1', 'c#1', 'c#2', 'e#1', 'd#1']);
  const solo = items.filter(item => item.solo).map(item => [item.id, item.step, item.goAt, item.standAt]);
  assert.deepEqual(plain(solo), [['e#1', 0, -1, -1], ['d#1', 1, -1, -1]]);
});

test('stateOf: wait, standby, go and done along the stops; a solo cue goes only at its own slide and click', () => {
  const { operatorDesk } = desk();
  const item = { standAt: 1, goAt: 3 };
  assert.deepEqual([0, 1, 2, 3, 4].map(pos => operatorDesk.stateOf(item, pos, 0, 0)), ['wait', 'standby', 'standby', 'go', 'done']);
  const solo = { solo: true, index: 4, step: 1 };
  assert.equal(operatorDesk.stateOf(solo, 5, 4, 1), 'go');
  assert.equal(operatorDesk.stateOf(solo, 5, 4, 0), 'wait');
  assert.equal(operatorDesk.stateOf(solo, 5, 2, 1), 'wait');
});

/** The speakers' code over slides whose data-speaker and data-estimate are given; Next goes one slide on in the talk. */
function speakersOf(list) {
  const scenes = list.map(([name, speaker, estimate, skip]) => slide(name, 0, Object.assign(speaker === null ? {} : { 'data-speaker': speaker }, estimate ? { 'data-estimate': String(estimate) } : {}, skip ? { 'data-skip': '' } : {})));
  return { scenes, ...load(['speakers', 'timerSecondsOf', 'plannedSeconds'], { scenes, mainSlideCount: scenes.length, nextSlideIndex: index => (index + 1 < scenes.length ? index + 1 : -1) }) };
}

test('speakers.namesOf: a name holds until the next one; tidied; none before the first', () => {
  const { speakers, scenes } = speakersOf([['a', null], ['b', 'Anna'], ['c', null], ['d', '  Bob   Smith '], ['e', '']]);
  assert.deepEqual(plain(speakers.namesOf(scenes)), ['', 'Anna', 'Anna', 'Bob Smith', 'Bob Smith']);
});

test('speakers.planOf: planned seconds per speaker in the order they first speak; skipped slides and slides without a speaker count nothing', () => {
  const { speakers, scenes } = speakersOf([['a', null, 30], ['b', 'Bob', 60], ['c', 'Anna', 20], ['d', null, 40, true], ['e', 'Bob', 10], ['f', null]]);
  assert.deepEqual(plain(speakers.planOf(scenes)), [{ name: 'Bob', seconds: 70 }, { name: 'Anna', seconds: 20 }]);
  assert.deepEqual(plain(speakers.planOf(scenes, () => 1)), [{ name: 'Bob', seconds: 3 }, { name: 'Anna', seconds: 1 }]);
});

test('speakers.handoffAfter: the next slide with another speaker and how far it is; none at the last speaker', () => {
  const { speakers } = speakersOf([['a', null], ['b', 'Anna'], ['c', null], ['d', 'Bob']]);
  assert.deepEqual(plain(speakers.handoffAfter(0)), { name: 'Anna', index: 1, away: 1 });
  assert.deepEqual(plain(speakers.handoffAfter(1)), { name: 'Bob', index: 3, away: 2 });
  assert.equal(speakers.handoffAfter(3), null);
});

test('broadcastOverlay.linesFor: the speaker and role, the chapter alone, or a text of the presenter\'s "A / B / C"', () => {
  const lines = speaker => load(['broadcastOverlay'], {
    DECK_ID: 'test', scenes: [{ dataset: { name: 'intro', title: 'Welcome' } }],
    speakers: { of: () => speaker }, productionCues: { roleOf: name => (name === 'Anna' ? 'CEO' : '') },
    titleOf: scene => scene.dataset.title || scene.dataset.name,
  }).broadcastOverlay;
  assert.deepEqual(plain(lines('Anna').linesFor(0, '')), { name: 'Anna', role: 'CEO', chapter: 'Welcome', seconds: 8 });
  assert.deepEqual(plain(lines('').linesFor(0, '')), { name: 'Welcome', role: '', chapter: '', seconds: 8 });
  assert.deepEqual(plain(lines('').linesFor(0, 'A / B / C')), { name: 'A', role: 'B / C', chapter: 'Welcome', seconds: 8 });
});

test('productionCues.parse: a "nl = Kind: text" part gives the cue in the page language, and is no problem', () => {
  const text = 'Sound: soft music | at start | nl = Geluid: zachte muziek | fr = Son : musique douce';
  const nl = load(['productionCues'], { deckLanguages: { code: 'nl', list: () => [{ code: 'nl' }, { code: 'fr' }] } }).productionCues.parse(text)[0];
  assert.deepEqual([nl.kind, nl.text, nl.problems.length], ['Geluid', 'zachte muziek', 0]);
  const fr = load(['productionCues'], { deckLanguages: { code: 'fr', list: () => [{ code: 'nl' }, { code: 'fr' }] } }).productionCues.parse(text)[0];
  assert.deepEqual([fr.kind, fr.text], ['Son', 'musique douce']);
  const en = load(['productionCues'], { deckLanguages: { code: '', originalCode: 'en', list: () => [{ code: 'nl' }, { code: 'fr' }] } }).productionCues.parse(text)[0];
  assert.deepEqual([en.kind, en.text, en.problems.length], ['Sound', 'soft music', 0]);
});

test('productionCues.parse: "nl = words" without a Kind keeps the kind; an unknown code is a problem', () => {
  const deckLanguages = { code: 'nl', originalCode: 'en', list: () => [{ code: 'nl' }, { code: 'fr' }] };
  const cue = load(['productionCues'], { deckLanguages }).productionCues.parse('Sound: soft music | nl = zachte muziek | fr = musique | xx = nope | nll = typo')[0];
  assert.deepEqual([cue.kind, cue.text], ['Sound', 'zachte muziek']);
  assert.equal(cue.problems.map(problem => problem.part).join(','), 'xx = nope,nll = typo');
  assert.equal(cue.problems[0].key, 'cues.problemUnknown');
});

test('productionCues.label: French puts a narrow no-break space before the colon', () => {
  const fr = load(['productionCues'], { deckLanguages: { code: 'fr', originalCode: 'en' } }).productionCues;
  assert.equal(fr.label({ kind: 'Son', text: 'musique de fin' }), 'Son : musique de fin');
  const en = load(['productionCues'], { deckLanguages: { code: '', originalCode: 'en' } }).productionCues;
  assert.equal(en.label({ kind: 'Sound', text: 'end music' }), 'Sound: end music');
});

test('productionCues.bake: the cue of the saved language first, every "xx = ..." part out', () => {
  const { productionCues } = load(['productionCues'], { deckLanguages: { code: '', originalCode: 'en' } });
  const text = 'Sound: soft music | at click 2 | nl = Geluid: zachte muziek | fr = Son : musique\nLights: dim | fr = Lumière : tamisée';
  assert.equal(productionCues.bake(text, 'nl'), 'Geluid: zachte muziek | at click 2\nLights: dim');
  assert.equal(productionCues.bake(text, 'fr'), 'Son : musique | at click 2\nLumière : tamisée');
  assert.equal(productionCues.bake(text, ''), 'Sound: soft music | at click 2\nLights: dim');
});
