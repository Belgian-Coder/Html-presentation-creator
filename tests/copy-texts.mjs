// Which interface texts (deckUiTexts keys) can the code of a copy still read? Round 283. A copy without the editor (view) or without the
// presenter view (noPresenter) keeps the code of the page minus the EDITOR-ONLY / PRESENTER-ONLY pieces; a key no remaining code can ask for is
// never shown there, so COPY_POLICY (src/js/13-copy-texts.js) may drop it. Run `node tests/copy-texts.mjs` to print the three lists again
// (view, noPresenter, lean = both cut), after a build. A key counts as read when the remaining page (code, slides, templates, other data blocks, all but the
// texts block itself and the lists) has: (1) the whole key as a word of dotted names (not inside a longer name); (2) a text directly before a + or a ${ that the key starts with (a key built
// as 'net.' + kind); (3) a key = a quoted word + a quoted suffix that follows a +, such as label('keys') with name + '.hint'; (4) for a key ending in
// Touch, the same of the key without it (editor.touchWording). The test tests/copy-texts-283.test.mjs applies the rows and asserts no read key is gone.
import { plainPage, builtPage } from './page.mjs';

const mark = kind => new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g');
/** Stems that are text, not interface keys: 'ai.' + oldName names a legacy browser model (src/js/16-model-helpers.js). */
const NOT_KEY_STEMS = new Set(['ai.']);
/** Keys the remaining code names but never asks for in a copy without the editor: each one checked by hand (guarded by hasEditor() or editorIsOpen(), reached only from the editor's own flows, or not a key at all). */
const NEVER_ASKED = new Set([
  'editor.close',   // (the call editor.close() in startFromFirstSlide, not a text)
  'take.recording',   // (the field of a camera take in 12c-obs-camera-record, not a text)
  'editor.tabSlide', 'editor.slideNotes',   // (the notes pane, only when hasEditor())
  'editor.historyFixColours',   // (settings-panel-2: only when editorIsOpen())
  'editor.checkFitTime',   // (10-timer: only when editorIsOpen())
  'editor.narrationBusy',   // (a rehearsal recording kept in the file: after editor.whenModelFree(), the editor's flow)
  'fx.set.intervalOutside', 'fx.set.intervalNoNumber', 'fx.set.sankeySkipped', 'fx.set.sankeySkippedOne', 'fx.set.sankeyEstimate',   // (the `problems` of an effect's settings, asked for by the editor's settings panel)
]);

/** Literal tails after `+` that are CSS units or plain words, never the end of a key (checked by hand). */
const HARMLESS_TAILS = new Set(['px', 'ms', 'em', 'rem', 'vh', 'vw', 'deg', 'pt', 'fr']);

/** A text of three words or more that all hold a dot (the prefix lists of src/js/13-copy-texts.js and COPY_POLICY): never code that reads a key. */
const LIST_LITERAL = /(['"`])(?:[A-Za-z0-9_-]*\.[A-Za-z0-9._-]* ){2,}[A-Za-z0-9_-]*\.[A-Za-z0-9._-]*\1/g;

/** Packed data (the skill for AI assistants): its random letters can look like a key's end, such as `.on` between back quotes. Packed code is never here: plainPage has unpacked it. */
const PACKED_DATA = /<script type="application\/x-gzip-base85" id="deckAiSkill">[\s\S]*?<\/script>/;

/** The page without the elements carrying `attribute` (a balanced scan of the element's own tag: its start tag to the matching end tag; the page's markup is plain HTML). */
function withoutElements(html, attribute) {
  const start = new RegExp('<([a-z][a-z0-9]*)\\b[^>]*\\s' + attribute + '(?=[\\s>=])[^>]*>', 'g');
  let out = '', at = 0, found;
  while ((found = start.exec(html))) {
    if (found.index < at) continue;
    const tag = new RegExp('<(/?)' + found[1] + '\\b[^>]*>', 'g');
    tag.lastIndex = found.index + found[0].length;
    let depth = 1, end = html.length, piece;
    while (depth && (piece = tag.exec(html))) { depth += piece[1] ? -1 : (/\/>$/.test(piece[0]) ? 0 : 1); end = tag.lastIndex; }
    out += html.slice(at, found.index); at = end; start.lastIndex = end;
  }
  return out + html.slice(at);
}

/** What a copy for `destination` ('view', 'noPresenter' or 'view noPresenter') keeps: { table, readable: Set of keys its code can read }. */
export function analyse(destination, html = builtPage) {
  let page = html;
  if (destination.includes('view')) page = page.replace(mark('EDITOR'), '');
  if (destination.includes('noPresenter')) page = page.replace(mark('PRESENTER'), '');
  page = plainPage(page);
  if (destination.includes('noPresenter')) page = withoutElements(page, 'data-presenter-tool');   // (round 289: Settings hides these cards in a copy without the presenter view: their texts are never shown)
  const block = /<script type="application\/json" id="deckUiTexts">([\s\S]*?)<\/script>/.exec(page), table = JSON.parse(block[1]);
  const code = page.replace(block[0], '').replace(PACKED_DATA, '').replace(LIST_LITERAL, '""');
  const tokens = new Set(code.match(/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+/g)), stems = new Set(), words = new Set(), suffixes = new Set();
  for (const found of code.matchAll(/([A-Za-z0-9_.-]{3,})['"`]\s*\+/g)) stems.add(found[1]);
  for (const found of code.matchAll(/([A-Za-z0-9_.-]{3,})\$\{/g)) stems.add(found[1]);
  for (const found of code.matchAll(/(?=(['"`])([A-Za-z0-9_.-]{2,60})\1)/g)) { words.add(found[2]); if (found[2][0] === '.') suffixes.add(found[2]); }
  const tails = new Set();   // literal tails after `ident +` or `${x}`: 'Touch', 'Pointer' ... (key + 'Pointer')
  for (const found of code.matchAll(/[A-Za-z0-9_)\]]\s*\+\s*(['"`])([A-Za-z][A-Za-z0-9_-]{1,30})\1/g)) tails.add(found[2]);
  for (const found of code.matchAll(/\}([A-Za-z][A-Za-z0-9_-]{1,30})[`]/g)) tails.add(found[1]);
  const stemList = [...stems].filter(stem => !NOT_KEY_STEMS.has(stem)), suffixList = [...suffixes];
  const reads = key => tokens.has(key) || stemList.some(stem => key.startsWith(stem)) || suffixList.some(suffix => key.endsWith(suffix) && words.has(key.slice(0, -suffix.length)));
  const never = key => destination.includes('view') && NEVER_ASKED.has(key), readable = new Set(Object.keys(table).filter(key => !never(key) && (reads(key) || tailRead(key))));
  const keys = Object.keys(table);
  function tailRead(key) { return [...tails].some(tail => key.length > tail.length && key.endsWith(tail) && reads(key.slice(0, -tail.length))); }
  const unresolved = [...tails].filter(tail => !HARMLESS_TAILS.has(tail) && keys.some(key => key.endsWith(tail)) && !keys.some(key => key.endsWith(tail) && readable.has(key)));
  if (unresolved.length) throw new Error('copy-texts: a literal tail after + matches interface keys but resolves none: ' + unresolved.join(' ') + ' (add it to HARMLESS_TAILS after checking, or fix the analyser)');
  return { table, readable };
}

/** The shortest prefixes that cover `drop` (keys) and no key of `table` outside `allowed` (a Set): [prefix]; keys that no prefix can cover safely are left out. */
export function prefixesFor(table, drop, allowed) {
  const keys = Object.keys(table), candidates = new Set();
  for (const key of drop) { const parts = key.split('.'); for (let n = 1; n < parts.length; n++) candidates.add(parts.slice(0, n).join('.') + '.'); candidates.add(key); }
  const safe = [...candidates].filter(prefix => keys.every(key => !key.startsWith(prefix) || allowed.has(key))).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
  const out = [];
  safe.forEach(prefix => { if (!out.some(shorter => prefix.startsWith(shorter))) out.push(prefix); });
  return out;
}

const EXISTING = 'editor. cmd. fx.set. fx.hint. ai.'.split(' ');   // (the row 'view' had before round 283: kept as it is)

/** The three lists { view, noPresenter, lean } of prefixes, worked out from the built page (what src/js/13-copy-texts.js holds). */
export function lists() {
  const view = analyse('view'), noPresenter = analyse('noPresenter'), both = analyse('view noPresenter');
  const old = key => EXISTING.some(prefix => key.startsWith(prefix));
  const unread = (one, skip) => Object.keys(one.table).filter(key => !one.readable.has(key) && !skip(key));
  const lone = unread(view, old), nope = unread(noPresenter, () => false), allowedView = new Set([...lone, ...Object.keys(view.table).filter(old)]);
  const forView = prefixesFor(view.table, lone, allowedView), forNone = prefixesFor(noPresenter.table, nope, new Set(nope));
  const covered = key => [...forView, ...forNone].some(prefix => key.startsWith(prefix)) || old(key);
  const rest = unread(both, covered), allowedBoth = new Set([...rest, ...Object.keys(both.table).filter(covered)]);
  return { view: forView, noPresenter: forNone, lean: prefixesFor(both.table, rest, allowedBoth) };
}

if (process.argv[1] && process.argv[1].endsWith('copy-texts.mjs')) {
  const found = lists();
  for (const [name, list] of Object.entries(found)) console.log(name + ' (' + list.length + '):\n' + list.join(' ') + '\n');
}
