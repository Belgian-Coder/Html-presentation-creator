// B181: a literal text block keeps its original across a translation edit.
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Edit the Dutch text, then switch away and back to read both stored values. */
export async function b181({ call, evaluate, waitFor, check, startEditor, page, folder }) {
  const copy = join(folder, 'b181.html');
  writeFileSync(copy, readFileSync(page, 'utf8').replace(/<div [^>]+>Charts · one year per click<\/div>/, '<xmp data-tr-nl="Voorbeeld">Sample <b> & text</xmp>'));
  try {
    if (!check(await startEditor(1366, 768, false, copy, 'race'), 'b181: editor did not open')) return;
    const block = `document.querySelector('.editor-canvas xmp')`;
    const pick = async code => {
      await evaluate(`document.querySelector('[data-action="language-menu"]').click(); 1`);
      const button = `document.querySelector('[data-action="pick-language"][data-value="${code}"]')`;
      if (!await waitFor(`!!${button}`, 3000)) throw Error('Missing language ' + code);
      await evaluate(`${button}.click(); 1`);
      return waitFor(`${block}?.hasAttribute('data-tr-orig') === ${!!code}`, 3000);
    };
    if (!check(await pick('nl'), 'b181: no Dutch canvas text')) return;
    const before = await evaluate(`${block}.textContent`);
    await evaluate(`${block}.focus(); getSelection().selectAllChildren(${block}); 1`);
    await call('Input.insertText', { text: 'Nieuw <b> & tekst' });
    if (!check(await waitFor(`${block}.textContent === 'Nieuw <b> & tekst'`, 3000), 'b181: edit did not reach the canvas')) return;
    await pick('');
    const original = await evaluate(`${block}.textContent`);
    await pick('nl');
    const after = await evaluate(`${block}.textContent`);
    check(original === 'Sample <b> & text' && before === 'Voorbeeld' && after === 'Nieuw <b> & tekst', 'b181: ' + JSON.stringify({ original, before, after }));
  } finally { unlinkSync(copy); }
}
