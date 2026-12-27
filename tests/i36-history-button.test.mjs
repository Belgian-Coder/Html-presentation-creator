// I36: the History button in the editor bar shows the history (clock) icon from UI_ICONS, keeps its labels, and opens/closes with aria-expanded.
// node --test tests/i36-history-button.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

const { UI_ICONS, uiIcon } = load(['UI_ICONS', 'uiIcon']);
const { topBarHtml } = load([['topBarHtml', '17-editor-screen.js']], { uiIcon });

test('I36: editor bar history button renders UI_ICONS.history after Redo with title, aria-label and aria-expanded', () => {
  const html = topBarHtml();
  const groupStart = html.indexOf('<span class="editor-bar-group is-history">');
  assert.ok(groupStart >= 0, 'missing .editor-bar-group.is-history');
  const groupEnd = html.indexOf('</span><span class="editor-bar-group">', groupStart);
  assert.ok(groupEnd > groupStart, 'missing end of .editor-bar-group.is-history');
  const group = html.slice(groupStart, groupEnd);
  const actions = [...group.matchAll(/data-action="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(actions, ['undo', 'redo', 'history'], 'history button must sit right after Redo');

  const button = group.match(/<button[^>]*data-action="history"[^>]*>([\s\S]*?)<\/button>/);
  assert.ok(button, 'missing history button');
  assert.match(button[0], /class="[^"]*\beditor-history-button\b[^"]*"/);
  assert.match(button[0], /data-ui-title="editor\.historyTooltip"/);
  assert.match(button[0], /data-ui-aria-label="editor\.historyTooltip"/);
  assert.match(button[0], /aria-expanded="false"/);
  assert.equal(button[1], uiIcon('history'), 'button must render uiIcon("history") without chevron or is-down rotation');
  assert.ok(UI_ICONS.history && !button[1].includes('is-down') && !button[1].includes(UI_ICONS.chevron));
});

test('I36: history button CSS sizes and aligns the icon without chevron rotation and keeps open-state styling', () => {
  const docks = read('src/css/editor-core-docks.css');
  const core = read('src/css/editor-core.css');
  assert.doesNotMatch(docks, /\.editor-history-button\s+\.ic\.is-down\b/, 'stale .ic.is-down rule must be removed');
  assert.match(docks, /\.editor\s+\.editor-history-button\s+\.ic\s*\{\s*width:\s*16px;\s*height:\s*16px;\s*\}/);
  assert.match(docks, /\.editor-bar\s+:is\([^)]*\.editor-history-button[^)]*\)\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;/);
  assert.match(core, /\.editor\s+\.editor-bar\s+button\[aria-expanded="true"\]\s*\{[^}]*background:/);
});

test('I36: openHistory toggles the history list and updates aria-expanded on the button', () => {
  const attrs = new Map([['aria-expanded', 'false'], ['aria-label', 'History']]);
  const button = {
    isConnected: true,
    tabIndex: 0,
    title: 'History',
    textContent: '',
    getAttribute: name => attrs.get(name) ?? null,
    setAttribute: (name, value) => attrs.set(name, String(value)),
    getBoundingClientRect: () => ({ left: 100, top: 10, bottom: 38 }),
    getClientRects: () => [1],
    closest: () => null,
    matches: selector => selector.includes('button'),
    focus() {},
    contains: () => false,
  };
  const appended = [];
  const makeList = () => ({
    className: '',
    innerHTML: '',
    style: {},
    offsetWidth: 320,
    offsetHeight: 200,
    tabIndex: -1,
    setAttribute() {},
    querySelector: () => null,
    contains: () => false,
    matches: () => false,
    focus() {},
  });
  const editorStub = {
    history: [],
    byKeyboard: false,
    snapshot: () => ({ children: [] }),
    element: { appendChild: node => appended.push(node), querySelector: () => null },
  };
  const docStub = {
    activeElement: button,
    body: {},
    createElement: makeList,
    addEventListener() {},
    removeEventListener() {},
  };
  const { editorLayers } = load(['editorLayers'], {
    editor: editorStub,
    document: docStub,
    window: { innerWidth: 1366, innerHeight: 768 },
    ui: key => key,
    escapeHtml: text => String(text),
    emptyState: () => '<p>Empty</p>',
    fitMenuOnScreen() {},
    fadeOut() {},
    editorGallery: { stopHover() {} },
    uiIcon,
  });

  editorLayers.openHistory(button);
  assert.equal(attrs.get('aria-expanded'), 'true');
  assert.equal(appended.length, 1);
  assert.equal(appended[0].className, 'editor-menu editor-history');

  editorLayers.openHistory(button);
  assert.equal(attrs.get('aria-expanded'), 'false');
  assert.equal(editorLayers.historyList, null);
});
