// Unit test of shownTitle (04-texts.js): the page title, else the first slide's main heading, else "Presentation" in the slides' language.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const titleWith = (pageTitle, slideHtml) => {
  const scenes = slideHtml ? [parseDocument('<section>' + slideHtml + '</section>').children[0]] : [];
  return load(['outputTitle', 'shownTitle'], { DEFAULT_TITLE: pageTitle, scenes, ui: key => '[' + key + ']' }).shownTitle();
};

test('shownTitle: the page title of its own', () => {
  assert.equal(titleWith('Quarterly review', '<h1>Other</h1>'), 'Quarterly review');
});

test('shownTitle: no title of its own, the first slide\'s h1', () => {
  assert.equal(titleWith('Presentation', '<h1>Title of  your\n talk</h1>'), 'Title of your talk');
});

test('shownTitle: no title and no h1, "Presentation" in the slides\' language', () => {
  assert.equal(titleWith('', '<h2>Only a subheading</h2>'), '[deck.untitled]');
});
