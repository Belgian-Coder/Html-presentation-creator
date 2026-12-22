// Every name of a big object (const editor = { ... }, rehearsalAudio, ...) is used once: a second one with the same name silently replaces the first,
// and `this.name = value` over a method breaks every later call of it (round 320: rehearsalAudio.wanted).
import test from 'node:test';
import assert from 'node:assert/strict';
import { manifestOrder } from './helpers.mjs';

/** The names of the big objects over all parts, in order: { object: { names: Map(name -> ['file:line', kind]), twice: [], replaced: [] } }. */
function objectNames(parts) {
  const objects = {};
  let open = null;
  for (const [file, lines] of parts) lines.forEach((line, at) => {
    const start = /^ {2}const (\w+) = \{$/.exec(line);
    if (start) { open = objects[start[1]] = { names: new Map(), twice: [], sets: [] }; return; }
    const more = /^ {2}Object\.assign\((\w+), \{$/.exec(line);   // (a later part adds to the object)
    if (more) { open = objects[more[1]] = objects[more[1]] || { names: new Map(), twice: [], sets: [] }; return; }
    if (/^ {2}\S/.test(line) && !/^ {2}(\/\/|\/\*|\*)/.test(line)) { open = null; return; }   // (the end of the object: "  };", or the next thing at that level)
    if (!open) return;
    const own = /^ {4}(?:(?:async|get|set) )?(\w+)(\(|:)/.exec(line), accessor = /^ {4}(?:get|set) /.test(line);
    if (own && !accessor) {
      const place = file + ':' + (at + 1);
      if (open.names.has(own[1])) open.twice.push(own[1] + ' (' + open.names.get(own[1])[0] + ' and ' + place + ')');
      open.names.set(own[1], [place, own[2] === '(' || /^ {4}\w+: (?:async )?(?:function\b|\([^)]*\) =>|\w+ =>)/.test(line) ? 'method' : 'value']);
    }
    for (const set of line.matchAll(/\bthis\.(\w+) = /g)) open.sets.push([set[1], file + ':' + (at + 1)]);
  });
  return objects;
}

test('a name is used once in an object, and no method is written over', () => {
  const objects = objectNames(manifestOrder.map(part => [part.name, part.text.split(/\r?\n/)])), wrong = [];
  assert.ok(Object.keys(objects).length > 100 && objects.rehearsalAudio.names.size > 20, 'the objects are found');
  for (const [name, { names, twice, sets }] of Object.entries(objects)) {
    twice.forEach(word => wrong.push(name + '.' + word + ' is there twice'));
    sets.filter(([key]) => names.has(key) && names.get(key)[1] === 'method').forEach(([key, place]) => wrong.push(name + '.' + key + ' is a method, and ' + place + ' writes over it'));
  }
  assert.deepEqual(wrong, []);
});

test('the check finds a name used twice and a method written over', () => {
  const { box } = objectNames([['a.js', ['  const box = {', "    wanted: '',", '    wanted() { return 1; },', '    play() { this.wanted = 2; },', '  };']]]);
  assert.equal(box.twice.length, 1);
  assert.deepEqual(box.sets, [['wanted', 'a.js:4']]);
  const { grid } = objectNames([['a.js', ['  const grid = {', '    draw() {},', '  };']], ['b.js', ['  Object.assign(grid, {', '    draw() {},', '  });']]]);
  assert.equal(grid.twice.length, 1, 'also in a part that adds to the object');
});
