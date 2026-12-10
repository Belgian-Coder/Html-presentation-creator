// phoneStagePlan (the phone view's one rule for what a screen reader must not meet on the slide) and bindNumber (a number keeps its unit).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const { phoneStagePlan, bindNumber } = load(['phoneStagePlan', 'bindNumber']);

const STOPS = el => ['button', 'a', 'input', 'select', 'textarea', 'summary'].includes(el.localName) || el.hasAttribute('tabindex');
const ask = {
  skip: el => el.hasAttribute('aria-hidden') || el.hasAttribute('inert') || el.localName === 'aside',
  quiz: el => el.getAttribute('class') === 'fx-quiz',
  holdsQuiz: el => el.querySelectorAll('.fx-quiz').length > 0,
  keep: el => el.hasAttribute('data-goto') || (el.localName === 'a' && el.hasAttribute('href')) || (el.localName === 'video' && el.hasAttribute('controls')),
  holdsKeep: el => ask.keep(el) || el.all().some(ask.keep),
  focusable: STOPS,
  focusables: el => [...(STOPS(el) ? [el] : []), ...el.all().filter(STOPS)],
};
const plan = html => { const root = parseDocument('<section id="s">' + html + '</section>').getElementById('s'); return { root, ...phoneStagePlan(root, ask) }; };
const names = list => plain(list.map(el => el.localName + (el.getAttribute('class') ? '.' + el.getAttribute('class') : '')));

test('every part of a slide is hidden from a screen reader, whatever its tag (cards, labels, numbers, not only h/p/li)', () => {
  const { hide } = plan('<div class="eyebrow">Kicker</div><div class="card"><b>97</b><span>layouts</span></div><span class="label">Agenda</span><h2>Title</h2>');
  assert.deepEqual(names(hide), ['div.eyebrow', 'div.card', 'span.label', 'h2']);
});

test('the controls inside a hidden part leave the Tab order, and are listed for it', () => {
  const { hide, tab } = plan('<div class="fx-what-if"><span>35 s</span><button>+</button><input type="range"></div><p>Words</p>');
  assert.equal(hide.length, 2);
  assert.deepEqual(names(tab), ['button', 'input']);
});

test('a part already hidden or inert (a click item the cue holds back) is left alone', () => {
  const { hide } = plan('<div aria-hidden="true">held</div><div inert>held</div><p>shown</p>');
  assert.deepEqual(names(hide), ['p']);
});

test('a quiz keeps its answers reachable: only the texts without a control in them are hidden', () => {
  const { hide, tab } = plan('<h2>Q?</h2><div class="fx-quiz"><p>Question</p><div class="answers"><button>A</button><button>B</button></div><small>Result</small></div>');
  assert.deepEqual(names(hide), ['h2', 'p', 'small']);
  assert.equal(tab.length, 0);
});

test('a part that holds a quiz is walked into, never hidden whole', () => {
  const { hide } = plan('<div class="wrap"><h3>Intro</h3><div class="fx-quiz"><button>A</button></div></div>');
  assert.deepEqual(names(hide), ['h3']);
});

test('chapter buttons, links and a video\'s controls stay reachable: only the texts around them are hidden', () => {
  const { hide, tab } = plan('<h2>Agenda</h2><div class="agenda"><button data-goto="a">One</button><button data-goto="b">Two</button><p>Note</p></div><video controls></video><p><a href="https://x.test">Link</a></p>');
  assert.deepEqual(names(hide), ['h2', 'p']);
  assert.equal(tab.length, 0);
});

test('bindNumber: a number and its unit stay together', () => {
  assert.equal(bindNumber('26 slides: how long is your talk?'), '26 slides: how long is your talk?');
  assert.equal(bindNumber('35 s'), '35 s');
  assert.equal(bindNumber('Up next: 5 min or 40 %'), 'Up next: 5 min or 40 %');
  assert.equal(bindNumber('Slide 2 / 26'), 'Slide 2 / 26');
  assert.equal(bindNumber('no numbers here'), 'no numbers here');
});
