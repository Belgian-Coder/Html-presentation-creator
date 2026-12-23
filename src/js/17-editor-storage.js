//@ Section 17, editor start: opens the EDITOR-ONLY block; browser database for drafts and files, live pages, draft questions.
//@ uses: editor, CONFIG, fileFingerprint, fileFingerprintSoon, deck, openIdb, idbRun, DECK_ID, modalWindow, ui (from 17-editor-core-editor, 17-editor-core, 01-config, 02-state, 09-controls-modal, 04-texts, 03-helpers-data)
//@ where: editor-only
/* EDITOR-ONLY-START: "Export without editor" leaves the editor (sections 17-20c) out */
  /* ===========================================================================
     17. EDITOR (press E, or the pencil button): make and change the presentation
     The editor works on a copy of this file's HTML (the "model": a document
     built from originalHtml()), never on the running slides. You see the
     slides in a list on the left, the chosen slide in the middle, and its
     settings on the right (section 18 draws the middle and the Element tab).
       Save (Ctrl+S)        writes the model into this HTML file itself. Chrome
                            and Edge ask once which file that is (pick this
                            file), then save into it directly; the page then
                            opens the saved file again.
       Save as new file     writes a separate presentation file.
       New presentation     an empty presentation with the theme and templates.
       Play from here       opens the edited presentation in a new tab.
     Every change is kept as a draft in this browser until you save, so a
     closed tab loses nothing. Undo / redo: Ctrl+Z / Ctrl+Y (outside a text).
     Saved files stay readable for people and AI tools: the HTML keeps its
     comments and layout, slides get a numbered banner comment, and images
     go into the ASSETS block instead of the slides.
     =========================================================================== */

  /** Whether the browser database stopped answering (the time it was given up on, or 0): the editor then opens without drafts and says so. */
  const editorStorage = { stalledAt: 0 };
  /** A small key-value store in the browser database, per deck (`owner`: another deck id than this page's): the draft and the file to save into. */
  function editorStore(storeName, owner) {
    // only OPENING the database is given up on after a few seconds (the answer is "nothing", and for half a minute the next calls give up
    // at once); a big write that is still running is waited for
    const open = () => {
      let timer, late = false;
      const giveUp = new Promise(resolve => { timer = setTimeout(() => { late = true; resolve(null); }, CONFIG.editor.storageWaitMs); });
      const opening = openIdb('deck-editor', 1, { drafts: undefined, files: undefined }, owner);
      opening.then(database => { if (late) database.close(); }, () => {});   // (it answered after all: not left open)
      return Promise.race([opening, giveUp]).finally(() => clearTimeout(timer));
    };
    const run = async (mode, action) => {
      if (editorStorage.stalledAt && Date.now() - editorStorage.stalledAt < CONFIG.editor.storageRetryMs) return undefined;
      try {
        const database = await open().catch(() => null);   // (blocked: the editor says no drafts are kept, as when it does not answer)
        if (!database) { editorStorage.stalledAt = Date.now(); return undefined; }
        editorStorage.stalledAt = 0;   // it answers (again), also when what is asked next is refused (full)
        let result;
        try { result = await idbRun(database, storeName, mode, action); } finally { database.close(); }
        return result;
      } catch (error) {
        return undefined;   // the browser blocks its database: no draft, the file is asked again
      }
    };
    return {
      get: key => run('readonly', store => store.get(key)),
      keys: () => run('readonly', store => store.getAllKeys()),
      set: (key, value) => run('readwrite', store => store.put(value, key)),
      remove: key => run('readwrite', store => store.delete(key)),
      move: (from, key, value) => run('readwrite', store => { store.delete(from); return store.put(value, key); }),   // (one step: also where there is no room for both)
    };
  }
  const editorDrafts = editorStore('drafts');
  const editorFiles = editorStore('files');
  /** A new talk made from the example is kept with its draft: which talk it is and where it was saved. */
  function freshTalkDraft(draft) {
    if (!editor.freshDeckId) return draft;
    return Object.assign({}, draft, { fresh: { id: editor.freshDeckId, slide: editor.freshNameSlide, file: editor.freshFile && editor.freshFile.deckId, record: editor.freshFile && editor.freshFile.record, downloaded: editor.downloadedDeck || undefined } });   // (record: the save this work goes on from)
  }
  const putDraft = editorDrafts.set;
  editorDrafts.set = (key, draft) => putDraft(key, freshTalkDraft(draft));
  const moveDraft = editorDrafts.move;
  editorDrafts.move = (from, key, draft) => moveDraft(from, key, freshTalkDraft(draft));

  /* ---- Drafts: one per version of the file (deck id + the file's fingerprint) AND per page (tab): another copy of the
     file with the same deck id, or a second tab on the same file, keeps its own draft instead of replacing this one.
     When the editor opens, every draft of this version is offered, newest first (loadModel). (Older editors kept
     'draft-<fingerprint>', or one 'draft' per deck id: offered the same way, the shared one only for this version.) ---- */
  const EDITOR_PAGE = Math.random().toString(36).slice(2, 10);   // this page load (after a reload its draft is another page's: offered)
  /** The browser database key of this page's draft. */
  function draftKey() { return 'draft-' + fileFingerprint() + '~' + EDITOR_PAGE; }
  /** Pages that keep a draft say so every few seconds (a time in localStorage, until when this page counts as open; removed when the
      page is left): another page only offers or removes the drafts of pages that are gone. A hidden page may wake only once a minute. */
  const livePages = {
    started: false,
    key: page => DECK_ID + '-deck.live.' + page,
    /** Says "this page is open" for the next while. */
    beat() { if (this.gone) return; try { localStorage.setItem(this.key(EDITOR_PAGE), String(Date.now() + (document.hidden ? 150000 : 3 * CONFIG.editor.liveBeatMs))); } catch (error) { /* no storage: every other page's draft counts as left over */ } },
    /** This page is left: its draft is then a left-over one. */
    leave() { this.gone = true; try { localStorage.removeItem(this.key(EDITOR_PAGE)); } catch (error) { /* nothing */ } },   // (gone: a visibilitychange after pagehide must not mark the page live again)
    /** From the first draft on: a beat now, then every few seconds while the page is open (also checks the page's own draft is still there). */
    start() {
      if (this.started) return;
      this.started = true;
      this.beat();
      setInterval(() => { this.beat(); editor.keepOwnDraft(); }, CONFIG.editor.liveBeatMs);
      window.addEventListener('pagehide', () => this.leave());
      window.addEventListener('pageshow', () => { this.gone = false; this.beat(); });   // (back from the back-forward cache: live again)
      document.addEventListener('visibilitychange', () => { this.beat(); if (!document.hidden) editor.keepOwnDraft(); });
    },
    /** Is the page with this id open now? (This page: yes.) `draftAt`: when that page last wrote its draft. A page that is frozen
        (a background tab, a sleeping laptop) stops beating but may wake and write again: its mark ran out, yet a draft written
        within the last few beats says it is still there. */
    isOpen(page, draftAt) {
      if (page === EDITOR_PAGE) return true;
      try {
        const until = Number(localStorage.getItem(this.key(page)));
        if (until > Date.now()) return true;
        if (until && Number.isFinite(draftAt) && Date.now() - draftAt < 3 * CONFIG.editor.liveBeatMs) return true;   // (frozen, not gone: the mark stays)
        if (until) localStorage.removeItem(this.key(page));   // (a page that crashed: its mark is cleaned up)
      } catch (error) { /* nothing */ }
      return false;
    },
    /** Does the page that wrote this draft (the part of the key after ~) still run? `draft`: the stored draft, when read. */
    ownerOpen(draftKeyText, draft) {
      const page = typeof draftKeyText === 'string' ? draftKeyText.split('~')[1] : '';
      return !!page && this.isOpen(page, draft && draft.at);
    },
  };
  /** A draft's HTML text: drafts are kept as a Blob (a big file is not one huge string for the database); older ones are a string. */
  function draftText(draft) { return typeof draft.html === 'string' ? Promise.resolve(draft.html) : draft.html.text(); }
  /** True for a stored draft. */
  function isDraft(draft) { return !!draft && (typeof draft.html === 'string' || draft.html instanceof Blob); }
  /** Where the earlier fingerprints of saved files are kept: { fingerprint: [the ones it was saved from] }. */
  const DRAFT_LINEAGE_KEY = DECK_ID + '-deck.draftLineage';
  function draftLineage() { try { return JSON.parse(localStorage.getItem(DRAFT_LINEAGE_KEY)) || {}; } catch (error) { return {}; } }
  /** A save made the file `now` from the file `before`: drafts of `before` (another tab's work) are still offered for it. */
  function noteDraftLineage(before, now) {
    if (!before || !now || before === now) return;
    const all = draftLineage(), list = [before].concat(all[before] || [], all[now] || []).filter((print, at, whole) => print !== now && whole.indexOf(print) === at).slice(0, 10);
    delete all[now];
    const entries = Object.entries(all).slice(-19).concat([[now, list]]);
    try { localStorage.setItem(DRAFT_LINEAGE_KEY, JSON.stringify(Object.fromEntries(entries))); } catch (error) { /* no storage */ }
  }
  /** This file version's drafts (of every tab, and of older editors), newest first: [{ key, draft }]. */
  async function readDrafts() {
    const keys = (await editorDrafts.keys()) || [];
    if (!keys.some(key => typeof key === 'string' && key.startsWith('draft'))) return [];   // (no drafts at all: the file's fingerprint is not worked out)
    const own = 'draft-' + await fileFingerprintSoon();   // (in short tasks: the editor opening stays answering)
    const found = [];
    const earlier = editor.afterSaveReload ? [] : (draftLineage()[own.slice('draft-'.length)] || []).map(print => 'draft-' + print);   // (not while Save opens the file again: asked at the next opening)
    const isOf = (key, version) => key === version || (typeof key === 'string' && key.startsWith(version + '~'));
    for (const key of keys) {
      const old = earlier.some(version => isOf(key, version));
      if (key !== 'draft' && !isOf(key, own) && !old) continue;
      const draft = await editorDrafts.get(key);
      if (!isDraft(draft)) continue;
      if (livePages.ownerOpen(key, draft) && key !== draftKey()) continue;   // (the work of a tab that is still open is not left over)
      if (key === 'draft' && draft.base !== fileFingerprint()) continue;   // (the old shared draft: only when it is of this version)
      found.push({ key, draft, earlier: old });
    }
    return found.sort((a, b) => (b.draft.at || 0) - (a.draft.at || 0));
  }
  /** A draft's text without its pictures and fonts (data: addresses and the ASSETS and BINARY blocks): reading a summary needs only the slides. */
  function withoutBinary(text) {
    return String(text).replace(/<script[^>]*id="(?:deckAssets|deckIconLibrary)[^"]*"[^>]*>[\s\S]*?<\/script>/gi, '').replace(/data:[a-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=]{200,}/gi, 'data:,');
  }
  /** What a draft holds, in one line: the first slide's title and the number of slides ('' when it cannot be told). */
  async function draftSummary(draft) {
    const doc = new DOMParser().parseFromString(withoutBinary(await draftText(draft)), 'text/html');   // (a real reading: a "<section class=scene" in a comment or a string is no slide)
    const slides = Array.from(doc.querySelectorAll('#stage > section.scene')).filter(scene => !/^template-/.test(scene.getAttribute('data-name') || ''));   // (the layouts are no slides)
    const title = slides.length ? (slides[0].getAttribute('data-title') || '').trim().slice(0, 60) : '';
    return slides.length ? ui(title ? 'editor.draftWhat' : 'editor.draftWhatNoTitle', { title, count: slides.length }) : '';
  }
  /** The one question about unsaved work: its time and how many older drafts there are. Resolves 'restore', 'later' or 'discard';
      for work of before the last save (`earlier`) also 'copy', offered first: restoring it replaces that save. */
  function askAboutDraft(time, older, what, earlier) {
    const waiting = [ui('editor.draftWaiting'), ui('editor.draftWaitingTouch')];
    deck.querySelectorAll('.toast').forEach(toast => { if (waiting.some(line => toast.textContent.includes(line))) dropToast(toast); });   // ("Press E to continue with them" is answered by this question: it never stays over it; other messages, a broken block's, stay)
    const text = ui('editor.draftAsk', { time }) + (what ? ' ' + what : '') + (older > 0 ? ' ' + ui(older === 1 ? 'editor.draftAskOlder1' : 'editor.draftAskOlder', { count: older }) : '');
    const choices = [['restore', 'editor.draftRestore'], ['later', 'editor.draftLater'], ['discard', older > 0 ? 'editor.draftDiscardAll' : 'editor.draftDiscard']];
    return askChoice(text, earlier ? [['copy', 'editor.draftCopy']].concat(choices) : choices, 'later');
  }
  /** A small question over the page: `text`, then one button per [choice, text key] (the first is the main one and has the keyboard).
      Resolves the chosen value; Esc resolves `onEscape`. With `anchor` (a button on screen) the card hangs under it, at its right edge. */
  function askChoice(text, choices, onEscape, anchor) {
    return new Promise(resolve => {
      if (editor.element) editorCommands.closeMenu();   // (an open menu of the menu bar never stays drawn over the question)
      const box = document.createElement('div');
      box.className = 'draft-ask';
      box.hidden = true;   // (modalWindow.show opens it: the page behind goes inert, Esc works from anywhere, the keyboard goes back to where it was)
      const finish = value => { modalWindow.hide(box); box.remove(); resolve(value); };
      modalWindow.wire(box, () => finish(onEscape));   // (no shortcut of the slides fires)
      const card = document.createElement('div');
      card.className = 'draft-ask-card';
      const words = document.createElement('p');
      words.id = 'draftAskText';
      words.textContent = text;
      const name = document.createElement('h2');   // (round 293: the window has a name for a screen reader, not shown)
      name.id = 'draftAskTitle';
      name.className = 'sr-only';
      name.textContent = ui('editor.askTitle');
      box.setAttribute('aria-labelledby', name.id);
      box.setAttribute('aria-describedby', words.id);
      const buttons = document.createElement('div');
      buttons.className = 'draft-ask-buttons';
      const made = choices.map(([choice, key], index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = ui(key);
        button.dataset.choice = choice;   // (round 286: which answer it is, for the checks)
        if (!index) button.className = 'is-primary';
        button.addEventListener('click', () => finish(choice));
        buttons.appendChild(button);
        return button;
      });
      card.append(name, words, buttons);
      box.appendChild(card);
      deck.appendChild(box);
      modalWindow.show(box, made[0]);   // (before the card is placed: a hidden box has no size)
      const spot = anchor && anchor.isConnected ? anchor.getBoundingClientRect() : null;
      if (spot && spot.width && spot.height && (!anchor.checkVisibility || anchor.checkVisibility())) {
        const room = box.getBoundingClientRect();
        box.classList.add('is-anchored');
        card.style.top = Math.round(spot.bottom - room.top + 8) + 'px';
        card.style.right = Math.max(8, Math.round(room.right - spot.right)) + 'px';
      }
    });
  }
  /** Removes drafts of other file versions (and the old shared 'draft' key) older than CONFIG.editor.draftKeepDays. */
  async function pruneDrafts() {
    const keys = (await editorDrafts.keys()) || [];
    const oldest = Date.now() - CONFIG.editor.draftKeepDays * 86400000;
    for (const key of keys) {
      if (key === 'draft') {   // the old shared draft (older editors): removed too once old, unless it is this file version's
        const shared = await editorDrafts.get(key);
        if (shared && shared.base !== fileFingerprint() && !(shared.at > oldest)) await editorDrafts.remove(key);
        continue;
      }
      if (typeof key !== 'string' || !key.startsWith('draft-') || key === draftKey()) continue;
      const draft = await editorDrafts.get(key);
      if (livePages.ownerOpen(key, draft)) continue;
      if (draft && !(draft.at > oldest)) await editorDrafts.remove(key);   // (nothing read, it may be a failed read: it stays)
    }
  }

