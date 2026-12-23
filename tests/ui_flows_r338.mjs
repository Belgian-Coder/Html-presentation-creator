// ui_flows_r338.mjs: round 338: what a browser extension adds to the page (a password manager's attribute on <html>, an attribute and an empty element in <body>, a style
//   in <head>) is no part of the file: a draft made without them is offered when they are there, and the draft holds none of them.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const EXTENSION = `addEventListener('DOMContentLoaded', () => { document.documentElement.setAttribute('data-lastpass-safe-prompts-active', ''); document.body.setAttribute('data-gr-ext-installed', '');
  document.body.appendChild(document.createElement('div')); document.head.appendChild(document.createElement('style')).textContent = '.ext-added{}'; }, { once: true });`;
const DRAFTS = `new Promise(async done => { const db = await new Promise(r => { const q = indexedDB.open('r338-ext-deck-editor'); q.onsuccess = () => r(q.result); });
  if (!db.objectStoreNames.contains('drafts')) { db.close(); return done([]); }
  const all = await new Promise(r => { const q = db.transaction('drafts').objectStore('drafts').getAll(); q.onsuccess = () => r(q.result); }); db.close();
  done(await Promise.all(all.map(draft => draft.html.text()))); })`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r338({ call, evaluate, waitFor, check, startEditor, leavePage, press, page, folder }) {
  const file = join(folder, 'extension.html');
  writeFileSync(file, readFileSync(page, 'utf8').replace('data-deck-id="presentation"', 'data-deck-id="r338-ext"'));
  if (!await startEditor(1366, 900, false, file, 'numbers')) { check(false, 'r338: the editor did not open'); return; }
  await evaluate(`(b => { b.dataset.action = 'duplicate-slide'; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); })(document.createElement('button')); 1`);
  let kept = [];
  for (let i = 0; i < 40 && !kept.length; i++) { await new Promise(done => setTimeout(done, 250)); kept = await evaluate(DRAFTS); }   // (fixed: polled until the draft is written)
  if (!check(kept.length, 'r338: no draft was written')) return;
  const added = (await call('Page.addScriptToEvaluateOnNewDocument', { source: EXTENSION })).result.identifier;
  try {
    await leavePage(pathToFileURL(file).href);   // (not freshPage: it drops the drafts)
    if (!check(await waitFor(`!!document.querySelector('#stage > section.scene.is-active')`, 60000), 'r338: the page did not open again')) return;
    check(await evaluate(`document.documentElement.hasAttribute('data-lastpass-safe-prompts-active')`), 'r338: the stand-in extension did not run');
    await press('e');
    check(await waitFor(`!!document.querySelector('.draft-ask, .draft-ask-card')`, 30000), 'r338: the draft was not offered once a browser extension had changed the page');
    await evaluate(`(b => b && b.click())([...document.querySelectorAll('button')].find(b => /Continue with them/.test(b.textContent))); 1`);
    let after = [];
    for (let i = 0; i < 40; i++) { after = await evaluate(DRAFTS); if (after.length) break; await new Promise(done => setTimeout(done, 250)); }   // (fixed: polled until the draft is kept again)
    check(after.length && after.every(text => !/data-lastpass|data-gr-ext|\.ext-added/.test(text)), 'r338: a draft holds what the extension added');
  } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added }); }
}
