//@ Section 19c: editorBlocks (reusable blocks).
//@ uses: dataBlocks, editor, editorCanvas, editorInsert, uiIcon, emptyState, escapeHtml, showToast, editorLayers, root, scenes, editorTools, assetRefsOf (from 01b-data-blocks, 17-editor-core-editor, 18-editor-canvas, 20-insert-gallery, 03b-icons, 20-editor-gallery, 03-helpers, 03c-interface, 20-editor-extras, 02-state, 19-tools-animations-2, 15-images)
//@ where: editor-only
  /* ---- Reusable blocks (Make reusable, Insert › Reusable block…, the Element tab's "Reusable block" section) ----
     The master of a block is stored in the BLOCKS block; the instances are elements with data-block="name" on the slides.
     Update all writes the selected instance over the others (one undo step), Detach makes one independent. */
  const editorBlocks = {
    OWN_STYLE: ['--x', '--y', '--order'],   // what an instance keeps for itself (its place and its order of appearing) …
    OWN_ATTRIBUTES: ['id', 'data-morph', 'data-reveal-effect', 'data-reveal-step', 'data-editor-locked', 'data-editor-hidden', 'data-editor-name'],   // … its id, glide name, click effect and step, and layer marks
    opened: '',        // the block whose master is being edited in the window ('' none)

    /** The blocks of the file: [{ name, html, own }]. */
    list(documentNode) {
      const data = dataBlocks.read('deckBlocks', {}, documentNode || editor.model);
      const list = data && Array.isArray(data.blocks) ? data.blocks : [];
      return list.filter(entry => entry && typeof entry.name === 'string' && typeof entry.html === 'string').map(entry => ({ name: entry.name, html: entry.html, own: entry.own && typeof entry.own === 'object' ? entry.own : {} }));
    },
    /** Writes the blocks into the model (the caller makes the undo step). */
    save(list) {
      writeDataBlock('deckBlocks', '\n{"blocks": [' + (list.length ? '\n' + list.map(entry => '  ' + dataJson({ name: entry.name, own: entry.own, html: entry.html })).join(',\n') + '\n' : '') + ']}\n');
    },
    /** The instances of the block `name` on the slides. */
    usesOf(name) { return Array.from(editor.modelStage().querySelectorAll('[data-block]')).filter(element => element.getAttribute('data-block') === name); },
    /** The instance for the selection: the selected element or the one around it that has data-block. */
    instanceOf(element) {
      const scene = editorCanvas.scene;
      const node = element && scene && scene.contains(element) ? element.closest('[data-block]') : null;
      return node && node !== scene ? node : null;
    },
    /** A model-ready copy of a canvas element (the editor's marks and what the script draws taken out). */
    cleanOf(element) {
      element.setAttribute('data-editor-pick', '');
      let copy = null;
      try { copy = editorCanvas.cleanCopy().querySelector('[data-editor-pick]'); } finally { element.removeAttribute('data-editor-pick'); }
      if (copy) copy.removeAttribute('data-editor-pick');
      return copy;
    },
    /** The master of an element: { html, own } with no ids, no glide name and nothing of its own place. */
    masterOf(element, name) {
      const copy = this.cleanOf(element);
      if (!copy) return null;
      copy.classList.remove('is-editor-selected');
      editorCode.carryRules(copy);   // the element's own rules (Code tab) ride along in the master as <style data-carried-css>
      editorLayers.unmark(copy);
      const own = {};
      ['--x', '--y'].forEach(property => { if (copy.style.getPropertyValue(property)) own[property] = copy.style.getPropertyValue(property); });
      this.stripOwn(copy);
      if (!copy.getAttribute('style')) copy.removeAttribute('style');
      if (!copy.getAttribute('class')) copy.removeAttribute('class');
      copy.setAttribute('data-block', name);
      return { html: copy.outerHTML, own };
    },
    /** Takes out of a master what belongs to each use: ids and glide names (inside too), and on the element itself its place,
        order, click and layer marks (the master keeps no id: two uses on one slide would share it). */
    stripOwn(copy) {
      [copy].concat(Array.from(copy.querySelectorAll('[id]'))).forEach(node => node.removeAttribute('id'));
      [copy].concat(Array.from(copy.querySelectorAll('[data-morph]'))).forEach(node => node.removeAttribute('data-morph'));
      editorReview.stripIds(copy);   // (a master carries no review ids and no comments)
      this.OWN_STYLE.forEach(property => copy.style.removeProperty(property));
      this.OWN_ATTRIBUTES.forEach(attribute => copy.removeAttribute(attribute));
    },
    /** The markup of a master changed through the DOM (never by text replacing: a name may hold $ or quotes). `work(content)` gets
        the parsed markup and says whether it changed anything; gives the new markup (the same text when nothing changed). */
    markupEdit(html, work) {
      const holder = editor.model.createElement('template');
      holder.innerHTML = html;
      return work(holder.content) ? holder.innerHTML : html;
    },
    /** A new element from a block's master. `old`: the instance it takes the place of (its own place, order and marks carry over);
        none: a new instance (the place of the original, the order after the others). */
    instantiate(entry, old) {
      const holder = (old ? old.ownerDocument : document).createElement('template');
      holder.innerHTML = entry.html;
      const element = holder.content.firstElementChild;
      if (!element) return null;
      element.setAttribute('data-block', entry.name);
      editorReview.stripIds(element);   // (a use written from the master gets new review ids, and the comments only its own use has: keepReviewIds)
      if (old) {
        this.OWN_STYLE.forEach(property => { if (old.style.getPropertyValue(property)) element.style.setProperty(property, old.style.getPropertyValue(property)); else element.style.removeProperty(property); });
        this.OWN_ATTRIBUTES.forEach(attribute => { if (old.hasAttribute(attribute)) element.setAttribute(attribute, old.getAttribute(attribute)); else element.removeAttribute(attribute); });
        element.classList.toggle('reveal', old.classList.contains('reveal'));   // (each use keeps its own way of appearing: with the slide, on a click, or always)
        if (element.hasAttribute('data-reveal-step')) { element.classList.remove('reveal'); element.style.removeProperty('--order'); }   // (a click and the rise-in never both)
        if (!element.getAttribute('class')) element.removeAttribute('class');
        if (!element.getAttribute('style')) element.removeAttribute('style');
      } else {
        Object.keys(entry.own).forEach(property => element.style.setProperty(property, entry.own[property]));
      }
      return element;
    },
    /** Every instance of the block is written again from its master (in the model); gives how many. */
    rewrite(entry) {
      let count = 0;
      const scenes = new Set();
      this.usesOf(entry.name).forEach(old => {
        if (!old.isConnected) return;   // (inside an instance that was replaced just before)
        const fresh = this.instantiate(entry, old);
        if (!fresh) return;
        old.replaceWith(fresh);
        const scene = fresh.closest('section.scene');
        if (scene) { editor.changedNodes.add(scene); scenes.add(scene); this.adoptRules(fresh, scene, entry.name); }   // (its rules become the slide's own)
        this.keepInnerMarks(old, fresh);
        count++;
      });
      scenes.forEach(scene => this.dropUnusedRules(scene));
      return count;
    },
    /** The ids and glide names inside a use stay with it: the same place in the new element takes them (when its parts are the same tags). */
    keepInnerMarks(old, fresh) {
      const was = Array.from(old.querySelectorAll('*')), now = Array.from(fresh.querySelectorAll('*'));
      this.keepReviewIds(old, fresh, was, now);
      if (was.length !== now.length || was.some((node, at) => node.tagName !== now[at].tagName)) return;
      was.forEach((node, at) => ['id', 'data-morph'].forEach(attribute => { if (node.hasAttribute(attribute)) now[at].setAttribute(attribute, node.getAttribute(attribute)); }));
    },
    /** The review ids (data-rid) and comments of a use stay with it: the element itself, and each part that is still there: the same place when the
        parts are the same tags, else the same tag with the same words, in order (a part the master added or dropped does not shift the others). */
    keepReviewIds(old, fresh, was, now) {
      const keep = (from, to) => editorReview.OWN_MARKS.forEach(name => { if (from.hasAttribute(name)) to.setAttribute(name, from.getAttribute(name)); });
      keep(old, fresh);
      const words = node => (node.textContent || '').replace(/\s+/g, ' ').trim() + '|' + (node.getAttribute('data-asset') || node.getAttribute('src') || '');
      const same = was.length === now.length && was.every((node, at) => node.tagName === now[at].tagName);
      let from = 0;
      const matched = new Set();
      now.forEach((node, at) => {
        let found = -1;
        if (same) found = at;
        else for (let index = from; index < was.length; index++) if (was[index].tagName === node.tagName && words(was[index]) === words(node)) { found = index; break; }
        if (found < 0) return;
        from = found + 1;
        matched.add(found);
        keep(was[found], node);
      });
      const unmatched = was.filter((node, at) => !matched.has(at) && node.getAttribute('data-editor-note'));
      if (unmatched.length) editorLanguages.joinNotes(fresh, [fresh, ...unmatched]);   // (a part no longer there: its comment stays, on the use itself)
    },
    /** The rules a master carries (<style data-carried-css>) become the slide's own rules block under the same name (the uses of a block
        on one slide share it); a name the slide already uses for something else gets a new one. */
    adoptRules(node, scene, blockName) {
      editorCode.unpackCarried(node);
      Array.from(node.querySelectorAll('style[data-carried-css]')).forEach(carried => {
        const id = carried.getAttribute('data-carried-css');
        const sameBlock = '[data-block="' + CSS.escape(blockName) + '"]';
        const taken = Array.from(scene.querySelectorAll('[data-css]')).some(element => element.getAttribute('data-css') === id && !node.contains(element) && !element.closest(sameBlock));
        let name = id, text = carried.textContent;
        if (taken) {
          name = editorCode.newCssId();
          [node].concat(Array.from(node.querySelectorAll('[data-css]'))).forEach(element => { if (element.getAttribute('data-css') === id) element.setAttribute('data-css', name); });
          text = text.split('[data-css="' + id + '"]').join('[data-css="' + name + '"]');
        }
        carried.remove();
        let block = Array.from(scene.querySelectorAll(':scope > style[data-element-css]')).find(item => item.getAttribute('data-element-css') === name);
        if (!block) { block = scene.ownerDocument.createElement('style'); block.setAttribute('data-element-css', name); scene.appendChild(block); }
        block.textContent = editorCode.safeInStyle(text).replace(/<(?=[a-z!\/?])/gi, '\\3c ');   // (in a slide carried rules open no tag, so no copy of them can become markup)
      });
    },
    /** The rules blocks of a slide whose element is gone (the use was written again under a new name) go too. */
    dropUnusedRules(scene) {
      scene.querySelectorAll(':scope > style[data-element-css]').forEach(block => { if (!scene.querySelector('[data-css="' + CSS.escape(block.getAttribute('data-element-css')) + '"]')) block.remove(); });
    },
    /** Masters that hold a use of the block `entry` (a block inside a block) are written again from it. */
    rewriteMasters(entry, list, done) {
      done = done || new Set([entry]);
      list.forEach(other => {
        if (done.has(other) || !other.html.includes('data-block')) return;
        const before = other.html;
        other.html = this.markupEdit(other.html, content => {
          let changed = false;
          content.querySelectorAll('[data-block]').forEach(node => {
            if (node.getAttribute('data-block') !== entry.name || node === content.firstElementChild) return;
            const fresh = this.instantiate(entry, node);
            if (!fresh) return;
            const renewed = [fresh].concat(Array.from(fresh.querySelectorAll('[data-carried-css]'))).map(part => part.getAttribute('data-carried-css')).filter(Boolean);
            content.querySelectorAll('style[data-carried-css]').forEach(older => { if (renewed.includes(older.getAttribute('data-carried-css'))) older.remove(); });   // (its rules of before: read last, they would win)
            node.replaceWith(fresh);
            this.keepInnerMarks(node, fresh);
            changed = true;
          });
          if (changed) { editorCode.unpackCarried(content.firstElementChild); this.dropCarriedRules(content.firstElementChild); }
          return changed;
        });
        if (other.html !== before) { done.add(other); this.rewriteMasters(other, list, done); }
      });
    },
    /** In a master: the carried rules of an element that is not in it any more go. */
    dropCarriedRules(root) {
      if (!root) return;
      root.querySelectorAll('style[data-carried-css]').forEach(block => {
        const id = block.getAttribute('data-carried-css');
        const holder = [root].concat(Array.from(root.querySelectorAll('[data-css]'))).some(node => node.getAttribute('data-css') === id);
        if (!holder) block.remove();
      });
    },
    /** A picture the masters use is now under another name (Pictures and media: merge, replace everywhere); gives how many masters changed. */
    repointAssets(from, to) {
      if (from === to) return 0;
      const list = this.list();
      let count = 0;
      list.forEach(entry => {
        entry.html = this.markupEdit(entry.html, content => {
          const refs = assetRefsOf(content).filter(ref => ref.name === from);
          refs.forEach(ref => ref.element.setAttribute(ref.attribute, to));
          if (refs.length) count++;
          return refs.length > 0;
        });
      });
      if (count) this.save(list);
      return count;
    },
    /** ONE undo step on the model named `labelKey`: `work` changes the blocks and the slides; the slide is drawn again with the same element selected. */
    edit(labelKey, vars, work) {
      editorCanvas.finishTyping();
      const instance = this.instanceOf(editorCanvas.selected);
      editorCanvas.selectedPath = instance ? editorCanvas.pathOf(instance) : (editorCanvas.selected ? editorCanvas.pathOf(editorCanvas.selected) : null);
      editor.nextLabel = ui(labelKey, vars);
      try { editor.edit(work); } finally { editor.nextLabel = null; }
    },

    /* ---- The commands ---- */
    /** `text` cut at a word end to at most `max` characters, with `tail` after a cut (a single long word is cut hard). */
    cutAtWord(text, max, tail) {
      if (text.length <= max) return text;
      const cut = text.slice(0, max - tail.length).replace(/\s+\S*$/, '');
      return (cut || text.slice(0, max - tail.length)) + tail;
    },
    /** "1 use" or "3 uses". */
    usesText(count) { return ui(count === 1 ? 'block.useOne' : 'block.useMany', { count }); },
    /** Make reusable: the selected element becomes the master of a new block and its first instance. */
    make() {
      const element = editorCanvas.selected;
      if (!element || editorLayers.refuses([element])) return;
      if (this.instanceOf(element)) { showToast(ui('block.alreadyOne')); return; }
      if (editorTools.group.length > 1) { showToast(ui('block.groupFirst')); return; }
      editorCanvas.finishTyping();
      const list = this.list();
      const own = editorLayers.cleanName(element.getAttribute('data-editor-name')) || editorTools.labelOf(element).replace(/[“”]/g, '');
      const name = editorTables.freshName(own.length > 24 ? this.cutAtWord(own, 24, '') : own || ui('block.newName'), list.map(entry => entry.name));
      const master = this.masterOf(element, name);
      if (!master) return;
      editor.nextLabel = ui('block.historyMake', { name });
      try {
        editorCanvas.change(() => {
          list.push({ name, html: master.html, own: master.own });
          this.save(list);
          element.setAttribute('data-block', name);
          editorCanvas.selected = element;
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
      editor.panelTab = 'element';
      editor.renderPanel();
      showToast(ui('block.made', { name, path: ui('menu.insert') + ' › ' + ui('menu.subBlocks') + ' › ' + ui('menu.rowReusable') }));
    },
    /** Update all: the selected instance (with the changes made to it) becomes the master; every other instance follows. */
    updateAll() {
      editorCanvas.finishTyping();
      const instance = this.instanceOf(editorCanvas.selected);
      if (!instance) { showToast(ui('block.notOne')); return; }
      if (editorLayers.refuses([instance])) return;   // (locked uses elsewhere follow the block: they keep their lock and place)
      const name = instance.getAttribute('data-block'), list = this.list(), entry = list.find(other => other.name === name);
      const master = this.masterOf(instance, name);
      if (!master) return;
      if (entry) { entry.html = master.html; } else list.push({ name, html: master.html, own: master.own });
      const target = entry || list[list.length - 1];
      let count = 0;
      this.edit('block.historyUpdate', { name }, () => { this.rewriteMasters(target, list); this.save(list); count = this.rewrite(target); });
      showToast(ui('block.updated', { name, uses: this.usesText(count) }));
    },
    /** Detach: the selected instance is an ordinary element again. */
    detach() {
      const instance = this.instanceOf(editorCanvas.selected);
      if (!instance) { showToast(ui('block.notOne')); return; }
      if (editorLayers.refuses([instance])) return;
      const name = instance.getAttribute('data-block');
      editor.nextLabel = ui('block.historyDetach', { name });
      try { editorCanvas.change(() => { instance.removeAttribute('data-block'); editorCanvas.selected = instance; }, { rerender: true }); } finally { editor.nextLabel = null; }
    },
    /** Insert: a new instance of the block `name` on the slide (after the selected element, or free where the master was). */
    insert(name) {
      const entry = this.list().find(other => other.name === name);
      if (!entry) return;
      const probe = this.instantiate(entry, null);
      if (!probe) return;
      const free = probe.classList.contains('is-free');
      const anchor = free ? null : editorCanvas.insertAnchor();
      if (!free && editorLayers.refusesInto(anchor, false)) return;
      editor.closeDialog();
      editor.nextLabel = ui('block.historyInsert', { name });
      try {
        editorCanvas.change(() => {
          const block = this.instantiate(entry, null);
          if (block.classList.contains('reveal')) block.style.setProperty('--order', String(editorCanvas.nextOrder()));
          editorCanvas.placeBlock(block, free ? null : editorCanvas.insertAnchor());
          this.adoptRules(block, editorCanvas.scene, entry.name);   // (the master's own rules become this slide's)
          resolveAssets(block, editor.modelAssets());
          if (free) editorTools.moveOffOthers(block);
          editorCanvas.selected = block;
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
      editor.panelTab = 'element';
      editor.renderPanel();
      showToast(ui('block.inserted', { name, number: editor.selectedIndex() + 1 }));
    },

    /* ---- The Element tab ---- */
    /** The "Reusable block" section: the block's name and uses, Update all and Detach; or the Make reusable button. */
    sectionHtml(element) {
      if (!element || element === editorCanvas.scene) return '';
      const instance = this.instanceOf(element);
      const button = (action, label, tip) => '<button data-action="' + action + '" data-ui="' + label + '"' + (tip ? ' data-ui-title="' + tip + '"' : '') + '></button>';
      if (!instance) return '<h4 data-ui="block.section"></h4><div class="editor-buttons">' + button('block-make', 'block.make', 'block.makeTip') + '</div>';
      const name = instance.getAttribute('data-block'), known = this.list().some(entry => entry.name === name);
      return '<h4 data-ui="block.section"></h4><p class="editor-note">' + escapeHtml(ui(known ? 'block.reusable' : 'block.unknown', { name, uses: this.usesText(this.usesOf(name).length) })) + '</p>' +
        (instance !== element ? '<p class="editor-note is-tip">' + escapeHtml(ui('block.partOf')) + '</p>' : '') +
        '<div class="editor-buttons">' + button('block-update', 'block.update', 'block.updateTip') + button('block-detach', 'block.detach', 'block.detachTip') + button('reusable-blocks', 'block.manage') + '</div>';
    },

    /* ---- The window ---- */
    isOpen() { return !!editor.element && !editor.element.querySelector('.editor-dialog').hidden && !!editor.element.querySelector('.editor-dialog .block-box'); },
    /** Opens the Reusable blocks window. */
    open() {
      editorCanvas.finishTyping();
      this.opened = '';
      editor.openDialog(ui('block.title'), { done: true, icon: 'blocks' });
      this.render();
    },
    /** The words of a master, for its line in the window (the text of each part joined with a space). */
    excerptOf(entry) {
      const holder = document.createElement('template');
      holder.innerHTML = entry.html;
      holder.content.querySelectorAll('style').forEach(rules => rules.remove());   // (carried rules are no words)
      const words = [];
      const walk = node => node.childNodes.forEach(child => { if (child.nodeType === 3) words.push(child.nodeValue); else walk(child); });
      walk(holder.content);
      return this.cutAtWord(words.join(' ').replace(/\s+/g, ' ').trim(), 70, '…');
    },
    /** The live picture of a master: the Insert gallery's thumbnail (editorInsert.mountPreviews draws it when it is on screen). */
    previewHtml(name) { return '<span class="editor-thumb insert-preview" data-block-name="' + escapeHtml(name) + '" aria-hidden="true"><span class="editor-thumb-stage"></span></span>'; },
    /** The block `name` as a new instance's markup (what the picture draws), or ''. */
    masterHtml(name) {
      const entry = this.list().find(other => other.name === name), probe = entry && this.instantiate(entry, null);
      return probe ? probe.outerHTML : '';
    },
    /** The master's HTML for editing (when it is shown), or ''. */
    masterFormHtml(entry) {
      if (this.opened !== entry.name) return '';
      return '<div class="block-master"><p class="editor-note">' + escapeHtml(ui('block.masterNote')) + '</p><textarea rows="8" spellcheck="false" data-bl-html aria-label="' + escapeHtml(ui('block.editMaster')) + '">' + escapeHtml(entry.html) + '</textarea>' +
        '<div class="editor-buttons"><button type="button" data-bl-act="apply" class="is-primary">' + escapeHtml(ui('block.applyMaster')) + '</button><button type="button" data-bl-act="cancel">' + escapeHtml(ui('editor.cancel')) + '</button></div></div>';
    },
    /** The card of one block. */
    rowHtml(entry) {
      const uses = this.usesOf(entry.name).length, nameAttribute = escapeHtml(entry.name), excerpt = this.excerptOf(entry), open = this.opened === entry.name;
      return '<li class="block-row" data-block-name="' + nameAttribute + '">' + this.previewHtml(entry.name) + '<div class="block-info"><input data-bl-name maxlength="40" value="' + nameAttribute + '" aria-label="' + escapeHtml(ui('block.name')) + '">' +
      '<small><b>' + escapeHtml(this.usesText(uses)) + '</b>' + (excerpt ? ' · ' + escapeHtml(excerpt) : '') + '</small>' +
      '<span class="editor-buttons"><button type="button" class="is-primary" data-bl-act="insert">' + uiIcon('plus') + escapeHtml(ui('block.insertHere')) + '</button><button type="button" data-bl-act="master" aria-expanded="' + open + '" title="' + escapeHtml(ui('block.editMaster')) + '">' + escapeHtml(ui('block.html')) + '</button>' +
      '<button type="button" data-bl-act="delete">' + uiIcon('trash') + escapeHtml(ui('block.delete')) + '</button></span></div>' +
      this.masterFormHtml(entry) + '</li>';
    },
    /** Draws the window: a card per block (live picture, name, uses, Insert on this slide, HTML, Delete), and the master's HTML when it is shown.
        A drawn picture stays while its master is the same, and the keyboard stays on the same control of the same block (or the first control). */
    render() {
      const grid = editor.element.querySelector('.editor-dialog .editor-template-grid');
      const list = this.list(), old = grid.querySelector('.block-box'), was = document.activeElement;
      const pictures = new Map(Array.from(old ? old.querySelectorAll('.insert-preview.is-drawn') : []).map(picture => [picture.dataset.blockName, picture]));
      const focus = old && old.contains(was) && was.closest('.block-row') ? { name: was.closest('.block-row').dataset.blockName, control: was.matches('[data-bl-name]') ? '[data-bl-name]' : '[data-bl-act="' + was.dataset.blAct + '"]' } : null;
      const area = old && old.querySelector('[data-bl-html]');
      const draft = area && area.value !== area.defaultValue ? area.value : null;   // (typed and not applied: it stays when the window is drawn again)
      const box = document.createElement('div');
      box.className = 'block-box';
      box.innerHTML = '<p class="editor-note">' + escapeHtml(ui('block.windowNote')) + '</p>' + (list.length ? '<ul class="block-list">' + list.map(entry => this.rowHtml(entry)).join('') + '</ul>' : emptyState('blocks', 'block.emptyTitle', 'block.empty'));
      box.addEventListener('click', event => runSafely('reusable blocks', () => this.onClick(event)));
      box.addEventListener('change', event => runSafely('reusable blocks', () => this.onChange(event)));
      box.querySelectorAll('.block-row > .insert-preview').forEach(picture => {
        const drawn = pictures.get(picture.dataset.blockName), entry = list.find(item => item.name === picture.dataset.blockName);
        if (drawn && entry && drawn.masterHtml === entry.html) picture.replaceWith(drawn);
        else if (entry) picture.masterHtml = entry.html;   // (what it is drawn from: an Update all or an undo draws it again)
      });
      grid.replaceChildren(box);
      const redrawn = draft !== null && box.querySelector('[data-bl-html]');
      if (redrawn) redrawn.value = draft;
      editorInsert.mountPreviews(box);
      const card = this.rowOf(focus && focus.name), target = card ? card.querySelector(focus.control) || card.querySelector('[data-bl-act="master"]') : focus && box.querySelector('input, button');
      if (target) target.focus();
    },
    /** The card of the block `name` in the window. */
    rowOf(name) { return Array.from(document.querySelectorAll('.block-row')).find(item => item.dataset.blockName === name); },
    /** Only the master's HTML of the card `name` is drawn again (opened or closed): the picture stays and the keyboard stays on the HTML button. */
    refreshRow(name) {
      const card = this.rowOf(name), button = card.querySelector('[data-bl-act="master"]');
      card.querySelectorAll('.block-master').forEach(form => form.remove());
      card.insertAdjacentHTML('beforeend', this.masterFormHtml(this.list().find(entry => entry.name === name)));
      button.setAttribute('aria-expanded', String(this.opened === name));
      button.focus();
    },
    /** A button in the Reusable blocks window: insert a block, open or close its master's HTML, apply or cancel it, delete the block. */
    onClick(event) {
      const act = event.target.closest('[data-bl-act]');
      if (!act) return;
      const name = act.closest('[data-block-name]').getAttribute('data-block-name'), kind = act.dataset.blAct;
      if (kind === 'insert') this.insert(name);
      else if (kind === 'master') {   // (one master's HTML open at a time)
        const was = this.opened;
        this.opened = was === name ? '' : name;
        if (was && was !== name && this.rowOf(was)) this.refreshRow(was);
        this.refreshRow(name);
      }
      else if (kind === 'cancel') { this.opened = ''; this.refreshRow(name); }
      else if (kind === 'apply') this.applyMaster(name, act.closest('.block-row').querySelector('[data-bl-html]').value);
      else if (kind === 'delete') {
        const uses = this.usesOf(name).length;
        if (!askToConfirm(ui('block.confirmDelete', { name, uses: uses ? ui('block.deleteUses', { uses: this.usesText(uses) }) : '' }))) return;
        if (this.opened === name) this.opened = '';   // (a later block of this name starts closed)
        const row = act.closest('.block-row'), next = row.nextElementSibling || row.previousElementSibling;
        if (next) next.querySelector('[data-bl-act="insert"]').focus();   // (the keyboard moves to the next card: the edit redraws the window)
        this.edit('block.historyDelete', { name }, () => {
          this.usesOf(name).forEach(element => { element.removeAttribute('data-block'); const scene = element.closest('section.scene'); if (scene) editor.changedNodes.add(scene); });
          this.save(this.list().filter(entry => entry.name !== name).map(entry => Object.assign(entry, { html: this.markupEdit(entry.html, content => {   // (a block inside another master is an ordinary element now)
            const inside = Array.from(content.querySelectorAll('[data-block]')).filter(node => node.getAttribute('data-block') === name);
            inside.forEach(node => node.removeAttribute('data-block'));
            return inside.length > 0;
          }) })));
        });
      }
    },
    /** A block's name typed in the window: the block is renamed. */
    onChange(event) {
      const input = event.target;
      if (!input.matches('[data-bl-name]')) return;
      const name = input.closest('[data-block-name]').getAttribute('data-block-name');
      const wanted = editorTables.cleanName(input.value);
      const list = this.list();
      if (!wanted || list.some(entry => entry.name !== name && entry.name.toLowerCase() === wanted.toLowerCase())) { showToast(ui(wanted ? 'data.nameTaken' : 'data.nameEmpty', { name: wanted })); input.value = name; return; }
      if (wanted === name) return;
      const renamed = html => this.markupEdit(html, content => {
        const named = Array.from(content.querySelectorAll('[data-block]')).filter(node => node.getAttribute('data-block') === name);
        named.forEach(node => node.setAttribute('data-block', wanted));
        return named.length > 0;
      });
      const typed = this.opened && input.closest('.block-box').querySelector('[data-bl-html]');
      if (typed && typed.value !== typed.defaultValue) typed.value = renamed(typed.value);   // (HTML being typed follows too)
      if (this.opened === name) this.opened = wanted;
      this.edit('block.historyRename', { name, to: wanted }, () => {
        const all = this.list();
        all.forEach(other => {   // (the master's own name, and the name of a block inside another master: through the DOM, so a $ or quote in a name is safe)
          if (other.name === name) other.name = wanted;
          other.html = renamed(other.html);
        });
        this.usesOf(name).forEach(element => { element.setAttribute('data-block', wanted); const scene = element.closest('section.scene'); if (scene) editor.changedNodes.add(scene); });
        this.save(all);
      });
      this.rowOf(wanted).querySelector('[data-bl-name]').focus();   // (the edit redrew the window: the keyboard goes back to the card; Tab moves on from there)
    },
    /** The master's HTML from the window: one element; every instance is written again from it (one undo step). */
    applyMaster(name, html) {
      const holder = editor.model.createElement('template');
      holder.innerHTML = html;
      if (holder.content.children.length !== 1 || holder.content.firstElementChild.matches('section, script, style')) { showToast(ui('block.masterOne')); return; }
      const clean = editor.cleanForeignMaster(html);   // (typed or pasted HTML: no scripts, frames or outside files)
      if (!clean) { showToast(ui('block.masterOne')); return; }
      holder.innerHTML = clean;
      const element = holder.content.firstElementChild;
      element.setAttribute('data-block', name);
      const own = {};
      ['--x', '--y'].forEach(property => { if (element.style.getPropertyValue(property)) own[property] = element.style.getPropertyValue(property); });
      this.stripOwn(element);   // (no ids or glide names in a master, as in Make reusable)
      if (!element.getAttribute('style')) element.removeAttribute('style');
      let count = 0;
      this.edit('block.historyMaster', { name }, () => {
        const list = this.list();
        const entry = list.find(other => other.name === name);
        if (!entry) return;
        entry.html = element.outerHTML;
        if (Object.keys(own).length) entry.own = own;
        this.rewriteMasters(entry, list);
        this.save(list);
        count = this.rewrite(entry);
      });
      this.opened = '';
      this.render();
      showToast(ui('block.updated', { name, uses: this.usesText(count) }));
    },
  };

