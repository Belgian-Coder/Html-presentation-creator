//@ Section 17: aiFillNotes, aiPutAttribute and AI_CHANGE_KINDS, the table of change kinds (apply and undo of each).
//@ uses: aiDeck, editor, editorCanvas, editorTools, editorLanguages, editorRoutes, translationMarks, deckLanguages, noteLinesOf (from 17-editor-ai-requests, 17-editor-ai, 17-editor-ai-writing, 17-editor-ai-deck, 17-editor-outline-pictures, 13-themes, 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 03c-interface, 04b-languages, 20c-commands-menu-table, 16-model-helpers, 17-editor-ai-text, 17-editor-languages, 17-editor-routes, 17-editor-translate-run, 05-sync, 03b-icons, 17-editor-ai-local, 20c-commands-menus, 17-editor-ai-assistant, 01-config)
//@ where: editor-only
  /** Undo of a translation: the state of that one language goes back (`before`: the whole attribute as it was); the other languages keep theirs. */
  function aiPutState(element, code, before) {
    const states = translationMarks.of(element), old = translationStates(before)[code];
    if (old) states[code] = old; else delete states[code];
    translationMarks.write(element, states);
  }
  /** Speaker notes made of lines of text, as paragraphs of `aside` (its words before go); notes that start with all the words the aside has keep its parts as they are (a list, a line with its click step, a keys-only line) and get the new lines after them.
      A line is read as the notes pane writes it (noteLinesOf): "2: words" is a line at click 2 (data-note-step), "\2: words" the words "2: words". */
  function aiFillNotes(aside, text) {
    if (aside.childNodes) wrapLooseNoteWords(aside);   // (bare words are a line too: they are never lost)
    const flat = words => String(words).replace(/\s+/g, ' ').trim(), kept = Array.from(aside.children).filter(part => part.textContent.trim());
    const lines = String(text).split(/\n+/).map(line => noteLinesOf(line.trim())[0]).filter(line => line.text.trim()).map(line => ({ step: line.step, text: line.text.trim() }));
    const add = line => { const paragraph = aside.ownerDocument.createElement('p'); paragraph.textContent = line.text; if (line.step) paragraph.setAttribute('data-note-step', String(line.step)); aside.appendChild(paragraph); };
    const old = flat(kept.map(part => part.textContent).join(' ')), upTo = kept.length ? lines.findIndex((line, at) => flat(lines.slice(0, at + 1).map(each => each.text).join(' ')) === old) : -1;   // (round 242: the old notes as the first lines, however they were split into lines: a list's items, a line break)
    if (upTo >= 0) { lines.slice(upTo + 1).forEach(add); return; }   // (notes added for a selected text: point and ask; the same notes again change nothing)
    aside.textContent = '';
    lines.forEach(add);
  }
  /** Puts back the attribute `name` as it was (null: none). */
  function aiPutAttribute(element, name, value) { if (value === null || value === undefined) element.removeAttribute(name); else element.setAttribute(name, value); }

  /** The kinds of change Apply makes, by the kind a change records: the actions that make it, its phase in Apply (1: one edit together, 2: an edit
      per slide, 3: slides moved, 4: after the redraw), `apply(action, run)` (records the change in run.changes) and `undo(change, scene, label)`
      ('' when done, else the interface text that says why not). Both run with `this` the assistant. */
  const AI_CHANGE_KINDS = {
    time: {
      actions: ['setTime'], phase: 1,
      apply(action, run) {
        const target = action.slide ? this.sceneNamed(action.slide) : run.scene;
        if (!target) { run.skipped++; return; }
        const before = target.getAttribute('data-estimate');
        if (action.seen !== undefined && action.seen !== (before || '')) { run.skipped++; return; }   // (changed by hand since the proposal: kept)
        target.setAttribute('data-estimate', String(action.seconds));
        if (editor.forgetBrowserTimes) editor.forgetBrowserTimes([target.getAttribute('data-name')]);   // (an older time of this browser must not come back)
        editor.changedNodes.add(target);   // (a slide other than the current one: Undo and Redo read it again)
        run.record('time', action, target, { before, after: String(action.seconds) });
      },
      undo(change, scene, label) {
        if (scene.getAttribute('data-estimate') !== change.after) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => aiPutAttribute(scene, 'data-estimate', change.before), { node: scene }));
        return '';
      },
    },
    click: {
      actions: ['setClick'], phase: 1,
      apply(action, run) {
        const { ctx, scene } = run, element = action.target[0] === 'b' ? ctx.blocks[Number(action.target.slice(1)) - 1] : ctx.elements[Number(action.target.slice(1))];
        if (!element || !element.isConnected) { run.skipped++; return; }
        let item = action.target[0] === 'b' ? element : element.parentElement && element.parentElement.matches('li') && element.parentElement.children.length === 1 && !element.parentElement.textContent.replace(element.textContent, '').trim() ? element.parentElement : element;   // (a point's words in a span: the point gets the click)
        const around = !action.step && !item.hasAttribute('data-reveal-step') && item.closest && item.closest('[data-reveal-step]');   // (its click comes from a box around it)
        if (around && scene.contains(around)) {   // (that box loses it, when it holds no other text)
          if ((ctx.elements || []).some(other => other !== element && around.contains(other))) { run.skipped++; return; }
          item = around;
        }
        if (editorLayers.isLocked(item)) { run.locked++; return; }   // (locked in the Layers tab: stays as it is)
        const before = { step: item.getAttribute('data-reveal-step'), effect: item.getAttribute('data-reveal-effect'), reveal: item.classList.contains('reveal'), order: item.style.getPropertyValue('--order'), added: item.hasAttribute('data-editor-step-added') };
        item.removeAttribute('data-editor-step-added');   // (a click asked for: Animation › None leaves it)
        if (action.step) { item.classList.remove('reveal'); item.style.removeProperty('--order'); item.setAttribute('data-reveal-step', String(action.step)); if (action.effect) item.setAttribute('data-reveal-effect', action.effect); else item.removeAttribute('data-reveal-effect'); }   // (never reveal and a click step on one element)
        else { item.removeAttribute('data-reveal-step'); item.removeAttribute('data-reveal-effect'); }
        if (!item.getAttribute('style')) item.removeAttribute('style');
        run.record('click', action, scene, { node: item, words: item.textContent, before, after: { step: item.getAttribute('data-reveal-step'), effect: item.getAttribute('data-reveal-effect') } });
      },
      undo(change, scene, label) {
        const element = aiElementOf(change, scene);
        if (!element || (change.words !== undefined && element.textContent !== change.words) || element.getAttribute('data-reveal-step') !== change.after.step || element.getAttribute('data-reveal-effect') !== change.after.effect) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => {
          aiPutAttribute(element, 'data-reveal-step', change.before.step || null); aiPutAttribute(element, 'data-reveal-effect', change.before.effect || null); aiPutAttribute(element, 'data-editor-step-added', change.before.added ? '' : null);
          element.classList.toggle('reveal', change.before.reveal);
          if (change.before.order) element.style.setProperty('--order', change.before.order);
        }, { node: scene }));
        return '';
      },
    },
    rewrite: {
      actions: ['rewrite'], phase: 1,
      apply(action, run) {
        const { ctx } = run, scene = action.slide ? this.sceneNamed(action.slide) : run.scene, element = ctx.elements[Number(action.target.slice(1))];   // (round 255: Proofread every slide names its slide)
        if (!scene) { run.skipped++; return; }
        if (scene !== run.scene) editor.changedNodes.add(scene);   // (a slide other than the current one: Undo and Redo read it again)
        if (!element || !element.isConnected || this.wordsOf(element, ctx.code) !== ctx.texts[Number(action.target.slice(1))]) { run.skipped++; return; }   // (edited meanwhile: left as it is, and counted in the message)
        if (editorLayers.isLocked(element)) { run.locked++; return; }
        const extra = { node: element };
        if (ctx.code) {   // (the canvas shows a translation: the new words are that translation; the original stays)
          const attribute = 'data-tr-' + ctx.code, holder = element.cloneNode(false), shown = deckLanguages.translationOf(element, ctx.code);
          holder.innerHTML = shown === null ? element.innerHTML : shown;
          aiRewriteIn(holder, action.text);
          Object.assign(extra, { language: ctx.code, before: element.getAttribute(attribute), stateBefore: element.getAttribute(translationMarks.ATTRIBUTE) });
          if (!editorLanguages.store(element, ctx.code, holder.innerHTML, 'machine')) { run.skipped++; return; }
          extra.after = element.getAttribute(attribute);
        } else {
          extra.before = element.innerHTML;
          extra.sample = element.getAttribute('data-sample');   // (Undo gives the example words their mark back)
          aiRewriteIn(element, action.text);
          element.removeAttribute('data-sample');
          extra.after = element.innerHTML;
        }
        run.record('rewrite', action, scene, extra);
      },
      undo(change, scene, label) {
        const element = aiElementOf(change, scene);
        if (change.language) {
          if (!element || element.getAttribute('data-tr-' + change.language) !== change.after) return 'ai.cannotUndo';
          this.withLabel(label, () => editor.edit(() => { aiPutAttribute(element, 'data-tr-' + change.language, change.before); aiPutState(element, change.language, change.stateBefore); }, { node: scene }));
          return '';
        }
        if (!element || element.innerHTML !== change.after) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => { element.innerHTML = change.before; aiPutAttribute(element, 'data-sample', change.sample); }, { node: scene }));
        return '';
      },
    },
    notes: {
      actions: ['setNotes'], phase: 1,
      apply(action, run) {
        const { ctx } = run, scene = action.slide ? this.sceneNamed(action.slide) : run.scene;   // (round 253: Notes for every slide names its slide)
        if (!scene) { run.skipped++; return; }
        if (scene !== run.scene) editor.changedNodes.add(scene);   // (a slide other than the current one: Undo and Redo read it again)
        const old = speakerNotesOf(scene), before = old ? old.outerHTML : '';
        const seen = ctx.notesAt && ctx.notesAt.get(scene.getAttribute('data-name'));
        if (seen !== undefined && seen !== (old ? this.wordsOf(old, ctx.code) : '')) { run.skipped++; return; }   // (notes edited after the question: left as they are)
        const notes = ensureSpeakerNotes(scene);
        if (ctx.code) {
          const html = editorLanguages.notesHtml(action.text.split(/\n+/).map(line => line.trim()).filter(Boolean).join('\n'));
          if (!editorLanguages.store(notes, ctx.code, html, 'machine')) { run.skipped++; return; }
        } else aiFillNotes(notes, action.text);
        run.record('notes', action, scene, { node: notes, before, after: notes.outerHTML });
      },
      undo(change, scene, label) {
        const notes = speakerNotesOf(scene);
        if ((notes ? notes.outerHTML : '') !== change.after) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => {
          if (!change.before) { if (notes) removeSpeakerNotes(scene); return; }
          const box = document.createElement('template');
          box.innerHTML = change.before;
          const old = editor.model.importNode(box.content.firstElementChild, true);
          if (notes) notes.replaceWith(old); else scene.appendChild(old);
        }, { node: scene }));
        return '';
      },
    },
    addPoint: {
      actions: ['addPoint'], phase: 1,
      apply(action, run) {
        const { ctx, scene } = run;
        let element = ctx.elements[Number(action.after.slice(1))];
        if (!element || !element.isConnected) { run.skipped++; return; }
        if (element.matches('h1, h2, h3, h4, h5, h6') && !element.closest('li')) { run.skipped++; return; }   // (a heading is not a point: a second heading would be made)
        let item = element.closest('li') && scene.contains(element.closest('li')) ? element.closest('li') : element;
        const where = /(?<![\p{L}])(?:after|before|below|above|between|na|voor|tussen|onder|boven|après|avant|entre|sous)(?![\p{L}])/iu.test(ctx.request || '');
        const last = item.matches('li') && item.parentElement ? Array.from(item.parentElement.children).filter(child => child.matches('li')).pop() : null;
        if (!where && last && last !== item) { element = aiAtPath(last, aiPathIn(item, element)) || element; item = last; }   // (one more point, no place named: at the end of the list)
        if (editorLayers.isLocked(item)) { run.locked++; return; }
        const copy = item.cloneNode(true);
        const words = item === element ? copy : aiAtPath(copy, aiPathIn(item, element));
        if (!words) { run.skipped++; return; }
        words.textContent = action.text;
        [copy].concat(Array.from(copy.querySelectorAll('*'))).forEach(node => Array.from(node.attributes).forEach(attribute => { if (/^data-tr-|^data-sample$|^id$|^data-rid$|^data-editor-note$|^data-editor-name$|^data-review-ids$/.test(attribute.name) || attribute.name === translationMarks.ATTRIBUTE) node.removeAttribute(attribute.name); }));
        if (item.hasAttribute('data-reveal-step')) copy.setAttribute('data-reveal-step', String(Math.min(40, Math.max(0, ...Array.from(scene.querySelectorAll('[data-reveal-step]'), node => Number(node.getAttribute('data-reveal-step')) || 0)) + 1)));   // (the new point comes on the next click)
        (run.points.get(item) || item).after(copy);   // (a second point after the same one goes after the first new one)
        run.points.set(item, copy);
        run.record('addPoint', action, scene, { node: copy, after: copy.outerHTML });
      },
      undo(change, scene, label) {
        const element = aiElementOf(change, scene);
        if (!element || element.outerHTML !== change.after) return 'ai.cannotUndo';
        this.withLabel(label, () => editor.edit(() => element.remove(), { node: scene }));
        return '';
      },
    },
    addSlide: {
      actions: ['addSlide', 'suggestChart'], phase: 1,
      apply(action, run) {
        const made = this.buildSlide(action);
        if (!made) return;
        if (action.at && !run.placed) { run.after = this.sceneNamed(action.at) || run.after; run.placed = true; }   // (round 251: "after slide 3": the first new slide goes there, the next ones after it)
        const first = action.first && !run.placed ? editor.modelScenes()[0] : null;
        run.after = editor.insertSlide(made.scene, first ? null : run.after);
        if (action.notes) {   // (the new slide's own notes, after insertSlide emptied the layout's example ones)
          const aside = ensureSpeakerNotes(run.after);
          Array.from(aside.attributes).forEach(attribute => { if (/^data-(tr-|sample)/.test(attribute.name)) aside.removeAttribute(attribute.name); });
          aside.textContent = '';
          aiFillNotes(aside, action.notes);
        }
        editorTalkView.joinActive([run.after]);   // (the talk version you work in gets the new slide)
        if (first) { editor.putFirst(run.after); run.placed = true; }   // (round 252: "before slide 1": the first new slide becomes slide 1, the next ones after it)
        run.record('addSlide', action, run.after, { made: run.after });
      },
      undo(change, scene, label) {
        const all = editor.modelScenes();
        if (scene && change.after && aiSlideSignature(scene) !== change.after) return 'ai.slideChanged';   // (edited by hand since: never thrown away)
        if (!scene || all.length < 2) return 'ai.cannotUndo';
        const index = all.indexOf(scene);
        this.withLabel(label, () => editor.edit(() => { editor.detachSlide(scene); editorRoutes.dropMissing([scene.getAttribute('data-name')]); }, { render: false }));
        editor.select(editor.modelScenes()[Math.min(index, editor.modelScenes().length - 1)]);
        return '';
      },
    },
    translate: {
      actions: ['translateSlide'], phase: 2,
      apply(action, run) {
        const target = this.sceneNamed(action.slide);
        if (!target) return;
        const items = [], fresh = action.items.filter(item => { const element = aiAtPath(target, item.path); return element && deckLanguages.readUnit(element) === item.words && (deckLanguages.translationOf(element, action.language) || '') === (item.old || ''); });   // (a text or its translation edited since the translation began stays as it is)
        run.skipped += action.items.length - fresh.length;
        if (!fresh.length) return;
        editor.edit(() => {
          fresh.forEach(item => {
            const element = aiAtPath(target, item.path);
            const attribute = 'data-tr-' + action.language, before = element.getAttribute(attribute), stateBefore = element.getAttribute(translationMarks.ATTRIBUTE);
            if (!editorLanguages.store(element, action.language, item.value, 'machine')) { run.skipped++; return; }
            items.push({ path: item.path, before, stateBefore, after: element.getAttribute(attribute) });
          });
          if (items.length && action.language !== editorLanguages.originalCode() && !editorLanguages.list().some(entry => entry.code === action.language)) {
            editorLanguages.writeList(editorLanguages.list().concat([{ code: action.language, name: aiDeck.nameOf(action.language) }]));
            run.addedNow.add(action.language);
          }
        }, { node: target, render: false });
        if (items.length) run.record('translate', Object.assign({}, action, { items }), target, { slide: action.slide, path: items[0].path, language: action.language, items, addedLanguage: run.addedNow.has(action.language) });
      },
      undo(change, scene, label) {
        const mine = change.items.filter(item => { const element = aiAtPath(scene, item.path); return element && element.getAttribute('data-tr-' + change.language) === item.after; });
        if (!mine.length) return 'ai.cannotUndo';
        const last = change.addedLanguage && !this.applied.some(other => other !== change && other.kind === 'translate' && other.language === change.language && other.addedLanguage && !other.undone);   // (the last change that brought the language takes it from the list again)
        this.withLabel(label, () => editor.edit(() => {
          mine.forEach(item => {
            const element = aiAtPath(scene, item.path);
            aiPutAttribute(element, 'data-tr-' + change.language, item.before);
            aiPutState(element, change.language, item.stateBefore);
          });
          if (last && !editor.model.querySelector('[data-tr-' + change.language + ']')) editorLanguages.writeList(editorLanguages.list().filter(entry => entry.code !== change.language));
        }, { node: scene }));
        return '';
      },
    },
    reorder: {
      actions: ['reorder'], phase: 3,
      apply(action, run) {
        const all = editor.modelScenes(), moving = all.find(each => each.getAttribute('data-name') === action.slide);
        if (!moving) return;
        const rest = all.filter(each => each !== moving);
        editor.moveSlide(moving, rest[action.position - 1] || null);
        run.record('reorder', action, moving, { from: all.indexOf(moving), to: editor.modelScenes().indexOf(moving) });
      },
      undo(change, scene, label) {
        if (editor.modelScenes().indexOf(scene) !== change.to) return 'ai.cannotUndo';
        const rest = editor.modelScenes().filter(each => each !== scene);
        this.withLabel(label, () => editor.moveSlide(scene, rest[change.from] || null));
        return '';
      },
    },
    split: {
      actions: ['splitSlide'], phase: 4,
      apply(action, run) {
        const scene = run.scene;
        if (!scene || !scene.isConnected) return;
        const list = editorTools.biggestListOf(scene), [target] = list ? editorTools.canvasTwinsOf(scene, [list]) : [];
        if (!target) return;
        editorCanvas.selectElement(target);
        if (!editorTools.splitSlide()) return;   // (nothing to split, or a locked list: said)
        run.record('split', { type: 'splitSlide' }, scene, { undo: false });   // (no Undo of its own: Ctrl+Z takes it back with the rest)
      },
    },
  };
