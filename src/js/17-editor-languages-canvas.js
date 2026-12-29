//@ Section 17: editorLanguages continued: the canvas copy, baking one language into a copy, titles, notes and the language menu.
//@ inside: const editorLanguages = { ... } (from 17-editor-languages)
//@ uses: editor, deckLanguages, deck, NARRATION_LANGUAGE, translationMarks, notesHtmlMerged, speakerNotesOf, ensureSpeakerNotes (from 17-editor-core-editor, 17-editor-core, 17-editor-ai-deck, 04b-languages, 03c-interface, 18-editor-canvas, 02-state, 17-editor-translate-run)
//@ where: editor-only
    /** The canvas copy of a slide shows the language chosen: each part keeps its original in data-tr-orig (canvas only). */
    showOnCanvas(scene) {
      const code = this.code();
      if (!code) return;
      this.unitsOf(scene).forEach(({ element, kind }) => {
        if (kind === 'title') return;   // (the slide's title is in the Slide tab, not on the canvas)
        element.setAttribute('data-tr-orig', deckLanguages.readUnit(element));
        const translation = deckLanguages.translationOf(element, code);
        if (translation !== null) deckLanguages.writeUnit(element, translation);
        else if (!this.sameInEveryLanguage(element.matches('img') ? element.getAttribute('alt') : element.textContent)) element.classList.add('is-untranslated');   // (2025, 3.5 %, EN or CC need no translation: no grey mark)
        if (translation !== null && translationMarks.isMachine(element, code)) element.classList.add('is-machine-translated');   // (a faint mark until a person checks it; canvas only)
        // each part says its own language for a screen reader (the translation: its language, the greyed original: the original's); canvas only
        if (!element.hasAttribute('lang')) { element.setAttribute('lang', translation !== null ? code : this.originalCode()); element.setAttribute('data-tr-marked', ''); }
      });
    },
    /** cleanCopy: what was typed in the language shown becomes data-tr-<code>; the words as written come back. */
    restoreFromCanvas(copy) {
      const code = this.code();
      const within = selector => (copy.matches && copy.matches(selector) ? [copy] : []).concat(Array.from(copy.querySelectorAll(selector)));   // (a copied element itself too)
      within('xmp').forEach(element => {
        const last = element.getAttribute('data-editor-xmp');
        element.removeAttribute('data-editor-xmp');
        let words = element.textContent;
        // cleanCopy normalises non-breaking spaces in prose. Restore those of the last literal input.
        if (last !== null && last.replace(/\u00a0/g, ' ') === words.replace(/\u00a0/g, ' ')) words = last;
        if (!this.acceptXmp(words)) {
          const previous = code && element.hasAttribute('data-tr-orig') ? deckLanguages.translationOf(element, code) ?? element.getAttribute('data-tr-orig') : '';
          words = last !== null && !deckLanguages.closesXmp(last) ? last : deckLanguages.xmpText(previous);
          if (deckLanguages.closesXmp(words)) words = '';
        }
        if (element.children.length || element.textContent !== words) element.textContent = words;
      });
      within('.is-untranslated, .is-machine-translated').forEach(element => { element.classList.remove('is-untranslated', 'is-machine-translated'); if (!element.getAttribute('class')) element.removeAttribute('class'); });
      within('[data-tr-orig]').forEach(element => {
        const original = element.getAttribute('data-tr-orig');
        element.removeAttribute('data-tr-orig');
        if (element.hasAttribute('data-tr-marked')) { element.removeAttribute('data-tr-marked'); element.removeAttribute('lang'); }   // (the canvas-only language mark)
        if (!code) return;
        const shown = deckLanguages.readUnit(element), before = deckLanguages.translationOf(element, code);
        const literal = element.localName === 'xmp', plain = element.matches('img, td[data-note]'), previous = before ?? original;
        const asBefore = literal ? shown === previous : plain ? shown.replace(/[^\S\u00a0\u202f]+/g, ' ').trim() === previous.replace(/[^\S\u00a0\u202f]+/g, ' ').trim() : this.sameShown(shown, previous);
        if (!asBefore) {
          const words = literal ? shown : plain || this.textOnly(shown) ? shown.trim() : '';
          if (words) element.setAttribute('data-tr-' + code, words); else element.removeAttribute('data-tr-' + code);
        }
        deckLanguages.writeUnit(element, original);
        if (!asBefore && element.hasAttribute('data-tr-' + code)) unmarkTranslated(element);   // (the original's words come back with their marks)
        if (!asBefore) translationMarks.note(element, code);   // (typed by a person: checked, and made from the original as it is now)
      });
    },
    /** True when the HTML has any words (a text emptied on the canvas has none: its translation goes). */
    textOnly(html) {
      const box = document.createElement('template');
      box.innerHTML = html;
      return box.content.textContent.trim().length > 0 || !!box.content.querySelector('img');
    },
    /** A small picture or a copy (pictures, reading version, PDF) of a model slide: the language shown (no marks). */
    showInCopy(copy) {
      const code = this.code();
      if (code) deckLanguages.showIn(copy, code, true);   // (mark: a translated part says its language, as on the live slide)
    },
    /** A model slide with the language shown written into it (a copy, for the reading version); the slide itself when it is the original. */
    bakedScene(scene) {
      const code = this.code();
      if (!code) return scene;
      const copy = scene.cloneNode(true);
      deckLanguages.showIn(copy, code, true);   // (each translated part keeps its language mark for the reading version)
      return copy;
    },
    /** A copy of the document with one language written into its slides and every other language (and the list) taken out. */
    bake(copy, code) {
      const original = (copy.documentElement.getAttribute('lang') || deckLanguages.originalCode).toLowerCase();
      const shown = !!code && code !== original, title = copy.querySelector('title');
      if (shown && title) {   // the deck's title: its translation, else the translated first heading
        const heading = copy.getElementById('stage').querySelector('section.scene h1, section.scene h2'), translated = heading && deckLanguages.translationOf(heading, code), words = document.createElement('template');
        words.innerHTML = translated ? translated.replace(/<br\s*\/?>/gi, ' ') : '';
        const named = deckLanguages.translationOf(title, code), first = words.content.textContent.replace(/\s+/g, ' ').trim();
        title.textContent = (/^(?:Presentation|Presentatie|Pr[ée]sentation|Präsentation|Presentación)$/i.test((named || '').trim()) && first ? first : named) || first || title.textContent;   // (round 262: the default title "Presentatie" gives way to the first heading, as the editor's own title does)
      }
      if (shown) {   // a text with no translation stays in the original language: it says so (lang), so a screen reader does not read it in the new language
        copy.getElementById('stage').querySelectorAll('section.scene').forEach(scene => this.unitsOf(scene).forEach(({ element, kind }) => {
          const words = kind === 'alt' ? element.getAttribute('alt') : kind === 'note' ? element.getAttribute('data-note') : element.textContent;   // (a description and a chart callout are attributes)
          // round 269: numbers, units and codes such as "35 s", "2021" or "EN" have no language to mark; a description has one however short, and so have two signs of Chinese
          const telling = kind === 'alt' ? /\p{L}/u : /\p{L}{3}|[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}\p{sc=Thai}]/u;
          if (kind === 'title' || element.hasAttribute('lang') || deckLanguages.translationOf(element, code) !== null || !telling.test(words || '')) return;
          element.setAttribute('lang', original);
          element.setAttribute('data-lang-left', '');   // (this copy's own mark: it goes when a later copy translates the words)
        }));
        deckLanguages.showIn(copy.getElementById('stage'), code);
        copy.getElementById('stage').setAttribute('data-written-lang', original);   // (chart rows and typed numbers keep the decimal sign they were written with: documentDecimalMark)
        deckLanguages.showNarration(copy.getElementById('stage'), code, original);   // (this language's narration, else the original's, marked)
      }
      copy.getElementById('stage').querySelectorAll('[data-cues]').forEach(scene => scene.setAttribute('data-cues', productionCues.bake(scene.getAttribute('data-cues'), shown ? code : '')));   // (the cues in this language first, the other languages' parts out)
      if (shown) copy.getElementById('stage').querySelectorAll('section.scene, section.scene *').forEach(element => ['data-feedback', 'data-transcript'].forEach(name => {   // (the quiz feedback and transcript in this language take the plain names)
        const value = element.getAttribute(name + '-' + code);
        if (value) element.setAttribute(name, value);
      }));
      const strip = root => root.querySelectorAll('*').forEach(element => Array.from(element.attributes).forEach(attribute => { if (/^data-tr-|^data-trans-state$|^data-(?:feedback|transcript)-[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/.test(attribute.name) || NARRATION_LANGUAGE.test(attribute.name)) element.removeAttribute(attribute.name); }));
      strip(copy);
      // the layouts of + New slide (<template>) and the masters of the reusable blocks (JSON) carry translations too: written in, then taken out
      copy.querySelectorAll('template').forEach(template => { if (shown) deckLanguages.showIn(template.content, code); strip(template.content); });
      bakeBlockMasters(copy, code, shown);
      const tablesNode = copy.getElementById('deckTables');
      if (tablesNode && tablesNode.textContent.includes('data-tr-')) tablesNode.textContent = tablesNode.textContent.replace(/\s?data-tr-[a-z0-9-]+=\\"(?:[^"\\]|\\[^"])*\\"/gi, '');
      copy.getElementById('deck').removeAttribute('data-languages');
      const words = copy.getElementById('deck').getAttribute('data-glossary');
      if (words) {
        const glossary = glossaryParse(words), base = (code || original).split('-')[0];
        ['terms', 'register'].forEach(part => { glossary[part] = Object.fromEntries(Object.entries(glossary[part] || {}).filter(([key]) => key === base)); });
        const kept = glossaryJson(glossary);
        if (kept) copy.getElementById('deck').setAttribute('data-glossary', kept); else copy.getElementById('deck').removeAttribute('data-glossary');
      }
      copy.documentElement.setAttribute('lang', code || original);
    },

    /* ---- The slide's title and notes (Slide tab), in the language shown ---- */
    titleOf(scene, code = this.code()) {
      const translation = code ? deckLanguages.translationOf(scene, code) : null;
      return translation !== null ? translation : (scene.getAttribute('data-title') || '');
    },
    /** The slide list's caption: the slide's own heading in the language the canvas shows (or `code`: '' the original), else its title there, else its name. */
    headingOf(scene, code = this.code()) {
      const heading = slideHeadingOf(scene, code);
      if (heading !== titleOf(scene)) return heading;
      return this.firstTextOf(scene) || this.titleOf(scene, code) || scene.getAttribute('data-name');   // (a slide without a heading of its own: its first words, not the chapter's name, so two slides of a chapter differ)
    },
    /** The first words of a slide that has no heading (a line of text, not its notes, charts or run-time parts), cut at 60 characters; '' when it has none. */
    firstTextOf(scene) {
      if (Array.from(scene.querySelectorAll('h1, h2')).some(element => !element.closest('.speaker-notes, .chart, table, nav, button, [data-fx-runtime], [hidden]'))) return '';
      const line = Array.from(scene.querySelectorAll('p, li, b, h3, blockquote, .eyebrow, small')).find(element => !element.closest('.speaker-notes, .chart, table, nav, [data-fx-runtime], [hidden]') && element.textContent.trim());
      const words = line ? line.textContent.replace(/\s+/g, ' ').trim() : '';
      return words.length > 60 ? words.slice(0, 58).trim() + '…' : words;
    },
    /** The Slide tab's title field: the original, or the translation in another language. */
    writeTitle(scene, value, how) {
      const code = this.code();
      if (!code) { scene.setAttribute('data-title', value); return; }
      this.store(scene, code, String(value).trim(), how);
    },
    /** The lines of the speaker notes of a slide in the language shown. A canvas slide already shows it. */
    notesTextOf(notes) {
      const code = this.code();
      const translation = code && !notes.hasAttribute('data-tr-orig') ? deckLanguages.translationOf(notes, code) : null;
      return translation !== null ? this.noteLines(translation) : null;
    },
    /** The notes typed in the Slide tab, for a model slide in another language: kept as its translation. True when it was handled. */
    writeNotes(scene, text) {
      const code = this.code();
      if (!code || scene.ownerDocument !== editor.model) return false;
      const notes = speakerNotesOf(scene), translation = notes ? deckLanguages.translationOf(notes, code) : null;
      const html = notesHtmlMerged(translation, text);   // (round 252: the lines typed merged into the translation, so its headings, quotes and lists keep their words)
      if (!notes && !html) return true;
      this.store(ensureSpeakerNotes(scene), code, html);
      return true;
    },

    /* ---- The switcher in the top bar ---- */
    /** The switcher's choices: [value, name] ('' the original; '@translations' and '@add' open the window, '@original' sets the language of the slides). */
    choices() {
      return [['', ui('editor.langOriginal', { name: this.originalName() })], ...this.list().map(entry => [entry.code, entry.name]),
        ['@translations', ui('editor.langTranslations')], ['@add', ui('editor.langAdd')], ['@original', ui('editor.langSetOriginal')]];
    },
    /** The short code in the chip beside a language's name ("en", "pt-BR": EN, PT). */
    chipOf(code) { return (code || this.originalCode()).split('-')[0].toUpperCase().slice(0, 3); },
    /** A choice of the switcher: a language, or one of the two windows. */
    choose(value) {
      if (value === '@translations') this.openWindow();
      else if (value === '@add') this.openWindow(true);
      else if (value === '@original') this.openOriginalWindow();
      else this.use(value);
    },
    /** The switcher's menu under its button: a row a language (its chip, its name, the one shown marked), then the two windows. */
    openMenu(button) {
      const row = ([value, name]) => '<button role="menuitem" data-action="pick-language" data-value="' + escapeHtml(value) + '"' + (value === this.code() ? ' aria-current="true"' : '') + '>' +
        '<i class="lang-chip" aria-hidden="true">' + (value.startsWith('@') ? uiIcon(value === '@add' ? 'plus' : 'globe') : escapeHtml(this.chipOf(value))) + '</i>' + '<span>' + escapeHtml(name) + '</span></button>';
      const choices = this.choices(), windows = choices.slice(-3);
      editorLayers.openList(button, 'editor-lang-menu', choices.slice(0, -3).map(row).join('') + '<hr>' + windows.map(row).join('') + '<p class="editor-lang-menu-note">' + escapeHtml(ui('editor.langMenuUi')) + '</p>');   // (the editor is English by design: said here, where the slides' language is picked)
    },
    /** The switcher button shows the language being edited; the note over the canvas names it too. */
    renderBar() {
      const bar = editor.element && editor.element.querySelector('.editor-lang-button');
      if (!bar) return;
      const list = this.list();
      if (this.code() && !list.some(entry => entry.code === this.code())) this.chosen = '';   // (an undo took the language away)
      if (this.target && !list.some(entry => entry.code === this.target)) this.target = '';
      const name = this.code() ? this.nameOf(this.code()) : ui('editor.langOriginal', { name: this.originalName() });
      bar.querySelector('.lang-chip').textContent = this.chipOf(this.code());
      bar.querySelector('.lang-name').textContent = this.code() ? name : this.originalName();   // (short in the bar: "(original)" is in the tooltip)
      bar.setAttribute('aria-label', (bar.querySelector('.lang-chip').textContent + ' ' + bar.querySelector('.lang-name').textContent).trim() + ', ' + ui('editor.langSwitchLabel'));   // (the words on the button first: label in name)
      bar.title = name + ' · ' + ui('editor.langSwitchTooltip');
      const canvas = editor.element.querySelector('.editor-canvas');
      let note = editor.element.querySelector('.editor-lang-note');
      if (!note) { note = document.createElement('p'); note.className = 'editor-lang-note'; note.setAttribute('role', 'status'); }
      const host = editorForm.on && editorForm.element ? editorForm.element : canvas;   // (the form view covers the canvas: the note goes on top of the form)
      if (note.parentElement !== host) host.prepend(note);
      note.hidden = !this.code();
      note.textContent = this.code() ? ui('editor.langNote', { name: this.nameOf(this.code()) }) : '';
      note.title = note.textContent;   // (one line on the slide's edge; the whole text on hover)
      if (this.isOpen()) this.refresh();
    },
