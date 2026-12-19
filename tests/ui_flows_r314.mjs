// ui_flows part r314 (round 314: slide delete, cut and paste with talk versions and "can be left out"): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r314 node tests/ui_flows.mjs).
//   D1 Deleting a slide named in data-optional-chapters takes its name out of the list; one undo puts it back.
//   D2 Deleting a slide of the talk version takes it out; Ctrl+X then Ctrl+V of a slide in the version puts the pasted slide back into it; one undo takes the paste back.
// The unit tests are tests/r314.test.mjs.
import { quiet } from './quiet.mjs';

/** The part, with the helpers of ui_flows.mjs. */
export async function r314({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(200); };
  // (the editor works on its own copy of the file: read it through the test hook's serialize, parsed)
  const FILE = `(() => { const doc = new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'); const deck = doc.getElementById('deck'); return { optional: deck.getAttribute('data-optional-chapters') || '', routes: JSON.parse(deck.getAttribute('data-routes') || '[]'), names: [...doc.querySelectorAll('#stage > section.scene')].map(s => s.getAttribute('data-name')) }; })()`;
  const optional = async () => (await evaluate(FILE)).optional;
  const routeSlides = async () => (await evaluate(FILE)).routes[0].slides.join(',');
  const undo = async () => { await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await quiet(evaluate, 700); };
  const openLine = async name => { const at = (await evaluate(FILE)).names.indexOf(name); await evaluate(`document.querySelectorAll('.editor-slide-list > li[data-index]')[${at}].click(); 1`); await waitFor(`document.querySelector('.editor-slide-list li.is-selected')?.dataset.index === '${at}'`, 4000); };
  const listCount = () => evaluate(`document.querySelectorAll('.editor-slide-list > li[data-index]').length`);

  await call('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__deckTestHooks = true;' });
  if (!await startEditor(1600, 900, false)) { problems.push('r314: the editor did not open'); return; }

  // ---- D1: a deleted slide leaves the "can be left out" list ----
  check(/"race"/.test(await optional()), 'r314 D1: the example does not list race as a chapter that can be left out ' + await optional());
  await openLine('race');
  await evaluate(`document.querySelector('.editor-slide-list li[tabindex="0"]').focus(); 1`); await sleep(200);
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
  await evaluate(`document.querySelector('.editor-slide-list li[tabindex="0"]').focus(); 1`); await sleep(200);
  const count = await listCount();
  await key('x', 'KeyX', 88, 2);
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${count - 1}`, 4000) && !/(^|,)captions(,|$)/.test(await routeSlides()), 'r314 D2: Ctrl+X did not take captions out of the version ' + await routeSlides());
  await evaluate(`document.querySelector('.editor-slide-list li[tabindex="0"]').focus(); 1`); await sleep(200);
  await key('v', 'KeyV', 86, 2);
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li[data-index]').length === ${count}`, 4000), 'r314 D2: Ctrl+V did not paste the slide');
  const pasted = (await routeSlides()).split(',');
  check(pasted.length === before.split(',').length && pasted.some(name => /^captions/.test(name)), 'r314 D2: the pasted slide is not in the version again ' + JSON.stringify({ before, pasted }));
  await undo();
  check(!/(^|,)captions(,|$)/.test(await routeSlides()) && await listCount() === count - 1, 'r314 D2: one undo did not take the paste back whole ' + JSON.stringify({ routes: await routeSlides(), count: await listCount() }));
}
