// Unit tests of the rehearsal numbers (rehearsals: measured, averages, runStatus, statusOf, deltaText, shortTime).
import test from 'node:test';
import assert from 'node:assert/strict';
import { englishUi, load, plain, readRepo } from './helpers.mjs';

const route = { sequence: null };   // (talkRoutes: the full talk, unless a test presents a version)
const { rehearsals } = load(['formatMinutesSeconds', 'hasOwn', 'rehearsals'], { CONFIG: { pace: { slideMarginMs: 10000 } }, talkRoutes: route, scenes: ['a', 'b', 'c', 'd'].map(name => ({ dataset: { name } })) });

test('measured: a slide seen under half a second is left out', () => {
  const result = rehearsals.measured([{ slides: { a: { ms: 499 }, b: { ms: 500 } } }]);
  assert.deepEqual(Object.keys(result), ['b']);
});

test('measured: visits shorter than passMs are dropped before a run\'s visits are added up', () => {
  const run = { slides: { a: { ms: 9000, visits: [2000, 2000, 5000] }, b: { ms: 4000, visits: [2000, 2000] } } };
  const result = plain(rehearsals.measured([run]));
  assert.deepEqual(result.a, { count: 1, meanMs: 9000, planCount: 1, planMs: 5000 });
  assert.deepEqual(result.b, { count: 1, meanMs: 4000, planCount: 0, planMs: 0 });
});

test('measured: a run kept without visits counts as one visit; means are over the runs', () => {
  const result = plain(rehearsals.measured([{ slides: { a: { ms: 4000 } } }, { slides: { a: { ms: 8000, visits: [] } } }, { slides: { a: { ms: 1000 } } }]));
  assert.deepEqual(result.a, { count: 3, meanMs: 13000 / 3, planCount: 2, planMs: 6000 });
});

test('averages: rounded to 5 seconds, at least 5; a slide without a real visit has none', () => {
  const runs = [{ slides: { a: { ms: 12400 }, b: { ms: 1000 }, c: { ms: 3100 }, d: { ms: 12600 } } }];
  assert.deepEqual(plain(rehearsals.averages(runs)), { a: 10, c: 5, d: 15 });
});

test('statusOf: behind past the margin, ahead below it, on time inside it', () => {
  assert.equal(rehearsals.statusOf(10001, 10000), 'behind');
  assert.equal(rehearsals.statusOf(10000, 10000), 'ontime');
  assert.equal(rehearsals.statusOf(-10000, 10000), 'ontime');
  assert.equal(rehearsals.statusOf(-10001, 10000), 'ahead');
});

test('runStatus: only the slides reached count; the margin is the slide margin or 5 % of the plan', () => {
  const slides = [{ name: 'a', planSeconds: 300 }, { name: 'b', planSeconds: 300 }, { name: 'c', planSeconds: 60 }];
  const short = rehearsals.runStatus({ slides: { a: { ms: 310000 } } }, slides);
  assert.equal(short.planMs, 300000);
  assert.equal(short.diff, 10000);
  assert.equal(short.status, 'ontime');
  const long = rehearsals.runStatus({ slides: { a: { ms: 320000 }, b: { ms: 310000 } } }, slides);
  assert.equal(long.diff, 30000);
  assert.equal(long.status, 'ontime');   // (5 % of 10 minutes is 30 s: more than the slide margin)
  assert.equal(rehearsals.runStatus({ slides: { a: { ms: 331000 }, b: { ms: 300000 } } }, slides).status, 'behind');
  assert.equal(rehearsals.runStatus({ slides: { a: { ms: 100 } } }, [{ name: 'a', planSeconds: 0 }]).status, '');
});

test('deltaText: a true minus sign for less, a plus for more', () => {
  assert.equal(rehearsals.deltaText(-8000), '−0:08');
  assert.equal(rehearsals.deltaText(12000), '+0:12');
  assert.equal(rehearsals.deltaText(0), '+0:00');
});

test('shortTime: tenths of a second under 10 s, minutes from 10 s', () => {
  assert.equal(rehearsals.shortTime(9999), '10.0 s');
  assert.equal(rehearsals.shortTime(1400), '1.4 s');
  assert.equal(rehearsals.shortTime(10000), '0:10');
  assert.equal(rehearsals.shortTime(66000), '1:06');
});

test('planTimes: only visits of passMs or more count; a slide passed through in seconds has no plan time', () => {
  const kept = { slides: { a: { ms: 9000, visits: [2000, 2000, 5000] }, b: { ms: 4000, visits: [1000, 1000, 1000, 1000] }, c: { ms: 1000 }, d: { ms: 12000 } } };
  assert.deepEqual(plain(rehearsals.planTimes(kept)), { a: 5, d: 12 });
});

test('planTimes (round 252): while a talk version is presented only its slides get a time', () => {
  const kept = { slides: { a: { ms: 9000, visits: [9000] }, b: { ms: 8000, visits: [8000] }, d: { ms: 12000 } } };
  route.sequence = [0, 3];
  try { assert.deepEqual(plain(rehearsals.planTimes(kept)), { a: 9, d: 12 }); } finally { route.sequence = null; }
});

test('renderSpeakers (B216): plan, last run and average compare the same slides, those the speaker\'s latest run reached', () => {
  const lines = [];
  const view = load(['formatMinutesSeconds', 'hasOwn', 'rehearsals'], { ui: englishUi, addNode: (parent, tag, classes, text) => { if (tag === 'li') lines.push(text); return { dataset: {} }; } }).rehearsals;
  const slides = ['Anna', 'Anna', 'Anna', 'Ben', 'Cara'].map((speaker, at) => ({ name: 'abcde'[at], speaker, planSeconds: 60 }));
  view.renderSpeakers({}, slides, [
    { slides: { a: { ms: 90000 }, b: { ms: 90000 }, c: { ms: 90000 } } },
    { slides: { a: { ms: 30000 } } },   // (misses b: not in Anna's average)
    { slides: { a: { ms: 70000 }, b: { ms: 70000 } } },
    { slides: { d: { ms: 20000 } } },   // (the newest run skips Anna; no run reaches Cara)
  ]);
  assert.deepEqual(lines, ['Anna: plan 2:00 · last run 2:20 · average 2:40 (2 runs) (2 of 3 slides)', 'Ben: plan 1:00 · last run 0:20 (1 run)', 'Cara: plan 1:00']);
});

test('renderView (I48): places the bar legend directly before the slide cards', () => {
  const nodes = [];
  const make = (parent, tag, classes, text) => {
    nodes.push([tag, classes, text]);
    return { tag, classes, text, dataset: {}, addEventListener() {} };
  };
  const view = load(['formatMinutesSeconds', 'hasOwn', 'rehearsals'], {
    ui: englishUi, addNode: make, editorIsOpen: () => false,
    talkRoutes: { activeName: () => '', activeId: () => '' },
    rehearsalAudio: { decorate() {} },
  }).rehearsals;
  Object.assign(view, {
    shownRuns: () => [{ at: 1, slides: { a: { ms: 60000 } } }],
    slideList: () => [{ name: 'a', planSeconds: 60 }],
    averages: () => ({}), measured: () => ({}), renderSpeakers() {}, drawPicked() {}, renderSlideRow() {}, markPicked() {}, renderOptions() {},
  });
  view.renderView({}, false);
  const at = nodes.findIndex(([tag, classes]) => tag === 'p' && classes === 'rehearsal-legend');
  assert.ok(at >= 0, 'expected a .rehearsal-legend paragraph');
  assert.equal(nodes[at][2], englishUi('rehearse.barsLegend'));
  assert.deepEqual(nodes[at + 1], ['div', 'rehearsal-slides', undefined]);
});

test('renderView (I53): with a kept run the actions still offer Start rehearsal, where there is a presenter view', () => {
  for (const presenter of [true, false]) {
    const buttons = [];
    let started = 0;
    const view = load(['formatMinutesSeconds', 'hasOwn', 'rehearsals'], {
      ui: englishUi, editorIsOpen: () => false, hasPresenterView: () => presenter,
      addNode: (parent, tag, classes, text) => {
        const node = { dataset: {}, listeners: {}, addEventListener(type, run) { this.listeners[type] = run; }, text };
        if (tag === 'button') buttons.push(node);
        return node;
      },
      talkRoutes: { activeName: () => '', activeId: () => '' }, rehearsalAudio: { decorate() {} },
    }).rehearsals;
    Object.assign(view, {
      shownRuns: () => [{ at: 1, slides: { a: { ms: 60000 } } }], slideList: () => [{ name: 'a', planSeconds: 60 }],
      averages: () => ({}), measured: () => ({}), renderSpeakers() {}, drawPicked() {}, renderSlideRow() {}, markPicked() {}, renderOptions() {},
      startFromFirstSlide: () => started++,
    });
    view.renderView({}, false);
    const start = buttons.find(button => button.text === englishUi('rehearse.startNow'));
    assert.equal(!!start, presenter);
    start?.listeners.click();
    assert.equal(started, presenter ? 1 : 0);
  }
});

test('settings-rehearsals.css (I48): phone layout stacks the run label above its strip', () => {
  const media = readRepo('src/css/settings-rehearsals.css').split('\n').find(line => line.startsWith('@media (max-width: 520px)')) || '';
  assert.match(media, /\.rehearsal-strip \{ grid-template-columns: minmax\(0, 1fr\); gap: 2px; \}/);
});

test('settings-rehearsals.css (I58): Start rehearsal beside saved runs looks like the main button', () => {
  assert.match(readRepo('src/css/settings-rehearsals.css'), /:is\(\.rehearsal-empty, \.rehearsal-actions\) > button\.is-primary \{[^}]*background: var\(--color-accent\)/);
});
