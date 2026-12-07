//@ Section 17: editor methods for a new presentation (starters, New here, as a new file), Play from here, Export as PDF and the cue sheet.
//@ inside: const editor = { ... } (from 17-editor-save)
//@ uses: giveNewDeckId, inEnglish, packedJsonNow, editor, showToast, editorCanvas, editorTools, editorRoutes, editorTouch, presenterView, hasPresenterView, fitHeroTitles, placeSlide, parseJsonOr, themeLibrary, CONFIG, fileSlug, uiIcon, escapeHtml, scaleThumbnails, colorSettings (from 04-texts, 17-editor-core, 03c-interface, 18-editor-canvas, 19-tools-animations-2, 17-editor-routes, 20f-editor-touch, 10b-presenter-more, 03-helpers, 07-cover-title, 13-copy-policy, 13-themes, 01-config, 03b-icons, 17-editor-layouts)
//@ where: editor-only
    /** New presentation, step 1: the choice window, Blank or one of the starters (the STARTERS block); its button calls newPresentation.
        Each starter is a small fan of three of its slides (its title and its two most typical ones), in the chosen theme and language. */
    openNewDialog(fromWelcome) {
      const dialog = this.openDialog(ui('editor.chooseStarter'), { icon: 'filePlus' });
      this.starterTheme = '';
      this.newFromWelcome = !!fromWelcome;   // (the welcome tile promises a new file: step 2 offers that first)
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
      const name = (id, scenes) => {   // a tile's name and its line under it, in the language chosen for the new slides (the rest of the editor stays English)
        const label = this.starterText(id ? 'editor.starter.' + id : 'editor.starterBlank');
        return [label, id ? this.starterText('editor.starterInfo', { count: scenes.length, minutes: this.starterMinutes(id) }) : this.starterText('editor.starterBlankInfo')];
      };
      const label = button => {   // writes a tile's name in the chosen language
        const [text, info] = name(button.dataset.starter, button.dataset.starter ? this.starterScenes(this.model, button.dataset.starter) : [1]);
        button.querySelector('.starter-name').textContent = text;
        button.querySelector('.editor-starter-info').textContent = info;
        button.setAttribute('aria-label', ui('editor.starterTileLabel', { name: text, info }));
      };
      const add = (id, scenes) => {
        const button = document.createElement('button');
        button.dataset.action = 'new-start';
        button.dataset.starter = id;
        button.className = 'starter-tile' + (id ? '' : ' is-blank');
        button.style.setProperty('--n', grid.children.length);   // (the tiles come in one after another)
        const fan = fanOf(id, scenes);
        button.innerHTML = '<div class="starter-fan">' + fan.map((scene, at) => '<div class="editor-thumb still-slide" style="--at:' + at + '"><div class="editor-thumb-stage"></div></div>').join('') + '</div><span class="starter-name"></span><span class="editor-starter-info"></span>';
        label(button);
        grid.appendChild(button);
        show(button, fan);
      };
      this.addStarterThemes(grid);
      grid.appendChild(this.starterLanguages(() => redraw()));
      const title = this.templateScenes().find(scene => scene.getAttribute('data-name') === 'template-title');
      const blankScene = () => { const scene = title.cloneNode(true); this.translateSamples(scene, this.starterLang); return scene; };   // (the title layout in the chosen language)
      let blank = title ? blankScene() : null;
      if (title) add('', [blank]);
      const redraw = () => grid.querySelectorAll('.starter-tile').forEach(tile => runSafely('starter ' + tile.dataset.starter, () => {   // another language: every fan again, in it (once per language)
        const id = tile.dataset.starter;
        label(tile);
        if (!id) { blank = blankScene(); show(tile, [blank]); return; }
        show(tile, fanOf(id, this.starterScenes(this.model, id)));
      }));
      Object.keys(specs).forEach(id => runSafely('starter ' + id, () => {
        const scenes = this.starterScenes(this.model, id);
        if (!scenes.length) return;
        add(id, scenes);
      }));
      scaleThumbnails(grid);
      const first = grid.querySelector('.starter-tile');
      if (first && !editorTouch.on) {   // (the keyboard starts on the starter, not on the window's close button; this focus looks calm, not like a keyboard ring)
        first.classList.add('is-first-focus');
        first.addEventListener('blur', () => first.classList.remove('is-first-focus'), { once: true });
        first.focus({ preventScroll: true });
      }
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
        swatch.setAttribute('aria-label', ui('editor.starterThemeLabel', { name: inEnglish(() => themeLibrary.labelOf(name)) }));
        swatch.setAttribute('role', 'radio');
        swatch.setAttribute('aria-checked', String(name === current));
        swatch.tabIndex = (names.includes(current) ? name === current : !list.children.length) ? 0 : -1;
        swatch.innerHTML = themeLibrary.demoHtml(themeLibrary.colorsOf(name)) + '<span class="starter-swatch-name"></span>';   // (a mini slide in the theme's colours and font, its name under it)
        swatch.lastChild.textContent = inEnglish(() => themeLibrary.labelOf(name));   // (the editor is English, as Settings shows the names in it)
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
      grid.whenClosed = () => { if (undoTrial) { undoTrial(); undoTrial = null; } };
    },
    /** New presentation: the language chips (Nederlands, Français, English); a choice sets starterLang and calls onChange. */
    starterLanguages(onChange) {
      // the language of the new slides: Nederlands, Français or English (first the file's when it is Dutch or French, else this browser's)
      const browserCode = String(navigator.language || '').toLowerCase().split('-')[0], fileCode = String(editorLanguages.originalCode() || '').toLowerCase().split('-')[0];
      this.starterLang = ['nl', 'fr'].includes(fileCode) ? fileCode : ['nl', 'fr', 'en'].includes(browserCode) ? browserCode : 'en';
      const langs = document.createElement('div');
      langs.className = 'starter-themes starter-langs';
      langs.setAttribute('role', 'radiogroup');
      langs.setAttribute('aria-label', ui('editor.newLanguage'));
      langs.innerHTML = '<span class="starter-themes-label"></span>';
      langs.firstChild.textContent = ui('editor.newLanguage');
      ['nl', 'fr', 'en'].forEach(code => {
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
        this.starterLang = chip.dataset.lang;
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
        const notes = doc.createElement('aside');
        notes.className = 'speaker-notes';
        const tip = doc.createElement('p');
        tip.textContent = this.sampleWord(spec.tip, lang) || spec.tip;
        tip.setAttribute('data-sample', '');   // (a starter tip: Check my slides offers to remove it; narration and the transcript leave it out)
        notes.appendChild(tip);
        scene.appendChild(doc.createTextNode('  '));
        scene.appendChild(notes);
        scene.appendChild(doc.createTextNode('\n    '));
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
        scene.querySelectorAll('[data-sample]').forEach(element => {
          const text = element.textContent.trim(), heading = element.closest('h1, h2, h3');
          if (given.has(text) || titles.has(text) || (heading && titles.has(heading.textContent.replace(/\s+/g, ' ').trim()))) element.removeAttribute('data-sample');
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
    /** The SAMPLE WORDS block: { languages: ['fr', 'nl'], words: { 'English text': ['texte', 'tekst'] } }, read once per block. */
    sampleWords() {
      const block = this.model.getElementById('deckSampleWords');
      if (!this.sampleWordsRead || this.sampleWordsRead.block !== block) {
        const data = packedJsonNow('deckSampleWords', this.model, {}) || {};
        this.sampleWordsRead = { block, languages: Array.isArray(data.languages) ? data.languages : [], words: data.words && typeof data.words === 'object' ? data.words : {} };
      }
      return this.sampleWordsRead;
    },
    /** The English sample text `text` in the slide language `code` (`before`: the text just before it in the same line, for a word that depends on it); null when there is none. */
    sampleWord(text, code, before) {
      const { languages, words } = this.sampleWords(), at = languages.indexOf(String(code || '').split('-')[0]);
      if (at < 0) return null;
      const key = String(text).replace(/\s+/g, ' ').trim();
      const row = (before && words[before + '|' + key]) || words[key];
      return Array.isArray(row) && typeof row[at] === 'string' ? row[at] : null;
    },
    /** The names of the + Slide layouts, lower case, in English and in the slide language `code` (what a new slide is called before its heading is typed). */
    layoutNames(code) {
      const names = this.templateScenes().map(template => (template.getAttribute('data-title') || '').replace(/^Template: /, '').trim()).map(name => name.charAt(0).toUpperCase() + name.slice(1));   // (as a new slide is named: 17-editor-slides)
      return names.concat(names.map(name => this.sampleWord(name, code)).filter(Boolean)).map(name => name.toLowerCase());
    },
    /** Every text of `root` (a slide made from a layout or a starter) that is an English sample text is written in the slide language `code` (its spaces kept). */
    translateSamples(root, code) {
      if (!root || this.sampleWords().languages.indexOf(String(code || '').split('-')[0]) < 0) return;
      const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
      while (walker.nextNode()) if (walker.currentNode.nodeValue.trim() && !walker.currentNode.parentElement.closest('style, script, svg, code, pre, .speaker-notes')) nodes.push(walker.currentNode);
      const lineOf = node => node.parentElement.closest('h1, h2, h3, h4, p, li, figcaption, blockquote, td, th, div');
      let previous = null;
      nodes.forEach(node => {
        const english = node.nodeValue.replace(/\s+/g, ' ').trim();
        const word = this.sampleWord(english, code, previous && previous.line === lineOf(node) ? previous.english : '');
        if (word !== null) node.nodeValue = (/^[?!.,:;]/.test(word) ? '' : node.nodeValue.match(/^\s*/)[0]) + word + node.nodeValue.match(/\s*$/)[0];   // ("?" right after the word before it)
        previous = { english, line: lineOf(node) };
      });
      root.querySelectorAll('table.data-table :is(td, th)').forEach(cell => { if (cell.children.length === 0) cell.textContent = sampleNumberIn(cell.textContent, code); });   // ("12.4" and "+14%" in a layout's table: "12,4" and "+14 %" in French)
      root.querySelectorAll('.count-up[data-unit]').forEach(number => { const sign = /[$\u20ac\u00a3\u00a5]/.exec(number.textContent); if (sign) number.setAttribute('data-unit', sign[0]); });   // (a price "$9" written "9 €": its unit follows)
      root.querySelectorAll('[data-qr]').forEach(qr => { const word = this.sampleWord(qr.getAttribute('data-qr'), code); if (word !== null) qr.setAttribute('data-qr', word); });   // (a QR code's example address too: "Votre lien", as the link written beside it)
    },
    /** The title of a new presentation in the language chosen for its slides. */
    newDeckTitle() { return this.sampleWord('New presentation', this.starterLang) || ui('editor.newTitle'); },
    /** The slides of a starter made in the document doc, their planned times scaled to `minutes` (when given); Blank (or a starter that gives none) is one title slide. */
    startSlides(doc, starterId, minutes) {
      let slides = starterId ? this.starterScenes(doc, starterId) : [];
      if (!slides.length) {
        const title = doc.getElementById('slideTemplates') && doc.getElementById('slideTemplates').content.querySelector('section[data-name="template-title"]');
        const first = title ? doc.importNode(title, true) : doc.createElement('section');
        first.setAttribute('data-name', 'title');
        first.setAttribute('data-title', this.newDeckTitle());
        first.classList.add('scene');
        this.translateSamples(first, this.starterLang);
        editorTools.markLayoutSamples(first);
        slides = [first];
      }
      if (slides[0]) slides[0].setAttribute('data-opening', 'cinematic');   // a new deck opens with the cinematic title opening (section 8)
      if (starterId && minutes > 0) Object.entries(this.fittedTimes(slides, minutes)).forEach(([name, seconds]) => slides.find(slide => slide.getAttribute('data-name') === name).setAttribute('data-estimate', String(seconds)));
      return slides;
    },
    /** New presentation, step 2: the chosen starter, the talk length and two choices as cards, in a new file or in this file (the slides are replaced, one undo step). themeName: the theme chosen in step 1 ('' keeps the file's own). */
    newPresentation(starterId, themeName) {
      if (themeName === undefined) themeName = this.starterTheme || '';
      const dialog = this.openDialog(ui('editor.newHowTitle'), { icon: 'filePlus' });
      const grid = dialog.querySelector('.editor-template-grid');
      const count = this.modelScenes().length, slides = this.startSlides(this.model, starterId);
      const card = (kind, icon, title, note) => '<button type="button" class="new-how-card new-' + kind + '" aria-describedby="new' + kind + 'Note">' + uiIcon(icon) + '<b>' + escapeHtml(ui(title)) + '</b><small id="new' + kind + 'Note">' + escapeHtml(note) + '</small></button>';
      const cards = [card('file', 'filePlus', 'editor.newAsFile', ui('editor.newAsFileInfo')), card('here', 'rotateCcw', 'editor.newHere', ui('editor.newHowIntro' + (starterId ? '' : 'Blank') + (count === 1 ? 'One' : ''), { count }))];
      if (!this.newFromWelcome) cards.reverse();   // (the first card is the main one: a new file from the welcome tile, else this file)
      grid.innerHTML = '<div class="new-how"><div class="new-how-pick"><div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><div class="new-how-name"><b></b><small></small></div>' +
        this.field('editor.newTalkMinutes', '<input type="number" min="1" max="600" step="1" class="new-minutes" value="' + (this.starterMinutes(starterId) || '') + '">', ui('editor.newTalkMinutesNote')) + '</div>' +
        '<div class="new-how-cards">' + cards.join('') + '</div></div>';
      grid.querySelector('.new-how-card').classList.add('is-primary');
      if (!starterId) grid.querySelector('.new-minutes').closest('.editor-field').remove();   // (one blank slide: no times to spread over a talk length)
      grid.querySelector('.new-how-name b').textContent = this.starterText(starterId ? 'editor.starter.' + starterId : 'editor.starterBlank');   // (in the language chosen for the slides, as on its tile)
      grid.querySelector('.new-how-name small').textContent = starterId ? this.starterText('editor.starterInfo', { count: slides.length, minutes: this.starterMinutes(starterId) }) : this.starterText('editor.starterBlankInfo');
      const undoTrial = themeName && themeLibrary.colorsOf(themeName) ? colorSettings.tryOut(themeName) : null;   // (the picture in the theme chosen in step 1; the file's own comes back when the window closes)
      grid.whenClosed = () => { if (undoTrial) undoTrial(); };
      if (slides[0]) grid.querySelector('.new-how-pick .editor-thumb-stage').replaceChildren(editorCanvas.stillCopyOf(slides[0], this.modelAssets()));
      scaleThumbnails(grid.querySelector('.new-how-pick'));
      const minutes = () => {   // (the talk length asked: the slides' times are scaled to it; the starter's own length left as it was is no choice, so the talk's length stays the plan's and follows its slides)
        const asked = Math.max(0, Math.round(parseFloat((grid.querySelector('.new-minutes') || {}).value) || 0));
        return asked === this.starterMinutes(starterId) ? 0 : asked;
      };
      grid.querySelector('.new-here').addEventListener('click', () => this.newHere(starterId, themeName, minutes()));
      grid.querySelector('.new-file').addEventListener('click', () => { const chosen = minutes(); this.closeDialog(); this.newPresentationFile(starterId, themeName, chosen); });
      grid.querySelector('.new-how-card').focus({ preventScroll: true });
    },
    /** Start fresh in this file: every slide is replaced by the starter's (and the theme chosen is used); one undo step. */
    newHere(starterId, themeName, minutes) {
      this.closeDialog();
      editorCanvas.finishTyping();
      const slides = this.startSlides(this.model, starterId, minutes);
      const stageModel = this.model.getElementById('stage');
      const end = Array.from(stageModel.childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
      this.nextLabel = ui('editor.historyNewHere');
      this.nextThemeChange = !!(themeName && themeLibrary.colorsOf(themeName));   // (Undo takes the theme back with the slides)
      try {
        this.edit(() => {
          this.modelScenes().forEach(scene => this.detachSlide(scene));
          slides.forEach(slide => { placeSlide(stageModel, slide, end); });
          ['data-routes', 'data-optional-chapters', 'data-cues', 'data-speaker-roles'].forEach(name => this.model.getElementById('deck').removeAttribute(name));   // (they belong to the old slides)
          giveNewDeckId(this.model, true);   // (a new talk: its own id, so the old deck's settings in this browser do not follow it; Undo brings the old id back)
          this.setTalkAttribute(minutes);   // (the talk length asked, or none)
          this.useStarterLang(this.model);
          this.model.getElementById('deck').setAttribute('data-smart-transitions', '');   // (a new deck picks its transitions: section 8)
          this.model.title = this.newDeckTitle();   // (the old title belongs to the old slides; the first heading typed names it: followHeading)
          this.model.querySelector('title').getAttributeNames().forEach(name => this.model.querySelector('title').removeAttribute(name));   // (and so do its translations)
          if (themeName && themeLibrary.colorsOf(themeName)) colorSettings.useTheme(themeName);
        }, { render: false });
      } finally { this.nextLabel = null; this.nextThemeChange = false; }
      this.select(this.modelScenes()[0]);
      const step = this.history[this.history.length - 1];   // (its Undo takes back this step only: never a later one)
      showToast(ui('editor.newHereDone'), null, { label: ui('editor.undo'), run: () => { if (this.history[this.history.length - 1] === step) this.undo(); } });
      this.toastUntilChange = deck.querySelector('.toast.has-action');   // (the next change closes it: pushStep)
    },
    /** The new deck `doc` is written in the language chosen in the New presentation window (<html lang>); that language is no translation of it. */
    useStarterLang(doc) {
      const code = this.starterLang;
      if (!code || !deckLanguages.PATTERN.test(code)) return;
      doc.documentElement.setAttribute('lang', code);
      const deckElement = doc.getElementById('deck'), list = deckLanguages.parse(deckElement).filter(entry => entry.code !== code);
      if (list.length) deckElement.setAttribute('data-languages', JSON.stringify(list)); else deckElement.removeAttribute('data-languages');
    },
    /** New presentation as a new file: the theme, templates and texts of this file with one title slide, or with the slides of a starter (a copy like any other: serialize with the `new` destination). */
    async newPresentationFile(starterId, themeName, minutes) {
      showToast(ui('editor.newInfo'));   // the save window opens straight from the click; this file stays as it is
      const reshape = copy => {
        const copyStage = copy.getElementById('stage');
        copyStage.querySelectorAll(':scope > section.scene').forEach(scene => scene.remove());
        copyStage.querySelectorAll(':scope > *').forEach(node => { if (!node.matches('.logo, .spotlight')) node.remove(); });
        Array.from(copyStage.childNodes).forEach(node => {
          if ((node.nodeType === Node.COMMENT_NODE && /SLIDE/.test(node.data)) || (node.nodeType === Node.TEXT_NODE && !node.textContent.trim())) node.remove();
        });
        const slides = this.startSlides(copy, starterId, minutes);
        const end = Array.from(copyStage.childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
        slides.forEach(slide => { placeSlide(copyStage, slide, end); copyStage.insertBefore(copy.createTextNode('\n\n  '), end); });
        copy.title = this.newDeckTitle();
        this.useStarterLang(copy);
        this.setTalkAttribute(minutes, copy);
        copy.getElementById('deck').setAttribute('data-smart-transitions', '');   // (a new deck picks its transitions: section 8)
      };
      await this.writeNewFile('new-presentation.html', this.serialize({ newDeck: true, reshape, theme: themeName || '' }));   // this presentation and its edits stay as they are
    },
    /** Opens a preview copy of the work as it is now in a new tab at `hash`; its address is freed after a minute. Returns the tab (null when blocked). */
    openPreviewTab(hash) {
      const url = URL.createObjectURL(new Blob([this.serialize({ previewCopy: true })], { type: 'text/html' }));
      const opened = window.open(url + hash, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), CONFIG.editor.previewUrlMs);
      return opened;
    },
    /** Play from here: the edited presentation in a new tab, on the chosen slide. */
    playFromHere() {
      editorCanvas.finishTyping();
      const opened = this.openPreviewTab('#' + (this.selected ? this.selected.getAttribute('data-name') : ''));
      this.lastPreview = opened;   // (the preview may ask this tab for the presenter view: handlePeerMessage)
      // texts emptied by Check my slides show as nothing: said once, for the slide it starts on
      const empty = this.selected ? editorTools.emptyTextsOf(this.selected).length : 0;
      if (!opened) showToast(editorUi('toast.popupBlockedTab'));
      else if (empty) showToast(ui(empty === 1 ? 'editor.playEmptyText' : 'editor.playEmptyTexts', { count: empty }));
      else showToast(ui('editor.playOpened'));   // (nothing changes here: say where it went and how to come back)
    },

    /** File › Export as PDF: the work as it is now (also unsaved) in a new tab that opens the browser's print window
        by itself (#print-pdf, section 23): there, choose "Save as PDF" as the printer. One slide per page. */
    exportPdf(handout) {   // handout: two slides a page with their speaker notes (File › Print a handout); 'lines': with writing lines instead of notes
      editorCanvas.finishTyping();
      const opened = this.openPreviewTab((handout === 'lines' ? '#print-lines' : handout ? '#print-handout' : '#print-pdf') + '?white=' + (printOnWhite.isOn(handout ? 'handout' : 'slides') ? 1 : 0));   // (the copy prints on white as Settings says here)
      if (!opened) showToast(editorUi('toast.popupBlockedTab'));
      else showToast(ui('editor.exportPdfNote'));
    },

    /** File › Print a cue sheet…: the talk version, an optional start time and the picture column; then the cue sheet of
        the work as it is now (also unsaved) opens in a new tab that prints it (#print-cues, section 23). It follows the version chosen. */
    printCueSheet() {
      editorCanvas.finishTyping();
      if (!hasPresenterView()) { showToast(ui('cuesheet.noPresenterView')); return; }
      const dialog = this.openDialog(ui('cuesheet.title'), { icon: 'clipboardList' });
      const grid = dialog.querySelector('.editor-template-grid');
      const saved = presenterView.cueOptions();
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' +
        '<label class="editor-field"><span class="cue-version-label"></span><select class="cue-version"></select></label>' +
        '<div class="editor-field" role="group" aria-labelledby="cueStartEditorLabel"><span class="cue-start-label" id="cueStartEditorLabel"></span><input type="time" class="cue-start"></div>' +   // (a group, not a label: Chrome names a labelled time field's parts "Hours Hours")
        '<label class="editor-check"><input type="checkbox" class="cue-thumbs"><span></span></label>' +
        '<div class="editor-buttons"><button type="button" class="is-primary cue-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), version = box.querySelector('.cue-version'), start = box.querySelector('.cue-start'), thumbs = box.querySelector('.cue-thumbs');
      box.querySelector('.editor-note').textContent = ui('cuesheet.intro');
      box.querySelector('.cue-version-label').textContent = ui('cuesheet.version');
      box.querySelector('.cue-start-label').textContent = ui('cuesheet.startLabel');
      thumbs.nextElementSibling.textContent = ui('cuesheet.withPictures');
      version.replaceChildren(new Option(ui('route.fullTalk'), ''), ...editorRoutes.routes().map(route => new Option(route.name, route.id)));
      if (editorRoutes.selected && Array.from(version.options).some(option => option.value === editorRoutes.selected)) version.value = editorRoutes.selected;
      start.value = saved.start;
      thumbs.checked = saved.thumbs;
      const go = box.querySelector('.cue-go');
      go.textContent = ui('cuesheet.print');
      go.addEventListener('click', () => {
        const options = { start: start.value, thumbs: thumbs.checked };
        presenterView.saveCueOptions(options);
        const address = '#print-cues?route=' + encodeURIComponent(version.value) + '&start=' + encodeURIComponent(options.start) + '&thumbs=' + (options.thumbs ? '1' : '0');
        const opened = this.openPreviewTab(address);
        this.closeDialog();
        showToast(editorUi(opened ? 'editor.exportPdfNote' : 'toast.popupBlockedTab'));
      });
      version.focus();
    },

