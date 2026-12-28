// I39: each row of Talk versions › Compare names its slide by the slide's own heading, not by the chapter the slides share.
import test from 'node:test';
import assert from 'node:assert';
import vm from 'node:vm';
import { jsParts } from './helpers.mjs';

test('a comparison row shows the slide heading', () => {
  const part = jsParts.find(one => one.name === '17-editor-routes-2.js').text;
  const start = part.indexOf('const slideButton = '), end = part.indexOf('const group = ', start);
  assert.ok(start > 0 && end > start);
  const slideButton = vm.runInNewContext(part.slice(start, end) + 'slideButton', {
    escapeHtml: text => String(text), ui: key => key, editorLanguages: { headingOf: scene => scene.heading },
  });
  const slide = { heading: 'One file, four sides', getAttribute: key => ({ 'data-title': 'See it', 'data-name': 'cube' })[key] };
  assert.match(slideButton(slide, 1, 2, false), /<span>One file, four sides<\/span>/);
});
