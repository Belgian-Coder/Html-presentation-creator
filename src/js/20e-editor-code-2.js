//@ Section 20e: editorCode continued: HTML fields (parse, check, preview), change handlers, rules kept on elements and slides, deck CSS, open and close.
//@ inside: const editorCode = { ... } (from 20e-editor-code-tab; the object ends here)
//@ uses: editor, editorCanvas, escapeHtml, customCode, deck, root, showToast, editorLayers (from 17-editor-core-editor, 18-editor-canvas, 03-helpers, 16b-custom-code, 02-state, 03c-interface, 20-editor-extras)
//@ where: editor-only
    /** The HTML typed in a field: one element (a slide: one section.scene), without scripts. { node, removed } or { error }. */
    parseHtml(text, place, element) {
      const template = document.createElement('template');
      // Parse drawing and formula parts in their parent's namespace, still in the template's inert document.
      const parent = place === 'element' && element?.parentElement;
      const holder = parent && childKind(parent) !== template.namespaceURI
        ? template.content.ownerDocument.createElementNS(parent.namespaceURI, parent.localName) : template;
      holder.innerHTML = String(text).trim();
      const roots = Array.from((holder.content || holder).childNodes).filter(node => node.nodeType === Node.ELEMENT_NODE || (node.nodeType === Node.TEXT_NODE && node.nodeValue.trim()));
      if (roots.length !== 1 || roots[0].nodeType !== Node.ELEMENT_NODE) return { error: ui('editor.htmlOneRoot') };
      const root = roots[0];
      if (place === 'slide' && !root.matches('section.scene')) return { error: ui('editor.htmlNeedsSection') };
      if (place === 'element' && root.matches('section, script, style, iframe, frame, object, embed, meta, base, link, noscript, template')) return { error: ui('editor.htmlNotHere') };
      let removed = 0;
      // scripts, and what reaches past the slide: other pages in a frame, the page's address, base or refresh, outside files
      root.querySelectorAll('script, iframe, frame, object, embed, meta, base, link, noscript, template').forEach(node => {
        if (place === 'slide' && node.parentElement === root && node.matches('script[data-slide-js]') && !this.jsProblem(node.textContent)) { node.type = 'text/plain'; return; }   // the slide's own script (run through hooks) stays
        node.remove();
        removed++;
      });
      // CSS: only the slide's own block, and only rules that stay in the slide (a } too many would reach every slide and the editor)
      for (const style of Array.from(root.querySelectorAll('style'))) {
        if (place !== 'slide' || style.parentElement !== root || !style.matches('[data-element-css], [data-slide-css]')) {
          style.remove();
          removed++;
          continue;
        }
        const kept = foreignCss(style.textContent);
        if (style.hasAttribute('data-element-css')) {
          if (!this.isElementSheet(kept, style.getAttribute('data-element-css'))) return { error: ui('editor.codeRulesBroken') };
        } else {
          const inner = (kept.trim().match(/^@scope\s*\{([\s\S]*)\}$/) || [])[1];
          if (inner === undefined || !this.staysInSlide(inner)) return { error: ui('editor.codeSlideBroken') };
        }
        style.textContent = kept;
      }
      const hidden = value => value.replace(/[\u0000-\u0020\u007f]/g, '').toLowerCase();   // "java&#9;script:" is still javascript: to a browser
      const unsafe = /^(javascript|vbscript):|^data:(text\/html|application\/xhtml|image\/svg\+xml|text\/xml|application\/xml|text\/javascript)/;
      [root, ...root.querySelectorAll('*')].forEach(node => Array.from(node.attributes).forEach(({ name, value }) => {
        const plain = hidden(value);
        if (name === 'src' && node.localName === 'img' && node.namespaceURI === template.namespaceURI && /^data:image\/svg\+xml[;,]/.test(plain)) return;
        const animation = /^(values|to|from|by)$/i.test(name);
        if (/^on/i.test(name) || /^(srcdoc|formaction|action)$/i.test(name) || unsafe.test(plain)
          || (animation && (/(javascript|vbscript):/.test(plain) || plain.split(';').some(part => unsafe.test(part))))) {
          node.removeAttribute(name);
          removed++;
        } else cleanCssAttribute(node, name, value);
      }));
      return { node: root, removed };
    },
    /** While you type HTML: whether it can be used (it is written when you leave the field). */
    checkHtml(field) {
      const status = editor.element.querySelector('[data-html-status="' + field.dataset.html + '"]');
      if (!status) return;
      const result = this.parseHtml(field.value, field.dataset.html, editorCanvas.selected);
      status.textContent = result.error || ui('editor.htmlReady', { count: result.node.querySelectorAll('*').length + 1 }) + (result.removed ? ' · ' + ui('editor.htmlScripts', { count: result.removed }) : '');
      status.classList.toggle('is-warning', !!result.error);
    },
    /** Why the typed HTML of a field cannot be written (`result`: parseHtml's), else '': broken, changed elsewhere since the field was filled, or a slide name that is taken or not a name. */
    htmlProblem(place, result) {
      if (result.error) return result.error;
      const now = this.currentHtml(place), scene = editor.selected;
      if (now !== null && now !== this.htmlBase[place]) return ui('editor.htmlChangedMeanwhile');
      if (place === 'element' || !scene) return '';
      const name = result.node.getAttribute('data-name') || '';
      if (name !== scene.getAttribute('data-name') && editor.modelScenes().some(other => other !== scene && other.getAttribute('data-name') === name)) return ui('editor.nameTaken');
      return /^[a-z0-9][a-z0-9-]*$/.test(name) ? '' : ui('editor.badName');
    },
    /** Leaving an HTML field (or Ctrl+Enter): the new HTML in its place, one undo step. */
    onHtmlChange(field) {
      const place = field.dataset.html;
      const result = this.parseHtml(field.value, place, editorCanvas.selected), problem = this.htmlProblem(place, result);
      if (problem) { showToast(problem); return; }   // kept in the field to fix
      if (result.removed) showToast(ui('editor.htmlScripts', { count: result.removed }));
      if (place === 'element') {
        const element = editorCanvas.selected;
        if (!element || editorLayers.refusesRemoval([element])) return;
        const fresh = document.importNode(result.node, true);
        editor.nextLabel = ui('editor.htmlHistoryElement');
        editorCanvas.change(() => { element.replaceWith(fresh); editorCanvas.selected = fresh; }, { rerender: true });   // the same place: it stays selected
        editor.nextLabel = null;
        return;
      }
      const scene = editor.selected;
      if (!scene) return;
      const name = result.node.getAttribute('data-name');
      const fresh = editor.model.importNode(result.node, true);
      editor.nextLabel = ui('editor.htmlHistorySlide');
      editor.record();
      editor.nextLabel = null;
      editorCanvas.finishTyping();
      scene.replaceWith(fresh);
      editor.selected = fresh;
      editorCanvas.selected = null;   // the old slide's element is gone with it
      editor.renameLinks(scene.getAttribute('data-name'), name);   // agenda buttons follow a new name
      editorCanvas.selectedPath = null;
      editor.changed(fresh);
      editor.renderAll();
    },

    /** While you type: the canvas (and, for the whole presentation, the page) shows it at once; nothing is written yet. */
    preview(field) {
      const place = field.dataset.code, text = field.value;
      const count = editor.element.querySelector('[data-code-count="' + place + '"]');
      if (place === 'element') {
        const element = editorCanvas.selected;
        if (!element || editorLayers.isLocked(element)) return;
        if (this.styleBefore === undefined || this.previewing !== element) { this.styleBefore = element.getAttribute('style'); this.previewing = element; }
        element.style.cssText = this.declarations(text, element);
        if (count) count.textContent = ui('editor.codeDeclarations', { count: text.split(/[;\n]/).filter(part => part.includes(':')).length });   // (as typed: a shorthand counts once)
        editorCanvas.drawSelection();
      } else if (place === 'rules') {
        const element = editorCanvas.selected, scene = editorCanvas.scene;
        if (!element || !scene || editorLayers.isLocked(element)) return;
        if (!this.rulesBefore || this.rulesBefore.element !== element) {   // as it was: put back when the text is not kept
          const id = element.getAttribute('data-css'), block = id && scene.querySelector(':scope > style[data-element-css="' + CSS.escape(id) + '"]');
          this.rulesBefore = { element, id, text: block ? block.textContent : null };
        }
        const fits = this.staysOnElement(text);
        if (fits) { if (!element.dataset.css) element.dataset.css = this.newCssId(); this.rulesBlock(scene, element.dataset.css, text); }
        if (count) count.textContent = fits ? ui('editor.codeRules', { count: this.rulesCount(text) }) : ui('editor.codeRulesBroken');
      } else if (place === 'slide') {
        const scene = editorCanvas.scene;
        if (!scene) return;
        const fits = this.staysInSlide(text);
        if (fits) this.slideBlock(scene, text);   // (not while a } too many would reach the other slides)
        if (count) count.textContent = fits ? ui('editor.codeRules', { count: text.trim() ? this.ruleCount('@scope {' + text + '}') : 0 }) : ui('editor.codeSlideBroken');
      } else {
        this.live().textContent = '\n' + text + '\n';
        if (count) count.textContent = ui('editor.codeRules', { count: text.trim() ? this.ruleCount(text) : 0 });
      }
    },
    /** A field left as it was (no change event comes): what typing showed goes back and is forgotten. */
    onUnchanged(field) {
      const place = field.dataset.code, element = this.previewing;
      if (place === 'element' && element && this.styleBefore !== undefined) {
        if (this.styleBefore === null) element.removeAttribute('style'); else element.setAttribute('style', this.styleBefore);
        this.styleBefore = undefined;
      } else if (place === 'rules' && editorCanvas.scene) this.restoreRules(editorCanvas.scene);
    },
    /** Leaving the field (or Ctrl+Enter, or a snippet): written, one undo step. */
    onChange(input) {
      const place = input.dataset.code || input.dataset.codeSnippet;
      let field = input;
      if (input.matches('select[data-code-snippet]')) {   // a snippet: added to the end of that field
        const snippet = input.value !== '' && CODE_SNIPPETS[place] && CODE_SNIPPETS[place][Number(input.value)];   // ('': the placeholder, not snippet 0)
        field = editor.element.querySelector('textarea[data-code="' + place + '"]');
        if (!snippet || !field) return;
        field.value = (field.value.trim() ? field.value.replace(/\s+$/, '') + '\n' : '') + snippet[1];
        this.preview(field);
      }
      const text = field.value;
      editor.nextLabel = ui(place === 'element' ? 'editor.codeHistoryElement' : place === 'rules' ? 'editor.codeHistoryRules' : place === 'slide' ? 'editor.codeHistorySlide' : 'editor.codeHistoryDeck');
      if (place === 'rules') {
        const element = editorCanvas.selected, scene = editorCanvas.scene;
        editor.nextLabel = null;
        if (!element || !scene) { this.rulesBefore = null; return; }
        this.restoreRules(scene);   // the undo step (or a refusal) starts from before the typing
        if (!this.staysOnElement(text)) { showToast(ui('editor.codeRulesBroken')); return; }   // kept as typed in the field, not written
        if (editorLayers.refuses([element])) { editor.renderPanel(); return; }
        editor.nextLabel = ui('editor.codeHistoryRules');
        editorCanvas.change(() => {
          if (!element.dataset.css) element.dataset.css = this.newCssId();
          this.rulesBlock(scene, element.dataset.css, text);
          if (!String(text).trim()) element.removeAttribute('data-css');
        }, { rerender: true });
        editor.nextLabel = null;
        return;
      }
      if (place === 'element') {
        const element = editorCanvas.selected;
        if (!element) { editor.nextLabel = null; return; }
        if (this.previewing === element && this.styleBefore !== undefined) { if (this.styleBefore === null) element.removeAttribute('style'); else element.setAttribute('style', this.styleBefore); }   // the undo step starts from before the typing
        this.styleBefore = undefined;
        this.previewing = null;
        if (editorLayers.refuses([element])) { editor.nextLabel = null; editor.renderPanel(); return; }
        editorCanvas.change(() => { element.style.cssText = this.declarations(text, element); if (!element.getAttribute('style')) element.removeAttribute('style'); }, { rerender: true });
      } else if (place === 'slide') {
        const scene = editorCanvas.scene;
        if (!scene) { editor.nextLabel = null; return; }
        this.slideBlock(scene, this.slideCss(editor.selected));   // the undo step starts from the slide as it was
        if (!this.staysInSlide(text)) { editor.nextLabel = null; showToast(ui('editor.codeSlideBroken')); return; }   // kept as typed in the field, not written
        editorCanvas.change(() => this.slideBlock(scene, text), { rerender: true });
      } else {
        this.live().textContent = '\n' + this.deckCss() + '\n';
        editor.edit(() => this.saveDeckCss(text));
      }
      editor.nextLabel = null;
    },
    /** Only what the browser understands, keeping the editor's own values (--x, --order, …) and the order of the lines. */
    declarations(text, element) {
      const probe = document.createElement('div');
      probe.style.cssText = String(text).replace(/\n/g, ' ');
      return probe.style.cssText;
    },
    /* ---- Rules of one element ---- */
    /** Copy: the rules of the element (and of elements in it) ride along inside it as <style data-carried-css>
        (on pictures and table parts, each styled element carries its own rules as attributes). */
    carryRules(copy) {
      const scene = editorCanvas.scene;
      if (!scene) return;
      const attributes = /^(img|hr|br|input|table|thead|tbody|tfoot|tr|colgroup|col)$/i.test(copy.localName);
      const seen = new Set(Array.from(copy.querySelectorAll('style[data-carried-css]'), style => style.getAttribute('data-carried-css')));
      [copy].concat(Array.from(copy.querySelectorAll('[data-css]'))).forEach(node => {
        const id = node.getAttribute && node.getAttribute('data-css');
        if (!id || seen.has(id)) return;
        seen.add(id);
        const block = scene.querySelector(':scope > style[data-element-css="' + CSS.escape(id) + '"]');
        if (!block) return;
        if (attributes) { node.setAttribute('data-carried-css', id); node.setAttribute('data-carried-rules', block.textContent); return; }
        const carried = document.createElementNS(childKind(copy), 'style');   // (in a drawing it must be the drawing's own style: an HTML one is written unescaped and read back as markup)
        carried.setAttribute('data-carried-css', id);
        carried.textContent = block.textContent;
        copy.appendChild(carried);
      });
    },
    /** Rules carried as attributes (on the copy or any part of it) made a child of the copy like the others,
        in place of older ones under that name: carryRules the other way round, before the carried rules are read. */
    unpackCarried(node) {
      [node].concat(Array.from(node.querySelectorAll('[data-carried-rules]'))).forEach(holder => {
        if (!holder.hasAttribute('data-carried-rules')) return;
        const id = holder.getAttribute('data-carried-css'), carried = document.createElementNS(childKind(node), 'style');   // (the kind the root's children are read as, as in carryRules)
        carried.setAttribute('data-carried-css', id);
        carried.textContent = editorCode.safeInStyle(holder.getAttribute('data-carried-rules'));
        holder.removeAttribute('data-carried-css');
        holder.removeAttribute('data-carried-rules');
        Array.from(node.querySelectorAll('style[data-carried-css]')).filter(older => older.getAttribute('data-carried-css') === id).forEach(older => older.remove());
        node.appendChild(carried);
      });
    },
    /** Paste: carried rules become this slide's blocks, under a new name (the copy and the original never share by accident). */
    adoptRules(node, scene) {
      this.unpackCarried(node);
      Array.from(node.querySelectorAll('style[data-carried-css]')).forEach(carried => {
        const id = carried.getAttribute('data-carried-css'), fresh = this.newCssId();
        [node].concat(Array.from(node.querySelectorAll('[data-css]'))).forEach(element => { if (element.getAttribute('data-css') === id) element.setAttribute('data-css', fresh); });
        const block = document.createElement('style');
        block.setAttribute('data-element-css', fresh);
        // carried rules may come from another file, their entities decoded by a later parse: in a slide they open no tag, so no copy of them can become markup
        block.textContent = noTags(this.safeInStyle(carried.textContent.split('[data-css="' + id + '"]').join('[data-css="' + fresh + '"]')));
        carried.remove();
        scene.appendChild(block);
      });
    },
    /** The CSS of an element's rules, scoped to that element. */
    rulesSheet(id, text) { return '@scope {[data-css="' + id + '"] {' + text + '\n}}'; },
    /** How many rules an element's text holds: its nested rules (&:hover …, all levels), and its own declarations as one. */
    rulesCount(text) {
      if (!String(text).trim()) return 0;
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(this.rulesSheet('x', text));
        const own = sheet.cssRules[0] && sheet.cssRules[0].cssRules[0];
        if (!own) return 0;
        const nested = rule => Array.from(rule.cssRules || []).reduce((sum, child) => sum + 1 + nested(child), 0);
        return nested(own) + (own.style && own.style.length ? 1 : 0);
      } catch (e) { return 0; }
    },
    /** True when the rules stay inside the element's own rule (no } too many). */
    staysOnElement(text) {
      if (!String(text).trim()) return true;
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(this.rulesSheet('x', text));
        return sheet.cssRules.length === 1 && sheet.cssRules[0].constructor.name === 'CSSScopeRule' && sheet.cssRules[0].cssRules.length === 1;
      } catch (e) { return false; }
    },
    /** True when `text` is the whole rules block of the element `id` and nothing else (a rule in front of it would reach every slide and the editor). */
    isElementSheet(text, id) {
      const rules = String(text).trim().match(/^@scope\s*\{\s*\[data-css="([^"]*)"\]\s*\{([\s\S]*)\}\s*\}$/);
      return !!rules && rules[1] === id && !/[\\\n\r\f]/.test(id) && this.staysOnElement(rules[2]);   // (a \ at its end would take the closing quote)
    },
    /** A name for data-css that no element of the file has yet. */
    newCssId() {
      let id;
      do { id = 'c' + Math.random().toString(36).slice(2, 7); } while (editor.model.querySelector('[data-css="' + id + '"]') || (editorCanvas.scene && editorCanvas.scene.querySelector('[data-css="' + id + '"]')));
      return id;
    },
    /** The element's rules as written (inside its [data-css] rule). */
    elementRules(element) {
      const id = element.dataset.css, scene = editorCanvas.scene;
      const block = id && scene && scene.querySelector(':scope > style[data-element-css="' + CSS.escape(id) + '"]');
      if (!block) return '';
      const inner = block.textContent.match(/\[data-css="[^"]*"\]\s*\{([\s\S]*)\}\s*\}\s*$/);
      return (inner ? inner[1] : '').replace(/^\n+|\s+$/g, '').replace(/^ {4}/gm, '');
    },
    /** The canvas as it was before the rules were typed (their preview taken away). */
    restoreRules(scene) {
      const before = this.rulesBefore;
      this.rulesBefore = null;
      if (!before) return;
      const now = before.element.getAttribute('data-css');
      if (now && now !== before.id) scene.querySelectorAll(':scope > style[data-element-css="' + CSS.escape(now) + '"]').forEach(block => block.remove());
      if (before.id) before.element.setAttribute('data-css', before.id); else before.element.removeAttribute('data-css');
      if (!before.id) return;
      let block = scene.querySelector(':scope > style[data-element-css="' + CSS.escape(before.id) + '"]');
      if (before.text === null) { if (block) block.remove(); return; }
      if (!block) { block = document.createElement('style'); block.setAttribute('data-element-css', before.id); scene.appendChild(block); }
      block.textContent = before.text;
    },
    /** Writes an element's rules into its style block on the slide (removed when empty). */
    rulesBlock(scene, id, text) {
      let block = scene.querySelector(':scope > style[data-element-css="' + CSS.escape(id) + '"]');
      const rules = String(text).trim();
      if (!rules) { if (block) block.remove(); return; }
      if (!block) { block = document.createElement('style'); block.setAttribute('data-element-css', id); scene.appendChild(block); }
      block.textContent = '@scope {\n  [data-css="' + id + '"] {\n' + this.safeInStyle(rules).split('\n').map(line => (line ? '    ' + line : line)).join('\n') + '\n  }\n}';
    },
    /** True when the rules stay inside this slide's @scope (no } too many that would end it early). */
    staysInSlide(text) {
      if (!String(text).trim()) return true;
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('@scope {' + text + '\n}');
        return sheet.cssRules.length === 1 && sheet.cssRules[0].constructor.name === 'CSSScopeRule';
      } catch (e) { return false; }
    },
    /** CSS as it may stand in a <style> of the file: "</style" would end it there (CSS reads "<\/style" the same). */
    safeInStyle(text) { return String(text).replace(/<\/(style)/gi, '<\\/$1'); },
    /** The slide's <style data-slide-css> with these rules (none: no block). */
    slideBlock(scene, text) {
      let block = scene.querySelector(':scope > style[data-slide-css]');
      const rules = String(text).trim();
      if (!rules) { if (block) block.remove(); return; }
      if (!block) { block = document.createElement('style'); block.setAttribute('data-slide-css', ''); scene.appendChild(block); }
      block.textContent = '@scope {\n' + this.safeInStyle(rules).split('\n').map(line => (line ? '  ' + line : line)).join('\n') + '\n}';
    },
    /** The CUSTOM CSS block of the file (made after the other styles in a file from before v59). */
    saveDeckCss(text) {
      let block = editor.model.getElementById('deckCustomCss');
      if (!block) {   // a file from before v59: right before the deck, after the presentation's own CSS (so it wins)
        block = editor.model.createElement('style');
        block.id = 'deckCustomCss';
        editor.model.getElementById('deck').before(block, editor.model.createTextNode('\n\n'));
      }
      const rules = String(text).replace(/^\s*\n/, '').replace(/\s+$/, '');   // (no blank lines piling up at the top)
      block.textContent = rules ? '\n' + this.safeInStyle(rules) + '\n' : '\n';
      this.live().textContent = block.textContent;
    },
    /** The page's own CUSTOM CSS block (the canvas lies in this page). */
    live() {
      let block = document.getElementById('deckCustomCss');
      if (!block) { block = document.createElement('style'); block.id = 'deckCustomCss'; document.getElementById('deck').before(block); }   // after the presentation's own CSS
      return block;
    },
    /** The editor opens: the page shows the file's CSS as the editor has it (a draft too). */
    onOpen() {
      this.liveBefore = this.live().textContent;
      this.live().textContent = '\n' + this.deckCss() + '\n';
    },
    /** The editor closes: the page shows its own (saved) CSS again; Save reloads the page anyway. */
    onClose() {
      this.stopOnCanvas();
      if (this.liveBefore !== null) this.live().textContent = this.liveBefore;
      this.liveBefore = null;
    },
    /** Undo and redo: the page follows the file's CSS. */
    afterRestore() { if (this.liveBefore !== null) this.live().textContent = '\n' + this.deckCss() + '\n'; },
  };

  /** The kind a <style> written directly in `parent` is read as: a drawing's or formula's own, but HTML in the places that hold HTML. */
  function childKind(parent) {
    const name = parent.localName, kind = parent.namespaceURI;
    const holdsHtml = (/svg/.test(kind) && /^(foreignObject|desc|title)$/.test(name)) || (/Math/.test(kind)
      && (/^(mi|mo|mn|ms|mtext)$/.test(name) || (name === 'annotation-xml' && /^(text\/html|application\/xhtml\+xml)$/i.test(parent.getAttribute('encoding') || ''))));
    return holdsHtml ? 'http://www.w3.org/1999/xhtml' : kind;
  }

  /** CSS that opens no tag: a block's HTML is read again, maybe inside a drawing or formula where a style's text is markup. In a text or an address "<" is
      written as its CSS escape; elsewhere a space follows it, so a range such as (400px<width) stays one. */
  function noTags(css) {
    const found = /(\\[^<])|\\?<(?=[a-z!\/?])/gi;   // (an escape already there is one "<", or stays as it is)
    return String(css).replace(/(\/\*[^]*?(?:\*\/|$))|("(?:\\(?:\r\n|[^])|[^"\\\n\r\f])*"?|'(?:\\(?:\r\n|[^])|[^'\\\n\r\f])*'?|(?<![\w-])url\(\s*(?!["'\s])(?:\\[^]|[^\s"'()\\])*\s*\))|(\\[^<]|\\<(?=[a-z!\/?]))|<(?=[a-z!\/?])/gi,   // (a text left open and an escape are read as one piece: a long run of them stays quick)
      (all, comment, text, sign) => (text ? text.replace(found, (one, escape) => escape || '\\3c ') : comment ? comment.replace(/<(?=[a-z!\/?])/gi, '< ') : sign ? (sign === '\\<' ? '\\3c ' : sign) : '< '));
  }

  /** Clean CSS attributes in typed HTML and imports, including the values a drawing animates and rules carried by a copy. */
  function cleanCssAttribute(node, name, value) {
    let kept;
    if (/^(style|filter|mask|clip-path|fill|stroke|cursor|marker(-start|-mid|-end)?)$/.test(name)) kept = foreignCss(value);
    else if (/^(to|from|by|values)$/.test(name) && /^(set|animate|animateTransform|animateMotion)$/.test(node.localName)) {
      kept = (name === 'values' ? value.split(';') : [value]).map(foreignCss).join(';');   // the browser splits values at every ";"
    } else if (name === 'data-carried-rules') {
      kept = foreignCss(value);
      if (!editorCode.isElementSheet(kept, node.getAttribute('data-carried-css'))) { node.removeAttribute(name); return; }
    } else return;
    if (kept !== value) node.setAttribute(name, kept);
  }

  /** CSS from another file without what it asks the internet for: url(…), src(…) and image-set(…) of an address elsewhere become none, @import goes; files written in it (data:) and #ids stay. */
  function foreignCss(text) {
    // The text is read token by token, as a browser reads it: url( in a text or a comment is only words, an escape is part of a name (\" opens no text, \/* no comment, im\61ge-set is image-set), a letter beyond ASCII belongs to the name, and what is left open counts to the end.
    // url(, src( and image-set( take addresses as plain texts too, so one that holds a text other than data: or #id, or a function that could hand it one (var(), env(), attr() and any not listed), goes whole.
    const css = noTags(editorCode.safeInStyle(String(text).replace(/\u0000/g, '\ufffd')));   // (read as it is kept, escapes and all)
    const token = /(\/\*[^]*?(?:\*\/|$))|("(?:[^"\\\n\r\f]+|\\(?:\r\n|[^]))*"?|'(?:[^'\\\n\r\f]+|\\(?:\r\n|[^]))*'?)|([#@][-\w\u0080-\uffff]*(?:\\(?:(?:[0-9a-f]{6}|[0-9a-f]{1,5}(?![0-9a-f]))(?:\r\n|[ \t\n\r\f])?|[^0-9a-f\n\r\f])[-\w\u0080-\uffff]*)*)|([-\w\u0080-\uffff]*(?:\\(?:(?:[0-9a-f]{6}|[0-9a-f]{1,5}(?![0-9a-f]))(?:\r\n|[ \t\n\r\f])?|[^0-9a-f\n\r\f])[-\w\u0080-\uffff]*)*)(\()|(?:[-\w\u0080-\uffff]|\\(?:(?:[0-9a-f]{6}|[0-9a-f]{1,5}(?![0-9a-f]))(?:\r\n|[ \t\n\r\f])?|[^0-9a-f\n\r\f]))[-\w\u0080-\uffff]*(?:\\(?:(?:[0-9a-f]{6}|[0-9a-f]{1,5}(?![0-9a-f]))(?:\r\n|[ \t\n\r\f])?|[^0-9a-f\n\r\f])[-\w\u0080-\uffff]*)*|[^]/gi;
    const unquoted = /[ \t\n\r\f]*(?!["' \t\n\r\f])(?:\\[^]|[^)\\])*\)?/y;
    const plain = name => name.replace(/\\(?:([0-9a-f]{1,6})(?:\r\n|[ \t\n\r\f])?|([^]))/gi, (all, code, sign) => (code ? String.fromCodePoint(Math.min(parseInt(code, 16), 0x10ffff)) : sign)).toLowerCase();
    const harmless = /^(?:url|src|type|(?:-webkit-)?image-set|(?:-webkit-|-moz-)?(?:repeating-)?(?:linear|radial|conic)-gradient|rgba?|hsla?|hwb|(?:ok)?(?:lab|lch)|color|color-mix|light-dark|calc|min|max|clamp)?$/;
    let kept = '', from = 0, start = -1, depth = 0, asks = false, bare = 0, imported = -1, braces = 0, found;   // (bare: the depth of an open src(, which takes a text only)
    const swap = (before, after) => { kept += before + (/(?:^|[\s:;,({}])$/.test(before) ? '' : ' ') + 'none' + (/^(?:$|[\s;,)}!])/.test(after) ? '' : ' '); };   // (the word never joins what stands beside it into another name)
    const drop = to => { kept += css.slice(from, imported); if (kept) kept += '/**/'; from = to; imported = -1; };   // (an @import goes whole; a comment keeps what stands beside it apart, also after an escape)
    while ((found = token.exec(css))) {
      const [sign, comment, string, mark, raw, open] = found;
      if (comment) continue;
      const name = open ? plain(raw) : null;
      let address = null;
      if (name === 'url') { unquoted.lastIndex = token.lastIndex; address = unquoted.exec(css); if (address) token.lastIndex = unquoted.lastIndex; }
      const outside = !!address && !/^[\u0000-\u0020]*(?:data:|#)/i.test(address[0]);
      if (imported >= 0) {   // to the ; that ends it, or the end of its block; never past the } of the rule around it
        if ((open && !address) || sign === '{') braces++;
        else if (sign === ')') { if (braces) braces--; }
        else if (sign === '}') { if (!braces) drop(found.index); else if (!--braces) drop(token.lastIndex); }
        else if (sign === ';' && !braces) drop(token.lastIndex);
      } else if (start >= 0) {
        if (bare && !string && sign !== ')' && !/^[ \t\n\r\f]+$/.test(sign)) asks = true;
        if (address) asks = asks || outside;
        else if (open) { depth++; asks = asks || !harmless.test(name); if (name === 'src' && !bare) bare = depth; }
        else if (string) asks = asks || (!/^["'][\u0000-\u0020]*(?:data:|#)/i.test(string) && !/type\(\s*$/i.test(css.slice(Math.max(0, found.index - 20), found.index)));
        else if (sign === ')' && (--depth < bare ? (bare = 0, !depth) : !depth)) { if (asks) { swap(css.slice(from, start), css.charAt(token.lastIndex)); from = token.lastIndex; } start = -1; }
      } else if (address) {
        if (outside) { swap(css.slice(from, found.index), css.charAt(token.lastIndex)); from = token.lastIndex; }
      } else if (open && (name === 'url' || name === 'src' || /image-set$/.test(name))) { start = found.index; depth = 1; asks = false; bare = name === 'src' ? 1 : 0; }
      else if (mark && plain(mark) === '@import') { imported = found.index; braces = 0; }
    }
    if (imported >= 0) drop(css.length);
    if (start >= 0 && asks) swap(css.slice(from, start), ''); else kept += css.slice(from);
    return noTags(kept);   // (again: what was taken out may leave a "<" beside a name)
  }
