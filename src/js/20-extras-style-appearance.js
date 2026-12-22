//@ Section 20: editorLayers methods for copy style, text styles, text size keys, speed, easing and preview of appearing.
//@ inside: const editorLayers = { ... } (from 20-extras-layers)
//@ uses: editor, editorCanvas, showToast, escapeHtml, editorTools, textSizeOf, writeTextSize, animationName, fitHeroTitle (from 17-editor-core-editor, 18-editor-canvas, 03c-interface, 03-helpers, 19-tools-animations-2, 19-tools-animations, 07-components-motion, 07-cover-title)
//@ where: editor-only
    /** The slide's normal text size in px (an inserted text box): text styles are sized from it, so Title looks the same on any text. */
    bodyTextPx() {
      const scene = editorCanvas.scene;
      if (!scene) return 16;
      const probe = document.createElement('p');   // (a text box, as Insert › Text makes: the slide's normal text)
      probe.className = 'text-box';
      (scene.querySelector('.content') || scene).appendChild(probe);
      const px = parseFloat(getComputedStyle(probe).fontSize) || 16;
      probe.remove();
      return px;
    },
    /** Copy style: keeps the look of the selected element (its inline CSS of COPIED_STYLE). */
    copyStyle() {
      const element = editorCanvas.selected;
      if (!element) return;
      const values = {};
      COPIED_STYLE.concat(COPIED_SHAPE_STYLE, COPIED_BOX_STYLE).forEach(name => { values[name] = name === 'font-size' ? textSizeOf(element) : element.style.getPropertyValue(name).trim(); });   // (its size as chosen: % of its own size)
      // only what was set in the editor (inline): the slide design's own look is not copied, so nothing would change
      const draw = element.matches('.shape') && element.hasAttribute('data-draw');
      if (!Object.keys(values).some(name => values[name]) && !draw) { showToast(ui('editor.noOwnStyle')); return; }
      this.copiedStyle = { values, shape: element.matches('.shape'), draw };
      showToast(ui('editor.styleCopied'));
      editor.renderPanel();   // Paste style can be pressed now
    },
    /** Paste style: gives the copied look to the selected elements, as one undo step. */
    pasteStyle() {
      const style = this.copiedStyle;
      if (!style) { showToast(ui('editor.noStyleCopied')); return; }
      const targets = editorTools.group.length > 1 ? editorTools.group.slice() : [editorCanvas.selected].filter(Boolean);
      if (!targets.length || this.refuses(targets)) return;
      editorCanvas.change(() => targets.forEach(target => {
        const flat = target.matches(LINE_SHAPES);   // a line without an outline would be gone
        const names = COPIED_STYLE.concat(style.shape && target.matches('.shape') ? COPIED_SHAPE_STYLE : [], target.matches('.shape, .icon-badge, .image-frame[data-frame], .video-frame[data-frame]') ? [] : COPIED_BOX_STYLE);
        names.forEach(name => {
          const value = style.values[name];
          if (flat && name === '--shape-stroke' && value === '0px') return;
          if (name === 'font-size') writeTextSize(target, value || '');   // (in % of this one's own size)
          else if (value) target.style.setProperty(name, value); else target.style.removeProperty(name);
        });
        if (style.shape && target.matches('.shape')) target.toggleAttribute('data-draw', !!style.draw);   // (Draws itself in, too)
        if (!target.getAttribute('style')) target.removeAttribute('style');
      }));
      showToast(ui('editor.stylePasted', { count: targets.length }));
    },
    /* ---- Text styles ---- */
    /** All styles: the built-in ones, then your own ('own:' + key), as [id, shown name, values (every property), chip size]. */
    allTextStyles() {
      const own = editor.textStyles();
      return TEXT_STYLES.map(([id, label, values, size]) => [id, ui(label), values, size]).concat(Object.keys(own).filter(key => own[key] && typeof own[key] === 'object').map(key => {
        const values = {};
        TEXT_STYLE_PROPS.forEach(name => {   // only a plain value of that property (a file edited by hand may hold anything)
          const value = own[key].values && typeof own[key].values[name] === 'string' ? own[key].values[name].trim() : '';
          values[name] = value && !/[;{}\\<>]|url\(|@/i.test(value) && CSS.supports(name, value) ? value : '';
        });
        const size = clamp((parseFloat(values['font-size']) || 100) / 100 * .85, .7, 1.15).toFixed(2) + 'em';
        return ['own:' + key, String(own[key].name || key), values, size];
      }));
    },
    /** The text style the element has now (all its values the same), or ''. */
    textStyleOf(element) {
      // (the size as the styles give it: in % of the slide's normal text, give or take 5 % of it; no size of its own: the style without one)
      const holder = editorCanvas.sizeHolderOf(element), own = textSizeOf(holder), percent = own ? parseFloat(getComputedStyle(holder).fontSize) / this.bodyTextPx() * 100 : 0;
      const onNote = value => (element.matches('.note-box') && /--color-accent/.test(value || '') ? '' : value);   // (a sticky note never takes the accent colour: applyTextStyle)
      const fits = (name, value) => name !== 'font-size' ? (name === 'line-height' ? holder : element).style.getPropertyValue(name).trim() === (name === 'color' ? onNote(value) : value) : value ? !!own && Math.abs(percent / parseFloat(value) - 1) <= .05 : !own;
      const entry = this.allTextStyles().find(([, , values]) => Object.keys(values).every(name => fits(name, values[name])));
      return entry ? entry[0] : '';
    },
    /** "+ Save as style": the selected text's own look becomes a style of the file (one undo step). */
    saveTextStyle(name) {
      this.namingStyle = false;
      const element = editorCanvas.selected, clean = this.cleanName(name);
      if (!clean || !element) { editor.renderPanel(); return; }
      const values = {};
      TEXT_STYLE_PROPS.forEach(property => { values[property] = property === 'line-height' ? editorCanvas.sizeHolderOf(element).style.getPropertyValue(property).trim() : property === 'font-size' ? (textSizeOf(editorCanvas.sizeHolderOf(element)) ? Math.round(parseFloat(getComputedStyle(editorCanvas.sizeHolderOf(element)).fontSize) / this.bodyTextPx() * 100) + '%' : '') : element.style.getPropertyValue(property).trim(); });   // (its size as chosen)
      if (!Object.values(values).some(Boolean)) { showToast(ui('editor.noOwnStyle')); editor.renderPanel(); return; }
      const styles = editor.textStyles();
      // the same name again: that style is updated; another name gets a key of its own (names without a-z or 0-9 too)
      let key = Object.keys(styles).find(existing => styles[existing] && styles[existing].name === clean);
      if (!key) {
        const base = animationName(clean) || 'style';
        key = base;
        for (let n = 2; hasOwn(styles, key); n++) key = base + '-' + n;
      }
      editor.nextLabel = ui('editor.historySaveStyle', { name: clean });
      editor.record();
      editor.nextLabel = null;
      styles[key] = { name: clean, values };
      editor.saveTextStyles(styles);
      editor.changed();
      editor.renderPanel();
      showToast(ui('editor.styleSaved', { name: clean }));
    },
    /** Removes one of your own text styles (after asking). */
    removeTextStyle(id) {
      const key = String(id || '').replace(/^own:/, '');
      const styles = editor.textStyles();
      if (!hasOwn(styles, key)) return;
      editor.nextLabel = ui('editor.historyRemoveStyle', { name: styles[key].name || key });
      editor.record();
      editor.nextLabel = null;
      delete styles[key];
      editor.saveTextStyles(styles);
      editor.changed();
      editor.renderPanel();
    },
    /** One click: the selected element(s) get a style's whole look (one undo step). */
    applyTextStyle(id) {
      const entry = this.allTextStyles().find(([styleId]) => styleId === id);
      if (!entry) return;
      const targets = editorTools.group.length > 1 ? editorTools.group.slice() : [editorCanvas.selected].filter(Boolean);
      if (!targets.length) { showToast(ui('editor.stylePick')); return; }
      if (this.refuses(targets)) return;
      editor.nextLabel = ui('editor.historyTextStyle', { name: entry[1] });
      editorCanvas.change(() => targets.forEach(target => {
        Object.entries(entry[2]).forEach(([name, value]) => {
          const holder = ['font-size', 'line-height'].includes(name) ? editorCanvas.sizeHolderOf(target) : target;   // (a shape's text: on its shape)
          if (name === 'color' && target.matches('.note-box') && /--color-accent/.test(value || '')) value = '';   // (a sticky note is accent paper: an accent text would vanish on it; the colour before goes)
          // (in % of the slide's normal text size, so Title looks the same on any text: turned into % of this text's own size)
          if (name === 'font-size') writeTextSize(holder, value ? Math.max(10, Math.round(parseFloat(value) * this.bodyTextPx() / (designedFontPx(holder) || 16))) + '%' : '');
          else if (value) holder.style.setProperty(name, value); else holder.style.removeProperty(name);
          if (holder !== target) target.style.removeProperty(name);
        });
        if (!target.getAttribute('style')) target.removeAttribute('style');
      }));
      editor.nextLabel = null;
      editorCommands.placeBar();
    },
    /** The text styles. In the panel (Style section): the style of the selection and the button of the pane, or the name field of
        "+ Save as style". In the pane (inPopover): each style as a tile with a sample in its own look. */
    textStylesHtml(element, inPopover) {
      const current = element ? this.textStyleOf(element) : '';
      const styles = this.allTextStyles();
      const locked = !element || this.isLocked(element);   // (nothing to apply it to: the tiles are greyed out)
      if (!inPopover) {
        const entry = styles.find(([id]) => id === current);
        return '<div class="editor-text-styles" role="group" aria-label="' + escapeHtml(ui('editor.textStyles')) + '">' + (this.namingStyle
          ? '<span class="text-style-naming"><input data-tool-field="newTextStyle" maxlength="40" placeholder="' + escapeHtml(ui('editor.styleNamePlaceholder')) + '"><button data-action="text-style-cancel" data-ui="editor.cancel"></button></span>'
          : editorGallery.summary(escapeHtml(entry ? (current === 'plain' && element.matches('h1, h2') ? ui(element.matches('h1') ? 'editor.styleTitleDesigned' : 'editor.styleHeadingDesigned') : entry[1]) : ui('editor.styleNoneYet')), 'bar-styles', 'editor.chooseStyle', locked)) + '</div>';
      }
      const tiles = styles.map(([id, label, values, size]) => {
        if (id === current && id === 'plain' && element && element.matches('h1, h2')) label = ui(element.matches('h1') ? 'editor.styleTitleDesigned' : 'editor.styleHeadingDesigned');   // (the ticked tile says what the Properties panel says)
        const look = ['font-family', 'font-weight', 'font-style', 'text-transform', 'color'].filter(name => values[name]).map(name => name + ': ' + values[name]).join('; ');
        const tile = editorGallery.tile({ attrs: 'data-action="text-style" data-style="' + escapeHtml(id) + '"', name: label, current: id === current, disabled: locked,
          demo: '<span class="gallery-demo gallery-text" aria-hidden="true"><span style="' + escapeHtml('font-size: ' + size + (look ? '; ' + look : '')) + '">Aa Bb</span></span>' });
        return id.startsWith('own:') ? '<span class="gallery-own">' + tile + '<button class="gallery-remove" data-action="text-style-remove" data-style="' + escapeHtml(id) + '" title="' + escapeHtml(ui('editor.styleRemove', { name: label })) + '" aria-label="' + escapeHtml(ui('editor.styleRemove', { name: label })) + '">×</button></span>' : tile;
      }).join('');
      return editorGallery.group(ui('editor.textStyles'), tiles) + '<button class="text-style-add" data-action="text-style-new" title="' + escapeHtml(ui('editor.styleSaveTooltip')) + '">' + escapeHtml(ui('editor.styleSave')) + '</button>';
    },
    /** The Copy style and Paste style buttons. */
    styleButtonsHtml() {
      return '<div class="editor-buttons"><button data-action="copy-style" data-ui="editor.copyStyle" data-ui-title="editor.copyStyleTooltip"></button>' +
        '<button data-action="paste-style"' + (this.copiedStyle ? '' : ' disabled') + ' data-ui="editor.pasteStyle" data-ui-title="editor.pasteStyleTooltip"></button></div>';
    },

    /* ---- Text size keys: one step of the Style sizes (normal = 100%) ---- */
    stepTextSize(direction) {
      const sizes = STYLE_SIZES.map(value => value ? parseFloat(value) : 100).sort((a, b) => a - b);
      const targets = (editorTools.group.length > 1 ? editorTools.group.slice() : [editorCanvas.selected]).map(target => editorCanvas.sizeHolderOf(target));   // (a shape's text: its shape)
      if (this.refuses(targets)) return;
      targets.forEach(target => {   // (after Undo or Redo a cover title has lost its fitted size, which is not saved: fitted again, else its designed size is measured as the unfitted 272 px)
        if (!target.isConnected || !target.matches('.hero h1, .fx-fill-word') || target.style.getPropertyValue('--title-fit')) return;
        const inline = target.style.fontSize;
        target.style.removeProperty('font-size');
        fitHeroTitle(target);
        if (inline) target.style.fontSize = inline;
      });
      const nextOf = target => {
        const now = /%$/.test(textSizeOf(target)) ? parseFloat(textSizeOf(target)) : 100;   // (in % of its own designed size)
        const bigger = sizes.find(size => size > now), smaller = sizes.slice().reverse().find(size => size < now);   // a size in between: the next one
        // (already past the biggest or the smallest step: it stays as it is, A+ never makes it smaller)
        if ((direction > 0 ? bigger : smaller) === undefined) return textSizeOf(target);
        const next = direction > 0 ? bigger : smaller;
        return next === 100 ? '' : next + '%';
      };
      const changes = targets.map(target => [target, nextOf(target)]).filter(([target, size]) => size !== textSizeOf(target));
      if (!changes.length) return;   // already the biggest (smallest): no empty undo step
      editor.nextLabel = ui(direction > 0 ? 'editor.historyBigger' : 'editor.historySmaller');
      try {
        editorCanvas.change(() => changes.forEach(([target, size]) => {
          writeTextSize(target, size);
          if (!target.getAttribute('style')) target.removeAttribute('style');
        }));
      } finally { editor.nextLabel = null; }
    },

    /* ======== APPEARANCE ======== */

    /* ---- Speed of appearing (Element tab, How it appears) ---- */
    speedOf(element) { return element.style.getPropertyValue('animation-duration').trim() || element.style.getPropertyValue('transition-duration').trim(); },
    /** Rising in with the slide is an animation; appearing on a click is a transition. */
    speedProperty(element) { return element.hasAttribute('data-reveal-step') ? 'transition-duration' : 'animation-duration'; },
    /** The Speed field of how `element` appears (a value written by hand in the file is listed too). */
    speedFieldHtml(element) {
      const current = this.speedOf(element);
      const choices = APPEAR_SPEEDS.slice();
      if (current && !choices.some(([value]) => value === current)) choices.push([current, '']);   // written by hand in the file
      return editor.field('editor.speed', '<select data-element-field="speed">' + choices.map(([value, label]) =>
        '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label ? ui(label) : value) + '</option>').join('') + '</select>');
    },
    /** Only the property of how it appears (see speedProperty); '' removes it. */
    setSpeed(element, value) {
      const own = this.speedProperty(element);
      ['animation-duration', 'transition-duration'].forEach(name => { if (value && name === own) element.style.setProperty(name, value); else element.style.removeProperty(name); });
      if (!element.getAttribute('style')) element.removeAttribute('style');
    },

    /* ---- Easing of appearing (Element tab, How it appears) ---- */
    easeProperty(element) { return element.hasAttribute('data-reveal-step') ? 'transition-timing-function' : 'animation-timing-function'; },
    /** The easing of how `element` appears, from its own style ('' when the slide's CSS decides). */
    easeOf(element) { return element.style.getPropertyValue('animation-timing-function').trim() || element.style.getPropertyValue('transition-timing-function').trim(); },
    /** The Movement field of how `element` appears (a value written by hand in the file is listed too). */
    easeFieldHtml(element) {
      const current = this.easeOf(element);
      const choices = APPEAR_EASINGS.slice();
      if (current && !choices.some(([value]) => value === current)) choices.push([current, '']);   // written by hand in the file
      return editor.field('editor.ease', '<select data-element-field="ease">' + choices.map(([value, label]) =>
        '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label ? ui(label) : value) + '</option>').join('') + '</select>');
    },
    /** Only the property of how it appears (see easeProperty); '' removes it. */
    setEase(element, value) {
      const own = this.easeProperty(element);
      ['animation-timing-function', 'transition-timing-function'].forEach(name => { if (value && name === own) element.style.setProperty(name, value); else element.style.removeProperty(name); });
      if (!element.getAttribute('style')) element.removeAttribute('style');
    },

    /* ---- Copy appearance (How it appears): the way, effect, speed and easing ---- */
    appearOf(element) {
      return { mode: element.hasAttribute('data-reveal-step') ? 'click' : element.classList.contains('reveal') ? 'slide' : 'always',
        step: element.getAttribute('data-reveal-step') || '', effect: element.getAttribute('data-reveal-effect') || '', speed: this.speedOf(element), ease: this.easeOf(element) };
    },
    /** Copy how it appears: keeps the appearing of the selected element (not one made by an animation). */
    copyAppear() {
      const element = editorCanvas.selected;
      if (!element) return;
      if (element.hasAttribute('data-animation')) { showToast(ui('editor.appearByAnimation')); return; }
      this.copiedAppear = this.appearOf(element);
      showToast(ui('editor.appearCopied'));
      editor.renderPanel();
    },
    /** Paste how it appears: gives the copied appearing to the selected elements, as one undo step. */
    pasteAppear() {
      const source = this.copiedAppear;
      if (!source) { showToast(ui('editor.noAppearCopied')); return; }
      const all = editorTools.group.length > 1 ? editorTools.group.slice() : [editorCanvas.selected].filter(Boolean);
      const targets = all.filter(target => !target.hasAttribute('data-animation'));   // its own animation decides how it appears
      if (!targets.length) { showToast(ui('editor.appearByAnimation')); return; }
      if (this.refuses(targets)) return;
      editorCanvas.change(() => targets.forEach(target => {
        editorCanvas.setAppear(target, source.mode);
        if (source.mode === 'click') {
          if (source.step) target.setAttribute('data-reveal-step', source.step);   // the same click
          if (source.effect && editorCanvas.effectFits(target, source.effect)) target.setAttribute('data-reveal-effect', source.effect); else target.removeAttribute('data-reveal-effect');   // (a tick only on a point of a list)
        }
        this.setSpeed(target, source.mode === 'always' ? '' : source.speed);
        this.setEase(target, source.mode === 'always' ? '' : source.ease);
      }), { rerender: true });
      showToast(ui('editor.appearPasted', { count: targets.length }) + (targets.length < all.length ? ' ' + ui('editor.appearSkipped', { count: all.length - targets.length }) : ''));
    },
    /** The Copy and Paste buttons of how it appears. */
    appearButtonsHtml() {
      return '<div class="editor-buttons"><button data-action="copy-appear" data-ui="editor.copyAppear" data-ui-title="editor.copyAppearTooltip"></button>' +
        '<button data-action="paste-appear"' + (this.copiedAppear ? '' : ' disabled') + ' data-ui="editor.pasteAppear" data-ui-title="editor.pasteAppearTooltip"></button></div>';
    },

    /* ---- Preview how one element appears (▶ Preview) ---- */
    previewButtonHtml() {
      return '<div class="editor-buttons"><button data-action="preview-appear" data-ui="editor.previewAppear" data-ui-title="editor.previewAppearTooltip"></button></div>';
    },
    /** The @keyframes rule called `name`, as keyframes for element.animate (null when there is none). */
    keyframesNamed(name) {
      for (const sheet of Array.from(document.styleSheets)) {
        let rules;
        try { rules = sheet.cssRules; } catch (e) { continue; }
        const rule = Array.from(rules).find(item => item instanceof CSSKeyframesRule && item.name === name);
        if (!rule) continue;
        const frames = [];
        Array.from(rule.cssRules).forEach(frame => frame.keyText.split(',').forEach(key => {
          const offset = key.trim() === 'from' ? 0 : key.trim() === 'to' ? 1 : parseFloat(key) / 100;
          const values = { offset };
          for (let i = 0; i < frame.style.length; i++) {
            const property = frame.style[i];
            values[property.replace(/-([a-z])/g, (whole, letter) => letter.toUpperCase())] = frame.style.getPropertyValue(property);
          }
          frames.push(values);
        }));
        frames.sort((a, b) => a.offset - b.offset);
        return frames.length ? frames : null;
      }
      return null;
    },
    /** A CSS list split at its top-level commas ("linear(0, .2 4%, 1), ease" is two items). */
    listOf(value) {
      const items = [];
      let depth = 0, start = 0;
      for (let i = 0; i < value.length; i++) {
        if (value[i] === '(') depth++;
        else if (value[i] === ')') depth--;
        else if (value[i] === ',' && depth === 0) { items.push(value.slice(start, i).trim()); start = i + 1; }
      }
      items.push(value.slice(start).trim());
      return items;
    },
    /** A CSS time ('300ms', '0.3s') in milliseconds. */
    toMs(value) { return /ms$/.test(value) ? parseFloat(value) : (parseFloat(value) || 0) * 1000; },
    /** Plays how the element appears, with what the slide's CSS gives it (read from the invisible copy, section 19):
        with the slide its @keyframes; on a click each changing property with its own duration, easing and delay. */
    previewAppear(element) {
      if (!element || !editorCanvas.scene || !editorCanvas.scene.contains(element) || element.hasAttribute('data-animation') || editorTools.playStep >= 0) return;
      const mode = this.appearOf(element).mode;
      if (mode === 'always') return;
      if (mode !== 'slide' && element.getAttribute('data-reveal-effect') === 'tick') {   // Gets ticked: its ✓ pops into the box (the ::before)
        try { element.animate([{ scale: .6 }, { scale: 1.2 }, { scale: 1 }], { pseudoElement: '::before', duration: 400, easing: 'ease-out' }); } catch (error) { /* an older browser: it stays ticked */ }
        return;
      }
      if (mode !== 'slide' && element.getAttribute('data-reveal-effect') === 'circled') {   // Gets circled: its ring (the ::after) draws itself
        try { element.animate({ '--circle-drawn': ['0%', '100%'] }, { pseudoElement: '::after', duration: 900, easing: 'cubic-bezier(.2, .75, .2, 1)' }); } catch (error) { /* an older browser: the ring stays whole */ }
        return;
      }
      editorTools.makeTimingProbe();
      const probe = editorTools.timingProbe;
      let copy = probe && probe.scene;
      for (const index of editorCanvas.pathOf(element)) copy = copy && copy.children[index];
      if (!copy) return;
      const parts = mode === 'slide' ? this.slideAppearParts(copy) : this.clickAppearParts(copy);
      if (!parts.length || !parts.some(part => part.duration > 0)) { showToast(ui('editor.previewNothing')); return; }
      this.playPreview(element, parts);
    },
    /** How the copy `copy` appears with the slide: its first @keyframes, as [{ keyframes, duration, easing, delay }] (empty: none). */
    slideAppearParts(copy) {
      const style = getComputedStyle(copy);
      const names = this.listOf(style.animationName), durations = this.listOf(style.animationDuration), easings = this.listOf(style.animationTimingFunction);
      const keyframes = this.keyframesNamed(names[0]);
      return keyframes ? [{ keyframes, duration: this.toMs(durations[0]), easing: easings[0], delay: 0 }] : [];
    },
    /** How the copy `copy` appears on its click: an effect that is an animation, and each property that changes when it is revealed,
        with its own transition (duration, easing, delay), as [{ keyframes, duration, easing, delay }]. */
    clickAppearParts(copy) {
      const camel = name => name.replace(/-([a-z])/g, (whole, letter) => letter.toUpperCase());
      const parts = [];
      const style = getComputedStyle(copy);
      const known = ['opacity', 'transform', 'filter', 'color', 'background-color', 'background-size', 'clip-path'];   // (clip-path: Wipes in)
      const timings = transitionTimings({ properties: this.listOf(style.transitionProperty), durations: this.listOf(style.transitionDuration).map(this.toMs),
        easings: this.listOf(style.transitionTimingFunction), delays: this.listOf(style.transitionDelay).map(this.toMs) }, known);
      copy.style.transition = 'none';   // the end values at once, not the start of a transition
      const read = () => { const now = getComputedStyle(copy); const values = {}; known.forEach(name => { values[name] = now.getPropertyValue(name); }); return values; };
      const wasRevealed = copy.classList.contains('is-revealed');
      copy.classList.remove('is-revealed');
      const before = read();
      copy.classList.add('is-revealed');
      const after = read();
      const revealedStyle = getComputedStyle(copy);
      const clickAnimation = { name: this.listOf(revealedStyle.animationName)[0], duration: this.listOf(revealedStyle.animationDuration)[0], easing: this.listOf(revealedStyle.animationTimingFunction)[0] };
      copy.classList.toggle('is-revealed', wasRevealed);
      copy.style.transition = '';
      const clickKeyframes = clickAnimation.name && clickAnimation.name !== 'none' ? this.keyframesNamed(clickAnimation.name) : null;   // an effect that is an animation (Shakes)
      if (clickKeyframes) parts.push({ keyframes: clickKeyframes, duration: this.toMs(clickAnimation.duration), easing: clickAnimation.easing, delay: 0 });
      known.forEach(name => {
        const timing = timings[name];
        if (!timing || !(timing.duration > 0) || before[name] === after[name]) return;
        parts.push({ keyframes: [{ [camel(name)]: before[name] }, { [camel(name)]: after[name] }], duration: timing.duration, easing: timing.easing, delay: timing.delay });
      });
      return parts;
    },
    /** Plays the appearing `parts` on `element` (slowed to at least 400 ms when the system asks for less motion); a newer preview stops it. */
    playPreview(element, parts) {
      const slowedDown = window.matchMedia('(prefers-reduced-motion: reduce)').matches && !root.classList.contains('force-motion');
      this.stopPreview();
      element.classList.add('is-previewing');   // the still rules skip .is-previewing, so the preview can move it
      const animations = parts.map(part => {
        const timing = { duration: Math.max(slowedDown ? 400 : 1, part.duration), delay: part.delay, fill: 'backwards', easing: part.easing || 'ease' };
        try { return element.animate(part.keyframes, timing); }
        catch (e) { delete timing.easing; return element.animate(part.keyframes, timing); }   // an easing the animation cannot take
      });
      const preview = { element, animations };
      this.previewing = preview;
      Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
        if (this.previewing !== preview) return;   // a newer preview (or stopPreview) took over
        element.classList.remove('is-previewing');
        this.previewing = null;
      });
    },

    /* ======== CANVAS ======== */

    /* ---- Grid and Snap (under the canvas) ---- */
