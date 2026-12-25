//@ Section 17: editor methods for a new presentation: the New presentation window (themes, languages, starters) and the starter slides (sample words and the rest: 17-editor-new-2).
//@ inside: const editor = { ... } (from 17-editor-save-pick)
//@ uses: notesStart, giveNewDeckId, packedJsonNow, editor, showToast, editorCanvas, editorTools, editorRoutes, editorTouch, presenterView, hasPresenterView, fitHeroTitles, placeSlide, parseJsonOr, themeLibrary, CONFIG, fileSlug, uiIcon, escapeHtml, scaleThumbnails, colorSettings (from 17-editor-outline-notes, 17-editor-core-editor, 03c-interface, 18-editor-canvas, 19-tools-animations-2, 17-editor-routes, 10b-presenter-more, 03-helpers, 07-cover-title, 13-copy-policy, 13-themes, 01-config, 03b-icons, 17-editor-layouts, 03-helpers-data, 20f-editor-touch-start)
//@ where: editor-only
    /** New presentation, one window (round 286): Blank or one of the starters (the STARTERS block), its theme, language, talk length and where it starts (addNewHowRow).
        Each starter is a small fan of three of its slides (its title and its two most typical ones), in the chosen theme and language. */
    openNewDialog(fromWelcome) {
      const dialog = this.openDialog(ui(fromWelcome ? 'welcome.templateTitle' : 'editor.chooseStarter'), { icon: 'filePlus' });   // (the welcome's tile keeps its words as the heading)
      this.starterTheme = '';
      this.newFromWelcome = !!fromWelcome;   // (the welcome tile promises a new file: Save as a new file is the main card)
      const grid = dialog.querySelector('.editor-template-grid');
      const assets = this.modelAssets(), specs = this.starters();
      grid.innerHTML = '';
      grid.classList.add('is-starters');
      const fans = new Map();   // (language and starter -> the still copies of its fan: made once; another theme only fits the titles again)
      const show = (tile, scenes) => {   // a tile's fan: the front picture now, the two behind it just after the first paint
        const key = this.starterLang + ' ' + tile.dataset.starter, copies = fans.get(key) || [], stages = tile.querySelectorAll('.editor-thumb-stage');
        fans.set(key, copies);
        const fill = at => { copies[at] = copies[at] || editorCanvas.stillCopyOf(scenes[at], assets); stages[at].replaceChildren(copies[at]); fitHeroTitles(stages[at]); };
        fill(0);
        if (stages.length > 1) requestAnimationFrame(() => setTimeout(() => { for (let at = 1; at < stages.length; at++) runSafely('starter fan', () => fill(at)); }));
      };
      const fanOf = (id, scenes) => (id ? this.starterFanPicks((specs[id] || []).map(spec => spec.layout), specs) : [0]).map(at => scenes[at]).filter(Boolean);
      const add = (id, scenes) => {
        const button = document.createElement('button');
        button.dataset.action = 'new-start';
        button.dataset.starter = id;
        button.className = 'starter-tile' + (id ? '' : ' is-blank');
        button.setAttribute('aria-pressed', 'false');   // (round 286: a press chooses it; the cards under the starters start it)
        button.style.setProperty('--n', grid.children.length);   // (the tiles come in one after another)
        const fan = fanOf(id, scenes);
        button.innerHTML = '<div class="starter-fan">' + fan.map((scene, at) => '<div class="editor-thumb still-slide" style="--at:' + at + '"><div class="editor-thumb-stage"></div></div>').join('') + '</div><span class="starter-name"></span><span class="editor-starter-info"></span>';
        this.labelStarterTile(button);
        grid.appendChild(button);
        show(button, fan);
      };
      this.addStarterThemes(grid);
      grid.appendChild(this.starterLanguages(() => redraw()));
      const title = this.templateScenes().find(scene => scene.getAttribute('data-name') === 'template-title');
      const blankScene = () => { const scene = title.cloneNode(true); this.translateSamples(scene, this.starterLang); return scene; };   // (the title layout in the chosen language)
      let blank = title ? blankScene() : null;
      if (title) add('', [blank]);
      grid.insertAdjacentHTML('beforeend', notesStart.tileHtml(grid.children.length));
      grid.classList.add('has-notes-tile');   // (round 256: From my notes, beside Blank)
      const redraw = () => grid.querySelectorAll('.starter-tile:not(.is-notes)').forEach(tile => runSafely('starter ' + tile.dataset.starter, () => {   // another language: every fan again, in it (once per language)
        const id = tile.dataset.starter;
        this.labelStarterTile(tile);
        if (!id) { blank = blankScene(); show(tile, [blank]); return; }
        show(tile, fanOf(id, this.starterScenes(this.model, id)));
      }));
      Object.keys(specs).forEach(id => runSafely('starter ' + id, () => {
        const scenes = this.starterScenes(this.model, id);
        if (!scenes.length) return;
        add(id, scenes);
      }));
      this.addNewHowRow(grid);
      scaleThumbnails(grid);
      const first = grid.querySelector('.starter-tile');
      if (first) this.pickStarter(first);
      if (first && !editorTouch.on) {   // (the keyboard starts on the starter, not on the window's close button; this focus looks calm, not like a keyboard ring)
        first.classList.add('is-first-focus');
        first.addEventListener('blur', () => first.classList.remove('is-first-focus'), { once: true });
        first.focus({ preventScroll: true });
      }
    },
    /** Writes a starter tile's name and the line under it, in the language chosen for the new slides (the rest of the editor stays English). */
    labelStarterTile(button) {
      const id = button.dataset.starter;
      const text = this.starterText(id ? 'editor.starter.' + id : 'editor.starterBlank');
      const info = id ? this.starterText('editor.starterInfo', { count: this.starterScenes(this.model, id).length, minutes: this.starterMinutes(id) }) : this.starterText('editor.starterBlankInfo');
      button.querySelector('.starter-name').textContent = text;
      button.querySelector('.editor-starter-info').textContent = info;
      button.setAttribute('aria-label', ui('editor.starterTileLabel', { name: text, info }));
    },
    /** New presentation: the strip of themes over the starters (a swatch redraws the pictures in that theme; the file's own theme comes back when the window closes). */
    addStarterThemes(grid) {
      let chosenTheme = '', undoTrial = null;   // (the theme tried on the pictures; put back when this window closes)
      const strip = document.createElement('div');
      strip.className = 'starter-themes';
      strip.setAttribute('role', 'radiogroup');   // (one Tab stop; the arrows choose: a roving tabindex)
      strip.setAttribute('aria-label', ui('editor.starterThemes'));
      strip.innerHTML = '<span class="starter-themes-label"></span><div class="starter-theme-list"></div>';
      strip.firstChild.textContent = ui('editor.starterThemes');
      const list = strip.lastChild, names = themeLibrary.usableNames(), current = colorSettings.activeThemeName() || '';   // (the theme in use shows chosen)
      names.forEach(name => {
        const swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'starter-swatch';
        swatch.dataset.theme = name;
        swatch.setAttribute('aria-label', ui('editor.starterThemeLabel', { name: themeLibrary.labelOf(name) }));
        swatch.setAttribute('role', 'radio');
        swatch.setAttribute('aria-checked', String(name === current));
        swatch.tabIndex = (names.includes(current) ? name === current : !list.children.length) ? 0 : -1;
        swatch.innerHTML = themeLibrary.demoHtml(themeLibrary.colorsOf(name)) + '<span class="starter-swatch-name"></span>';   // (a mini slide in the theme's colours and font, its name under it)
        swatch.lastChild.textContent = themeLibrary.labelOf(name);
        list.appendChild(swatch);
      });
      if (names.length > 1) grid.appendChild(strip);
      strip.addEventListener('click', event => {   // a swatch: the pictures redraw in that theme (a second press goes back to the file's own)
        const swatch = event.target.closest('.starter-swatch');
        if (!swatch) return;
        event.stopPropagation();
        if (undoTrial) { undoTrial(); undoTrial = null; }
        chosenTheme = chosenTheme === swatch.dataset.theme ? '' : swatch.dataset.theme;
        if (chosenTheme) undoTrial = colorSettings.tryOut(chosenTheme);
        strip.querySelectorAll('.starter-swatch').forEach(other => { other.setAttribute('aria-checked', String(other.dataset.theme === (chosenTheme || current))); other.tabIndex = other === swatch ? 0 : -1; });
        grid.querySelectorAll('.starter-tile .editor-thumb-stage').forEach(stage => fitHeroTitles(stage));   // (the pictures follow the theme's colours by themselves; its fonts fit the titles again)
        this.starterTheme = chosenTheme;   // (the tile's own handler, section 17, calls newPresentation(starter): it reads this)
      });
      strip.addEventListener('keydown', event => {   // ← → ↑ ↓ Home End: the next theme is chosen (as radio buttons do)
        const swatches = Array.from(strip.querySelectorAll('.starter-swatch')), at = swatches.indexOf(event.target);
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (at < 0 || (!step && event.key !== 'Home' && event.key !== 'End')) return;
        event.preventDefault();
        event.stopPropagation();
        const next = swatches[event.key === 'Home' ? 0 : event.key === 'End' ? swatches.length - 1 : (at + step + swatches.length) % swatches.length];
        next.focus();
        if (next.getAttribute('aria-checked') !== 'true') next.click();
      });
      grid.whenClosed = grid.whenReplaced = () => { if (undoTrial) { undoTrial(); undoTrial = null; } };   // (also when another window takes this one's place: From my notes)
    },
    /** New presentation: the language chips (Nederlands, Français, English); a choice sets starterLang and calls onChange. */
    starterLanguages(onChange) {
      // the language of the new slides: Nederlands, Français or English (first the file's when it is Dutch or French, else this browser's)
      const browserCode = String(navigator.language || '').toLowerCase().split('-')[0], fileCode = String(editorLanguages.originalCode() || '').toLowerCase().split('-')[0];
      const shownCode = String(deckLanguages.code || '').toLowerCase().split('-')[0];   // (round 262: a deck shown with ?lang=nl starts the new talk in Dutch)
      this.starterLangChosen = false;
      this.starterLang = ['nl', 'fr', 'en'].includes(shownCode) ? shownCode : ['nl', 'fr'].includes(fileCode) ? fileCode : ['nl', 'fr', 'en'].includes(browserCode) ? browserCode : 'en';
      const langs = document.createElement('div');
      langs.className = 'starter-themes starter-langs';
      langs.setAttribute('role', 'radiogroup');
      langs.setAttribute('aria-label', ui('editor.newLanguage'));
      langs.innerHTML = '<span class="starter-themes-label"></span>';
      langs.firstChild.textContent = ui('editor.newLanguage');
      [this.starterLang].concat(['nl', 'fr', 'en'].filter(code => code !== this.starterLang)).forEach(code => {   // (the current language first, chosen)
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'starter-lang';
        chip.dataset.lang = code;
        chip.textContent = LANGUAGE_NAMES[code];   // (the name, not a bare code)
        chip.setAttribute('role', 'radio');
        chip.setAttribute('aria-checked', String(code === this.starterLang));
        chip.tabIndex = code === this.starterLang ? 0 : -1;
        langs.appendChild(chip);
      });
      langs.addEventListener('click', event => {   // a chip: the new deck's language (the tile's handler reads starterLang)
        const chip = event.target.closest('.starter-lang');
        if (!chip) return;
        event.stopPropagation();
        this.starterLang = chip.dataset.lang; this.starterLangChosen = true;
        langs.querySelectorAll('.starter-lang').forEach(other => { other.setAttribute('aria-checked', String(other === chip)); other.tabIndex = other === chip ? 0 : -1; });
        onChange();
      });
      langs.addEventListener('keydown', event => {   // ← →: the next language (as radio buttons do)
        const chips = Array.from(langs.querySelectorAll('.starter-lang')), at = chips.indexOf(event.target), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (at < 0 || !step) return;
        event.preventDefault();
        event.stopPropagation();
        const next = chips[(at + step + chips.length) % chips.length];
        next.focus();
        next.click();
      });
      return langs;
    },
    /** An interface text of the starter tiles in the language chosen for the new slides (its English words as a sample word; {name} parts filled in). */
    starterText(key, values) {
      const shown = this.sampleWord(ui(key), this.starterLang);
      return shown === null ? ui(key, values) : shown.replace(/\{(\w+)\}/g, (part, name) => (values && hasOwn(values, name) ? String(values[name]) : part));
    },
    /** The slides of a starter's fan (indexes in `layouts`, its layouts in order): the first, then the two whose layouts the fewest starters use
        (a title, a list, a chapter page, a pause or a QR code never: every starter has those). */
    starterFanPicks(layouts, starters) {
      const plain = ['title', 'title-bullets', 'bullets', 'section', 'break', 'qr'];
      const users = layout => Object.values(starters).filter(slides => slides.some(spec => spec && spec.layout === layout)).length;
      const picks = layouts.map((layout, at) => [at, users(layout)]).filter(([at]) => at && !plain.includes(layouts[at]) && layouts.indexOf(layouts[at]) === at);
      return [0].concat(picks.sort((a, b) => a[1] - b[1] || a[0] - b[0]).slice(0, 2).map(([at]) => at));
    },
    /** The starters of the STARTERS block: { name: [ { layout, title, secs, texts, tip } ] }. */
    starters() {
      const data = packedJsonNow('deckStarters', this.model, {});   // (a packed block: unpacked when the editor opened)
      if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
      return Object.fromEntries(Object.entries(data).filter(([, slides]) => Array.isArray(slides)));   // (a starter that is not a list of slides is left out)
    },
    /** Whether `title` is the chapter name a starter gave one of its slides (in English, Dutch or French): an example, so it follows the heading typed. */
    isStarterTitle(title) {
      const key = String(title || '').trim();
      if (!key) return false;
      if (!this.starterTitles || this.starterTitles.model !== this.model) {
        const names = new Set();
        Object.values(this.starters()).forEach(slides => slides.forEach(spec => { if (spec && spec.title) [spec.title, this.sampleWord(spec.title, 'fr'), this.sampleWord(spec.title, 'nl')].forEach(name => { if (name) names.add(name); }); }));
        this.starterTitles = { model: this.model, names };
      }
      return this.starterTitles.names.has(key);
    },
    /** The planned length of a starter in minutes (its slides' times added up; Blank: 0). */
    starterMinutes(id) { return Math.round((this.starters()[id] || []).reduce((sum, spec) => sum + (Number(spec && spec.secs) || 0), 0) / 60); },
    /** The slides of one starter, made in the document doc from its layouts: texts replaced, notes, chapter title and time set. */
    starterScenes(doc, id) {
      const templates = doc.getElementById('slideTemplates');
      const used = new Set();
      const scenes = [];
      const lang = this.starterLang;   // the language chosen in the New presentation window: its words from the SAMPLE WORDS block
      const given = new Set(), titles = new Set();   // (the starter's own words and its slide titles: never examples, unless a prompt)
      (this.starters()[id] || []).forEach(spec => runSafely('starter ' + id, () => {   // (a slide that cannot be made is reported and left out)
        const source = templates && templates.content.querySelector('section[data-name="template-' + spec.layout + '"]');
        if (!source) { console.error('Starter ' + id + ': no layout named ' + spec.layout); return; }
        const scene = doc.importNode(source, true);
        let name = fileSlug(spec.title) || 'slide';
        for (let n = 2; used.has(name); n++) name = name.replace(/-\d+$/, '') + '-' + n;
        used.add(name);
        scene.setAttribute('data-name', name);   // (the name stays English: it is an id)
        scene.setAttribute('data-title', this.sampleWord(spec.title, lang) || spec.title);
        scene.setAttribute('data-estimate', String(spec.secs));
        if (spec.allAtOnce) scene.querySelectorAll('[data-reveal-step]').forEach(item => item.removeAttribute('data-reveal-step'));   // (an agenda shows all its parts at once: no click per item)
        scene.removeAttribute('data-category');
        scene.removeAttribute('data-keywords');
        scene.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
        scene.querySelectorAll('[data-goto^="template-"]').forEach(link => link.removeAttribute('data-goto'));
        scene.querySelectorAll(':scope > .speaker-notes').forEach(notes => notes.remove());
        writeSpeakerNotes(scene, [this.sampleWord(spec.tip, lang) || spec.tip], { sample: true });   // (a starter tip: Check my slides offers to remove it; narration and the transcript leave it out)
        const walker = doc.createTreeWalker(scene, NodeFilter.SHOW_TEXT);   // templates sit 2 spaces deeper in the file than slides
        while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('\n    ')) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/\n {2}/g, '\n');
        this.replaceStarterTexts(scene, Array.isArray(spec.texts) ? spec.texts : []).forEach(missing => console.error('Starter ' + id + ', slide ' + spec.title + ': text not found in the layout: ' + missing));
        this.translateSamples(scene, lang);
        const prompts = new Set();   // (the starter's prompts, such as "Your name · Date": to type over, so examples too)
        (Array.isArray(spec.texts) ? spec.texts : []).forEach(pair => { if (Array.isArray(pair) && typeof pair[1] === 'string') [pair[1], this.sampleWord(pair[1], lang)].forEach(text => { if (text) (this.isStarterPrompt(text) ? prompts : given).add(text.trim()); }); });
        titles.add(scene.getAttribute('data-title').trim());
        editorTools.markLayoutSamples(scene, prompts);   // (the layout's texts it kept and the starter's prompts: examples until typed over)
        scenes.push(scene);
      }));
      scenes.forEach(scene => {   // (a label, a column or plan name, a title or a part of a heading that is one: the starter's real words)
        scene.querySelectorAll('[data-sample], [data-sample-was]').forEach(element => {
          const text = element.textContent.trim(), heading = element.closest('h1, h2, h3');
          if (given.has(text) || titles.has(text) || (heading && titles.has(heading.textContent.replace(/\s+/g, ' ').trim()))) { element.removeAttribute('data-sample'); element.removeAttribute('data-sample-was'); }
        });
        if (!scene.querySelector('[data-sample]')) scene.removeAttribute('data-samples');
      });
      return scenes;
    },
    /** A starter text that asks to be typed over: "Your …", "… :" or "…", or a name, date or organisation to fill in (in English, Dutch or French). */
    isStarterPrompt(text) {
      const words = String(text).replace(/\s+/g, ' ').trim();
      return /^(your|je|jouw|uw|votre|vos|ton|ta|tes)\s/i.test(words) || /(…|\.\.\.|:)$/.test(words)
        || /(^|[\s(·,])(name|date|organi[sz]ation|naam|datum|organisatie|nom)([\s),·.]|$)/i.test(words);
    },
    /** Replaces texts of a slide by the pairs [text now, new text] (see the STARTERS comment); returns the texts not found. */
    replaceStarterTexts(scene, pairs) {
      const nodes = [];
      const walker = scene.ownerDocument.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('.speaker-notes, style, script')) nodes.push(walker.currentNode);
      const done = new Set();
      const missing = [];
      pairs.forEach(pair => {
        if (!Array.isArray(pair) || typeof pair[0] !== 'string' || typeof pair[1] !== 'string') { missing.push(JSON.stringify(pair)); return; }   // (not a pair of texts)
        const [find, text] = pair;
        const node = nodes.find(candidate => !done.has(candidate) && (candidate.nodeValue.trim() === find || candidate.parentElement.getAttribute('data-to') === find));   // (a count-up by its number: "98.5" is "98.5%")
        if (!node) { missing.push(find); return; }
        done.add(node);
        node.nodeValue = node.nodeValue.replace(find, () => text);
        const counter = node.parentElement;
        if (counter.hasAttribute('data-to')) {   // a number that counts up: its end value follows the text
          const number = text.replace(/,/g, '');
          counter.setAttribute('data-to', number);
          const decimals = (number.split('.')[1] || '').length;
          if (decimals) counter.setAttribute('data-decimals', String(decimals)); else counter.removeAttribute('data-decimals');
          counter.textContent = countUpText(counter, Number(number));   // (with its unit)
        }
      });
      return missing;
    },
