// Round 276 final fixes: the landing time counts a skip once (G2), a resumed rehearsal keeps its recording (G1) and its visit (G3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, slideStub } from './helpers.mjs';

const slides = [['intro', 'One'], ['two', 'Two'], ['three', 'Three'], ['four', 'Four']].map(([name, title]) =>
  Object.assign(slideStub(name, { 'data-name': name, 'data-title': title }), { dataset: { name, title } }));

test('G2: the landing time counts a chapter that was left out before once (the planned total still holds it since round 20)', () => {
  let landing = null;
  const skipped = slides[3];
  const tr = load(['parseJsonOr', 'timeRecovery'], {
    scenes: slides, mainSlideCount: slides.length, deck: { getAttribute: () => '["three"]' }, console,
    state: { currentIndex: 1 }, isBackupSlide: () => false, presenterTimer: { initialized: true, waitingForFirstAdvance: false, elapsedMs: () => 300000 },
    paceTracker: { plannedTotalMs: () => 960000, deviationMs: () => 100000 }, timePlan: { totalMs: () => 900000 },
    formatClockTime: date => { landing = date.getTime(); return '15:00'; },
    CONFIG: { pace: { onTimeMarginMs: 15000 }, recovery: { askAgainMs: 60000, minLateMs: 60000, minShare: 0.05 } }, currentScene: () => slides[1],
    chaptersToCut: list => list, nextSlideIndex: () => -1, runSkips: new Set([skipped]),
  }).timeRecovery;
  tr.lateMs = () => 40000;   // (60 s of the 100 s delay is already won back by a skip)
  tr.ahead = () => [{ key: 'three', title: 'Three', indexes: [2], seconds: 120 }];
  const before = Date.now();
  assert.ok(tr.suggest());
  const expected = 900000 + 100000 - 300000 - 120000;   // (900 s without the chapter of 60 s that was left out)
  assert.ok(Math.abs(landing - before - expected) < 2000, 'landing ' + (landing - before) + ' vs ' + expected);
});

function rehearsals(saved) {
  const writes = [];
  const r = load(['rehearsals'], {
    storage: { read: () => saved.slice(), write: (key, list) => writes.push(list) }, CONFIG: { storageKeys: { rehearsals: 'k' } },
    state: { step: 0 }, presenterTimer: { elapsedMs: () => 0 }, currentScene: () => slides[1], performance: { now: () => 0 },
    showToast() {}, ui: key => key, console, rehearsalAudio: {}, rehearsalCoach: {},
  }).rehearsals;
  r.allowed = () => true; r.renderButton = () => {}; r.saved = () => saved;
  return { r, writes };
}

test('G1: a resumed rehearsal takes back the recording and coach words kept at pagehide', () => {
  const kept = { at: 5, kind: 'rehearsal', audio: 'rec-1', coach: { lang: 'en' }, slides: { two: { ms: 9000, steps: [9000], early: [], coach: { words: 40 } } } };
  const { r } = rehearsals([kept]);
  r.resumeAfterReload({ run: { at: 5, kind: 'rehearsal', slides: { two: { ms: 9000, steps: [9000], early: [], visits: [] } } }, visitMs: 0 });
  assert.equal(r.run.audio, 'rec-1');
  assert.deepEqual(r.run.coach, { lang: 'en' });
  assert.deepEqual(r.run.slides.two.coach, { words: 40 });
});

test('G3: the visit closed at pagehide is open again when the same slide is shown', () => {
  const { r } = rehearsals([]);
  r.resumeAfterReload({ run: { at: 5, kind: 'rehearsal', slides: { two: { ms: 9000, steps: [9000], early: [], visits: [3000, 6000] } } }, visitMs: 6000 });
  assert.deepEqual(r.run.slides.two.visits, [3000]);
  assert.equal(r.place.visitMs, 6000);
});
