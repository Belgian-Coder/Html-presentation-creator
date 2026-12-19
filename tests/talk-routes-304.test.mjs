// Round 304, fixer A: the talk versions while editing (src/js/17-editor-routes-view.js): where a slide goes in a version, which picked slides a
// version holds, slides put in and taken out in one go, copies that join their original's versions, and the marks of the slide list.
// The browser checks are in tests/ui_flows_r304a.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo } from './helpers.mjs';

const ctx = load(['routePlace', 'routeMembership', 'routesWithSlides', 'routesWithCopies', 'routeMarksOf']);
const ORDER = ['a', 'b', 'c', 'd', 'e'];

test('routePlace: a version in file order takes a slide at the end; one with its own order after its slides that come earlier in the file', () => {
  assert.equal(ctx.routePlace({ slides: ['a', 'c'] }, 'b', ORDER), 2);
  assert.equal(ctx.routePlace({ order: true, slides: ['d', 'a'] }, 'b', ORDER), 2);
  assert.equal(ctx.routePlace({ order: true, slides: ['d', 'c'] }, 'b', ORDER), 0);
  assert.equal(ctx.routePlace({ order: true, slides: ['c', 'a', 'e'] }, 'b', ORDER), 2);
});

test('routeMembership: none, some or all of the picked slides', () => {
  const route = { slides: ['a', 'b'] };
  assert.equal(ctx.routeMembership(route, ['c', 'd']), 'none');
  assert.equal(ctx.routeMembership(route, ['a', 'c']), 'some');
  assert.equal(ctx.routeMembership(route, ['a', 'b']), 'all');
  assert.equal(ctx.routeMembership(route, ['a']), 'all');
  assert.equal(ctx.routeMembership(route, []), 'none');
});

test('routesWithSlides: picked slides go in once, the ones already in keep their place in a custom order; out takes them all', () => {
  const routes = [{ id: 'v1', order: true, slides: ['d', 'a'] }, { id: 'v2', slides: ['a'] }];
  ctx.routesWithSlides(routes, 0, ['a', 'b', 'b', 'e'], true, ORDER);
  assert.deepEqual(plain(routes[0].slides), ['d', 'a', 'b', 'e']);
  ctx.routesWithSlides(routes, 0, ['a', 'e'], false, ORDER);
  assert.deepEqual(plain(routes[0].slides), ['d', 'b']);
  assert.deepEqual(plain(routes[1].slides), ['a'], 'another version is left alone');
  assert.equal(ctx.routesWithSlides(routes, 5, ['a'], true, ORDER), routes, 'no such version: nothing changes');
});

test('routesWithCopies: a copy joins every version of its original, right after it, with the original\'s own time; other versions are left alone', () => {
  const routes = [{ order: true, slides: ['c', 'a', 'e'], times: { a: 40 } }, { slides: ['a', 'b'] }, { slides: ['d'] }];
  ctx.routesWithCopies(routes, [['a', 'a-2'], ['b', 'b-2']]);
  assert.deepEqual(plain(routes[0].slides), ['c', 'a', 'a-2', 'e']);
  assert.deepEqual(plain(routes[0].times), { a: 40, 'a-2': 40 });
  assert.deepEqual(plain(routes[1].slides), ['a', 'a-2', 'b', 'b-2']);
  assert.equal(routes[1].times, undefined);
  assert.deepEqual(plain(routes[2].slides), ['d']);
  ctx.routesWithCopies(routes, [['a', 'a-2']]);
  assert.deepEqual(plain(routes[1].slides), ['a', 'a-2', 'b', 'b-2'], 'a copy already in is not added twice');
});

test('routeMarksOf: dots per version, the place in the active version, left-out slides; nothing for backup slides or without versions', () => {
  const routes = [{ id: 'v1', slides: ['a', 'c'] }, { id: 'v2', slides: ['c'] }];
  const slides = [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'z', backup: true }];
  const all = plain(ctx.routeMarksOf(routes, slides, -1, []));
  assert.deepEqual(all.map(mark => mark && mark.dots), [[0], [], [0, 1], null]);
  assert.ok(all.slice(0, 3).every(mark => !mark.off && mark.number === 0));
  const short = plain(ctx.routeMarksOf(routes, slides, 0, ['c', 'a']));
  assert.deepEqual(short.slice(0, 3).map(mark => [mark.number, mark.off]), [[2, false], [0, true], [1, false]]);
  assert.notEqual(all[0].key, short[0].key, 'the line key changes with the version you work in');
  assert.deepEqual(plain(ctx.routeMarksOf([], slides, -1, [])), [null, null, null, null]);
});

test('the Slide tab shows In versions outside its fold when versions exist (no dead check of data-routes on a slide)', () => {
  const panel = readRepo('src/js/17-editor-panel-2.js');
  assert.ok(!/scene\.hasAttribute\('data-routes'\)/.test(panel));
  assert.match(panel, /slideChapters\.titleScopeHtml\(scene, placeholder\) \+\s*\/\/[^\n]*\n\s*\(versions \? editorTalkView\.pillsHtml\(scene\) : ''\) \+\s*\/\/[^\n]*\n\s*this\.slideLookHtml\(scene\)/);   // (round 305: under Chapter at the top of the tab; Name moved into More options)
  assert.ok(panel.indexOf("(versions ? editorTalkView.pillsHtml(scene) : '')") < panel.indexOf('<details class="editor-more-text" data-more="slideTalk"'), 'the pills come before the fold');
  assert.ok(!/slides\('\[data-routes\]'\)/.test(readRepo('src/js/20c-commands-menu-mode.js')));
});

test('plays pass the version you work in as "#slide?route=id" (the hash the preview reads)', () => {
  assert.match(readRepo('src/js/17-editor-new-2.js'), /\(version \? '\?' \+ version : ''\)/);
  assert.match(readRepo('src/js/17-editor-narration-record.js'), /'\?' \+ \(version \? version \+ '&' : ''\) \+ 'narrated=1'/);
  assert.match(readRepo('src/js/17-editor-routes-view.js'), /routeQuery\(\) \{[^\n]*'route=' \+ encodeURIComponent\(route\.id\)/);
});
