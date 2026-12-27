//@ Section 20e: editorCode, the Code tab (CSS and JS of an element, slide, presentation); continues in 20e-editor-code-2.
//@ uses: editor, editorCanvas, escapeHtml, customCode, showToast, state, uiIcon, ui, editorTools, emptyState, CODE_SNIPPETS, JS_SNIPPETS, codeHints (from 17-editor-core-editor, 18-editor-canvas-fx, 03-helpers, 16b-custom-code, 03c-interface, 02-state, 03b-icons, 04-texts, 19-tools-animations-2, 20-editor-gallery, 20e-editor-code)
//@ where: editor-only
  const editorCode = {
    liveBefore: null,   // the page's own CUSTOM CSS when the editor opened (shown again when it closes)
    htmlOpen: { element: false, slide: false },   // ▸ HTML / JavaScript opened (kept while the editor is open)
    htmlBase: { element: '', slide: '' },
    cardNumber: 0,    // the next card's title id: its field is named by it (fieldHtml is built just before its card)
    running: false,   // ▶ runs the scripts on the canvas

    /** Once, when the editor is built: typing, scrolling and keys in the Code tab's fields. */
    setUp() {
      const body = editor.element.querySelector('.editor-panel-body');
      body.addEventListener('input', event => {
        if (event.target.matches('.code-field textarea')) this.syncGutter(event.target);
        if (event.target.matches('textarea[data-code]')) this.preview(event.target);
        if (event.target.matches('textarea[data-code], textarea[data-js]')) codeHints.update(event.target);
        if (event.target.matches('textarea[data-html]')) this.checkHtml(event.target);   // only says whether it can be used; written when you leave it
        if (event.target.matches('textarea[data-js]')) {
          const status = editor.element.querySelector('[data-js-status="' + event.target.dataset.js + '"]');
          const problem = this.jsProblem(event.target.value);
          if (status) { status.textContent = problem ? ui('editor.jsBroken', { message: problem }) : ''; status.classList.toggle('is-warning', !!problem); }
        }
      });
      // a field you go into shows the HTML as it is now (e.g. after typing on the slide), when you have not changed it yet
      body.addEventListener('focusin', event => {
        const field = event.target.closest && event.target.closest('textarea[data-html]');
        if (!field || field.value !== this.htmlBase[field.dataset.html]) return;
        const now = this.currentHtml(field.dataset.html);
        if (now !== null && now !== field.value) { field.value = now; this.htmlBase[field.dataset.html] = now; this.syncGutter(field); }
      });
      body.addEventListener('mousedown', event => { if (event.target.matches('textarea')) codeHints.close(); });   // a click moves the caret
      body.addEventListener('focusout', event => { if (event.target.matches('textarea[data-code]') && event.target.value === event.target.defaultValue) this.onUnchanged(event.target); if (event.target.matches('textarea')) setTimeout(() => { if (!codeHints.field || document.activeElement !== codeHints.field) codeHints.close(); }, 0); });
      body.addEventListener('scroll', event => { if (event.target.matches('.code-field textarea')) this.syncGutter(event.target); }, true);
      body.addEventListener('toggle', event => { if (event.target.matches('details[data-html-open]')) this.htmlOpen[event.target.dataset.htmlOpen] = event.target.open; }, true);
      body.addEventListener('keydown', event => {
        const field = event.target.closest && event.target.closest('textarea[data-code], textarea[data-html], textarea[data-js]');
        if (!field) return;
        if (codeHints.onKey(event, field)) return;   // the autocomplete list has these keys while it is open
        if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey) {   // a code field indents
          event.preventDefault();
          event.stopPropagation();
          field.setRangeText('  ', field.selectionStart, field.selectionEnd, 'end');
          if (field.dataset.code) this.preview(field); else if (field.dataset.html) this.checkHtml(field);
        } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); event.stopPropagation(); field.blur(); }   // Ctrl+Enter: done
      }, true);
    },

    /* ======== THE TEXTS ======== */

    /** The element's CSS as lines ("name: value;"). */
    elementCss(element) {
      return (element.getAttribute('style') || '').split(';').map(part => part.trim()).filter(Boolean).map(part => part + ';').join('\n');
    },
    /** The slide's own rules (inside its @scope), as you wrote them. */
    slideCss(scene) {
      const block = scene && scene.querySelector(':scope > style[data-slide-css]');
      if (!block) return '';
      const text = block.textContent.trim();
      const inner = text.match(/^@scope\s*\{([\s\S]*)\}$/);
      return (inner ? inner[1] : text).replace(/^\n+|\s+$/g, '').replace(/^ {2}/gm, '');
    },
    /** The presentation's own CSS (the CUSTOM CSS block). */
    deckCss() {
      const block = editor.model.getElementById('deckCustomCss');
      return block ? block.textContent.replace(/^\n+|\s+$/g, '') : '';
    },
    /** How many rules the browser understood in a text (a slide's: inside its @scope). */
    ruleCount(text) {
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(text);
        return Array.from(sheet.cssRules).reduce((sum, rule) => sum + (rule.cssRules ? rule.cssRules.length : 1), 0);
      } catch (e) { return 0; }
    },

    /* ======== THE TAB ======== */

    /** The Code tab: a card per code area (element, slide, presentation) with its field. */
    panelHtml() {
      const element = editorCanvas.selected && editorCanvas.scene && editorCanvas.scene.contains(editorCanvas.selected) ? editorCanvas.selected : null;
      // one titled card per code area: its picture, name and language, the field with its line numbers, the count and snippets
      // (fold: the HTML and JavaScript cards open and close, the key remembers it while the editor is open; filled: a script starts open)
      const card = (icon, lang, title, body, fold, filled) => {
        const head = uiIcon(icon) + '<h4 id="code-card-' + this.cardNumber++ + '" title="' + title + '">' + title + '</h4><span class="code-lang">' + lang + '</span>';
        if (!fold) return '<section class="code-card"><header>' + head + '</header>' + body + '</section>';
        const open = this.htmlOpen[fold] === undefined ? !!filled : this.htmlOpen[fold];
        return '<details class="code-card" data-html-open="' + fold + '"' + (open ? ' open' : '') + '><summary>' + head + '</summary>' + body + '</details>';
      };
      const field = (place, text, rows, note, count) => this.fieldHtml('data-code="' + place + '"', text, rows) +
        '<div class="editor-code-foot"><span class="editor-note" data-code-count="' + place + '">' + escapeHtml(count) + '</span>' +
        '<select data-code-snippet="' + place + '"><option value="">' + escapeHtml(ui('editor.codeSnippet')) + '</option>' +
        CODE_SNIPPETS[place].map(([label], index) => '<option value="' + index + '">' + escapeHtml(ui(label)) + '</option>').join('') + '</select></div>' +
        '<p class="editor-note">' + escapeHtml(ui(note)) + '</p>';
      let html = '<p class="editor-note is-tip">' + escapeHtml(ui('editor.codeIntro')) + '</p>';
      if (element) {
        const css = this.elementCss(element);
        html += card('square', 'CSS', escapeHtml(ui('editor.codeElement', { label: editorTools.labelOf(element) })),
          field('element', css, Math.max(4, css.split('\n').length + 1), 'editor.codeElementNote', ui('editor.codeDeclarations', { count: css ? css.split('\n').length : 0 })));
        const rules = this.elementRules(element);
        html += card('palette', 'CSS', escapeHtml(ui('editor.codeRulesTitle')), field('rules', rules, Math.max(3, rules.split('\n').length + 1), 'editor.codeRulesNote', ui('editor.codeRules', { count: this.rulesCount(rules) })));
        html += card('code', 'HTML', escapeHtml(ui('editor.htmlElement')), this.htmlPartHtml('element', this.elementHtml(element)), 'element');
      } else html += '<section class="code-card">' + emptyState('pointer', 'editor.codeElementNone', 'editor.codeElementPick') + '</section>';
      const slide = this.slideCss(editorCanvas.scene);
      html += card('file', 'CSS', escapeHtml(ui('editor.codeSlide')), field('slide', slide, Math.max(5, slide.split('\n').length + 1), 'editor.codeSlideNote', ui('editor.codeRules', { count: slide ? this.ruleCount('@scope {' + slide + '}') : 0 })));
      html += card('code', 'HTML', escapeHtml(ui('editor.htmlSlide')), this.htmlPartHtml('slide', editor.selected ? editor.selected.outerHTML : ''), 'slide');
      const slideJs = this.slideJs(editorCanvas.scene), deckJs = this.deckJs();
      html += card('play', 'JS', escapeHtml(ui('editor.jsSlide')), this.jsPartHtml('slide', slideJs), 'js-slide', !!slideJs);
      const deckText = this.deckCss();
      html += card('globe', 'CSS', escapeHtml(ui('editor.codeDeck')), field('deck', deckText, Math.max(5, deckText.split('\n').length + 1), 'editor.codeDeckNote', ui('editor.codeRules', { count: deckText ? this.ruleCount(deckText) : 0 })));
      html += card('play', 'JS', escapeHtml(ui('editor.jsDeck')), this.jsPartHtml('deck', deckJs), 'js-deck', !!deckJs);
      const errors = customCode.errors.slice(-5);
      html += '<div class="code-run' + (this.running ? ' is-running' : '') + '"><span class="code-state" role="status"><i></i>' + escapeHtml(ui(this.running ? 'editor.codeRunning' : 'editor.codeStopped')) + '</span>' +
        '<button data-action="code-run"' + (this.running ? ' class="is-current"' : '') + ' data-ui="editor.jsRun" data-ui-title="editor.jsRunTooltip"></button>' +
        '<button data-action="code-stop"' + (this.running ? '' : ' disabled') + ' data-ui="editor.jsStop"></button></div>' +
        (errors.length ? '<ul class="editor-js-errors">' + errors.map(error => '<li>' + escapeHtml(error.where + ': ' + error.message) + '</li>').join('') + '</ul>' : '') +
        '<p class="editor-note">' + escapeHtml(ui(customCode.safe ? 'editor.jsSafe' : 'editor.jsTrust')) + '</p>';
      return '<p class="editor-note is-warning">' + escapeHtml(ui('editor.codeExpertNote')) + '</p>' + html;   // (a beginner who opens it knows it is optional)
    },

    /** A code field: line numbers on its left (one per line; they follow its scrolling) and the text. */
    fieldHtml(attribute, text, rows) {
      return '<div class="code-field"><div class="code-gutter" aria-hidden="true">' + this.lineNumbers(text) + '</div>' +
        '<textarea class="editor-code" ' + attribute + ' rows="' + rows + '" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" aria-labelledby="code-card-' + this.cardNumber + '">' + escapeHtml(text) + '</textarea></div>';
    },
    /** The line numbers for the gutter of `text`. */
    lineNumbers(text) { return Array.from({ length: String(text).split('\n').length }, (_, i) => i + 1).join('\n'); },
    /** The numbers beside a field again, after typing or scrolling in it. */
    syncGutter(field) {
      const gutter = field.previousElementSibling;
      if (!gutter || !gutter.matches('.code-gutter')) return;
      const numbers = this.lineNumbers(field.value);
      if (gutter.textContent !== numbers) gutter.textContent = numbers;
      gutter.scrollTop = field.scrollTop;
    },

    /* ======== JAVASCRIPT ======== */

    /** A JavaScript field (slide or presentation) with its status line and snippets. */
    jsPartHtml(place, text) {
      return this.fieldHtml('data-js="' + place + '"', text, Math.min(24, Math.max(4, text.split('\n').length + 1))) +
        '<div class="editor-code-foot"><span class="editor-note" data-js-status="' + place + '"></span><select data-js-snippet="' + place + '"><option value="">' + escapeHtml(ui('editor.codeSnippet')) + '</option>' +
        JS_SNIPPETS[place].map(([label], index) => '<option value="' + index + '">' + escapeHtml(ui(label)) + '</option>').join('') + '</select></div>' +
        '<p class="editor-note">' + escapeHtml(ui(place === 'slide' ? 'editor.jsSlideNote' : 'editor.jsDeckNote')) + '</p>';
    },
    /** The JavaScript of a slide. */
    slideJs(scene) { const block = scene && scene.querySelector(':scope > script[data-slide-js]'); return block ? block.textContent.replace(/^\n+|\s+$/g, '') : ''; },
    /** The presentation's own JavaScript (the CUSTOM JAVASCRIPT block). */
    deckJs() { const block = editor.model.getElementById('deckCustomJs'); return block ? block.textContent.replace(/^\n+|\s+$/g, '') : ''; },
    /** Script text as it may stand in a <script> of the file (a closing script tag in it would end the block there). */
    safeInScript(text) { return String(text).replace(/<\/(script)/gi, '<\\/$1'); },
    /** Whether the text is a script the browser can read (not run): an error message, or ''. */
    jsProblem(text) {
      if (!String(text).trim()) return '';
      if (/<(!--|\/?script)/i.test(text)) return ui('editor.jsNoScriptTag');   // it would end (or hide the end of) the script block in the file
      try { new Function('show', String(text)); return ''; } catch (error) { return error.message; }
    },
    /** Leaving a JavaScript field (or a snippet): written, one undo step. */
    onJsChange(input) {
      const place = input.dataset.js || input.dataset.jsSnippet;
      let field = input;
      if (input.matches('select[data-js-snippet]')) {
        const snippet = input.value !== '' && JS_SNIPPETS[place] && JS_SNIPPETS[place][Number(input.value)];   // ('': the placeholder, not snippet 0)
        field = editor.element.querySelector('textarea[data-js="' + place + '"]');
        if (!snippet || !field) return;
        field.value = (field.value.trim() ? field.value.replace(/\s+$/, '') + '\n\n' : '') + snippet[1];
      }
      const text = field.value.replace(/\s+$/, '');
      const problem = this.jsProblem(text);
      if (problem) { showToast(ui('editor.jsBroken', { message: problem })); return; }   // kept in the field to fix
      this.stopOnCanvas();
      if (place === 'slide') {
        const scene = editorCanvas.scene;
        if (!scene) return;
        editor.nextLabel = ui('editor.jsHistorySlide');
        editorCanvas.change(() => {
          let block = scene.querySelector(':scope > script[data-slide-js]');
          if (!text) { if (block) block.remove(); return; }
          if (!block) { block = document.createElement('script'); block.type = 'text/plain'; block.setAttribute('data-slide-js', ''); scene.appendChild(block); }
          block.textContent = '\n' + this.safeInScript(text) + '\n';
        }, { rerender: true });
      } else {
        editor.nextLabel = ui('editor.jsHistoryDeck');
        editor.edit(() => this.saveDeckJs(text));
      }
      editor.nextLabel = null;
    },
    /** Writes the presentation's own JavaScript into its block (made when the file has none). */
    saveDeckJs(text) {
      let block = editor.model.getElementById('deckCustomJs');
      if (!block) {   // a file from before v61: right before the deck
        block = editor.model.createElement('script');
        block.setAttribute('type', 'text/plain');
        block.id = 'deckCustomJs';
        editor.model.getElementById('deck').before(block, editor.model.createTextNode('\n\n'));
      }
      const code = String(text).replace(/^\s*\n/, '').replace(/\s+$/, '');
      block.textContent = code ? '\n' + this.safeInScript(code) + '\n' : '\n';
    },
    /** The message for a field whose typed text was not written (broken, kept to fix), else ''. */
    unwrittenProblem() {
      for (const field of editor.element.querySelectorAll('textarea[data-js], textarea[data-code], textarea[data-html]')) {
        const { js, code, html } = field.dataset;
        if (js) { const problem = field.value !== field.defaultValue && this.jsProblem(field.value); if (problem) return ui('editor.jsBroken', { message: problem }); }
        else if (code === 'rules' && field.value !== field.defaultValue && !this.staysOnElement(field.value)) return ui('editor.codeRulesBroken');
        else if (code === 'slide' && field.value !== field.defaultValue && !this.staysInSlide(field.value)) return ui('editor.codeSlideBroken');
        else if (html && field.value !== this.htmlBase[html]) { const problem = this.htmlProblem(html, this.parseHtml(field.value, html, editorCanvas.selected)); if (problem) return problem; }
      }
      return '';
    },
    /** ▶: the slide plays on the canvas with its scripts (a playing copy: never saved). */
    runOnCanvas() {
      const unwritten = this.unwrittenProblem();
      if (unwritten) { showToast(unwritten); return; }   // (playing redraws the tab: the typed text would be lost)
      this.stopOnCanvas();
      const fields = place => { const field = editor.element.querySelector('textarea[data-js="' + place + '"]'); return field ? field.value : (place === 'slide' ? this.slideJs(editorCanvas.scene) : this.deckJs()); };
      editorTools.playSlide();
      const scene = editorCanvas.scene;
      if (!scene) return;
      customCode.paused = customCode.current;   // the presentation behind the editor keeps its own run
      customCode.editorWindow = true;
      customCode.errors.length = 0;
      const top = customCode.current = { scene, cleanups: [] };   // what the scripts' top level starts belongs to this run
      const deck = customCode.compile(fields('deck'), ui('code.wherePresentation'), null);
      const slide = customCode.compile(fields('slide'), ui('code.whereSlide', { name: scene.dataset.name }), scene);
      customCode.current = null;
      this.running = true;
      customCode.enter(scene, { deck, slide });
      if (customCode.current) customCode.current.cleanups.push(...top.cleanups); else top.cleanups.forEach(cleanup => { try { cleanup(); } catch (e) { /* gone */ } });
      editor.renderPanel();
    },
    /** ■, or the slide stops playing: the scripts' timers, listeners and elements end. */
    stopOnCanvas() {
      if (!this.running) return;
      this.running = false;
      customCode.leave();
      customCode.editorWindow = false;
      customCode.current = customCode.paused || null;
      customCode.paused = null;
    },
    /** A click while ▶ plays (Next click in the Animations tab). */
    stepOnCanvas(step) { if (this.running && editorCanvas.scene) customCode.step(editorCanvas.scene, step); },
    /** The Code tab's Run and Stop buttons. True when handled. */
    runAction(action) {
      if (action === 'code-run') { this.runOnCanvas(); return true; }
      if (action === 'code-stop') { editorTools.stopPlaying(); return true; }
      return false;
    },

    /* ======== HTML ======== */

    /** ▸ HTML: the element or the slide as the file holds it, in a field. */
    htmlPartHtml(place, text) {
      this.htmlBase[place] = text;   // what the field started from (a change made elsewhere since: see onHtmlChange)
      return this.fieldHtml('data-html="' + place + '"', text, Math.min(24, Math.max(4, text.split('\n').length + 1))) +
        '<div class="editor-code-foot"><span class="editor-note" data-html-status="' + place + '"></span></div>' +
        '<p class="editor-note">' + escapeHtml(ui(place === 'element' ? 'editor.htmlElementNote' : 'editor.htmlSlideNote')) + '</p>';
    },
    /** The selected element as the file holds it (the canvas's own helpers taken away). */
    elementHtml(element) {
      element.setAttribute('data-code-target', '');
      try {
        const copy = editorCanvas.cleanCopy();
        const node = copy.querySelector('[data-code-target]');
        if (!node) return '';
        node.removeAttribute('data-code-target');
        return node.outerHTML;
      } finally { element.removeAttribute('data-code-target'); }
    },
    /** The element or slide as the file holds it now (null: none). */
    currentHtml(place) {
      editorCanvas.finishTyping();   // what was just typed on the slide counts
      if (place === 'element') return editorCanvas.selected && editorCanvas.scene && editorCanvas.scene.contains(editorCanvas.selected) ? this.elementHtml(editorCanvas.selected) : null;
      return editor.selected ? editor.selected.outerHTML : null;
    },
