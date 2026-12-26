// ui_flows part b151: Find with a translation shown marks words just typed over an untranslated text, and no other greyed text (B151).
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function b151({ call, evaluate, waitFor, check, startEditor, page, folder }) {
  const copy = join(folder, 'b151.html');   // (no Dutch for the race slide's eyebrow and caption)
  writeFileSync(copy, readFileSync(page, 'utf8').replace(' data-tr-nl="Grafieken · één jaar per klik"', '').replace(' data-tr-nl="Voorbeeldcijfers: inschrijvingen per kanaal, in duizenden."', '').replace(/per channel/, 'per <span data-sample>channel</span>'));   // (an example word inside a greyed text: the canvas marks it, which is not typing)
  try {
    if (!check(await startEditor(1366, 768, false, copy, 'race'), 'b151: the editor did not open')) return;
    await evaluate(`(b => b && b.click())(document.querySelector('[data-action="language-menu"]')); 1`);
    await waitFor(`!!document.querySelector('[data-action="pick-language"][data-value="nl"]')`, 3000);
    await evaluate(`document.querySelector('[data-action="pick-language"][data-value="nl"]').click(); 1`);
    const TEXT = `document.querySelector('.editor-canvas .eyebrow.is-untranslated')`;
    if (!check(await waitFor(`!!${TEXT}`, 3000), 'b151: no greyed text to type in')) return;
    const at = await evaluate(`(r => ({ x: r.left + 12, y: r.top + r.height / 2 }))(${TEXT}.getBoundingClientRect())`);
    for (const clickCount of [1, 2]) for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount });
    if (!check(await waitFor(`!!document.activeElement?.closest('.eyebrow')`, 3000), 'b151: the text is not being typed in')) return;
    await evaluate(`getSelection().selectAllChildren(document.activeElement); 1`);
    await call('Input.insertText', { text: 'qzx grafiek' });
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="edit"]').click(); 1`);
    await waitFor(`!!document.querySelector('[data-command="find-replace"]')`, 3000);
    await evaluate(`document.querySelector('[data-command="find-replace"]').click(); 1`);
    await waitFor(`!!document.querySelector('[data-find-field="find"]')?.getClientRects().length`, 4000);
    const look = words => evaluate(`(f => { f.value = ${JSON.stringify(words)}; f.dispatchEvent(new Event('input', { bubbles: true }));
      return { count: document.querySelector('.editor-find-count').textContent, lit: [...(CSS.highlights.get('editor-find') || [])].map(r => r.startContainer.textContent).join(' | ') }; })(document.querySelector('[data-find-field="find"]'))`);
    const typed = await look('qzx');
    check(/1/.test(typed.count) && typed.lit === 'qzx grafiek', 'b151: Find did not light the words just typed ' + JSON.stringify(typed));
    const greyed = await look('channel');   // (the caption still has no Dutch: not counted, not lit)
    check(greyed.lit === '', 'b151: Find lights a greyed text it does not count ' + JSON.stringify(greyed));
  } finally { unlinkSync(copy); }
}
