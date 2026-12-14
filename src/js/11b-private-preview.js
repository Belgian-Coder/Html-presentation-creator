//@ Section 11b: private Q&A preview (find a slide and show it to the presenter only).
//@ uses: presenter, focusReturn, ui, applyInterfaceTexts, scenes, titleOf, CONFIG, escapeHtml, addNode, slideHeadingOf, stage, slideNumberText, state, markInterface, slidesNotEnglish (from 10-timer, 04-texts, 02-state, 03-helpers, 01-config, 10-stills-print, 03c-interface, 04b-languages)
//@ where: presenter-only
  /* ===========================================================================
     11b. PRIVATE Q&A PREVIEW (Ctrl+F or / in the presenter view, or its Find button)
     A search box over the slide area finds slides by their title, texts and
     notes, each match with a small picture. Picking one shows it here only, as
     a still copy over the live slide: the audience window gets no message and
     keeps its slide. Show to audience goes there in both windows (in its end
     state, as previewed) and remembers where the talk was; Back to where I was
     returns both windows to that slide and click, also after more slides were
     shown on the way (the slide list, the chapters). Nothing here is saved.
     =========================================================================== */
  /** A text in lower case without accents, one character for one (so a place in it is the same place in the text). */
  function foldForSearch(text) {
    let folded = '';
    for (let index = 0; index < text.length; index++) folded += text[index].normalize('NFD').charAt(0).toLowerCase().charAt(0);
    return folded;
  }
  const INLINE_TEXT_TAGS = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'i', 'ins', 'kbd', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'tspan']);
  /** The block a text belongs to (round 246): its nearest parent that is not an inline tag (a <b> inside a heading is the heading). */
  function blockOfText(element) {
    let block = element;
    while (block && block.parentElement && INLINE_TEXT_TAGS.has(block.localName)) block = block.parentElement;
    return block;
  }
  /** Texts [{ block, text }] in reading order as one line: the texts of one block run together (spaces as written), " · " between blocks. */
  function joinBlockTexts(parts) {
    const blocks = [];
    parts.forEach(part => {
      const last = blocks[blocks.length - 1];
      if (last && last.block === part.block) last.text += part.text; else blocks.push({ block: part.block, text: part.text });
    });
    return blocks.map(block => block.text.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' · ');
  }
  const qaPreview = {
    entries: [],          // per slide: { fields: [[kind, text, folded]] } (made when the search opens)
    results: [],          // the matches: { index, kind, text, at, length }
    active: 0,            // the highlighted match (arrow keys)
    previewIndex: -1,     // the slide shown privately, or -1
    returnTo: null,       // { index, step }: where the talk was before Show to audience
    opener: null,         // the control the keyboard goes back to when the search closes (null: the slides)
    timer: null,

    /** The first part of the private preview matching the selector. */
    element(selector) { return presenter.panel && presenter.panel.querySelector(selector); },
    /** True while the private preview layer shows a search or a preview. */
    isOpen() { const layer = this.element('.qa-layer'); return !!layer && (!layer.querySelector('.qa-search').hidden || !layer.querySelector('.qa-preview').hidden); },

    /** The search, the preview and the way back over the slide area (once per presenter view). */
    setUp(panel) {
      this.previewIndex = -1;
      this.returnTo = null;
      this.results = [];
      const layer = document.createElement('div');
      layer.className = 'qa-layer';
      layer.innerHTML =
        '<div class="qa-search" role="dialog" data-ui-aria-label="qa.searchTitle" hidden>' +
          '<div class="qa-search-head"><input class="qa-input" type="search" role="combobox" aria-expanded="true" aria-controls="qaResults" aria-autocomplete="list" autocomplete="off" spellcheck="false" data-ui-placeholder="qa.searchPlaceholder" data-ui-aria-label="qa.searchPlaceholder">' +
          '<button class="qa-search-close" data-ui="qa.close"></button></div>' +
          '<p class="qa-search-note" data-ui="qa.searchNote"></p>' +
          '<p class="qa-empty" hidden></p>' +   // (round 245: the "no match" and "type to search" notes stand outside the listbox: a listbox holds only options)
          '<div class="qa-results" id="qaResults" role="listbox" data-ui-aria-label="qa.searchTitle"></div>' +
          '<p class="qa-status sr-only" role="status"></p>' +
        '</div>' +
        '<div class="qa-preview" role="dialog" data-ui-aria-label="qa.previewTitle" hidden>' +
          '<div class="qa-preview-bar"><span class="qa-preview-label"></span>' +
            '<button class="qa-show" data-ui="qa.show" data-ui-title="qa.showTooltip"></button>' +
            '<button class="qa-show-end" data-ui="qa.showEnd" data-ui-title="qa.showEndTooltip"></button>' +
            '<button class="qa-results-again" data-ui="qa.backToResults"></button>' +
            '<button class="qa-preview-close" data-ui="qa.close"></button></div>' +
          '<div class="qa-preview-picture still-slide"></div>' +
        '</div>' +
        '<div class="qa-return" hidden><button class="qa-return-go" data-ui-title="qa.backTooltip"></button>' +
          '<button class="qa-return-forget" data-ui-title="qa.forget" data-ui-aria-label="qa.forget">×</button></div>';
      panel.querySelector('.presenter-main').appendChild(layer);
      applyInterfaceTexts(layer);
      layer.querySelectorAll('.qa-search-note, .qa-empty, .qa-status, .qa-search-close, .qa-preview-bar > button, .qa-return-forget').forEach(markInterface);   // (round 245: the layer lies in the slide area, which speaks the slides' language; its own words are English)
      const input = layer.querySelector('.qa-input');
      input.addEventListener('input', () => {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.runSearch(input.value), 120);
      });
      layer.querySelector('.qa-search-close').addEventListener('click', () => this.closeAll(true));
      layer.querySelector('.qa-preview-close').addEventListener('click', () => this.closeAll(true));
      layer.querySelector('.qa-results-again').addEventListener('click', () => this.backToResults());
      layer.querySelector('.qa-show').addEventListener('click', () => this.showToAudience(false));
      layer.querySelector('.qa-show-end').addEventListener('click', () => this.showToAudience(true));
      layer.querySelector('.qa-return-go').addEventListener('click', event => { event.currentTarget.blur(); this.goBack(); });
      layer.querySelector('.qa-return-forget').addEventListener('click', () => { this.returnTo = null; this.render(); });
    },

    /** Opens the search box (again with the last words, selected, so typing replaces them); remembers the control that opened it (an item of More: the More button). */
    openSearch() {
      const layer = this.element('.qa-layer');
      if (!layer) return;
      if (!this.isOpen()) {
        const from = focusReturn.take(layer);
        this.opener = from && from.closest('.presenter-more-panel') ? this.element('.presenter-more') : from;
      }
      this.buildEntries();
      layer.querySelector('.qa-preview').hidden = true;
      layer.querySelector('.qa-search').hidden = false;
      this.previewIndex = -1;
      const input = layer.querySelector('.qa-input');
      this.runSearch(input.value);
      input.focus();
      input.select();
    },
    /** Closes the search and the preview; the live slide shows again (the way back stays). `back`: Esc or Close, the keyboard goes back to the opener. */
    closeAll(back) {
      const layer = this.element('.qa-layer');
      if (!layer) return;
      const hadFocus = layer.contains(document.activeElement);
      layer.querySelector('.qa-search').hidden = true;
      layer.querySelector('.qa-preview').hidden = true;
      layer.querySelector('.qa-preview-picture').replaceChildren();
      this.previewIndex = -1;
      if (this.pictureWatch) { this.pictureWatch.disconnect(); this.pictureWatch = null; }
      const opener = this.opener;
      this.opener = null;
      if (hadFocus && back) focusReturn.restore(opener);   // (the control that opened it, else the slides: never the page's body)
      else if (hadFocus) document.activeElement.blur();   // (a Next or Back closed it: the keys go to the slides again)
    },
    /** Each slide's title, texts and notes, with their folded forms for matching (texts can change during the talk). */
    buildEntries() {
      this.entries = scenes.map(scene => {
        const notes = scene.querySelector('.speaker-notes');
        const fields = [['title', titleOf(scene)], ['text', this.textsOf(scene)], ['notes', notes ? notes.textContent.replace(/\s+/g, ' ').trim() : '']];
        return { fields: fields.map(([kind, text]) => [kind, text, foldForSearch(text)]) };
      });
    },
    /** The visible texts of a slide in one line (no notes, no run-time parts of effects): words of one block joined by a space, " · " only between blocks (round 246). */
    textsOf(scene) {
      const parts = [];
      const walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT, {
        acceptNode: node => (node.parentElement && node.parentElement.closest('.speaker-notes, script, style, template, [data-fx-runtime], [aria-hidden="true"]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
      });
      while (walker.nextNode()) parts.push({ block: blockOfText(walker.currentNode.parentElement), text: walker.currentNode.nodeValue });
      return joinBlockTexts(parts);
    },
    /** The slides with every typed word in their title, texts or notes: title matches first, then texts, then notes. */
    runSearch(query) {
      const words = foldForSearch(String(query || '').trim()).split(/\s+/).filter(Boolean);
      this.results = [];
      if (words.length) {
        this.entries.forEach((entry, index) => {
          const all = entry.fields.map(field => field[2]).join('\n');
          if (!words.every(word => all.includes(word))) return;
          const rank = entry.fields.findIndex(field => field[2].includes(words[0]));
          const [kind, text, folded] = entry.fields[rank];
          this.results.push({ index, rank, kind, text, at: folded.indexOf(words[0]), length: words[0].length });
        });
        this.results.sort((first, second) => first.rank - second.rank || first.index - second.index);
        this.results = this.results.slice(0, CONFIG.presenter.qaMaxResults);
      }
      this.renderResults(words.length > 0);
    },
    /** The match list: a small picture, the number and title, where the words were found. */
    renderResults(searched) {
      const list = this.element('.qa-results');
      if (!list) return;
      list.replaceChildren();
      if (this.pictureWatch) { this.pictureWatch.disconnect(); this.pictureWatch = null; }
      list.classList.toggle('is-all', !searched);
      const status = this.element('.qa-status'), count = this.results.length;   // (a screen reader hears how many slides the words found)
      status.textContent = !searched ? '' : !count ? ui('qa.noMatches') : count === 1 ? ui('qa.foundOne') : ui('qa.foundMany', { count });
      const empty = this.element('.qa-empty'), input = this.element('.qa-input');
      empty.textContent = !searched ? ui('qa.typeToSearch') : count ? '' : ui('qa.noMatches');
      empty.hidden = !empty.textContent;
      input.setAttribute('aria-expanded', String(!searched || count > 0));   // (round 245: no matches, no list to open)
      if (!searched) { this.renderAll(list); return; }
      if (!this.results.length) {
        this.highlight(-1);
        return;
      }
      const english = slidesNotEnglish() ? ' lang="en"' : '';
      this.results.forEach((match, position) => {
        const scene = scenes[match.index];
        const button = document.createElement('button');
        button.className = 'qa-result';
        button.setAttribute('role', 'option');
        button.id = 'qaOption' + position;
        button.tabIndex = -1;   // (the keyboard stays in the field: the arrows move the active option)
        button.dataset.index = match.index;
        const picture = document.createElement('div');
        picture.className = 'qa-result-picture still-slide';
        const pictureStage = document.createElement('div');
        pictureStage.className = 'qa-result-stage';
        pictureStage.dataset.slide = scene.dataset.name;
        pictureStage.appendChild(this.stillOf(match.index));
        picture.appendChild(pictureStage);
        const words = document.createElement('span');
        words.className = 'qa-result-words';
        words.innerHTML = '<b>' + escapeHtml(slideNumberText(match.index) + '. ' + slideHeadingOf(scene)) + '</b>' +   // (the slide's own heading, as in the list of every slide: slides of one chapter differ)
          '<small><span' + english + '>' + escapeHtml(ui('qa.foundIn_' + match.kind)) + ' ·</span> ' + this.snippetHtml(match) + '</small>' +   // (round 245: "Title ·" is an English label inside the slides' language)
          (match.index === state.currentIndex ? '<em' + english + '>' + escapeHtml(ui('qa.nowShowing')) + '</em>' : '');
        button.append(picture, words);
        button.addEventListener('click', () => this.openPreview(match.index));
        button.addEventListener('pointermove', () => { if (this.active !== position) this.highlight(position); });
        list.appendChild(button);
      });
      this.highlight(0);
    },
    /** No words typed yet: every slide as a small picture with its number and title (each picture is drawn when it scrolls into sight); a press or Enter shows it privately. */
    renderAll(list) {
      this.results = scenes.map((scene, index) => ({ index }));
      if (this.pictureWatch) this.pictureWatch.disconnect();
      this.pictureWatch = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting || entry.target.firstChild) return;
        const stage = addNode(entry.target, 'div', 'qa-result-stage');
        stage.dataset.slide = scenes[Number(entry.target.dataset.index)].dataset.name;
        stage.appendChild(this.stillOf(Number(entry.target.dataset.index)));
        this.pictureWatch.unobserve(entry.target);
      }), { root: list, rootMargin: '200px' });
      this.results.forEach((match, position) => {
        const button = addNode(list, 'button', 'qa-result');
        button.setAttribute('role', 'option');
        button.id = 'qaOption' + position;
        button.tabIndex = -1;
        button.dataset.index = match.index;
        const picture = addNode(button, 'div', 'qa-result-picture still-slide');
        picture.dataset.index = match.index;
        this.pictureWatch.observe(picture);
        const words = addNode(button, 'span', 'qa-result-words');
        addNode(words, 'b', '', slideNumberText(match.index) + '. ' + slideHeadingOf(scenes[match.index]));   // (the slide's own heading: slides of one chapter differ)
        if (match.index === state.currentIndex) markInterface(addNode(words, 'em', '', ui('qa.nowShowing')));
        button.addEventListener('click', () => this.openPreview(match.index));
        button.addEventListener('pointermove', () => { if (this.active !== position) this.highlight(position); });
      });
      this.highlight(Math.max(0, state.currentIndex));
    },
    /** About a line of text around the first word, the word marked. */
    snippetHtml(match) {
      const start = Math.max(0, match.at - 40), end = Math.min(match.text.length, match.at + match.length + 70);
      return (start > 0 ? '…' : '') + escapeHtml(match.text.slice(start, match.at)) + '<mark>' + escapeHtml(match.text.slice(match.at, match.at + match.length)) + '</mark>' +
        escapeHtml(match.text.slice(match.at + match.length, end)) + (end < match.text.length ? '…' : '');
    },
    /** Marks match `position` (the arrow keys move it; Enter opens it); the field names it by aria-activedescendant, so a screen reader says it. */
    highlight(position) {
      const buttons = Array.from(this.element('.qa-results').querySelectorAll('.qa-result')), input = this.element('.qa-input');
      if (!buttons.length) { input.removeAttribute('aria-activedescendant'); return; }
      this.active = clamp(position, 0, buttons.length - 1);
      buttons.forEach((button, index) => { button.classList.toggle('is-active', index === this.active); button.setAttribute('aria-selected', String(index === this.active)); });
      input.setAttribute('aria-activedescendant', buttons[this.active].id);
      buttons[this.active].scrollIntoView({ block: 'nearest' });
    },
    /** A still copy of a slide in its end state (as the audience will see it after Show to audience). */
    stillOf(index) {
      const copy = makeStillCopy(index);
      if (scenes[index].hasAttribute('data-end-state')) copy.classList.add('is-finished');
      return copy;
    },

    /** Shows slide `index` over the live slide, in this window only. */
    openPreview(index) {
      const layer = this.element('.qa-layer');
      if (!layer) return;
      this.previewIndex = index;
      layer.querySelector('.qa-search').hidden = true;
      const preview = layer.querySelector('.qa-preview');
      preview.hidden = false;
      const pictureStage = document.createElement('div');
      pictureStage.className = 'qa-preview-stage';
      pictureStage.dataset.slide = scenes[index].dataset.name;
      pictureStage.appendChild(this.stillOf(index));
      layer.querySelector('.qa-preview-picture').replaceChildren(pictureStage);
      this.renderPreviewLabel();
      this.scale();
      const show = preview.querySelector('.qa-show');
      (show.disabled ? preview.querySelector('.qa-results-again') : show).focus();
    },
    /** "Private preview · only you see this · the audience sees 5" (or the hold screen, or black) above the picture. */
    renderPreviewLabel() {
      const preview = this.element('.qa-preview');
      if (!preview || preview.hidden || this.previewIndex < 0) return;
      const index = this.previewIndex, note = audienceHold.on ? 'qa.previewNoteHold' : isBlank() ? 'qa.previewNoteBlank' : 'qa.previewNote';
      preview.querySelector('.qa-preview-label').innerHTML = '<b>' + escapeHtml(ui('qa.previewTitle')) + '</b>' +
        escapeHtml(ui(note, { slide: slideLabel(index), live: slideNumberText(state.currentIndex) }));
      preview.querySelector('.qa-show').disabled = index === state.currentIndex;   // (already on screen)
      const showEnd = preview.querySelector('.qa-show-end');
      showEnd.disabled = index === state.currentIndex;
      showEnd.hidden = !(stepsOf(scenes[index]) > 0 || scenes[index].hasAttribute('data-end-state'));   // (a slide without clicks looks the same finished)
    },
    /** The previewed slide as large as its box allows, in the middle. */
    scale() {
      const picture = this.element('.qa-preview-picture');
      const pictureStage = picture && picture.firstChild;
      if (!pictureStage || !picture.clientWidth) return;
      const size = Math.min(picture.clientWidth / CONFIG.stage.width, picture.clientHeight / CONFIG.stage.height);
      const left = (picture.clientWidth - CONFIG.stage.width * size) / 2, top = (picture.clientHeight - CONFIG.stage.height * size) / 2;
      pictureStage.style.transform = 'translate(' + left + 'px, ' + top + 'px) scale(' + size + ')';
    },
    /** From the preview back to the match list. */
    backToResults() {
      const layer = this.element('.qa-layer');
      if (!layer) return;
      layer.querySelector('.qa-preview').hidden = true;
      layer.querySelector('.qa-preview-picture').replaceChildren();
      this.previewIndex = -1;
      layer.querySelector('.qa-search').hidden = false;
      const input = layer.querySelector('.qa-input');
      input.focus();
    },

    /** Show to audience: both windows go to the previewed slide as it starts (before its first click, so a quiz keeps its answer),
        or with all its clicks done (`finished`); the first spot left is remembered. */
    showToAudience(finished) {
      const index = this.previewIndex;
      if (index < 0) return;
      if (index !== state.currentIndex) {
        if (!this.returnTo) this.returnTo = { index: state.currentIndex, step: state.step, media: slideComponents.mediaPlaces(currentScene()) };   // (the live cue)
        goToSlide(index, !!finished);
      }
      this.closeAll();
      updatePresenterView();
    },
    /** Back to where I was: both windows to the remembered slide and click (no click is played again). */
    goBack() {
      const spot = this.returnTo;
      if (!spot || !scenes[spot.index]) { this.returnTo = null; this.render(); return; }
      this.returnTo = null;
      this.closeAll();
      const scene = scenes[spot.index];
      const atEnd = spot.step > 0 && spot.step >= stepsOf(scene);
      // another slide: it comes back at that click, its videos where they were, nothing played again (both windows)
      if (spot.index !== state.currentIndex) goToSlide(spot.index, atEnd, { step: spot.step, media: spot.media || null });
      if (state.step !== spot.step) {
        state.step = spot.step;
        revealStepsBehaviour.quiet = true;   // (nobody clicked: no confetti, no sound again)
        try { showStepOf(scene, spot.step); } finally { revealStepsBehaviour.quiet = false; }
        sendToPeer('step', { slideName: scene.dataset.name, step: spot.step, quiet: true });   // the audience window follows quietly too
        selfRunning.schedule();
      }
      updatePresenterView();
    },
    /** The way back (shown while there is one) and the preview's line; called on every refresh of the presenter view. */
    render() {
      const box = this.element('.qa-return');
      if (!box) return;
      const spot = this.returnTo;
      if (spot && spot.index === state.currentIndex && spot.step === state.step) this.returnTo = null;   // (back there by hand: done)
      box.hidden = !this.returnTo;
      if (this.returnTo) {
        const { index, step } = this.returnTo;
        const slide = slideLabel(index);
        box.querySelector('.qa-return-go').textContent = ui(step > 0 ? 'qa.backToStep' : 'qa.backTo', { slide, step });
      }
      this.renderPreviewLabel();
    },

    /** Keys of the search and the preview (handleKeyDown asks first): true when the key was theirs. A remote's
        Next and Back close them and still move the talk, so it never gets stuck behind them. */
    onKey(event) {
      const layer = this.element('.qa-layer');
      if (!layer) return false;
      const search = layer.querySelector('.qa-search'), preview = layer.querySelector('.qa-preview');
      const active = document.activeElement;
      const typing = !!active && active.matches('.qa-input');
      const plain = !event.ctrlKey && !event.altKey && !event.metaKey;
      const ctrlK = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k';   // (Ctrl+K, a viewer's Go to…, is this Find in the presenter view; again: it closes)
      if (ctrlK && !search.hidden) { event.preventDefault(); this.closeAll(true); return true; }
      const opens = ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'f') || ctrlK || (plain && isKey(event, 'search') && !typing);
      if (opens) { event.preventDefault(); this.openSearch(); return true; }
      const pressesButton = (event.key === ' ' || event.key === 'Enter') && !!active && active.matches('.qa-layer button');
      if (!search.hidden) {
        if (event.key === 'Escape') { event.preventDefault(); this.closeAll(true); return true; }
        if (typing) {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); this.highlight(this.active + (event.key === 'ArrowDown' ? 1 : -1)); return true; }
          if (event.key === 'Enter') { event.preventDefault(); if (this.results[this.active]) this.openPreview(this.results[this.active].index); return true; }
          if (event.key === 'PageDown' || event.key === 'PageUp') { this.closeAll(); return false; }
          return true;   // (the key types into the box)
        }
        if (pressesButton) return true;
        if (isKey(event, 'next') || isKey(event, 'back')) this.closeAll();
        return false;
      }
      if (!preview.hidden) {
        if (event.key === 'Escape') { event.preventDefault(); this.backToResults(); return true; }
        if (pressesButton) return true;
        if (isKey(event, 'next') || isKey(event, 'back')) this.closeAll();
      }
      return false;
    },
  };
