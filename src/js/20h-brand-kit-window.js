//@ Section 20h: brandKit, the Theme from a brand window (a logo or a PowerPoint theme: three themes to choose from, used as one undo step) and Make it mine (your logo: its theme, the logo in the corner, your name and today's date on the title slide, one undo step, a calm reveal).
//@ uses: CONFIG, askToConfirm, pictureOptimiser, editor, editorCanvas, editorLanguages, themeLibrary, colorSettings, cleanThemeName, inkOnFills, brandColours, brandLookOf, brandNameOf, brandOfColours, brandThemes, officeThemeOf, brandOfOffice, brandFontStack, zipEntriesOf, officeThemePath, zipEntryText, addAsset, writeAssetsOf, scaleThumbnails, fitHeroTitles, storage, motion, glide, showToast, escapeHtml, uiIcon, runSafely, countText, ui (from 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 17-editor-languages, 13-themes, 20h-brand-kit, 15-images, 17-editor-layouts, 07-cover-title, 03-helpers, 05-sync, 03c-interface, 03b-icons, 04-texts)
//@ where: editor-only
  /** The three themes a brand gives, in the order shown: [kind, interface text of its name]. */
  const BRAND_KINDS = [['light', 'brand.kindLight'], ['dark', 'brand.kindDark'], ['bold', 'brand.kindBold']];
  /** Your name for title slides (Make it mine): kept in this browser for every presentation, never in a file. */
  const YOUR_NAME_KEY = 'presentation-editor.yourName';

  const brandKit = {
    box: null,      // the window's content while it is open
    found: null,    // what the dropped file gave: { name, themes: { light, dark, bold }, picked, logo: { dataUrl, fileName } | null, notes: [] }
    mine: false,    // Make it mine (a logo, your name) rather than a theme only
    readSeq: 0,     // counts the choices (a window, a file, a colour): a slow file that is not the latest is ignored

    /** Opens the window; `mine`: Make it mine; `file`: a file already dropped (on the start screen). */
    open(mine, file) {
      editorCanvas.finishTyping();
      this.mine = !!mine;
      this.found = null;
      this.readSeq++;
      const dialog = editor.openDialog(ui(mine ? 'brand.mineTitle' : 'brand.title'), { icon: mine ? 'star' : 'palette' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="brand-kit"><p class="editor-note is-tip"></p><button type="button" class="brand-drop">' + uiIcon('upload') + '<b></b><small></small></button>' +
        (mine ? '' : '<label class="brand-colour"><span></span><input type="color" class="brand-colour-input" value="#3b6fd8"></label>') +
        (mine ? '<label class="editor-field brand-name-field"><span></span><input class="brand-name" autocomplete="name" maxlength="80"></label>' : '') +
        '<p class="editor-note brand-status" role="status" aria-live="polite"></p><div class="brand-chips" role="group" hidden></div><div class="brand-variants" role="radiogroup" hidden>' + BRAND_KINDS.map(([, label]) => '<span class="brand-variant-slot">' + escapeHtml(ui(label)) + '</span>').join('') + '</div>' +
        '<div class="editor-buttons"><button type="button" class="is-primary brand-apply" disabled></button></div></div>';
      const box = this.box = grid.querySelector('.brand-kit'), drop = box.querySelector('.brand-drop');
      box.querySelector('.is-tip').textContent = ui(mine ? 'brand.mineIntro' : 'brand.intro');
      const touch = isTouchScreen();   // (a finger chooses a file: there is nothing to drop it from)
      drop.querySelector('b').textContent = ui(mine ? (touch ? 'brand.chooseLogo' : 'brand.dropLogo') : (touch ? 'brand.chooseAny' : 'brand.dropAny'));
      drop.querySelector('small').textContent = ui(mine ? 'brand.dropLogoHint' : 'brand.dropAnyHint');
      const colourField = box.querySelector('.brand-colour-input');
      if (colourField) {   // (no file: one colour gives the three themes, in a window that is not left empty)
        box.querySelector('.brand-colour > span').textContent = ui('brand.orColour');
        let colourFrame = 0;
        colourField.addEventListener('input', () => {   // (a drag in the picker fires many times: the three previews are drawn once per frame, with the latest colour)
          if (colourFrame) return;
          colourFrame = requestAnimationFrame(() => { colourFrame = 0; if (this.box === box) runSafely('brand colour', () => this.fromColour(colourField.value)); });
        });
      }
      box.querySelector('.brand-variants').setAttribute('aria-label', ui('brand.variants'));
      box.querySelector('.brand-apply').textContent = ui(mine ? 'brand.mineApply' : 'brand.apply');
      if (mine) {
        const name = box.querySelector('.brand-name');
        box.querySelector('.brand-name-field > span').textContent = ui('brand.yourName');
        name.value = storage.read(YOUR_NAME_KEY) || '';
        name.placeholder = ui('brand.yourNamePlaceholder');
      }
      const accept = mine ? 'image/*' : 'image/*,.potx,.pptx,.thmx';
      drop.addEventListener('click', () => editorCanvas.pickFile(accept, chosen => this.read(chosen)));
      ['dragenter', 'dragover'].forEach(type => box.addEventListener(type, event => { if (!Array.from(event.dataTransfer.types || []).includes('Files')) return; event.preventDefault(); event.stopPropagation(); drop.classList.add('is-over'); }));
      box.addEventListener('dragleave', event => { if (!box.contains(event.relatedTarget)) drop.classList.remove('is-over'); });
      box.addEventListener('drop', event => {
        event.preventDefault();
        event.stopPropagation();
        drop.classList.remove('is-over');
        const dropped = event.dataTransfer.files && event.dataTransfer.files[0];
        if (dropped) this.read(dropped);
      });
      box.querySelector('.brand-variants').addEventListener('click', event => { const tile = event.target.closest('.brand-variant'); if (tile) this.pick(tile.dataset.kind); });
      box.querySelector('.brand-chips').setAttribute('aria-label', ui('brand.mainColour'));
      box.querySelector('.brand-chips').addEventListener('click', event => { const chip = event.target.closest('.brand-chip'); if (chip) this.useAccent(chip.dataset.hex); });
      box.querySelector('.brand-variants').addEventListener('keydown', event => {   // ← → choose the next theme (a radio group)
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (!step || !this.found) return;
        event.preventDefault();
        const kinds = BRAND_KINDS.map(([kind]) => kind), next = kinds[(kinds.indexOf(this.found.picked) + step + kinds.length) % kinds.length];
        this.pick(next);
        box.querySelector('.brand-variant[data-kind="' + next + '"]').focus();
      });
      box.querySelector('.brand-apply').addEventListener('click', () => runSafely('brand kit', () => (this.mine ? this.makeItMine() : this.useTheme())));
      if (file) this.read(file);
    },
    /** True while the window is open. */
    isOpen() { return !!this.box && this.box.isConnected; },
    /** Says `text` under the drop place. */
    say(text) { if (this.isOpen()) this.box.querySelector('.brand-status').textContent = text; },

    /** One picked colour as the brand: the same three themes as from a logo (no logo, no other colours). */
    fromColour(hex) {
      if (!this.isOpen() || !isHexColor(hex)) return;
      this.readSeq++;
      const colours = [{ hex, share: 1 }], brand = brandOfColours(colours);
      this.found = { name: ui('brand.defaultName'), themes: brandThemes(brand), brand, picked: this.found && this.found.picked || 'light', logo: null, notes: [], colours, summary: ui('brand.fromColour', { hex }) };
      this.say(this.found.summary);
      this.drawVariants();
    },
    /** Reads a dropped or chosen file: a picture (a logo) or a PowerPoint file or Office theme. */
    read(file) {
      const office = /\.(potx|pptx|thmx)$/i.test(file.name || '');
      if (this.mine && office) { this.say(ui('brand.mineNeedsLogo')); return; }
      if (!office && !editorCanvas.isPictureFile(file)) { this.say(ui('brand.unknownFile', { file: file.name })); return; }
      if (!office && file.size > 0 && file.size > CONFIG.editor.largeFileBytes && !askToConfirm(ui('editor.largeFile', { size: Math.round(file.size / 1048576) }))) return;
      this.found = null;   // (the earlier logo is never applied while the new file is read, or when it cannot be)
      const seq = ++this.readSeq, say = text => { if (seq === this.readSeq) this.say(text); };
      say(ui('brand.reading', { file: file.name }));
      (office ? this.fromOffice(file, say) : this.fromPicture(file, say)).then(found => {
        if (!found || seq !== this.readSeq || !this.isOpen()) return;
        found.picked = found.picked || 'light';
        this.found = found;
        say(found.summary + (found.notes.length ? ' ' + found.notes.join(' ') : ''));
        this.drawVariants();
      }).catch(() => say(ui('brand.unreadable', { file: file.name })));
    },
    /** A logo: its main colours (a copy at most 96 pixels wide, median cut) and three themes from them; the logo is kept for Make it mine. */
    fromPicture(file, say) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
          const picture = new Image();
          picture.onload = () => {
            const width = picture.naturalWidth || 200, height = picture.naturalHeight || 200, scale = Math.min(1, 96 / Math.max(width, height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            const context = canvas.getContext('2d', { willReadFrequently: true });
            context.drawImage(picture, 0, 0, canvas.width, canvas.height);
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data, colours = brandColours(pixels, 4);
            if (!colours.length) { say(ui('brand.noColours', { file: file.name })); resolve(null); return; }
            const brand = brandOfColours(colours), themes = brandThemes(brand);
            // the logo is kept as Insert picture keeps it: small (a logo is shown small), an SVG cleaned
            pictureOptimiser.shrink(reader.result, { displayLong: 400 }).then(result => result.dataUrl, () => reader.result).then(dataUrl => resolve({ name: brandNameOf(editorCanvas.logoNameOf(file.name)) || ui('brand.defaultName'), themes, brand, picked: brandLookOf(pixels, colours), logo: { dataUrl, fileName: file.name }, notes: [], colours,
              summary: countText(colours.length, 'brand.foundColoursOne', 'brand.foundColours', { file: file.name }) }));
          };
          picture.onerror = () => { say(ui('editor.pictureCannotShow')); resolve(null); };
          picture.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    },
    /** A PowerPoint file or Office theme: the colour scheme and fonts of its theme, as three themes; a font that is neither built in nor on this computer gets the closest built-in one (said in the notes). */
    fromOffice(file, say) {
      return file.arrayBuffer().then(buffer => {
        const bytes = new Uint8Array(buffer), path = officeThemePath(zipEntriesOf(bytes).map(entry => entry.name));
        if (!path) { say(ui('brand.noTheme', { file: file.name })); return null; }
        return zipEntryText(bytes, path).then(xml => {
          const theme = xml && officeThemeOf(xml);
          if (!theme || !Object.keys(theme.colors).length) { say(ui('brand.noTheme', { file: file.name })); return null; }
          const themes = brandThemes(brandOfOffice(theme)), notes = [], look = {};
          [['major', ['--font-display', '--font-numbers']], ['minor', ['--font-body']]].forEach(([kind, tokens]) => {
            const font = theme[kind];
            if (!font) return;
            const { stack, fallback } = brandFontStack(font, this.fontUsable(font));
            tokens.forEach(token => { look[token] = stack; });
            if (fallback && !notes.some(note => note.includes(font))) notes.push(ui('brand.fontFallback', { font, fallback }));
          });
          Object.keys(themes).forEach(kind => Object.assign(themes[kind], look));
          const fileName = String(file.name || '').replace(/\.(potx|pptx|thmx)$/i, '');
          return { name: theme.name && !/^office( theme)?$/i.test(theme.name) ? theme.name : fileName || ui('brand.defaultName'), themes, picked: 'light', logo: null, notes,
            summary: ui('brand.foundTheme', { file: file.name, count: Object.keys(theme.colors).length, fonts: [theme.major, theme.minor].filter(Boolean).filter((font, at, all) => all.indexOf(font) === at).join(', ') || ui('brand.noFonts') }) };
        });
      });
    },
    /** True when the font is one of this file's own fonts or is on this computer (it draws wider or narrower than both stand-ins). */
    fontUsable(name) {
      const wanted = String(name).toLowerCase();
      if (Array.from(document.fonts || []).some(face => face.family.replace(/["']/g, '').toLowerCase() === wanted)) return true;
      if (!/^[\w .-]{1,60}$/.test(name)) return false;
      const context = document.createElement('canvas').getContext('2d'), sample = 'mmmmmmmmmmlli WW 0123 Ag';
      return ['monospace', 'serif'].some(generic => {
        context.font = '72px ' + generic;
        const plain = context.measureText(sample).width;
        context.font = '72px "' + name + '", ' + generic;
        return Math.abs(context.measureText(sample).width - plain) > .5;
      });
    },
    /** The name a theme of this brand gets: "Acme light"; never the name of a theme there is already (built in, in the file or kept in this browser): then "Acme light 2". */
    themeName(kind) {
      const taken = themeLibrary.names().map(name => name.toLowerCase());
      const suffix = ' ' + ui('brand.kindSuffix_' + kind);
      // a long brand name gives way, never the look or the number (a name is at most 40 characters)
      const named = tail => cleanThemeName(String(this.found.name).slice(0, Math.max(0, 40 - suffix.length - tail.length)).trim() + suffix + tail, ui('brand.defaultName'));
      let name = named('');
      for (let n = 2; taken.includes(name.toLowerCase()) && n < 1000; n++) name = named(' ' + n);
      return name;
    },
    /** The three themes as tiles: the title slide in each theme's colours and fonts (the logo in its corner), the chosen one marked. */
    drawVariants() {
      const row = this.box.querySelector('.brand-variants'), scene = editor.modelScenes()[0], assets = editor.modelAssets();
      row.hidden = false; row.removeAttribute('aria-hidden');
      row.innerHTML = BRAND_KINDS.map(([kind, label], n) => '<button type="button" class="brand-variant" role="radio" data-kind="' + kind + '" style="--n:' + n + '"><div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div>' +
        (this.found.logo ? '<img class="brand-variant-logo" alt="">' : '') + '</div><b>' + escapeHtml(ui(label)) + '</b><small>' + escapeHtml(this.themeName(kind)) + '</small></button>').join('');
      row.querySelectorAll('.brand-variant').forEach(tile => {
        const colors = this.found.themes[tile.dataset.kind], thumb = tile.querySelector('.editor-thumb');
        Object.entries(Object.assign({}, colors, inkOnFills(colors))).forEach(([token, value]) => thumb.style.setProperty(token, value));
        // (the editor draws its slides from --deck-* and --font-theme-*: css/13 editor-core; the tile's own theme goes there too)
        Object.keys(colors).forEach(token => { const deckToken = token.replace(/^--color-/, '--deck-').replace(/^--font-(display|body|mono)$/, '--font-theme-$1'); if (deckToken !== token) thumb.style.setProperty(deckToken, colors[token]); });
        if (scene) runSafely('brand preview', () => tile.querySelector('.editor-thumb-stage').appendChild(editorCanvas.stillCopyOf(scene, assets)));
        const logo = tile.querySelector('.brand-variant-logo');
        if (logo) logo.src = this.found.logo.dataUrl;
      });
      scaleThumbnails(row);
      this.drawChips();
      this.pick(this.found.picked);
      const apply = this.box.querySelector('.brand-apply');
      apply.disabled = false;
    },
    /** The colours found in a logo as chips: the main one (the themes' accent) marked; a press on another makes it the main colour. */
    drawChips() {
      const row = this.box.querySelector('.brand-chips'), brand = this.found.brand, colours = (this.found.colours || []).filter(colour => isHexColor(colour.hex));
      row.hidden = !brand || colours.length < 2;
      if (row.hidden) row.setAttribute('aria-hidden', 'true');   // (the empty cards show for the layout only: no radiogroup without radios)
      else row.removeAttribute('aria-hidden');   // (round 319: chips that show again are read again)
      if (row.hidden) { row.replaceChildren(); return; }
      row.innerHTML = '<span class="brand-chips-label"></span>' + colours.map(colour => '<button type="button" class="brand-chip" data-hex="' + escapeHtml(colour.hex) + '" aria-pressed="' + (colour.hex.toLowerCase() === String(brand.accent).toLowerCase()) +
        '" title="' + escapeHtml(colour.hex) + '" aria-label="' + escapeHtml(colour.hex) + '"><span style="background:' + escapeHtml(colour.hex) + '"></span></button>').join('');
      row.firstChild.textContent = ui('brand.mainColour');
    },
    /** A colour of the logo chosen as the main one: the three themes are made again around it (the old main colour becomes one of the others). */
    useAccent(hex) {
      if (!this.found || !this.found.brand || !isHexColor(hex)) return;
      const brand = this.found.brand, others = [brand.accent, ...(brand.others || [])].filter(other => isHexColor(other) && other.toLowerCase() !== hex.toLowerCase());
      this.found.brand = Object.assign({}, brand, { accent: hex, others });
      this.found.themes = brandThemes(this.found.brand);
      this.drawVariants();
      const chip = this.box.querySelector('.brand-chip[data-hex="' + CSS.escape(hex) + '"]');
      if (chip) chip.focus({ preventScroll: true });
    },
    /** Marks theme `kind` as the chosen one. */
    pick(kind) {
      if (!this.found) return;
      this.found.picked = kind;
      this.box.querySelectorAll('.brand-variant').forEach(tile => { const on = tile.dataset.kind === kind; tile.setAttribute('aria-checked', String(on)); tile.tabIndex = on ? 0 : -1; tile.classList.toggle('is-current', on); });
    },
    /** The chosen theme kept (in this browser now, in the file's THEMES block at the next save) and used: one undo step. */
    useTheme() {
      if (!this.found) return;
      const name = this.themeName(this.found.picked), colors = this.found.themes[this.found.picked], notes = this.found.notes;   // (the window may be opened again before the theme is in)
      editor.closeDialog();
      glide(() => {
        editor.nextLabel = ui('brand.historyTheme', { name });
        editor.nextThemeChange = true;
        try { editor.record(); } finally { editor.nextLabel = null; editor.nextThemeChange = false; }
        themeLibrary.save(name, colors);
        colorSettings.useTheme(name);
      }).then(() => {
        editor.changed();
        editor.renderPanel();
        editor.undoToast(ui('brand.themeUsed', { name }) + (notes.length ? ' ' + notes.join(' ') : ''));
      });
    },
    /** Make it mine: the logo's theme, the logo in the corner of every slide and your name with today's date on the title slide, all one undo step; then the reveal. */
    makeItMine() {
      if (!this.found || !this.found.logo) return;
      const input = this.box.querySelector('.brand-name'), person = input ? input.value.trim().slice(0, 80) : '';
      if (person) storage.write(YOUR_NAME_KEY, person);   // (asked once: the next time the field is filled in)
      const found = this.found, name = this.themeName(found.picked), colors = found.themes[found.picked];
      editor.closeDialog();
      editor.whenModelFree().then(free => {
        if (!free) { showToast(ui('brand.mineLater')); return; }
        const scene = editor.modelScenes()[0];
        glide(() => {
          editor.nextLabel = ui('brand.historyMine');
          editor.nextThemeChange = true;
          try {
            editor.edit(() => {
              themeLibrary.save(name, colors);
              colorSettings.useTheme(name);
              this.putLogo(found.logo);
              if (scene) this.putByline(scene, person);
            }, { node: editor.modelStage().querySelector(':scope > .logo') });
          } finally { editor.nextLabel = null; editor.nextThemeChange = false; }
          if (scene && editor.selected !== scene) editor.select(scene);
        }).then(() => this.reveal(name, person));
      });
    },
    /** The picture becomes the deck's logo (the asset "logo…"), shown on every slide; the file's name gives its description. */
    putLogo(logoFile) {
      const assets = editor.modelAssets(), asset = addAsset(assets, logoFile.dataUrl, 'logo');
      writeAssetsOf(editor.model, assets);
      const logo = editor.modelStage().querySelector(':scope > .logo'), picture = logo && logo.querySelector('img');
      if (!picture) return;
      logo.removeAttribute('hidden');
      logo.setAttribute('data-large', 'off');   // (in the corner on every slide, the title slide too: never over a big title)
      picture.setAttribute('data-asset', asset);
      picture.removeAttribute('src');
      picture.setAttribute('alt', editorCanvas.logoNameOf(logoFile.fileName) || ui('brand.logoAlt'));
    },
    /** Your name and today's date (in the slides' language) on the title slide: its byline line, written again or added under the title. */
    putByline(scene, person) {
      const lang = editorLanguages.originalCode() || 'en';
      let date = '';
      try { date = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); } catch (e) { date = new Date().toISOString().slice(0, 10); }
      const text = (person ? person + ' · ' : '') + date;
      let line = scene.querySelector('.byline');
      if (!line) {
        const holder = scene.querySelector('.content') || scene;
        const orders = Array.from(holder.querySelectorAll('[style*="--order"]')).map(node => parseFloat((/--order:\s*([\d.]+)/.exec(node.getAttribute('style')) || [])[1]) || 0);
        line = editor.model.createElement('p');
        line.className = 'byline reveal';
        line.setAttribute('style', '--order:' + (orders.length ? Math.max(...orders) + 1 : 0));
        holder.appendChild(line);
      }
      line.textContent = text;
      line.removeAttribute('data-sample');
      Array.from(line.attributes).map(attribute => attribute.name).filter(name => /^data-tr-|^data-trans-state$/.test(name)).forEach(name => line.removeAttribute(name));   // (the old name and date in other languages)
      editor.changed(scene);
    },
    /** The calm reveal: the canvas glows once (not with reduced motion) and a message says what changed. */
    reveal(name, person) {
      const canvas = editor.element && editor.element.querySelector('.editor-canvas');
      if (canvas && !motion.reduced) {
        canvas.classList.remove('is-brand-reveal');
        void canvas.offsetWidth;   // (the animation starts again on a second Make it mine)
        canvas.classList.add('is-brand-reveal');
        canvas.addEventListener('animationend', () => canvas.classList.remove('is-brand-reveal'), { once: true });
      }
      editor.undoToast(ui(person ? 'brand.mineDone' : 'brand.mineDoneNoName', { name, person }), 'star');
    },
  };
