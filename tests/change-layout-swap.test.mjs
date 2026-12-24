// Change layout: the old slide's chart or table takes the place of the new layout's example, and nothing of the old one is lost (docs/plans/I1-change-layout-swap.md has the case table).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const app = load([['placeWhole', '17-editor-slides.js'], ['exampleSpot', '17-editor-slides.js']]);
const scene = html => parseDocument('<section class="scene"><div class="content">' + html + '</div></section>').querySelector('section');
const EXAMPLE_CHART = '<figure class="chart" data-kind="bar" data-samples=""><figcaption data-sample="">What the numbers show</figcaption></figure>';
const EXAMPLE_TABLE = '<table><tbody><tr><td data-sample="">North</td></tr></tbody></table>';

/** Carries every chart and table of the old content to the new layout (as remakeSlide does) and gives the new slide. */
function carry(oldHtml, newHtml) {
  const old = scene(oldHtml), made = scene(newHtml), content = made.querySelector('.content'), taken = new Set();
  old.querySelector('.content').children.filter(node => node.tag).forEach(node => app.placeWhole(made, content, node, node.cloneNode(), taken));
  return made;
}
const charts = made => made.querySelectorAll('figure.chart');

const CASES = {
  untouched: EXAMPLE_CHART,
  typed: '<figure class="chart" data-kind="bar"><figcaption>Sales in 2025</figcaption></figure>',
  'a replaced word': '<figure class="chart" data-kind="bar"><figcaption data-sample="">Noord</figcaption></figure>',
  pasted: '<figure class="chart" data-kind="bar" data-rows="Q1|4;Q2|9"><figcaption data-sample="">What the numbers show</figcaption></figure>',
  translated: '<figure class="chart" data-kind="bar"><figcaption data-sample="" data-tr-nl="Cijfers">What the numbers show</figcaption></figure>',
  'settings changed': '<figure class="chart" data-kind="line" data-values="on" data-color="2"><figcaption data-sample="">What the numbers show</figcaption></figure>',
  'linked data table': '<figure class="chart" data-kind="bar" data-from-table="t1"><figcaption data-sample="">What the numbers show</figcaption></figure>',
  'short labels': '<figure class="chart" data-kind="bar"><figcaption data-sample="">Q1</figcaption></figure>',
};
for (const [name, html] of Object.entries(CASES)) {
  test('Change layout swaps the example chart for the old one: ' + name, () => {
    const made = carry(html, '<p>Intro</p>' + EXAMPLE_CHART);
    assert.equal(charts(made).length, 1, 'one chart, not two');
    assert.equal(charts(made)[0].outerHTML, scene(html).querySelector('figure').outerHTML, 'the old chart whole, with its words, settings and translations');
  });
}

test('the old table takes the example table\'s place, a second one is added, an effect\'s data table stays', () => {
  const two = carry('<table><tbody><tr><td>A</td></tr></tbody></table><table><tbody><tr><td>B</td></tr></tbody></table>', EXAMPLE_TABLE);
  assert.equal(two.querySelectorAll('table').length, 2);
  assert.equal(two.querySelector('[data-sample]'), null);
  const effect = carry('<table><tbody><tr><td>A</td></tr></tbody></table>', '<div class="fx-map">' + EXAMPLE_TABLE + '</div>');
  assert.equal(effect.querySelectorAll('table').length, 2);
});

test('two charts or tables on a layout without an example are both kept', () => {
  const rows = '<table><tbody><tr><td>A</td></tr></tbody></table><table><tbody><tr><td>B</td></tr></tbody></table>';
  assert.equal(carry(rows, '<p>Intro</p>').querySelectorAll('table').length, 2);
  assert.equal(charts(carry(CASES.typed + CASES.pasted, '<p>Intro</p>')).length, 2);
  assert.equal(charts(carry(CASES.typed + '<figure class="chart is-free"><figcaption>Mine</figcaption></figure>', '<p>Intro</p>')).length, 2);
});

test('a chart and a table do not swap places, and a layout without one gets it appended', () => {
  const other = carry('<table><tbody><tr><td>A</td></tr></tbody></table>', EXAMPLE_CHART);
  assert.equal(charts(other).length, 1);
  assert.equal(other.querySelectorAll('table').length, 1);
  assert.equal(charts(carry(CASES.typed, '<p>Intro</p>')).length, 1);
});

test('a freely placed chart goes on the slide and the example goes', () => {
  const made = carry('<figure class="chart is-free"><figcaption>Mine</figcaption></figure>', EXAMPLE_CHART);
  assert.equal(charts(made).length, 1);
  assert.equal(made.querySelector(':scope > figure.is-free'), charts(made)[0]);
});
