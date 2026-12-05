// No effect's selector may match the markup of another effect's template (round 147: the chart's .fx-bubble caught the chat's message bubbles).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from './minidom.mjs';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const selectors = readdirSync(join(SRC, 'js')).flatMap(name => [...readFileSync(join(SRC, 'js', name), 'utf8').matchAll(/^\s*selector: '(\.fx-[\w-]+)',/gm)].map(match => match[1]));
const root = parseDocument(readdirSync(join(SRC, 'templates')).filter(name => /^layouts(-\d+)?\.html$/.test(name)).sort((a, b) => (parseInt(a.replace(/\D/g, '')) || 1) - (parseInt(b.replace(/\D/g, '')) || 1)).map(name => readFileSync(join(SRC, 'templates', name), 'utf8').replace(/^(<!--@[^\n]*\n)+/, '')).join('')).all().find(element => element.tag === 'template').content;
const templates = root.all().filter(element => element.tag === 'section' && element.getAttribute('data-name'));

test('an effect selector only matches the effect it names, never one inside another effect', () => {
  assert.ok(selectors.length > 40 && templates.length > 40);
  const clashes = [];
  templates.forEach(slide => selectors.forEach(selector => slide.querySelectorAll(selector).forEach(element => {
    for (let up = element.parent; up && up !== slide; up = up.parent) {
      const outer = selectors.find(other => other !== selector && up.matches && up.matches(other));
      if (outer) clashes.push(slide.getAttribute('data-name') + ': ' + selector + ' inside ' + outer);
    }
  })));
  assert.deepEqual(clashes, []);
});
