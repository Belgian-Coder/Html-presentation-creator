//@ Section 17: editorReview, review copies: Save a copy for review (the review ids) and Import review comments.
//@ uses: outputScope, editor, showToast, editorCanvas, deck, djb2, currentFileName, ui (from 20e-editor-output-scope, 17-editor-core-editor, 17-editor-core, 03c-interface, 18-editor-canvas, 02-state, 03-helpers, 04-texts)
//@ where: editor-only
  /* ---- Review copies (the reviewer's side is reviewMode, section 22b) ----
     Save a copy for review: a copy without editor, presenter view and speaker notes, marked data-review. Import review
     comments…: the .json a reviewer downloaded. Each comment becomes an editor note (data-editor-note, the "Comment" field
     of the Element tab) on the element it names, or on the slide's first heading when that element is gone, written
     "[Name · when] text" after any note already there (a line break the reviewer typed is kept as U+2028, so one comment stays one line).
     A comment whose slide was renamed or deleted is never dropped: it goes on the slide that holds its element's review id, else
     the slide with its chapter title, else the first slide, marked as not placed. Each comment carries its own reviewer. The ids of the comments added are kept on that element (data-review-ids),
     so the same file imported again adds nothing twice. One undo step. */
  const editorReview = {
    /** Save a copy for review…: asks where to put the file, like the other copies to share. The review ids must reach this file on
        disk too (a comment finds its element by them): when this file has unsaved changes, the message asks to save it, with a button. */
    async exportCopy(withInk) {
      editorCanvas.finishTyping();
      const picked = outputScope.current();   // (round 304: the slides of Share and export's bar, else the version the editor works in; a comment finds its slide by name and id)
      this.ensureIds();   // (the ids belong to the file, not to an edit: see there)
      const name = exportStem(picked.route) + '-review.html';
      if (!(await editor.writeNewFile(name, editor.serialize({ review: true, withInk: !!withInk, scope: outputScope.serializeScope(picked) }), true))) return;
      if (editor.dirty) showToast(ui('editor.reviewCopySaveFile'), null, { label: ui('editor.reviewCopySaveNow'), run: () => editor.save() });   // (the button's click lets the browser ask where to save, when it must)
      else showToast(ui('editor.reviewCopyNext'));
    },
    /** Import review comments…: reads a reviewer's comments file. */
    importFile() {
      editorCanvas.finishTyping();
      editorCanvas.pickFile('.json,application/json', file => file.text().then(text => this.importText(text)).catch(() => showToast(ui('editor.reviewUnreadable'))));
    },
    /** Gives every element a reviewer can name a stable id (data-rid, kept in this file, so a comment finds its element again after
        elements were moved, copied or reworded). An element that has one keeps it; a copy of it in the same slide gets a new one. */
    ensureIds() {
      const scenes = editor.modelScenes();
      const modelDeck = editor.model.getElementById('deck');
      let next = Math.max(0, parseInt(modelDeck && modelDeck.getAttribute('data-rid-next'), 10) || 0);   // (the counter only goes up: the id of a deleted element is never given again)
      scenes.forEach(scene => scene.querySelectorAll('[data-rid]').forEach(element => { const n = parseInt(element.getAttribute('data-rid').slice(1), 36); if (n >= next) next = n + 1; }));
      let touched = 0;
      const used = new Set();   // (over the whole deck: a copied slide must not share ids with its original)
      scenes.forEach(scene => {
        scene.querySelectorAll('*').forEach(element => {
          if (element.closest('aside, style, script, [data-fx-runtime]') || !reviewMode.textOf(element)) return;
          const have = element.getAttribute('data-rid');
          if (have && /^[\w-]{1,20}$/.test(have) && !used.has(have)) { used.add(have); return; }
          const id = 'e' + (next++).toString(36);
          element.setAttribute('data-rid', id);
          used.add(id);
          editor.changedNodes.add(scene);
          touched++;
        });
      });
      if (modelDeck && next > 0 && modelDeck.getAttribute('data-rid-next') !== String(next)) { modelDeck.setAttribute('data-rid-next', String(next)); if (!touched) editor.changed(); }
      if (touched) { editor.changed(); editor.renderAll(); }   // (the ids belong to the file, not to an edit: no undo step, so Undo never takes them from the comments that use them; the canvas is drawn again so that what is typed on it keeps them)
      return touched;
    },
    /** The review ids of the slides as they are now, with where each sits: restore() puts them back on the slides it brings (an older step was made without them). */
    keptIds() {
      const places = new Map();   // (each slide is walked once, however many ids it holds)
      return Array.from(editor.modelStage().querySelectorAll('[data-rid]'), element => {
        const scene = element.closest('section.scene');
        if (scene && !places.has(scene)) places.set(scene, new Map(Array.from(scene.querySelectorAll('*'), (node, at) => [node, at])));
        const at = scene ? places.get(scene).get(element) : undefined;
        return { id: element.getAttribute('data-rid'), slide: scene && scene.getAttribute('data-name'), tag: element.localName, text: reviewMode.textOf(element), at: at === undefined ? -1 : at };
      });
    },
    /** Start fresh takes the id counter off the deck: it is remembered here, so an Undo brings it back (putCounter) and no id is given twice. */
    keepCounter() {
      const modelDeck = editor.model.getElementById('deck'), next = parseInt(modelDeck.getAttribute('data-rid-next'), 10) || 0;
      if (next > 0) this.counters = Object.assign(this.counters || {}, { [modelDeck.getAttribute('data-deck-id')]: next });   // (one a talk: a second Start fresh keeps the first talk's)
    },
    /** The remembered counter goes back on the same deck when it has a lower one, or none. */
    putCounter() {
      const modelDeck = editor.model.getElementById('deck'), next = (this.counters || {})[modelDeck.getAttribute('data-deck-id')];
      if (next && !(parseInt(modelDeck.getAttribute('data-rid-next'), 10) >= next)) modelDeck.setAttribute('data-rid-next', String(next));
    },
    /** Gives the ids of keptIds back to the same elements (by slide, then words) that have none; only the ids left after that go by place, to an element whose words belong to no other id. */
    putIds(kept) {
      if (!kept.length) return;
      const scenes = editor.modelScenes(), used = new Set();
      scenes.forEach(scene => scene.querySelectorAll('[data-rid]').forEach(element => used.add(element.getAttribute('data-rid'))));
      [true, false].forEach(byWords => kept.forEach(item => {
        const scene = !used.has(item.id) && scenes.find(each => each.getAttribute('data-name') === item.slide);
        if (!scene) return;
        const all = Array.from(scene.querySelectorAll('*')), free = element => !!element && element.localName === item.tag && !element.hasAttribute('data-rid');
        const same = element => free(element) && reviewMode.textOf(element) === item.text;
        const found = byWords ? (same(all[item.at]) ? all[item.at] : all.find(same)) : free(all[item.at]) ? all[item.at] : null;
        if (!found) return;
        found.setAttribute('data-rid', item.id);
        used.add(item.id);
        editor.changedNodes.add(scene);
      }));
    },
    /** What belongs to one element and its place in the file, not to a copy of it: review ids and comments (one list). */
    OWN_MARKS: ['data-rid', 'data-review-ids', 'data-editor-note', 'data-editor-note-done'],
    /** Takes the review ids and comments off a copy and everything inside it: a duplicate, a paste, a copy to other slides or a block
        master or use starts without them (new ids come from ensureIds). */
    stripIds(copy) {
      [copy].concat(Array.from(copy.querySelectorAll(this.OWN_MARKS.map(name => '[' + name + ']').join(',')))).forEach(node => this.OWN_MARKS.forEach(name => node.removeAttribute(name)));
    },
    /** A short code of a text (for a comment that came without an id). */
    codeOf(text) {
      return djb2(text).toString(36);
    },
    /** The element a comment is written on in the editor's slide: the one it names ({ element, placed: true }), else a slide-level
        note on the first heading or element ({ element, placed: false }: the note says so). */
    placeFor(scene, comment) {
      const found = reviewMode.findElement(scene, comment && comment.target);
      if (found) return { element: found, placed: true };
      return { element: scene.querySelector('h1, h2, h3') || Array.from(scene.children).find(child => !/^(aside|style|script)$/i.test(child.localName)) || scene, placed: false };
    },
    /** The reviewer of one comment: its own name (two reviewers on one computer share a file), else the file's, else "Reviewer". */
    nameOf(comment, data) {
      const clean = value => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 40) : '');
      return clean(comment && comment.reviewer) || clean(data && data.reviewer) || ui('editor.reviewAnonymous');
    },
    /** The slide a comment goes on ({ scene, moved }, null without slides): its own by name; else the one that holds its element's review id
        (the slide was renamed: the comment is placed as usual); else, moved, the slide with its chapter title, else the first slide. */
    sceneFor(scenes, comment) {
      const own = scenes.find(scene => scene.getAttribute('data-name') === comment.slide);
      const rid = comment.target && typeof comment.target.rid === 'string' && /^[\w-]{1,20}$/.test(comment.target.rid) ? comment.target.rid : '';
      const holds = scene => !!(rid && scene.querySelector('[data-rid="' + rid + '"]'));
      const holder = own && holds(own) ? own : scenes.find(holds);   // (the element may have been moved to another slide)
      if (holder || own) return { scene: holder || own, moved: false };
      const title = typeof comment.title === 'string' ? comment.title.trim() : '';
      const titled = title && scenes.find(scene => (scene.getAttribute('data-title') || '').trim() === title);
      return scenes.length ? { scene: titled || scenes[0], moved: true } : null;
    },
    /** The comments of a downloaded file are added as editor notes. Returns { added, skipped, name } (null: not a review file). */
    importText(text) {
      const data = parseJsonOr(text, null);
      if (!data || data.type !== 'deck-review-comments' || !Array.isArray(data.comments)) { showToast(ui('editor.reviewUnreadable')); return null; }
      if (data.deck && data.deck !== editor.ownDeckId().replace(/-copy-[a-z0-9]+$/, '') && !askToConfirm(ui('editor.reviewOtherDeck', { title: String(data.title || '').slice(0, 80) }))) return null;
      const name = this.nameOf(null, data), scenes = editor.modelScenes();
      const seen = new Set();
      editor.model.querySelectorAll('[data-review-ids]').forEach(element => element.getAttribute('data-review-ids').split(' ').forEach(id => seen.add(id)));
      const fresh = [];
      data.comments.forEach(comment => {
        if (fresh.length >= 500) return;   // (the next import of the file takes the next ones)
        const text = comment && typeof comment.text === 'string' ? reviewMode.cleanText(comment.text) : '';
        const where = text && typeof comment.slide === 'string' ? this.sceneFor(scenes, comment) : null;
        if (!where) return;
        const who = this.nameOf(comment, data);
        const id = typeof comment.id === 'string' && /^[\w-]{1,60}$/.test(comment.id) ? comment.id : 'h' + this.codeOf(who + '|' + comment.slide + '|' + text);
        if (seen.has(id)) return;
        seen.add(id);
        fresh.push({ id, scene: where.scene, moved: where.moved, comment, text, who });
      });
      const skipped = data.comments.length - fresh.length;
      if (!fresh.length) { showToast(ui('editor.reviewNothingNew')); return { added: 0, skipped, name }; }
      editor.nextLabel = ui('editor.reviewHistory');
      let unplaced = 0;
      const touched = new Set();   // (the elements that got a comment: the Comments tab marks them New)
      try {
        editor.edit(() => fresh.forEach(({ id, scene, moved, comment, text, who }) => {
          const { element, placed } = moved ? this.placeFor(scene, null) : this.placeFor(scene, comment);
          const mark = moved ? ui('editor.reviewSlideGone', { slide: String(comment.slide).replace(/[()\[\]\n]/g, '').slice(0, 60) }) : !placed && comment.target ? ui('editor.reviewUnplaced') : '';   // (a comment of the whole slide has no element to lose)
          if (mark) unplaced++;
          const note = (element.getAttribute('data-editor-note') || '').trim();
          const at = new Date(comment.at || NaN), when = isNaN(at) ? '' : at.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(/[\]·]/g, '');   // (who and when: "[Ana · 2 Dec, 14:05] text")
          element.setAttribute('data-editor-note', (note ? note + '\n' : '') + '[' + who.replace(/[\]·]/g, '') + (when ? ' · ' + when : '') + '] ' + (mark ? mark + ' ' : '') + text.replace(/\n/g, '\u2028'));
          element.setAttribute('data-review-ids', ((element.getAttribute('data-review-ids') || '') + ' ' + id).trim());
          element.removeAttribute('data-editor-note-done');   // (a new comment opens a resolved thread again)
          editor.changedNodes.add(scene);
          touched.add(element);
        }));
      } finally { editor.nextLabel = null; }
      const placedOn = Array.from(new Set(fresh.map(item => item.scene))), last = editor.history[editor.history.length - 1];
      if (placedOn.length === 1) editor.stepAt(placedOn[0]); else if (last) last.where = '';   // (the step names the slide that got the comments, or none when they went to several; never the slide that happened to be open)
      editorComments.showImported(touched);
      const names = Array.from(new Set(fresh.map(item => item.who)));
      showToast([ui('editor.reviewImported', { count: fresh.length, name: names.length > 3 ? names.slice(0, 3).join(', ') + ', …' : names.join(', ') }), unplaced ? ui('editor.reviewUnplacedCount', { count: unplaced }) : '', skipped ? ui('editor.reviewSkipped', { count: skipped }) : ''].filter(Boolean).join(' '));
      return { added: fresh.length, skipped, unplaced, name };
    },
  };

