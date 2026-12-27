// ui_flows part r319 (round 319): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r319 node tests/ui_flows.mjs).
//   F1 Find does not read on over a line break or a counted number; one Replace in a title made of letters changes what is read out.
//   D1 Duplicate gives the copy its own rules (Code tab): another id, a block of its own; Undo takes both away.
//   N1 A number changed by dragging its name goes back when the browser takes the pointer (pointercancel).
//   P1 The private "→" lines of the notes stay out of the reading version and the show pack, whatever their tag; the other lines are all there.
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sourceOf } from './helpers.mjs';

const SLIDE = `<section class="scene" data-name="r319" data-title="Round 319" data-estimate="30"><div class="content">
  <h2 aria-label="IDEA"><span>I</span><span>D</span><span>E</span><span>A</span></h2>
  <p class="r319-lines">Line one<br>Line two</p>
  <p class="is-free" data-css="r319css" style="--x: 300px; --y: 600px">Own rules</p></div>
  <style data-element-css="r319css">@scope {[data-css="r319css"] {letter-spacing: 3px;
}}</style>
  <aside class="speaker-notes"><h4>Kept heading</h4><div>→ SECRET one</div><h4>→ SECRET two</h4>Kept bare words<p>Kept line<br>→ SECRET three</p><blockquote>Kept quote</blockquote><ul><li>Kept point</li><li>-&gt; SECRET four</li></ul></aside>
</section>
`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r319({ call, evaluate, waitFor, check, startEditor, page, folder }) {
  const file = join(folder, 'r319.html');   // (the shipped file with the slide above in front)
  const text = readFileSync(page, 'utf8'), first = text.indexOf('<section class="scene', text.indexOf('id="deck"'));
  writeFileSync(file, text.slice(0, first) + SLIDE + text.slice(first));
  try {
    if (!await startEditor(1366, 768, false, file, 'r319')) { check(false, 'r319: the editor did not open'); return; }

    // Code tab round trips need the browser's real HTML, SVG and CSS parsers.
    const helpers = ['childKind', 'cleanCssAttribute', 'foreignCss', 'noTags'].map(name => sourceOf(name)).join('\n');
    const code = sourceOf('editorCode') + '\n' + helpers;
    const exercise = body => evaluate(`(() => { ${code}
      const ui = key => key, editor = { model: document }, editorLayers = { refusesRemoval: () => false };
      const scene = document.createElement('section'), editorCanvas = { scene, change: fn => fn() };
      ${body} })()`);
    const table = await exercise(`
      scene.innerHTML = '<table data-css="a"><tbody><tr data-css="b"><td data-css="c">1</td><td data-css="c">2</td></tr></tbody></table>';
      for (const id of ['a', 'b', 'c']) {
        const style = document.createElement('style');
        style.dataset.elementCss = id;
        style.textContent = editorCode.rulesSheet(id, '--label: "' + id + '";');
        scene.append(style);
      }
      const copy = scene.firstElementChild.cloneNode(true);
      editorCode.carryRules(copy);
      const template = document.createElement('template');
      template.innerHTML = copy.outerHTML;
      const pasted = template.content.firstElementChild, target = document.createElement('section');
      editorCode.adoptRules(pasted, target);
      const ids = [pasted, ...pasted.querySelectorAll('[data-css]')].map(e => e.dataset.css);
      return { ids, rules: ids.map(id => [...target.children].find(s => s.dataset.elementCss === id)?.textContent),
        count: target.children.length, left: pasted.outerHTML.includes('data-carried-') };`);
    check(table.count === 3 && !table.left && table.ids[2] === table.ids[3] && table.ids.every((id, i) =>
      !['a', 'b', 'c'].includes(id) && table.rules[i]?.includes('[data-css="' + id + '"]') && table.rules[i].includes('--label: "' + 'abcc'[i] + '"')),
      'r319: table paste lost or shared element rules ' + JSON.stringify(table));

    const drawingEdit = await exercise(`
      const INLINE_TAGS = new Set(), canvas = { scene, ${sourceOf('blockOf', '18-canvas-select.js')} };
      scene.innerHTML = '<svg><g><svg><rect width="8" height="8"/></svg></g></svg>';
      editorCanvas.selected = canvas.blockOf(scene.querySelector('rect'));
      editorCode.currentHtml = () => editorCanvas.selected.outerHTML;
      editorCode.htmlBase.element = editorCode.currentHtml();
      editorCode.onHtmlChange({ dataset: { html: 'element' }, value: '<g><rect width="12" height="8"/></g>' });
      return scene.querySelector('g') instanceof SVGGElement && scene.querySelector('rect') instanceof SVGRectElement;`);
    check(drawingEdit, 'r319: editing a selected group in a nested SVG turned it into HTML');

    const cleaned = await exercise(`
      const html = '<section class="scene"><p data-css="c1" style="background:url(https://outside.invalid/inline)">text</p>' +
        '<svg><rect fill="url(https://outside.invalid/paint)"/></svg>' +
        '<img data-carried-css="c2" data-carried-rules="@scope {[data-css=&quot;c2&quot;] {background:url(https://outside.invalid/carried)}}">' +
        '<style data-slide-css>@scope { @import url(https://outside.invalid/a); p {color:red; background:url(https://outside.invalid/b)} }</style>' +
        '<style data-element-css="c1">' + editorCode.rulesSheet('c1', 'background:url(https://outside.invalid/c); filter:url(#local)') + '</style>' +
        '</section>';
      return editorCode.parseHtml(html, 'slide').node?.outerHTML;`);
    check(cleaned && !cleaned.includes('outside.invalid') && cleaned.includes('color:red') && cleaned.includes('filter:url(#local)'),
      'r319: pasted HTML kept outside CSS or lost local rules ' + cleaned);
    const links = await exercise(`
      const types = ['image/svg+xml', 'text/xml', 'application/xml', 'text/javascript'];
      const html = '<div>' + types.map(type => '<a href="Da&#9;ta:' + type + ';charset=utf-8,x">link</a>').join('') +
        '<svg><animate values="#here;data:text/xml,x"/></svg><img src="data:image/png;base64,AA"></div>';
      return editorCode.parseHtml(html, 'element').node.outerHTML;`);
    check(!/href=|values=/.test(links) && links.includes('data:image/png'), 'r319: unsafe data links or missing embedded picture ' + links);
    const pictures = await exercise(`
      const source = 'data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E';
      const img = '<img src="' + source + '">';
      const slide = editorCode.parseHtml('<section class="scene">' + img + '<svg><animate to="' + source + '"/></svg></section>', 'slide').node;
      return [editorCode.parseHtml(img, 'element').node, slide.querySelector('img')].every(node => node.getAttribute('src') === source)
        && !slide.querySelector('animate').hasAttribute('to');`);
    check(pictures, 'r319: SVG data belongs only in the HTML image source');

    // ---- F1 ----
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="edit"]').click(); 1`);
    await waitFor(`!!document.querySelector('[data-command="find-replace"]')`, 3000);
    await evaluate(`document.querySelector('[data-command="find-replace"]').click(); 1`);
    if (!await waitFor(`!!document.querySelector('[data-find-field="find"]')?.getClientRects().length`, 4000)) { check(false, 'r319 F1: Find and replace did not open'); return; }
    const type = (field, words) => evaluate(`(f => { f.value = ${JSON.stringify(words)}; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('[data-find-field="${field}"]')); 1`);
    const count = `document.querySelector('.editor-find-count').textContent`, noMatch = `document.querySelector('.editor-find-count').classList.contains('is-none')`;
    await type('find', 'Line two');
    check(await waitFor(`/1/.test(${count}) && !${noMatch}`, 4000), 'r319 F1: words after a line break are not found: ' + await evaluate(count));
    await type('find', 'oneLine');
    check(await waitFor(noMatch, 4000), 'r319 F1: Find reads on over a line break: ' + await evaluate(count));
    await type('find', 'IDEA'); await type('replace', 'PLAN');
    await waitFor(`!${noMatch}`, 4000);
    const title = `document.querySelector('.editor-canvas h2')`;
    for (let press = 0; press < 2 && await evaluate(`${title}.textContent.trim() === 'IDEA'`); press++) {   // (the first press may only show the match)
      await evaluate(`document.querySelector('[data-find="replace"]').click(); 1`);
      await waitFor(`${title}.textContent.trim() === 'PLAN'`, 1500);
    }
    check(await evaluate(`${title}.textContent.trim() === 'PLAN' && ${title}.getAttribute('aria-label') === 'PLAN'`), 'r319 F1: one Replace in a title of letters: ' + await evaluate(`${title}.outerHTML`));
    await evaluate(`document.querySelector('[data-find="close"]').click(); 1`);

    // ---- D1 ----
    const middle = selector => evaluate(`(e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })(document.querySelector(${JSON.stringify(selector)}))`);
    const mouse = (kind, at) => call('Input.dispatchMouseEvent', { type: kind, x: at.x, y: at.y, button: 'left', buttons: kind === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const at = await middle('.editor-canvas [data-css]');
    await mouse('mouseMoved', at); await mouse('mousePressed', at); await mouse('mouseReleased', at);
    check(await waitFor(`!!document.querySelector('.editor-canvas .editor-move')`, 4000), 'r319 D1: a click selects nothing');
    await evaluate(`document.querySelector('[data-command="duplicate"], [data-action="duplicate"]')?.click(); 1`);
    const rules = `(s => ({ ids: [...s.querySelectorAll('[data-css]')].map(e => e.getAttribute('data-css')), blocks: [...s.querySelectorAll('style[data-element-css]')].map(e => e.getAttribute('data-element-css')), left: s.querySelectorAll('[data-carried-css]').length }))(document.querySelector('.editor-canvas section.scene'))`;
    check(await waitFor(`document.querySelectorAll('.editor-canvas [data-css]').length === 2`, 4000), 'r319 D1: Duplicate made no copy');
    const both = await evaluate(rules);
    check(new Set(both.ids).size === 2 && both.ids.every(id => both.blocks.includes(id)) && !both.left, 'r319 D1: the copy shares the rules of the original ' + JSON.stringify(both));
    check(await evaluate(`[...document.querySelectorAll('.editor-canvas [data-css]')].every(e => getComputedStyle(e).letterSpacing === '3px')`), 'r319 D1: the copy lost the look of its rules');
    await evaluate(`document.querySelector('[data-command="undo"], [data-action="undo"]').click(); 1`);
    check(await waitFor(`(r => r.ids.length === 1 && r.blocks.length === 1)(${rules})`, 4000), 'r319 D1: Undo leaves the copy\'s rules ' + JSON.stringify(await evaluate(rules)));

    // ---- N1 ----
    const again = await middle('.editor-canvas [data-css]');
    await mouse('mouseMoved', again); await mouse('mousePressed', again); await mouse('mouseReleased', again);
    const field = `[...document.querySelectorAll('.editor-panel-body .editor-field > input[type="number"][data-element-field="--x"]')].find(e => e.getClientRects().length)`;
    if (!await waitFor(`!!${field}`, 5000)) { check(false, 'r319 N1: a placed text shows no field for its place'); return; }
    const drag = end => evaluate(`(input => { const name = input.parentElement.querySelector(':scope > span'), fire = (on, kind, x) => on.dispatchEvent(new PointerEvent(kind, { bubbles: true, cancelable: true, button: 0, pointerId: 1, clientX: x, clientY: 10 }));
      const before = input.value; fire(name, 'pointerdown', 100); fire(window, 'pointermove', 160); const during = input.value, busy = document.body.classList.contains('is-scrubbing'); fire(window, '${end}', 160); const after = input.value;
      fire(window, 'pointermove', 300); return { before, during, busy, after, later: input.value, still: document.body.classList.contains('is-scrubbing') }; })(${field})`);
    const cancelled = await drag('pointercancel');
    check(cancelled.busy && cancelled.during !== cancelled.before && cancelled.after === cancelled.before && cancelled.later === cancelled.before && !cancelled.still, 'r319 N1: a cancelled drag of a number ' + JSON.stringify(cancelled));

    // ---- P1 ----
    await evaluate(`window.__r319 = []; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__r319.push({ name: this.download, text: fetch(this.href).then(answer => answer.text()) }); }; window.showSaveFilePicker = undefined; window.showDirectoryPicker = undefined; 1`);
    const openCard = async (card, choice, go) => {
      await evaluate(`document.getElementById('editorMenu-file').click(); 1`);
      await waitFor(`!!document.querySelector('.editor-menubar-menu [data-command="share-export"]')`, 3000);
      await evaluate(`document.querySelector('.editor-menubar-menu [data-command="share-export"]').click(); 1`);
      await waitFor(`!!document.querySelector('.share-more-toggle')`, 8000);
      await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); 1`);
      if (choice) await evaluate(`document.querySelector('.share-card[data-card="${card}"] [data-choice="${choice}"]').click(); 1`);
      await evaluate(`document.querySelector('.share-card[data-card="${card}"] [data-go]').click(); 1`);
      return waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) ${go}')`, 5000);
    };
    const words = ['Kept heading', 'Kept bare words', 'Kept line', 'Kept quote', 'Kept point'];
    const readFile = async (name, what) => {
      if (!await waitFor(`window.__r319.some(file => ${name}.test(file.name))`, 60000)) { check(false, 'r319 P1: no ' + what + ' was made: ' + JSON.stringify(await evaluate(`window.__r319.map(file => file.name)`))); return; }
      const text = await evaluate(`(async () => (await window.__r319.find(file => ${name}.test(file.name)).text).replace(/<br>/g, ' '))()`);
      check(!/SECRET/.test(text), 'r319 P1: a private line of the notes is in the ' + what + ': ' + (/.{0,80}SECRET.{0,20}/.exec(text) || [''])[0]);
      const lost = words.filter(line => !text.includes(line));
      check(!lost.length, 'r319 P1: lines of the notes are missing in the ' + what + ': ' + lost.join(', '));
    };
    if (await openCard('reading', 'plain', '.reading-save')) {
      await evaluate(`(box => { if (box && !box.checked) box.click(); })(document.querySelector('.editor-dialog:not([hidden]) .reading-notes')); document.querySelector('.editor-dialog:not([hidden]) .reading-save').click(); 1`);
      await readFile('/-reading(-notes)?\\.html$/', 'reading version');
    } else check(false, 'r319 P1: the reading version window did not open');
    if (await openCard('elsewhere', '', '.pack-save')) {
      await evaluate(`(how => { if (how && [...how.options].some(o => o.value === 'files')) { how.value = 'files'; how.dispatchEvent(new Event('change', { bubbles: true })); } })(document.querySelector('.editor-dialog:not([hidden]) .pack-how')); document.querySelector('.editor-dialog:not([hidden]) .pack-save').click(); 1`);
      await readFile('/cue-sheet\\.html$/', 'cue sheet');
    } else check(false, 'r319 P1: the show pack window did not open');

    // ---- a block's HTML keeps the rules it carries (review 16) ----
    const methods = [sourceOf('parseHtml', '20e-editor-code-2.js'), sourceOf('cleanForeignMaster', '17-editor-panel.js')];
    const master = await evaluate(`(() => { ${helpers} const ui = key => key, editorCode = { ${methods[0]} isElementSheet: () => true };
      const editor = { ${methods[1]} model: document.implementation.createHTMLDocument(''), cleanForeign: node => node };
      return editor.cleanForeignMaster('<div data-css="r319m"><style data-carried-css="r319m">@scope {[data-css="r319m"] {letter-spacing: 3px;}}</style>Own</div>'); })()`);
    check(/<style data-carried-css="r319m">[^]*letter-spacing/.test(master), 'r319: a block lost the rules it carries: ' + master);
    const hostile = await evaluate(`(() => { ${helpers} const ui = key => key, editorCode = { ${methods[0]} isElementSheet: () => true };
      const editor = { ${methods[1]} model: document.implementation.createHTMLDocument(''), cleanForeign: node => node };
      return editor.cleanForeignMaster('<div><style data-carried-css="r319h" onload="void 0">p {}</style><svg><style data-carried-css="r319s" onload="void 0"><a onclick="void 0">q {}</a></style></svg></div>'); })()`);
    check(hostile.includes('r319h') && hostile.includes('r319s') && !/ on[a-z]+=|<a[ >]/i.test(hostile), 'r319: a block of another file kept a handler or an element in its rules: ' + hostile);
    // a comment like the program's own mark must not move rules into a drawing, where they are read as markup at the next parse
    const forged = await evaluate(`(() => { ${helpers} const ui = key => key, editorCode = { ${methods[0]} isElementSheet: () => true };
      const editor = { ${methods[1]} model: document.implementation.createHTMLDocument(''), cleanForeign: node => node };
      const made = editor.cleanForeignMaster('<div><svg><!--carried-place--><!--carried-place 0--></svg><style data-carried-css="r319f">p { --a: "<img src=x onerror=void(0)>" }</style></div>');
      const again = document.createElement('template'); again.innerHTML = made;
      return { made, images: again.content.querySelectorAll('img').length, kept: again.content.querySelectorAll('div > style[data-carried-css="r319f"]').length }; })()`);
    check(forged.images === 0 && forged.kept === 1, 'r319: a forged place moved the rules of a block: ' + JSON.stringify(forged));
    // rules carried for a drawing stay text when the block is written and read again
    const drawing = await evaluate(`(() => { const editorCanvas = { scene: document.createElement('section') }, editorCode = { safeInStyle: text => text };
      ${sourceOf('childKind')} const code = { ${sourceOf('carryRules', '20e-editor-code-2.js')} ${sourceOf('unpackCarried', '20e-editor-code-2.js')} };
      const rules = 'p { --a: "<foreignObject><img src=x onerror=void(0)></foreignObject>" }';
      const read = node => { const again = document.createElement('template'); again.innerHTML = node.outerHTML; return again.content.querySelectorAll('img').length; };
      const block = document.createElement('style'); block.setAttribute('data-element-css', 'c1'); block.textContent = rules; editorCanvas.scene.appendChild(block);
      const copied = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); copied.setAttribute('data-css', 'c1'); code.carryRules(copied);
      const attribute = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); attribute.setAttribute('data-carried-css', 'c1'); attribute.setAttribute('data-carried-rules', rules); code.unpackCarried(attribute);
      return [read(copied), read(attribute), copied.querySelectorAll('style').length, attribute.querySelectorAll('style').length]; })()`);
    check(String(drawing) === '0,0,1,1', 'r319: rules of a drawing block were read back as markup: ' + drawing);
  } finally { unlinkSync(file); }
}
