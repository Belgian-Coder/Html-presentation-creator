// Unit tests of the slide-reference inventory (slideRefs, remapSlideRefs): rename, import and the scoped copy all go through it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** A stand-in element: tag, attributes and descendants (querySelectorAll returns them all: slideRefs reads what it needs). */
const ids = new Set();   // the ids of the stand-in document: a link to one of them is an anchor in the page, not a slide link
const node = (tag, attributes = {}, children = []) => ({
  tag, attributes: { ...attributes }, ownerDocument: { getElementById: id => (ids.has(id) ? {} : null) },
  getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; },
  setAttribute(name, value) { this.attributes[name] = String(value); },
  removeAttribute(name) { delete this.attributes[name]; },
  matches(selector) { return selector === this.tag; },
  querySelectorAll() { return children.flatMap(child => [child, ...child.querySelectorAll()]); },
});
const { slideRefs, remapSlideRefs } = load(['SLIDE_REFS', 'slideNameOf', 'slideRefs', 'remapSlideRefs']);

/** A quiz slide whose answer sends to "help-a", a help slide that rejoins at "next" and one that rejoins after the quiz (""), a link and an agenda item. */
const deck = () => {
  const answer = node('div', { 'data-branch': 'help-a' });
  const link = node('a', { href: '#intro' });
  const item = node('button', { 'data-goto': 'intro', 'data-until': 'summary' });
  const quiz = node('section', {}, [answer, link, item]);
  const help = node('section', { 'data-rejoin': 'next' });
  const helpEnd = node('section', { 'data-rejoin': '' });
  return { answer, link, item, quiz, help, helpEnd };
};

test('slideRefs: every attribute that names a slide, an empty data-rejoin names none', () => {
  const { quiz, help, helpEnd } = deck();
  assert.deepEqual(plain(slideRefs([quiz, help, helpEnd]).map(ref => ref.attribute + '=' + ref.target)), ['data-branch=help-a', 'href=intro', 'data-goto=intro', 'data-until=summary', 'data-rejoin=next']);
});

test('remapSlideRefs: renamed slides are followed by branch, rejoin, link and agenda', () => {
  const { answer, link, item, help } = deck();
  const names = new Map([['help-a', 'help-a-2'], ['next', 'next-2'], ['intro', 'intro-2']]);
  const changed = remapSlideRefs([answer, link, item, help], target => names.get(target) || target);
  assert.equal(changed.length, 4);
  assert.deepEqual([answer.attributes['data-branch'], link.attributes.href, item.attributes['data-goto'], item.attributes['data-until'], help.attributes['data-rejoin']], ['help-a-2', '#intro-2', 'intro-2', 'summary', 'next-2']);
});

test('remapSlideRefs: a slide that is not there is cut; a rejoin becomes empty, an empty one stays', () => {
  const { quiz, help, helpEnd } = deck();
  const kept = new Set(['intro']);
  const cut = remapSlideRefs([quiz, help, helpEnd], target => kept.has(target) ? target : '');
  assert.equal(cut.length, 3);   // the branch, the until and the rejoin
  assert.equal(quiz.querySelectorAll()[0].getAttribute('data-branch'), null);
  assert.equal(quiz.querySelectorAll()[2].getAttribute('data-until'), null);
  assert.equal(quiz.querySelectorAll()[2].getAttribute('data-goto'), 'intro');
  assert.equal(help.getAttribute('data-rejoin'), '');
  assert.equal(helpEnd.getAttribute('data-rejoin'), '');
});

test('slideRefs and remapSlideRefs: a link to an element of the page is left alone, with its href', () => {
  ids.add('footnote');
  const note = node('a', { href: '#footnote' });
  const gone = node('a', { href: '#gone-slide' });
  const outside = node('a', { href: 'https://example.com/#x' });
  const quiz = node('section', {}, [note, gone, outside]);
  assert.deepEqual(plain(slideRefs([quiz]).map(ref => ref.target)), ['gone-slide']);
  const cut = remapSlideRefs([quiz], () => '');   // every slide is "not there" (a narrowed copy, an import, a restore)
  assert.equal(cut.length, 1);
  assert.equal(note.attributes.href, '#footnote');
  assert.equal(outside.attributes.href, 'https://example.com/#x');
  assert.equal(gone.getAttribute('href'), null);
  ids.clear();
});

test('slideRefs: a hand-typed name is read like the slide address reads it (decoded, trimmed)', () => {
  const { slideNameOf } = load(['slideNameOf']);
  assert.equal(slideNameOf('Four%20cards'), 'Four cards');
  assert.equal(slideNameOf(' four-cards '), 'four-cards');
  assert.equal(slideNameOf('100%'), '100%');
});
