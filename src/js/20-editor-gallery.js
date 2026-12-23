//@ Section 20: editorGallery, the one gallery pane (animations, slide transitions, text styles, themes, and the panel fields font, border, space inside, shadow, speed, progress line, footer, logo corner): tiles with a small demo, the current one marked, a preview while the pointer is on a tile (the tile and the preview are shared with Settings: js 3). Also emptyState (a small picture and one next step).
//@ uses: editorLayers, editorCanvas, editorTools, ANIMATION_PRESETS, webAnimation, escapeHtml, ui, CONFIG, runSafely, deck, galleryTileHtml, watchGalleryPreview, setLook, lookParts (from 20-editor-extras, 18-editor-canvas, 19-tools-animations-2, 03-helpers, 04-texts, 01-config, 02-state, 03c-interface, 19-tools-animations)
//@ where: editor-only
  /* ===========================================================================
     GALLERY: a picker with many choices shows its current value and one button; the button opens this pane under it.
     A tile is a demo over its name. The pointer (or the keyboard) on a tile previews it for real, and the preview
     ends when the pointer leaves, another tile is reached or the pane closes. The pane is editorLayers' pop-up list.
     =========================================================================== */

  const editorGallery = {
    endHover: null,   // ends the preview of the open pane (watchGalleryPreview, js 3)

    /** The little demo of a transition: an old slide A and a new slide B (a tile's picture; its kind decides how B comes in). */
    transitionDemo: '<span class="gallery-demo gallery-transition" aria-hidden="true"><i class="tile-old"><b>A</b><u></u><s></s><s></s></i><i class="tile-new"><b>B</b><u></u><s></s><s></s></i></span>',
    /** One tile (galleryTileHtml, js 3). */
    tile: galleryTileHtml,
    /** A headed group of tiles (columns: 3 unless the caller wants fewer or more in a row). */
    group(heading, tilesHtml, columns) { return '<div class="gallery-group"' + (columns ? ' style="--cols: ' + columns + '"' : '') + '><span>' + escapeHtml(heading) + '</span>' + tilesHtml + '</div>'; },
    /** The panel's line for a picker: its current value and the button that opens the pane (action: the one that calls open). */
    summary(valueHtml, action, labelKey, disabled) {
      return '<div class="gallery-choose"><span>' + valueHtml + '</span><button data-action="' + action + '"' + (disabled ? ' disabled' : '') + '>' + escapeHtml(ui(labelKey)) + '</button></div>';
    },

    /** Opens the pane under a button. start(tile) shows a tile for real and returns what puts things back (or nothing). */
    open(button, className, html, start) {
      editorLayers.openList(button, 'editor-gallery-menu ' + className, html);
      const list = editorLayers.historyList;
      if (!list) return;   // (a second click on the button closed it)
      if (start) this.keepSlideVisible(list);
      this.playDemos(list);
      if (!start) return;
      // (after openList: the first tile has the focus without a preview; the keyboard moving on does preview)
      this.endHover = watchGalleryPreview(list, start);
    },
    /** A pane that previews on the slide must not cover it: when it would, it goes over the right-hand panel instead, in two columns (not on a touch screen: a sheet). */
    keepSlideVisible(list) {
      const panel = editor.element.querySelector('.editor-panel'), scene = editorCanvas.scene;
      if (!panel || !scene || editor.element.classList.contains('is-touch') || getComputedStyle(panel).visibility === 'hidden') return;
      const box = list.getBoundingClientRect(), slide = scene.getBoundingClientRect(), side = panel.getBoundingClientRect();
      if (box.right <= slide.left || box.left >= slide.right || box.bottom <= slide.top || box.top >= slide.bottom) return;
      list.classList.add('is-over-panel');
      list.style.width = side.width - 16 + 'px';
      list.style.left = side.left + 8 + 'px';
      list.style.top = side.top + 8 + 'px';
      list.style.boxSizing = 'border-box';
      list.style.maxHeight = side.height - 16 + 'px';
    },
    /** The preview ends and what it changed is as it was. */
    stopHover() { if (this.endHover) this.endHover(); },

    /** The animation tiles show their sample halfway and play it again and again under the pointer or the keyboard (not with reduced motion).
        Round 301: when the pane opens, each tile plays its sample once, one after the other, so the tiles show how they differ before any is tried. */
    playDemos(list) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      Array.from(list.querySelectorAll('[data-preset] .gallery-demo i')).forEach((sample, index) => {
        const definition = ANIMATION_PRESETS[sample.closest('[data-preset]').dataset.preset];
        if (!definition) return;
        const { keyframes, timing } = webAnimation(definition);
        const animation = sample.animate(keyframes, Object.assign(timing, { iterations: Infinity, endDelay: CONFIG.editor.previewLoopRestMs })), tile = sample.closest('[data-preset]');
        let held = false;   // (the pointer or the keyboard is on it: it loops)
        const rest = () => { held = false; animation.pause(); animation.currentTime = (timing.delay || 0) + timing.duration * 0.45; };
        rest();
        setTimeout(() => {   // (the opening wave: once, then the tile rests again unless it is held)
          if (held || !sample.isConnected) return;
          animation.currentTime = 0; animation.play();
          setTimeout(() => { if (!held && sample.isConnected) rest(); }, Math.min((timing.delay || 0) + timing.duration, CONFIG.editor.demoWaveMaxMs));
        }, index * CONFIG.editor.demoWaveStepMs);
        ['pointerenter', 'focus'].forEach(name => tile.addEventListener(name, () => { held = true; animation.play(); }));
        ['pointerleave', 'blur'].forEach(name => tile.addEventListener(name, rest));
      });
    },

    /* ---- Panel fields with a few pictured choices (PICKS): the select stays, hidden (it holds the value and takes the
       change, so undo, Ctrl+K and several selected work as before); the panel shows a button with the value, which opens the pane. ---- */
    /** Every select named in PICKS becomes a button (called when the panel is drawn). */
    upgradeFields(body) {
      body.querySelectorAll('select').forEach(select => {
        const name = select.dataset.toolField || select.dataset.deckField || select.dataset.elementField || select.dataset.logoField;
        if (!PICKS[name]) return;
        select.hidden = true;
        select.insertAdjacentHTML('afterend', '<button type="button" class="gallery-pick" data-action="bar-pick" data-pick="' + name + '" aria-haspopup="true"' + (select.disabled ? ' disabled' : '') + '></button>');
        this.showPick(select);
      });
    },
    /** The button shows the select's value (a font in its own font). */
    showPick(select) {
      const button = select.nextElementSibling, option = select.selectedOptions[0];
      button.textContent = option ? option.text : '';
      const font = PICKS[button.dataset.pick].font;
      cancelAnimationFrame(button.fontFrame || 0);
      if (font && !select.value && !select.dataset.deckField && editorCanvas.selected) {   // (the element's own font is read in the next frame, when the panel's styles are worked out anyway: not once more per selection)
        button.fontFrame = requestAnimationFrame(() => { if (button.isConnected && !select.value) button.style.fontFamily = fontStack(select, ''); });
      } else button.style.fontFamily = font ? fontStack(select, select.value) : '';
      button.setAttribute('aria-label', select.parentElement.firstElementChild.textContent + ': ' + button.textContent);
    },
    /** The pane of one field: a tile for every choice of its select, in groups when the field has them. */
    openField(button) {
      const select = button.parentElement.querySelector('select'), pick = PICKS[button.dataset.pick];
      this.picked = select;
      const chosen = select.selectedOptions[0] && !select.selectedOptions[0].disabled ? select.value : null;
      const groups = new Map();   // (heading -> its tiles; a mixed value's placeholder is not a choice)
      Array.from(select.options).filter(option => !option.disabled).forEach(option => {
        const heading = pick.group ? ui(pick.group(option.value)) : select.parentElement.firstElementChild.textContent.trim();
        if (!groups.has(heading)) groups.set(heading, []);
        groups.get(heading).push(this.tile({ attrs: 'data-action="pick-field" data-value="' + escapeHtml(option.value) + '"', name: option.value === '' && Array.from(select.options).some(other => other.value !== '' && other.text === option.text) ? ui('editor.asItIs') : option.text, current: option.value === chosen,
          preview: pick.preview ? 'v:' + option.value : '', demo: pick.demo(option.value, select) }));
      });
      const columns = groups.size === 1 && groups.values().next().value.length === 4 ? 4 : 0;
      const start = pick.preview && (tile => pick.preview(tile.dataset.preview.slice(2), select));
      this.open(button, 'editor-pick-menu', Array.from(groups, ([heading, tiles]) => this.group(heading, tiles.join(''), columns)).join(''), start);
    },
    /** A tile was chosen: the select changes as if by hand. */
    choose(value) {
      const select = this.picked;
      if (!select || !select.isConnected) return;
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      if (select.isConnected) this.showPick(select);   // (the panel was not drawn again)
    },
  };

  /** A choice's demo: a sample on a small stage (css: .gallery-sample). */
  const pickSample = (inner, className = '', style = '') => '<span class="gallery-demo gallery-sample ' + className + '" aria-hidden="true"' + (style ? ' style="' + style + '"' : '') + '>' + inner + '</span>';
  const FONT_STACKS = { display: 'var(--font-theme-display)', body: 'var(--font-theme-body)', mono: 'var(--font-theme-mono)', serif: 'Georgia, "Times New Roman", serif', system: '"Segoe UI", system-ui, sans-serif' };
  /** The font a choice of a font field stands for ('': what the element has now, or what the theme designed). */
  const fontStack = (select, value) => {
    if (select.dataset.deckField) return FONT_STACKS[value] || FONT_STACKS[select.dataset.deckField === 'fontHeadings' ? 'display' : 'body'];
    // (inside the editor --font-display and --font-body are the editor's own fonts: a tile shows the theme's)
    return value ? value.replace(/var\(--font-(display|body|mono)\)/, 'var(--font-theme-$1)') : (editorCanvas.selected ? getComputedStyle(editorCanvas.selected).fontFamily : '');
  };
  const nowOf = property => (editorCanvas.selected ? getComputedStyle(editorCanvas.selected)[property] : '');
  /** The pointer on a choice of an element's style field: it shows on the selected element(s) until it leaves. */
  const previewStyle = field => (value, select) => {
    const targets = (editorTools.group.length > 1 ? editorTools.group : [editorCanvas.selected]).filter(Boolean);
    const before = targets.map(item => item.getAttribute('style'));
    targets.forEach(item => { if (field === 'shadow') item.style.setProperty('--element-shadow', value); else item.style[field] = value; });
    return () => targets.forEach((item, i) => { if (before[i] === null) item.removeAttribute('style'); else item.setAttribute('style', before[i]); });
  };
  /** The pointer on a font for all titles or all text: the whole presentation shows it until it leaves. */
  const previewDeckFont = (value, select) => {
    const name = select.dataset.deckField === 'fontHeadings' ? 'data-font-headings' : 'data-font-text', before = deck.getAttribute(name);
    if (value) deck.setAttribute(name, value); else deck.removeAttribute(name);
    return () => { if (before === null) deck.removeAttribute(name); else deck.setAttribute(name, before); };
  };
  /** The selected picture (the block itself, or the picture inside it). */
  const lookImage = () => { const item = editorCanvas.selected; return item && (item.matches('img') ? item : item.querySelector('img')); };
  /** A small copy of the picture for the look tiles and the focus pad (the file can be large and eleven tiles would each decode it). */
  const pictureThumbnail = image => {
    const source = image.currentSrc || image.src;
    if (image.naturalWidth && pictureThumbnail.source !== source) {   // (a picture still loading is not copied)
      pictureThumbnail.source = pictureThumbnail.url = source;
      try {
        const scale = Math.min(1, 240 / image.naturalWidth), canvas = document.createElement('canvas');
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        pictureThumbnail.url = canvas.toDataURL('image/jpeg', .8);
      } catch (error) { /* not drawable: the picture itself */ }
    }
    return pictureThumbnail.source === source ? pictureThumbnail.url : source;
  };
  /** The pointer on a look: the picture on the slide shows it (its brightness, contrast and colour stay) until the pointer leaves. */
  const previewLook = value => {
    const image = lookImage(), before = image.getAttribute('style');
    setLook(image, value, lookParts(image).adjust);
    return () => { if (before === null) image.removeAttribute('style'); else image.setAttribute('style', before); };
  };
  const fontDemo = (value, select) => pickSample('<b>Aa</b><small>' + escapeHtml(ui('editor.fontSample')) + '</small>', 'gallery-font', 'font-family: ' + escapeHtml(fontStack(select, value)));
  const fontGroup = value => (/mono|serif|system/.test(value) ? 'editor.fontGroupMore' : 'editor.fontGroupTheme');
  /** Which panel fields have pictured choices: demo (a choice's picture), preview (the pointer on it), group (its heading), font (the value is shown in it). */
  const PICKS = {
    fontFamily: { demo: fontDemo, group: fontGroup, preview: previewStyle('fontFamily'), font: true },
    fontHeadings: { demo: fontDemo, group: fontGroup, preview: previewDeckFont, font: true },
    fontText: { demo: fontDemo, group: fontGroup, preview: previewDeckFont, font: true },
    imageLook: { demo: value => pickSample('<img alt="" src="' + escapeHtml(pictureThumbnail(lookImage())) + '" style="filter: ' + escapeHtml(value) + '">', 'gallery-look'), preview: previewLook,
      group: value => (value.startsWith('url(') ? 'editor.lookGroupDuotone' : 'editor.lookGroupFilters') },
    border: { demo: value => pickSample('<i style="color: var(--color-text); border: ' + escapeHtml(value || nowOf('border')) + '"></i>'), preview: previewStyle('border') },
    padding: { demo: value => pickSample('<i style="padding: ' + escapeHtml(value || nowOf('paddingTop')) + '"><u></u></i>', 'gallery-padding'), preview: previewStyle('padding') },
    shadow: { demo: value => pickSample('<i style="filter: ' + escapeHtml(value) + '"></i>', 'gallery-shadow'), preview: previewStyle('shadow') },
    // (the slide's progress line, footer and logo corner: a small slide with the mark where it goes)
    progressLine: { demo: value => pickSample('<i class="gallery-slide is-' + (value || 'none') + '"><u></u></i>') },
    footer: { demo: value => pickSample('<i class="gallery-slide gallery-footer is-' + (value || 'none') + '"><u></u><s></s></i>') },
    corner: { demo: value => pickSample('<i class="gallery-slide gallery-corner is-' + (value || 'top-right') + '"><u></u></i>') },
    speed: { demo: value => pickSample('<u></u><i style="--run: ' + (/^[\d.]+m?s$/.test(value) ? value : '.6s') + '"></i>', 'gallery-speed') },   // (a dot runs to and fro at that speed)
  };

  /* ---- Empty states: a small picture in the theme's colours and one next step (a panel list with nothing in it) ---- */
  const EMPTY_ART = {
    layers: '<rect x="28" y="40" width="64" height="26" rx="6"/><rect x="22" y="30" width="64" height="26" rx="6"/><rect class="accent" x="16" y="20" width="64" height="26" rx="6" stroke-dasharray="4 3"/><path class="plus" d="M48 33h16M56 25v16"/>',
    animations: '<path d="M14 58h92" stroke-dasharray="2 4"/><path d="M20 52q36-44 80 0" stroke-dasharray="3 4"/><circle cx="30" cy="40" r="4" opacity=".35"/><circle cx="48" cy="29" r="5" opacity=".6"/><circle class="accent float" cx="78" cy="27" r="7"/><path class="play" d="M76 24l6 3-6 3z"/>',
    search: '<path d="M20 22h34M20 34h24M20 46h30" opacity=".4"/><circle class="accent float" cx="74" cy="36" r="15"/><path class="plus" d="M85 47l12 12"/>',
    history: '<path d="M18 38h84" stroke-dasharray="2 5"/><circle cx="30" cy="38" r="5" opacity=".4"/><circle cx="56" cy="38" r="6" opacity=".6"/><circle class="accent float" cx="86" cy="38" r="11"/><path class="plus" d="M86 32v6l4 3"/>',
    table: '<rect x="22" y="10" width="76" height="52" rx="6"/><path d="M22 24h76M22 38h76M52 24v38" opacity=".45"/><rect class="accent float" x="56" y="40" width="28" height="14" rx="3"/>',
    blocks: '<rect x="18" y="34" width="40" height="28" rx="5"/><rect x="62" y="34" width="40" height="28" rx="5" stroke-dasharray="4 3"/><path d="M26 44h24M26 52h14" opacity=".4"/><rect class="accent float" x="38" y="10" width="44" height="20" rx="5"/>',
    globe: '<circle cx="60" cy="38" r="26"/><path d="M34 38h52M60 12c-12 14-12 38 0 52M60 12c12 14 12 38 0 52" opacity=".45"/><circle class="accent float" cx="84" cy="20" r="10"/><path class="plus" d="M79 20h10M84 15v10"/>',
    pointer: '<rect x="14" y="10" width="92" height="52" rx="6"/><rect x="26" y="20" width="44" height="10" rx="3" stroke-dasharray="4 3"/><path d="M26 40h56M26 48h34" opacity=".4"/><g class="float"><path class="accent" d="M72 30l0 24 6-6 5 11 5-2-5-11 8 0z"/></g>',
    comment: '<path d="M22 12h58a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H48l-14 12V50h-12a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8z"/><path d="M32 25h40M32 36h26" opacity=".4"/><circle class="accent float" cx="92" cy="46" r="11"/><path class="plus" d="M86 46h12M92 40v12"/>',
    link: '<rect x="12" y="14" width="34" height="24" rx="5"/><rect x="74" y="38" width="34" height="24" rx="5"/><path d="M46 26h10a8 8 0 0 1 8 8v12a8 8 0 0 0 8 8h2" stroke-dasharray="4 3"/><circle class="accent float" cx="60" cy="38" r="6"/>',
    media: '<rect x="18" y="12" width="84" height="52" rx="6"/><circle cx="38" cy="28" r="6" opacity=".6"/><path d="M18 54l22-18 18 14 12-9 32 18" opacity=".45"/><circle class="accent float" cx="86" cy="26" r="10"/><path class="play" d="M83 21l9 5-9 5z"/>',
    routes: '<circle cx="24" cy="54" r="6"/><circle class="accent float" cx="96" cy="20" r="8"/><path d="M30 54h40a10 10 0 0 0 0-20H44a10 10 0 0 1 0-20h44" stroke-dasharray="4 3"/>',
    slide: '<rect x="14" y="10" width="92" height="52" rx="6" stroke-dasharray="5 4"/><path d="M28 28h40M28 38h56M28 47h30" opacity=".4"/><circle class="accent" cx="90" cy="50" r="11"/><path class="plus" d="M84 50h12M90 44v12"/>',
  };
  /** An empty list: its picture, a title (optional), one line for the next step and optionally a button (html). */
  function emptyState(art, title, next, buttonHtml) {
    return '<div class="editor-empty"><svg class="empty-art" viewBox="0 0 120 76" aria-hidden="true">' + EMPTY_ART[art] + '</svg>' +
      (title ? '<b>' + escapeHtml(ui(title)) + '</b>' : '') + '<p>' + escapeHtml(ui(next)) + '</p>' + (buttonHtml || '') + '</div>';
  }
