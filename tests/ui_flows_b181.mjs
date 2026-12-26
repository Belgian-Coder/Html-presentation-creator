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
    const type = (host, text) => evaluate(`(() => {
      const field = ${host};
      field.textContent = ${JSON.stringify(text)};
      field.dispatchEvent(new InputEvent('input', { bubbles: true }));
      return field.textContent;
    })()`);
    const indented = '  Nieuw <b> & tekst\n\t\n';
    await type(block, indented);
    await pick('');
    const refused = '</XmP><b>outside</b>';
    check(await type(block, refused) === original, 'b181: original accepted an end tag');
    await pick('nl');
    check(await evaluate(`${block}.textContent`) === indented, 'b181: whitespace-only edit lost');
    check(await type(block, refused) === indented, 'b181: translation accepted an end tag');
    await evaluate(`document.querySelector('.editor-form-switch').click(); 1`);
    const field = `[...document.querySelectorAll('.editor-form-card.is-current .editor-form-input')].find(input => input.textContent.includes('Nieuw'))`;
    if (!check(await waitFor(`!!(${field})`, 3000), 'b181: missing literal field')) return;
    check(await evaluate(`${field}.textContent === ${JSON.stringify(indented)} && !${field}.children.length`), 'b181: Form parsed the literal tags');
    check(await type(field, refused) === indented, 'b181: Form accepted an end tag');
    const revised = '\n  <i>Voorbeeld</i> &amp;\n';
    await type(field, revised);
    await evaluate(`document.querySelector('.editor-form-switch').click(); 1`);
    await pick('');
    check(await evaluate(`${block}.textContent`) === original, 'b181: Form changed the original');
    await pick('nl');
    check(await evaluate(`${block}.textContent`) === revised, 'b181: Form changed the literal translation');
    await evaluate(`document.querySelector('[data-action="language-menu"]').click(); 1`);
    const translations = `document.querySelector('[data-action="pick-language"][data-value="@translations"]')`;
    if (!check(await waitFor(`!!${translations}`, 3000), 'b181: missing Translations action')) return;
    await evaluate(`${translations}.click(); 1`);
    const row = `[...document.querySelectorAll('.trans-row')].find(line => line.querySelector('.trans-original').textContent === 'Sample <b> & text')`;
    const area = `${row}?.querySelector('textarea')`;
    if (!check(await waitFor(`${area}?.value === ${JSON.stringify(revised)}`, 5000), 'b181: Translations lost literal words')) return;
    const xliff = '<xliff><file target-language="nl"><body><trans-unit id="race#9999" resname="xmp">' +
      '<source>Sample &lt;b&gt; &amp; text</source><target>  &lt;b&gt;Nieuw&lt;/b&gt;\n\n</target></trans-unit></body></file></xliff>';
    await evaluate(`(() => {
      const click = HTMLInputElement.prototype.click;
      try {
        HTMLInputElement.prototype.click = function () {
          const files = new DataTransfer();
          files.items.add(new File([${JSON.stringify(xliff)}], 'literal.xlf'));
          this.files = files.files;
          this.dispatchEvent(new Event('change'));
        };
        document.querySelector('[data-trans="import"]').click();
      } finally { HTMLInputElement.prototype.click = click; }
    })()`);
    check(await waitFor(`${area}?.value === '  <b>Nieuw</b>\\n\\n' && !${area}.hidden`, 5000), 'b181: XLIFF changed literal markup or whitespace');
  } finally { unlinkSync(copy); }
}
