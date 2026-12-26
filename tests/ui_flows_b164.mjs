// B164, B178, B183: Find counts, marks and changes only the displayed translation.
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Search across greyed words, a translated occurrence and notes with an embedded picture. */
export async function b164({ evaluate, waitFor, check, startEditor, page, folder }) {
  const copy = join(folder, 'b164.html');
  const body = '<p>Grey <span data-editor-sample="Example">qzxmark</span></p>' +
    '<p>Grey <span class="">qzxempty</span></p>' +
    '<p data-tr-nl="Echt qzxmark qzxempty qzxnotes">Translated line</p>' +
    '<xmp data-tr-nl="qzxrejected &amp;lt;/XmP&amp;gt;">qzxfallback</xmp>' +
    '<p><b data-tr-nl="qzxleft">Left</b><span data-tr-nl="qzxright">Right</span>' +
    '<i>Middle</i><span data-tr-nl="qzxlast">Last</span></p>';
  const notes = '<aside class="speaker-notes"><p>Grey qzxnotes<img data-asset="img/demo-local-ai.svg"></p>' +
    '<p>Untranslated paragraph</p>'.repeat(1999) + '</aside>';
  writeFileSync(copy, readFileSync(page, 'utf8').replace(/(<section class="scene" data-name="race"[^>]*>)[\s\S]*?<\/section>/,
    '$1<div class="content">' + body + '</div>' + notes + '</section>'));
  try {
    if (!check(await startEditor(1366, 768, false, copy, 'race', '?lang=nl'), 'b164: editor did not open')) return;
    if (!check(await waitFor(`!!document.querySelector('.editor-canvas .is-untranslated') && document.querySelector('.editor-canvas .content').textContent.includes('Echt')`, 3000), 'b164: no Dutch text')) return;
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="edit"]').click(); 1`);
    await waitFor(`!!document.querySelector('[data-command="find-replace"]')`, 3000);
    await evaluate(`document.querySelector('[data-command="find-replace"]').click(); 1`);
    if (!check(await waitFor(`!!document.querySelector('[data-find-field="find"]')?.getClientRects().length`, 3000), 'b164: Find did not open')) return;
    const field = (name, value) => `(f => { f.value = '${value}'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('[data-find-field="${name}"]'))`;
    const look = async (id, word, notes = false) => {
      const result = await evaluate(`(() => {
        ${field('find', word)};
        let copies = 0;
        if (${notes}) {
          const block = document.querySelector('.editor-canvas .speaker-notes');
          if (block.children.length !== 2000 || !block.querySelector('img[src]')) throw Error('Missing notes or picture');
          // Limit a regression to one deep copy so it cannot make millions of nodes.
          block.cloneNode = function (deep) { return Node.prototype.cloneNode.call(this, ++copies === 1 && deep); };
          try { document.querySelector('[data-find="notes"]').click(); } finally { delete block.cloneNode; }
        }
        const lit = [...(CSS.highlights.get('editor-find') || [])];
        const current = [...(CSS.highlights.get('editor-find-current') || [])][0];
        return { count: document.querySelector('.editor-find-count').textContent, marks: lit.length, current: current?.startContainer.textContent, copies };
      })()`);
      if (notes) check(result.copies === 0, 'b178: 2000 paragraphs caused ' + result.copies + ' copies of the notes');
      check(/^1\D+1$/.test(result.count) && result.marks === 1 && result.current?.startsWith('Echt '), id + ' ' + word + ': ' + JSON.stringify(result));
    };
    await look('b164', 'qzxmark');
    await look('b183', 'qzxnotes', true);
    await evaluate(`document.querySelector('[data-find="notes"]').click(); 1`);
    await look('b183', 'qzxempty');
    const expectMarks = async (word, expected) => {
      const actual = await evaluate(`(() => {
        ${field('find', word)};
        return { count: document.querySelector('.editor-find-count').textContent,
          marks: [...(CSS.highlights.get('editor-find') || [])].map(range => range.toString()) };
      })()`);
      check((expected ? /^1\D+1$/.test(actual.count) : !/\d/.test(actual.count)) &&
        JSON.stringify(actual.marks) === JSON.stringify(expected ? [word] : []), 'b164/b183 ' + word + ' ' + JSON.stringify(actual));
    };
    await expectMarks('qzxrejected', false);
    await expectMarks('qzxfallback', false);
    await expectMarks('qzxleftqzxright', false);
    await expectMarks('qzxrightqzxlast', false);
    await evaluate(`document.querySelector('[data-find="word"]').click(); 1`);
    await expectMarks('qzxleft', true);
    await evaluate(`document.querySelector('[data-find="word"]').click(); 1`);
    await look('b183', 'qzxempty');
    await evaluate(`${field('replace', 'gewijzigd')}; document.querySelector('[data-find="replace"]').click(); 1`);
    check(await waitFor(`document.querySelector('.editor-canvas .content').textContent.includes('Echt qzxmark gewijzigd') && document.querySelector('.editor-canvas .is-untranslated span[class=""]')?.textContent === 'qzxempty'`, 3000), 'b183: Replace missed the translated occurrence or changed the original');
    await evaluate(`document.querySelector('.editor-form-switch').click(); 1`);
    if (check(await waitFor(`!!document.querySelector('.editor-form-card.is-current .editor-form-input')`, 3000), 'b164: no form fields')) await look('b164 form', 'qzxmark');
  } finally { unlinkSync(copy); }
}
