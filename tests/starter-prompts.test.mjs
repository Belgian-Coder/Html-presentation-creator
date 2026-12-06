// Unit tests of the starter's example marks: only real prompts are examples, never labels, column or plan names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { isStarterPrompt } = load([['isStarterPrompt', '17-editor-new.js']]);

test('starter prompts: texts to type over are examples', () => {
  for (const text of ['Your company or idea in one line', 'Pitch · Your name · Date', 'Je naam', 'Votre nom', 'Uw organisatie', 'Start with…', 'Your contact:', 'Customer name, company', 'Workshop · Date', 'Name of the training'])
    assert.ok(isStarterPrompt(text), text);
});

test('starter prompts: short labels and names are not', () => {
  for (const text of ['Us', 'Wij', 'Nous', 'Not started', 'In progress', 'Finished', 'Basic', 'Plus', 'Pro', 'Most chosen', 'Traction', 'Key numbers', 'hello@yourteam.com', 'Q1', 'Do first'])
    assert.ok(!isStarterPrompt(text), text);
});

const { starterFanPicks } = load([['starterFanPicks', '17-editor-new.js']]);

test('starter fan: the title, then the two layouts the fewest starters use (never a plain one)', () => {
  const starters = { a: [{ layout: 'title' }, { layout: 'cards' }, { layout: 'chart' }, { layout: 'qr' }, { layout: 'kanban' }], b: [{ layout: 'title' }, { layout: 'cards' }, { layout: 'kanban' }] };
  assert.deepEqual([...starterFanPicks(starters.a.map(spec => spec.layout), starters)], [0, 2, 1]);
  assert.deepEqual([...starterFanPicks(['title', 'qr'], { a: [] })], [0]);
});
