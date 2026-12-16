// Unit tests of round 256 (slide composition): a short list stands at the optical centre of the free room under its heading (css/transitions.css),
// kinetic words too, a column that holds a freely placed part keeps its list close (holds-free, 18-canvas-outline.js markFreeHolder), the reading view
// keeps the lines of a card apart (16c-reading-text.js joinedParts), and Check my slides finds a top-heavy slide (19-tools-check-fit.js topHeavyOf) with
// one fix, Centre in the free room (19-tools-check-result.js centreInRoom). The browser part is ui_flows slides256.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, readRepo as read, uiText } from './helpers.mjs';

const css = read('src/css/transitions.css');
const ruleOf = marker => css.split('\n').filter(line => line.includes(marker));

test('composition: a list under its heading takes 1 share of the free room above it (16 to 120 px); tables, columns, QR codes and quiz answers keep 16 px', () => {
  const list = ruleOf('+ .big-list):not(.holds-free)::before');
  assert.equal(list.length, 1, 'one rule for the list');
  assert.match(list[0], /\{ flex: 1 1 0; height: auto; min-height: 16px; max-height: 120px; \}/);
  const cap = ruleOf('+ :is(.data-table, .two-columns, .qr-block)):not(.centre-room)::before');
  assert.equal(cap.length, 1, 'the 16 px cap is still there for tables, columns and QR codes');
  assert.ok(!css.includes(':is(.big-list, .data-table'), 'a list is no longer under the 16 px cap');
  assert.match(css, /::after \{ content: ""; flex: 1\.25 1 0; \}/, 'the room after the block takes 1.25 shares');
});

test('composition: kinetic words stand in the middle like the other short text effects', () => {
  const families = css.split('\n').filter(line => line.includes('.fx-org-tree, .roadmap'));
  assert.equal(families.length, 3);
  families.forEach(line => assert.ok(line.includes('.roadmap, .fx-kinetic)'), line.slice(0, 80)));
});

test('composition: the free-placed opt-out is a class, never a :has() on a free part; Centre in the free room is a saved class', () => {
  assert.ok(!/:has\([^)]*is-free[^)]*\)[^{]*::before/.test(css), 'no :has(.is-free) rule for the spacer');
  assert.match(css, /\.centre-room::before \{ flex: 1 1 0; height: auto; min-height: 16px; max-height: 120px; \}/);
  const api = load([['markFreeHolder', '18-canvas-outline.js']]);
  const column = (free, isColumn = true) => { const classes = new Set(['content']); return { classes, matches: () => isColumn, querySelector: () => (free ? {} : null), classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) } }; };
  const holder = column(true), empty = column(false), card = column(true, false);
  empty.classes.add('holds-free');
  api.markFreeHolder(holder); api.markFreeHolder(empty); api.markFreeHolder(card); api.markFreeHolder(null);
  assert.ok(holder.classes.has('holds-free'), 'a column with a free part gets holds-free');
  assert.ok(!empty.classes.has('holds-free'), 'a column without one loses it');
  assert.ok(!card.classes.has('holds-free'), 'only a slide\'s layout column');
  assert.match(read('src/js/18-editor-canvas-3.js'), /querySelectorAll\(':scope > \.content'\)\.forEach\(column => this\.markFreeHolder\(column\)\)/, 'every write-back keeps the class right');
});

test('joinedParts: the lines of a card stay apart unless a line ends a sentence or a clause', () => {
  const { joinedParts } = load([['joinedParts', '16c-reading-text.js']]);
  assert.equal(joinedParts(['Ahead of or behind your plan', 'The clock, the time left']), 'Ahead of or behind your plan<br>The clock, the time left');
  assert.equal(joinedParts(['It is done.', 'Next']), 'It is done. Next');
  assert.equal(joinedParts(['Two things:', 'one']), 'Two things: one');
  assert.equal(joinedParts(['<b>Bold</b>', '<i>then</i>', 'last.']), '<b>Bold</b><br><i>then</i><br>last.');
  assert.equal(joinedParts(['Alone']), 'Alone');
});

test('topHeavyOf: content under an anchored heading that ends above 65 % is top-heavy; covers, free parts and centred columns are not', () => {
  const box = (top, bottom) => ({ top, bottom, height: bottom - top });
  const block = (bottom, kind = 'ul', extra = {}) => ({ kind, matches: selector => selector.split(', ').some(part => part === kind || part === '.' + kind), getClientRects: () => [1], getBoundingClientRect: () => box(0, bottom), ...extra });
  const slide = (blocks, { classes = [], free = false, heading = true, h1 = false } = {}) => {
    const content = { children: blocks, matches: selector => classes.some(name => selector.includes('.' + name)), querySelector: selector => (selector.includes('h1') ? (h1 ? {} : null) : heading ? {} : null) };
    return { querySelector: selector => (selector === ':scope > .content' ? content : selector === ':scope > .is-free' ? (free ? {} : null) : null), getBoundingClientRect: () => box(0, 900) };
  };
  const api = load([['topHeavyOf', '19-tools-check-fit.js']], { CONFIG: { editor: { topHeavyShare: 0.65 } }, getComputedStyle: element => ({ position: element.absolute ? 'absolute' : 'static' }) });
  const of = copy => api.topHeavyOf.call({}, copy);
  assert.equal(of(slide([block(120, 'h2'), block(520)])), 58, 'a short list ending at 520 of 900 px');
  assert.equal(of(slide([block(120, 'h2'), block(700)])), 0, 'one ending at 78 % is fine');
  assert.equal(of(slide([block(120, 'h2'), block(520), block(800, 'p', { absolute: true })])), 58, 'a part laid over the slide does not count');
  assert.equal(of(slide([block(120, 'h2')])), 0, 'a heading alone is no top-heavy slide');
  assert.equal(of(slide([block(120, 'h2'), block(520)], { classes: ['hero'] })), 0, 'a cover');
  assert.equal(of(slide([block(120, 'h2'), block(520)], { classes: ['holds-free'] })), 0, 'a column with a free part');
  assert.equal(of(slide([block(120, 'h2'), block(520)], { classes: ['centre-room'] })), 0, 'centred already');
  assert.equal(of(slide([block(120, 'h2'), block(520)], { free: true })), 0, 'a text box on the slide fills the room');
  assert.equal(of(slide([block(120, 'h2'), block(520)], { heading: false })), 0, 'no heading at its place');
  assert.equal(of(slide([block(120, 'h2'), block(520)], { h1: true })), 0, 'a big title slide');
});

test('Check my slides: a top-heavy row has its own words, its Fix and a part in the summary line', () => {
  for (const key of ['editor.checkTopHeavy', 'editor.checkFixCentre', 'editor.checkCentred', 'editor.checkSummaryHeavy', 'editor.checkSummaryHeavies']) assert.ok(uiText(key), key);
  assert.match(uiText('editor.checkTopHeavy'), /\{percent\}%/);
  const ui = (key, values) => values && values.count !== undefined ? key + ':' + values.count : key;
  const api = load([['countText', '17-editor-core.js'], ['checkSummary', '19-tools-check-result.js']], { ui });
  const group = (kind, count = 1) => ({ kind, items: Array.from({ length: count }, () => [0, 0, 0, [], 0, 0]) });
  assert.equal(api.checkSummary.call({}, [group('heavy')]), 'editor.checkSummaryNoProblems, editor.checkSummaryHeavy:1', 'a hint, not a problem');
  assert.equal(api.checkSummary.call({}, [group('heavy'), group('heavy')]), 'editor.checkSummaryNoProblems, editor.checkSummaryHeavies:2');
  const result = read('src/js/19-tools-check-result.js') + read('src/js/19-tools-check-go.js');
  assert.match(result, /centre: 'editor\.checkFixCentre'/);
  assert.match(result, /heavy: '',/);
  assert.match(result, /column\.classList\.add\('centre-room'\)/);
});

test('the French process slide: its first step is short enough to keep the row clear of the controls bar', () => {
  assert.match(read('src/slides/process.html'), /data-tr-fr="L’éditeur s’ouvre ici"/);
});
