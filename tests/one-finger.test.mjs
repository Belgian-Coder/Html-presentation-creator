// A drag follows one finger: outside the editor (which has editorTouch.secondFinger in front of all its drags) every part that listens to pointermove
// looks at the pointerId, so a second finger or a resting palm neither moves nor ends it. Parts that only react to a pointer passing over are listed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { manifestOrder } from './helpers.mjs';

/** Parts whose pointermove is no drag: a hover, a tilt, a tooltip. */
const NO_DRAG = new Map([['03c-interface.js', 'a list row lights up; a toast is swiped away'], ['07-components-charts.js', 'the value under the pointer'], ['07-fx-special.js', 'the card tilts to the pointer'], ['11b-private-preview.js', 'the row under the pointer']]);
const isEditorPart = name => /^(1[7-9]|20)/.test(name);

test('every drag outside the editor knows which finger it follows', () => {
  const listens = manifestOrder.filter(part => !isEditorPart(part.name) && /'pointermove'/.test(part.text)).map(part => part.name);
  assert.ok(listens.length > 5, 'the parts are found');
  assert.deepEqual(listens.filter(name => !NO_DRAG.has(name) && !/pointerId === |pointerId !== |hasPointerCapture\(event\.pointerId\)/.test(manifestOrder.find(part => part.name === name).text)), []);
  // a second finger must not start a drag of its own either: a part with a pointermove drag asks at pointerdown which finger it is
  assert.deepEqual(listens.filter(name => !NO_DRAG.has(name) && !/isPrimary|!== pointer\b|pointer !== null|pointer !== event|inkTakes|this\.active\)/.test(manifestOrder.find(part => part.name === name).text)), []);
  assert.deepEqual([...NO_DRAG.keys()].filter(name => !listens.includes(name)), [], 'the list holds only parts that listen');
});
