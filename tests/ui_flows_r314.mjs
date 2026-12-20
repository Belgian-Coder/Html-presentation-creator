// ui_flows part r314 (round 314: slide delete, cut and paste with talk versions and "can be left out"): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r314 node tests/ui_flows.mjs).
//   D1 Deleting a slide named in data-optional-chapters takes its name out of the list; one undo puts it back.
//   D2 Deleting a slide of the talk version takes it out; Ctrl+X then Ctrl+V of a slide in the version puts the pasted slide back into it; one undo takes the paste back.
//   D3 Ctrl+X, undo the cut, Ctrl+V: the paste is a copy (a -2 name, no narration or review marks of its own, no place in the versions or the left-out list).
//   D4 Ctrl+X, Ctrl+V, undo the paste, Ctrl+V again: still the move (the name, the narration and review marks, the version and the left-out list come back).
// The unit tests are tests/r314.test.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { quiet } from './quiet.mjs';

/** The example with a narration, a transcript, a review note and review ids on captions, which is also in the "can be left out" list. */
function fixtureOf(page, folder) {
  let text = readFileSync(page, 'utf8');
  const sound = 'data:audio/webm;base64,GkXfo0AgQoaBAUL3gQFC8oEEQvOBCEKChHdlYm1Ch4ECQoWBAhhTgGc=';
  text = text.replace('<script type="application/json" id="deckAssets">\n{\n', `<script type="application/json" id="deckAssets">\n{\n  "audio/narration-captions.webm": "${sound}",\n`);
  text = text.replace('<section class="scene" data-name="captions" ', '<section class="scene" data-name="captions" data-narration="audio/narration-captions.webm" data-narration-length="1" data-transcript="Words said here." data-editor-note="[Ann] check this" data-review-ids="c1" ');
  text = text.replace('data-optional-chapters=\'["race","local-ai"]\'', 'data-optional-chapters=\'["race","local-ai","captions"]\'');
  const file = join(folder, 'cutpaste314.html');
  writeFileSync(file, text);
  return file;
}

/** The part, with the helpers of ui_flows.mjs. */
export async function r314({ call, evaluate, waitFor, sleep, check, problems, startEditor, folder, page }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(200); };
  // (the editor works on its own copy of the file: read it through the test hook's serialize, parsed)
  const FILE = `(() => { const doc = new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'); const deck = doc.getElementById('deck'); const scenes = [...doc.querySelectorAll('#stage > section.scene')]; return { optional: deck.getAttribute('data-optional-chapters') || '', routes: JSON.parse(deck.getAttribute('data-routes') || '[]'), names: scenes.map(s => s.getAttribute('data-name')), marks: Object.fromEntries(scenes.map(s => [s.getAttribute('data-name'), ['data-narration', 'data-transcript', 'data-editor-note', 'data-review-ids'].filter(a => s.hasAttribute(a)).join(',')])) }; })()`;
  const optional = async () => (await evaluate(FILE)).optional;
  const routeSlides = async () => (await evaluate(FILE)).routes[0].slides.join(',');
  const undo = async () => { await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await quiet(evaluate, 700); };
  const openLine = async name => { const at = (await evaluate(FILE)).names.indexOf(name); await evaluate(`document.querySelectorAll('.editor-slide-list > li[data-index]')[${at}].click(); 1`); await waitFor(`document.querySelector('.editor-slide-list li.is-selected')?.dataset.index === '${at}'`, 4000); };
  const listCount = () => evaluate(`document.querySelectorAll('.editor-slide-list > li[data-index]').length`);
  const focusList = async () => { await evaluate(`document.querySelector('.editor-slide-list li[tabindex="0"]').focus(); 1`); await sleep(200); };
  const cut = async () => { await focusList(); await key('x', 'KeyX', 88, 2); };
  const paste = async () => { await focusList(); await key('v', 'KeyV', 86, 2); };
  const MARKS = 'data-narration,data-transcript,data-editor-note,data-review-ids';   // (what the fixture puts on captions, in the order FILE reads them)
  const inList = (text, name) => new RegExp('(^|,)' + name + '(,|$)').test(text);

  await call('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__deckTestHooks = true;' });
  const file = fixtureOf(page, folder);
  if (!await startEditor(1600, 900, false, file)) { problems.push('r314: the editor did not open'); return; }

  // ---- D1: a deleted slide leaves the "can be left out" list ----
  check(/"race"/.test(await optional()), 'r314 D1: the example does not list race as a chapter that can be left out ' + await optional());
  await openLine('race');
  await focusList();
  const total = await listCount();
  await key('Delete', 'Delete', 46);
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${total - 1}`, 4000), 'r314 D1: Delete did not take the slide race away');
  const after = await optional();
  check(!/race/.test(after) && /local-ai/.test(after), 'r314 D1: the deleted slide\'s name stays in the list of chapters that can be left out ' + JSON.stringify(after));
  await undo();
  check(/"race"/.test(await optional()) && /"local-ai"/.test(await optional()), 'r314 D1: one undo did not put race back into the list ' + await optional());

  // ---- D2: a version loses a deleted slide; a cut slide pasted joins its version again ----
  await openLine('captions');
  const before = await routeSlides();
  check(/(^|,)captions(,|$)/.test(before), 'r314 D2: captions is not in the version of the example ' + before);
  const count = await listCount();
  await cut();
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${count - 1}`, 4000) && !/(^|,)captions(,|$)/.test(await routeSlides()), 'r314 D2: Ctrl+X did not take captions out of the version ' + await routeSlides());
  await paste();
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${count}`, 4000), 'r314 D2: Ctrl+V did not paste the slide');
  const pasted = (await routeSlides()).split(',');
  check(pasted.length === before.split(',').length && pasted.some(name => /^captions/.test(name)), 'r314 D2: the pasted slide is not in the version again ' + JSON.stringify({ before, pasted }));
  await undo();
  check(!/(^|,)captions(,|$)/.test(await routeSlides()) && await listCount() === count - 1, 'r314 D2: one undo did not take the paste back whole ' + JSON.stringify({ routes: await routeSlides(), count: await listCount() }));
  await undo();   // (the cut too: D3 and D4 start from the whole deck)
  check(await listCount() === count && inList(await routeSlides(), 'captions'), 'r314 D2: the second undo did not bring the cut slide back');

  // ---- D3: cut, undo the cut, paste: a copy, not the move ----
  await openLine('captions');
  await cut();
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${count - 1}`, 4000), 'r314 D3: Ctrl+X did not take captions away');
  await undo();
  const restored = await evaluate(FILE);
  check(await listCount() === count && restored.marks.captions === MARKS && inList(restored.routes[0].slides.join(','), 'captions') && /"captions"/.test(restored.optional), 'r314 D3: undo did not bring captions back with its marks and places ' + JSON.stringify(restored));
  await paste();
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${count + 1}`, 4000), 'r314 D3: Ctrl+V did not paste the slide');
  const copied = await evaluate(FILE);
  check(copied.names.includes('captions-2'), 'r314 D3: the paste beside the original did not get a name of its own ' + JSON.stringify(copied.names));
  check(copied.marks['captions-2'] === '', 'r314 D3: the copy kept the original\'s narration or review marks ' + JSON.stringify(copied.marks));
  check(copied.marks.captions === MARKS, 'r314 D3: the original lost its marks ' + JSON.stringify(copied.marks));
  check(inList(copied.routes[0].slides.join(','), 'captions') && !inList(copied.routes[0].slides.join(','), 'captions-2'), 'r314 D3: the copy was spliced into the talk version ' + copied.routes[0].slides.join(','));
  check(/"captions"/.test(copied.optional) && !/captions-2/.test(copied.optional), 'r314 D3: the copy was put in the can-be-left-out list ' + copied.optional);
  await undo();
  check(await listCount() === count, 'r314 D3: one undo did not take the copy away');

  // ---- D4: cut, paste, undo the paste, paste again: still the move ----
  await openLine('captions');
  await cut();
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${count - 1}`, 4000), 'r314 D4: Ctrl+X did not take captions away');
  await paste();
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${count}`, 4000), 'r314 D4: Ctrl+V did not paste the slide');
  const moved = await evaluate(FILE);
  check(moved.names.includes('captions') && !moved.names.includes('captions-2') && moved.marks.captions === MARKS && inList(moved.routes[0].slides.join(','), 'captions') && /"captions"/.test(moved.optional), 'r314 D4: the first paste is not the move itself ' + JSON.stringify(moved));
  await undo();
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${count - 1}`, 4000), 'r314 D4: one undo did not take the paste back');
  await paste();
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${count}`, 4000), 'r314 D4: the second Ctrl+V did not paste the slide');
  const again = await evaluate(FILE);
  check(again.names.includes('captions') && !again.names.includes('captions-2'), 'r314 D4: the second paste did not keep the cut slide\'s name ' + JSON.stringify(again.names));
  check(again.marks.captions === MARKS, 'r314 D4: the second paste lost the narration or review marks ' + JSON.stringify(again.marks));
  check(inList(again.routes[0].slides.join(','), 'captions'), 'r314 D4: the second paste did not join the talk version again ' + again.routes[0].slides.join(','));
  check(/"captions"/.test(again.optional), 'r314 D4: the second paste did not join the can-be-left-out list again ' + again.optional);
}
