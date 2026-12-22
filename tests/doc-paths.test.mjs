// Every "A › B › C" path that the docs, the skill, the demo slides and the interface texts name must exist: a menu of the editor's menu bar
// (src/js/20c-commands-menu-table.js and the command labels), a Settings page, fold and card (src/markup/settings.html), or a row of the
// presenter view's More list (src/js/10b-presenter-view-2.js) and the Connect window (src/js/12e-connect-hub.js). No browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRepo as read } from './helpers.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const jsonBlock = path => JSON.parse(read(path).replace(/^[\s\S]*?<script[^>]*>/, '').replace(/<\/script>[\s\S]*$/, ''));
const EN = jsonBlock('src/data/ui-texts.html');
const LANGS = { en: EN };   // (the interface is English only; slides are checked in en, nl and fr below)

/** A node of the tree: { names: [label variants], children: [nodes], open: true when any words may follow it (a dialog's own contents) }. */
const node = (label, children = [], open = false) => ({ label, children, open });

/** The ways a label may be written in the docs: as is, without its "…", without a "(…)" part, without "Insert a" or "Text style:". */
function variants(label) {
  const out = new Set([label]);
  const add = text => { out.add(text); out.add(text.replace(/…$/, '')); };
  add(label);
  add(label.replace(/ \([^)]*\)/g, ''));
  add(label.replace(/ \([^)]*\)$/, '').replace(/ \([^)]*\)…$/, '…'));
  add(label.replace(/\s*on \/ off$/, ''));
  return [...out].filter(Boolean).sort((a, b) => b.length - a.length);
}

/** The editor's menu bar: menus, submenus, commands (labels in English: the editor is in English). */
function menuTree() {
  const table = read('src/js/20c-commands-menu-table.js');
  const at = table.indexOf('const MENUS');
  const MENUS = new Function(table.slice(at, table.indexOf('\n  ];', at) + 4).replace('const MENUS =', 'return'))();
  const ai = read('src/js/20c-commands-ai.js');
  const aiAt = ai.indexOf('const AI_MENU');
  MENUS.push(new Function('aiMenuShown', ai.slice(aiAt, ai.indexOf('];', aiAt) + 2).replace('const AI_MENU =', 'return'))(null));
  const commands = ['20c-editor-commands.js', '20c-commands-menu-table.js', '20c-commands-menubar.js', '20c-commands-ai.js', '17-editor-ai-writing.js'].map(name => read('src/js/' + name)).join('\n');
  const label = id => {
    const found = [...commands.matchAll(new RegExp("\\['" + id + "', '([\\w.]+)'", 'g'))].find(match => EN[match[1]]);
    if (found) return EN[found[1]];
    if (id.startsWith('ai-')) {   // (the AI tools: their label is in aiWriting.TOOLS)
      const tool = new RegExp("'?" + id.slice(3) + "'?: \\{[^}]*?label: '([\\w.]+)'").exec(commands) || new RegExp("'" + id + "': \\{[^}]*?label: '([\\w.]+)'").exec(commands);
      if (tool && EN[tool[1]]) return EN[tool[1]];
    }
    return null;
  };
  const shortAt = table.indexOf("'insert-image': 'menu.rowImage'");   // (the shorter words a row shows in its menu)
  const short = Object.fromEntries([...table.slice(table.lastIndexOf('{', shortAt), table.indexOf('};', shortAt)).matchAll(/'?([\w-]+)'?: '(menu\.\w+)'/g)].map(match => [match[1], EN[match[2]]]));
  assert.equal(short['delete-slide'], 'Delete');
  const rows = list => list.flatMap(row => {
    if (row === '-' || row.heading) return [];
    if (Array.isArray(row)) return [node(EN[row[0]], rows(row[1]))];
    const text = label(row);
    return [text, short[row]].filter(Boolean).map(name => node(name, [], true));
  });
  return MENUS.map(menu => node(EN[menu[1]], rows(menu[2])));
}

/** The Settings window in one language: page › card (or fold › card) › any text of that card. */
function settingsTree(texts) {
  const html = read('src/markup/settings.html');
  const pages = [...read('src/js/13-settings-panel.js').matchAll(/\['(\w+)', '\w+', '(settings\.nav\w+)'\]/g)];
  return pages.map(([, page, key]) => {
    const start = html.indexOf('data-page="' + page + '"');
    const next = html.indexOf('class="settings-page"', start + 1);
    const body = html.slice(start, next < 0 ? undefined : next);
    const card = section => {
      const heading = /<h3[^>]*data-ui="([\w.]+)"/.exec(section);
      if (!heading) return null;
      const words = [...section.matchAll(/data-ui="([\w.]+)"/g)].map(match => texts[match[1]]).filter(Boolean);
      return node(texts[heading[1]], words.map(text => node(text)), false);
    };
    const cards = text => text.split('<section').slice(1).map(card).filter(Boolean);
    const folds = [...body.matchAll(/<details class="settings-more">\s*<summary data-ui="([\w.]+)"><\/summary>([\s\S]*?)<\/details>\s*(?=<div class="settings-page-foot"|<\/div>|$)/g)];
    const outside = folds.reduce((text, fold) => text.replace(fold[0], ''), body);
    const foot = [...outside.matchAll(/settings-page-foot[\s\S]*?data-ui="([\w.]+)"><\/button>/g)].map(match => node(texts[match[1]]));
    const inFolds = folds.flatMap(fold => cards(fold[2]));
    const all = cards(outside).concat(inFolds);   // (a card in a fold, or a control of a card, may be named right after its page)
    return node(texts[key], all.concat(folds.map(fold => node(texts[fold[1]], cards(fold[2]))), foot, all.flatMap(each => each.children)));
  });
}

/** The presenter view's More list, with the Connect window under Connect…. */
function moreTree(texts) {
  const view = read('src/js/10b-presenter-view-2.js');
  const more = view.slice(view.indexOf('function presenterMoreHtml'));
  const keys = [...more.slice(0, more.indexOf('\n  }')).matchAll(/item\('[\w-]+', '\w+', '([\w.]+)'/g)].map(match => match[1]);
  const hub = read('src/js/12e-connect-hub.js');
  const groups = [...hub.matchAll(/\['(connect\.\w+)', \[([\s\S]*?)\]\]?,?\s*(?:\]|\n\s*\[|true\])/g)];
  const row = key => node(texts[key].replace(/\s*…$/, ''), [], true);
  const connect = [];
  for (const [, heading, body] of groups) {
    const rows = [...body.matchAll(/label: '([\w.]+)'/g)].map(match => row(match[1]));
    connect.push(node(texts[heading], rows), ...rows);
  }
  connect.push(node(texts['mic.label'], [], true), node(texts['tech.button'], [], true), node(texts['connect.checkHeading'], [], true));
  return keys.map(key => node(texts[key], key === 'connect.button' ? connect : [], key !== 'connect.button'));
}

const MENUS = menuTree();
/** The roots a path may start with, per language of the text. Words of the editor's tabs are free text (any interface text). */
function roots(lang) {
  const texts = LANGS[lang];
  const settings = settingsTree(texts);
  const list = [node(texts['settings.title'], settings), ...settings, node(texts['presenter.moreButton'], moreTree(texts))];
  if (lang === 'en') list.push(...MENUS);
  return list;
}
const ROOTS = { en: roots('en'), nl: roots('en'), fr: roots('en') };   // (the interface is English whatever language the slide is in)

/** Words just before a path that make it another program's path (Windows Settings, PowerPoint's File menu). */
const OTHER_PROGRAM = /(Windows|Mac|macOS|PowerPoint|Word|Office|Edge|Chrome|Safari|Firefox)\b[^.]{0,45}$/;

/** Checks the path that starts at `text` (just after "Root › "); returns the problem, or '' (any reading of the words that exists will do). */
function walk(children, text, trail) {
  let problem = trail + ' › ' + text.slice(0, 60);
  for (const child of children) {
    for (const name of variants(child.label)) {
      if (!text.startsWith(name) || /[\p{L}\p{N}]/u.test(text.charAt(name.length))) continue;
      const rest = text.slice(name.length).replace(/^…/, '');
      if (!rest.startsWith(' › ') || (child.open && !child.children.length)) return '';
      const deeper = walk(child.children, rest.slice(3), trail + ' › ' + child.label);
      if (!deeper) return '';
      if (deeper.length > problem.length) problem = deeper;
    }
  }
  return problem;
}

/** The problems in one text: every "Root › …" whose next part names nothing that exists. */
function problems(text, langs) {
  const found = [];
  for (const lang of langs) {
    for (const root of ROOTS[lang]) {
      for (const name of variants(root.label)) {
        const pattern = new RegExp('(?<![\\p{L}\\p{N}])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' › ', 'gu');
        for (const match of text.matchAll(pattern)) {
          if (OTHER_PROGRAM.test(text.slice(Math.max(0, match.index - 40), match.index))) continue;
          const problem = walk(root.children, text.slice(match.index + match[0].length), root.label);
          if (problem) found.push(problem);
        }
      }
    }
  }
  return [...new Set(found)];
}

const SKILL = '.claude/skills/animated-presentation/';
const DOCS = ['README.md', 'docs/GUIDE.md', SKILL + 'SKILL.md', ...readdirSync(join(ROOT, SKILL, 'references')).map(name => SKILL + 'references/' + name)];

test('doc paths: the tree knows the menus, the Settings pages and the More list', () => {
  assert.ok(MENUS.length >= 9 && MENUS.every(menu => menu.label && menu.children.length));
  assert.equal(ROOTS.en[0].children.length, 7, 'seven Settings pages (round 253: Quick first)');
  assert.ok(ROOTS.en.find(root => root.label === 'More').children.some(child => child.label === 'Connect…' && child.children.length));
});

for (const path of DOCS) {
  test('doc paths: ' + path, () => assert.deepEqual(problems(read(path), ['en']), [], path));
}

test('doc paths: the demo slides and their translations', () => {
  const dir = join(ROOT, 'src', 'slides');
  const all = readdirSync(dir).filter(name => name.endsWith('.html')).flatMap(name => problems(readFileSync(join(dir, name), 'utf8'), ['en', 'nl', 'fr']).map(problem => name + ': ' + problem));
  assert.deepEqual(all, []);
});

test('doc paths: the interface texts', () => {
  const all = [];
  for (const [key, text] of Object.entries(EN)) problems(text, ['en']).forEach(problem => all.push('en ' + key + ': ' + problem));
  assert.deepEqual(all, []);
});
