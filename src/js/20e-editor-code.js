//@ Section 20e: the Code tab helpers (snippets, value hints); editorCode continues in 20e-editor-code-tab.
//@ uses: editor, editorCanvas, escapeHtml, customCode, deck, root, showToast, editorLayers (from 17-editor-core-editor, 18-editor-canvas, 03-helpers, 16b-custom-code, 02-state, 03c-interface, 20-editor-extras)
//@ where: editor-only
  /* ===========================================================================
     20e. EDITOR CODE: the Code tab (the object editorCode)
     Three places for CSS, each the same text the file holds (no copy):
       THIS ELEMENT        its style attribute: what Style, Place freely, Speed and the
                           other fields write. A field changes it here; a line typed
                           here changes the field. A line the browser does not know
                           is left out (the count says how many it took).
       RULES OF THIS       what its style attribute cannot hold: &:hover { … }, & b { … },
       ELEMENT             transitions … Kept in the slide as <style data-element-css="id">
                           @scope { [data-css="id"] { … } }; the element gets data-css="id".
                           A copy of the element shares them; a block whose element is gone
                           is dropped when the slide is written.
       THIS SLIDE          a <style data-slide-css> inside the slide, wrapped in
                           @scope { … }: its rules only reach this slide (:scope is
                           the slide itself; h2 { … } is a heading on this slide).
       WHOLE PRESENTATION  the CUSTOM CSS block (<style id="deckCustomCss">) after the
                           presentation's own CSS: it wins over it.
     The canvas shows what you type at once; leaving the field (or Ctrl+Enter) makes it
     one undo step. Tab indents. Snippets add a ready-made rule to the end.
     AUTOCOMPLETE   in the CSS fields: property names and, after the colon, values (the
                    theme's colours, fonts and easings among them); in the JavaScript fields:
                    after "show." its helpers. It opens as you type (Ctrl+Space: always);
                    ↑ ↓ choose, Enter or Tab takes it, Esc closes it.
     JAVASCRIPT (under this slide and the whole presentation): run through hooks
     (JS section 16b): show.onEnter, show.onStep, show.onLeave, show.every … ▶ runs them on
     the canvas (on a playing copy: what they do there is never saved); errors show
     under the field. Snippets: a clock, a countdown, confetti, …
     HTML (under each, opened with ▸ HTML): the element, or the whole slide, as the file
     holds it. Leaving the field (or Ctrl+Enter) puts the new HTML in its place, one undo
     step; it must be one element (a slide: one <section class="scene">, its name its own
     or a new free one). <script> and on…="" attributes are left out: scripts get their
     own place (the JavaScript part). The slide list, Layers and the fields follow.
     =========================================================================== */

  /** Ready-made CSS: [interface text, CSS] per place. */
  const CODE_SNIPPETS = {
    element: [
      ['editor.snipGlow', 'filter: drop-shadow(0 0 18px color-mix(in srgb, var(--color-accent) 70%, transparent));'],
      ['editor.snipGlass', 'background: color-mix(in srgb, var(--color-surface) 55%, transparent);\nbackdrop-filter: blur(12px);\nborder: 1px solid color-mix(in srgb, var(--color-text) 18%, transparent);\nborder-radius: 18px;\npadding: 24px;'],
      ['editor.snipGradientText', 'background: linear-gradient(90deg, var(--color-accent), var(--color-rose));\n-webkit-background-clip: text;\nbackground-clip: text;\ncolor: transparent;'],
      ['editor.snipRounded', 'border-radius: 24px;\noverflow: hidden;'],
      ['editor.snipShadow', 'box-shadow: 0 24px 60px rgb(0 0 0 / .45);'],
      ['editor.snipOutline', 'outline: 3px solid var(--color-accent);\noutline-offset: 8px;'],
    ],
    rules: [
      ['editor.snipRulesLift', 'transition: translate .25s, box-shadow .25s;\n&:hover {\n  translate: 0 -6px;\n  box-shadow: 0 18px 40px rgb(0 0 0 / .4);\n}'],
      ['editor.snipRulesGrow', 'transition: scale .25s var(--ease-out);\n&:hover {\n  scale: 1.05;\n}'],
      ['editor.snipRulesAccentBold', '& b, & strong {\n  color: var(--color-accent);\n}'],
      ['editor.snipRulesUnderline', '& a {\n  text-decoration: none;\n  background: linear-gradient(currentColor, currentColor) 0 100% / 0 2px no-repeat;\n  transition: background-size .3s;\n}\n& a:hover {\n  background-size: 100% 2px;\n}'],
    ],
    slide: [
      ['editor.snipSlideGradient', ':scope {\n  background: radial-gradient(circle at 20% 20%, color-mix(in srgb, var(--color-teal) 25%, transparent), transparent 60%);\n}'],
      ['editor.snipSlideHeadings', 'h2 {\n  color: var(--color-accent);\n}'],
      ['editor.snipSlideCardsLift', '.card, .stat {\n  transition: translate .25s, box-shadow .25s;\n}\n.card:hover, .stat:hover {\n  translate: 0 -6px;\n  box-shadow: 0 18px 40px rgb(0 0 0 / .4);\n}'],
      ['editor.snipSlideBigText', ':scope {\n  font-size: 115%;\n}'],
    ],
    deck: [
      ['editor.snipDeckHeadings', '.scene h2 {\n  letter-spacing: -.01em;\n}'],
      ['editor.snipDeckRounded', '.card, .stat {\n  border-radius: 22px;\n}'],
      ['editor.snipDeckLinks', '.scene a {\n  color: var(--color-teal);\n  text-underline-offset: 4px;\n}'],
    ],
  };

  /** Ready-made scripts: [interface text, code] per place. */
  const JS_SNIPPETS = {
    slide: [
      ['editor.snipJsClock', "show.onEnter(() => {\n  // the time, in an element with class=\"clock\" (or a corner of the slide)\n  const clock = show.find('.clock') || show.add(Object.assign(document.createElement('div'), { className: 'clock', style: 'position:absolute; right:70px; bottom:50px; font-weight:600; font-size:2.4rem; font-family:var(--font-mono); color:var(--color-accent)' }));\n  const tick = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };\n  tick();\n  show.every(1000, tick);\n});"],
      ['editor.snipJsCountdown', "show.onEnter(() => {\n  // 5 minutes, in an element with class=\"countdown\" (or a corner of the slide)\n  const box = show.find('.countdown') || show.add(Object.assign(document.createElement('div'), { className: 'countdown', style: 'position:absolute; right:70px; bottom:50px; font-weight:700; font-size:3rem; font-family:var(--font-mono); color:var(--color-rose)' }));\n  const end = Date.now() + 5 * 60 * 1000;\n  const tick = () => { const left = Math.max(0, Math.round((end - Date.now()) / 1000)); box.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); };\n  tick();\n  show.every(250, tick);\n});"],
      ['editor.snipJsConfetti', "show.onEnter(slide => {\n  // confetti when the slide comes on\n  const colours = ['var(--color-accent)', 'var(--color-teal)', 'var(--color-rose)', 'var(--color-violet)'];\n  for (let i = 0; i < 70; i++) {\n    const bit = show.add(Object.assign(document.createElement('i'), { style: 'position:absolute; top:-20px; width:12px; height:18px; border-radius:3px; pointer-events:none; left:' + Math.random() * 100 + '%; background-color:' + colours[i % 4] }));\n    bit.animate([{ transform: 'translate(0, 0) rotate(0)' }, { transform: 'translate(' + (Math.random() * 300 - 150) + 'px, 1200px) rotate(' + Math.random() * 720 + 'deg)' }], { duration: 2000 + Math.random() * 1500, delay: Math.random() * 400, easing: 'cubic-bezier(.2, .6, .4, 1)', fill: 'forwards' });\n  }\n});"],
      ['editor.snipJsSteps', "show.onStep((step, slide) => {\n  // something at each click; here: the step in the browser's console\n  show.log(slide.dataset.name, 'click', step);\n});"],
    ],
    deck: [
      ['editor.snipJsLog', "show.onEnter((slide, info) => {\n  // each slide that comes on, in the browser's console\n  show.log('slide', info.name, 'in the', show.window, 'window');\n});"],
      ['editor.snipJsOneWindow', "show.onEnter(() => {\n  // only in one window: the audience window, or the only one there is\n  if (show.window === 'presenter') return;\n  show.log('this runs where the audience looks');\n});"],
    ],
  };

  /** Autocomplete in the code fields: a list under the caret. */
  const SHOW_HELPERS = ['onEnter(', 'onStep(', 'onLeave(', 'every(', 'after(', 'on(', 'add(', 'find(', 'findAll(', 'log(', 'slide', 'window'];
  const THEME_VALUES = ['var(--color-accent)', 'var(--color-teal)', 'var(--color-rose)', 'var(--color-violet)', 'var(--color-text)', 'var(--color-text-muted)', 'var(--color-surface)', 'var(--color-line)'];
  const CSS_VALUES = {
    display: ['block', 'flex', 'grid', 'inline-block', 'none'], position: ['relative', 'absolute', 'fixed', 'sticky'],
    'text-align': ['left', 'center', 'right'], 'font-weight': ['400', '700', '800'], 'font-style': ['italic', 'normal'],
    'font-family': ['var(--font-display)', 'var(--font-body)', 'var(--font-mono)'], 'text-transform': ['uppercase', 'none'],
    'transition-timing-function': ['var(--ease-out)', 'var(--ease-elastic)', 'ease-in-out', 'linear'], 'animation-timing-function': ['var(--ease-out)', 'var(--ease-elastic)', 'ease-in-out', 'linear'],
    cursor: ['pointer', 'default'], overflow: ['hidden', 'visible', 'clip'], 'pointer-events': ['none', 'auto'], 'mix-blend-mode': ['screen', 'multiply', 'overlay'],
  };
  const codeHints = {
    box: null, field: null, items: [], index: 0, from: 0, property: false,
    /** Common properties first in the suggestions ("ma": max-width before mask). */
    COMMON: ['background', 'border', 'border-radius', 'box-shadow', 'color', 'display', 'filter', 'flex', 'font-size', 'font-weight', 'gap', 'grid', 'height', 'justify-content', 'align-items', 'left', 'letter-spacing',
      'line-height', 'margin', 'max-width', 'opacity', 'overflow', 'padding', 'position', 'text-align', 'top', 'transform', 'transition', 'width', 'z-index'],
    /** Sorts a common CSS property before the others (0 before 1). */
    rank(name) { const at = this.COMMON.indexOf(name); return at < 0 ? 1 : 0; },
    /** The CSS properties to suggest: the common ones and the theme's custom properties (made once). */
    properties() {
      if (!this.list) {
        const style = getComputedStyle(document.documentElement), names = new Set(['--x', '--y', '--w', '--h', '--order', '--shape-fill', '--shape-stroke',
          'animation', 'background', 'border', 'border-bottom', 'border-color', 'border-left', 'border-radius', 'border-right', 'border-top', 'border-width', 'column-rule', 'columns', 'flex', 'flex-flow',
          'font', 'gap', 'grid', 'grid-area', 'grid-column', 'grid-row', 'grid-template', 'inset', 'list-style', 'margin', 'mask', 'outline', 'overflow', 'padding', 'place-content', 'place-items', 'place-self', 'text-decoration', 'transition']);   // (the computed style lists only the long names)
        for (let i = 0; i < style.length; i++) if (!style[i].startsWith('--')) names.add(style[i]);
        this.list = Array.from(names).sort();
      }
      return this.list;
    },
    /** What fits at the caret: { from, items, property } or null. */
    suggest(field, forced) {
      const before = field.value.slice(0, field.selectionStart);
      if (field.dataset.js) {
        const match = before.match(/(?:show)\.(\w*)$/);
        return match ? { from: field.selectionStart - match[1].length, items: SHOW_HELPERS.filter(name => name.startsWith(match[1])), property: false } : null;
      }
      const statement = before.slice(Math.max(before.lastIndexOf(';'), before.lastIndexOf('{'), before.lastIndexOf('}'), before.lastIndexOf('\n')) + 1);
      const colon = statement.indexOf(':');
      if (colon < 0 || /[&.#\[]/.test(statement.slice(0, colon))) {   // a property name (not a selector like &:hover)
        const word = (statement.match(/^\s*(-?[a-z-]*)$/) || [])[1];
        if (word === undefined || (!forced && word.length < 2)) return null;
        return { from: field.selectionStart - word.length, items: this.properties().filter(name => name.startsWith(word)).sort((a, b) => this.rank(a) - this.rank(b) || a.length - b.length || a.localeCompare(b)).slice(0, 40), property: true };
      }
      const property = statement.slice(0, colon).trim().toLowerCase();
      const word = (statement.slice(colon + 1).match(/[-\w(]*$/) || [''])[0];
      if (!forced && !word) return null;
      const colourish = /color|background|fill|stroke|border|outline|shadow/.test(property);
      const pool = (CSS_VALUES[property] || []).concat(colourish ? THEME_VALUES : [], ['inherit', 'initial', 'unset']);
      return { from: field.selectionStart - word.length, items: pool.filter(value => value.startsWith(word) || value.includes(word.replace(/^var\(?/, ''))).slice(0, 40), property: false };
    },
    /** Shows the suggestions for the word at the cursor of `field` (or hides them). */
    update(field, forced) {
      const result = this.suggest(field, forced);
      if (!result || !result.items.length || (result.items.length === 1 && field.value.slice(result.from, field.selectionStart) === result.items[0])) { this.close(); return; }
      Object.assign(this, { field, items: result.items, from: result.from, property: result.property, index: 0 });
      if (!this.box) { this.box = document.createElement('div'); this.box.className = 'editor-code-hints'; this.box.setAttribute('role', 'listbox'); editor.element.appendChild(this.box); this.box.addEventListener('mousedown', event => { event.preventDefault(); const item = event.target.closest('[data-index]'); if (item) { this.index = Number(item.dataset.index); this.accept(); } }); }
      this.draw();
      const caret = this.caretPoint(field);
      this.box.style.left = Math.min(caret.x, window.innerWidth - 260) + 'px';
      this.box.style.top = Math.min(caret.y + 4, window.innerHeight - 220) + 'px';
      this.box.hidden = false;
    },
    /** Draws the list of suggestions, the current one in view. */
    draw() {
      this.box.innerHTML = this.items.map((item, i) => '<div role="option" data-index="' + i + '"' + (i === this.index ? ' class="is-current" aria-selected="true"' : '') + '>' + escapeHtml(item) + '</div>').join('');
      const current = this.box.querySelector('.is-current');
      if (current) current.scrollIntoView({ block: 'nearest' });
    },
    /** Hides the suggestions. */
    close() { if (this.box) this.box.hidden = true; this.field = null; },
    /** True while suggestions show. */
    open() { return !!(this.box && !this.box.hidden && this.field); },
    /** Writes the current suggestion in place of the word typed so far. */
    accept() {
      const field = this.field, item = this.items[this.index];
      if (!field || item === undefined || this.from > field.selectionStart || !/^[-\w(]*$/.test(field.value.slice(this.from, field.selectionStart))) { this.close(); return false; }
      field.setRangeText(item + (this.property ? ': ' : ''), this.from, field.selectionStart, 'end');
      this.close();
      field.dispatchEvent(new Event('input', { bubbles: true }));   // the slide shows it at once
      return true;
    },
    /** Keys in a code field: the list's own while it is open; Ctrl+Space opens it. True when handled. */
    onKey(event, field) {
      if (event.key === ' ' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); event.stopPropagation(); this.update(field, true); return true; }
      if (!this.open() || this.field !== field) return false;
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) { this.close(); return false; }   // the caret moves: the word is another one
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); event.stopPropagation(); this.index = (this.index + (event.key === 'ArrowDown' ? 1 : -1) + this.items.length) % this.items.length; this.draw(); return true; }
      if (event.key === 'Enter' || event.key === 'Tab') {
        if (!this.accept()) return false;   // (the list no longer fits the caret: the key keeps its own meaning)
        event.preventDefault();
        event.stopPropagation();
        return true;
      }
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(); return true; }
      return false;
    },
    /** Where the caret is on screen (a copy of the field's text up to it, measured). */
    caretPoint(field) {
      const style = getComputedStyle(field), mirror = document.createElement('div');
      ['font', 'letterSpacing', 'padding', 'border', 'boxSizing', 'width', 'lineHeight', 'tabSize', 'whiteSpace'].forEach(name => { mirror.style[name] = style[name]; });
      Object.assign(mirror.style, { position: 'fixed', visibility: 'hidden', left: '-9999px', top: '0', overflow: 'hidden', whiteSpace: 'pre' });
      mirror.textContent = field.value.slice(0, field.selectionStart);
      const marker = document.createElement('span');
      marker.textContent = '\u200b';
      mirror.appendChild(marker);
      document.body.appendChild(mirror);
      const box = field.getBoundingClientRect(), mark = marker.getBoundingClientRect(), base = mirror.getBoundingClientRect();
      mirror.remove();
      return { x: box.left + (mark.left - base.left) - field.scrollLeft, y: box.top + (mark.bottom - base.top) - field.scrollTop };
    },
  };

