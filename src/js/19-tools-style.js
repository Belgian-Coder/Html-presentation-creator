//@ Section 19: editorTools methods for the Style section and the Slide tab background.
//@ inside: const editorTools = { ... } (from 19-tools-animations)
//@ uses: editor, escapeHtml, editorCanvas, showToast, editorLayers, lookParts, STYLE_COLOURS, flipTargetOf (from 17-editor-core, 03-helpers, 18-editor-canvas, 20-editor-extras, 19-tools-animations, 02-state)
//@ where: editor-only
    /* ---- Style section of the Element tab ---- */
    styleSectionHtml(element, disabled) {
      // several selected: every field shows their common value, or "mixed" (a change gives all of them the new value)
      const members = this.group.length > 1 ? this.group : [element];
      const MIXED = '\u0000mixed';
      const common = (read, list = members) => { const values = list.map(read); return values.every(value => value === values[0]) ? values[0] : MIXED; };
      const mixedOption = current => (current === MIXED ? '<option value="" selected disabled>' + escapeHtml(ui('editor.mixed')) + '</option>' : '');
      const option = (value, label, current) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const size = common(item => textSizeOf(editorCanvas.sizeHolderOf(item)));   // (a shape's text: its shape's size; in % of its own designed size)
      const colour = common(item => item.style.color || '');
      const isOwnColour = !!colour && colour !== MIXED && !hasOwn(STYLE_COLOURS, colour);
      const align = common(item => item.style.textAlign || '');
      const rotate = common(item => parseFloat(item.style.rotate) || 0);
      const shapes = members.filter(item => item.matches('.shape'));
      const placeDisabled = disabled || (editorLayers.isLocked(element) ? ' disabled' : '');   // locked in the Layers tab
      const flatShape = shapes.length > 0 && shapes.every(item => item.matches(LINE_SHAPES));   // nothing to fill; its outline is the line itself
      // the browser writes some values its own way ("0px none" as "0px"): each choice is compared as the browser writes it
      const probe = document.createElement('div');
      const written = (field, value) => { probe.style[field] = ''; probe.style[field] = value; return probe.style[field]; };
      // "As it is" says what that is now (one element selected): "As it is (Bold)", "As it is (1.3)", "As it is (24 px)"
      const computed = members.length === 1 ? getComputedStyle(element) : null;
      const pixels = value => Math.round(parseFloat(value) || 0);
      const nowOf = field => {
        if (!computed) return '';
        const value = computed[field] || '', fontSize = parseFloat(computed.fontSize) || 1;
        if (field === 'fontFamily') return value.split(',')[0].replace(/["']/g, '').trim();
        if (field === 'fontWeight') return ui(Number(value) >= 600 ? 'editor.weightBold' : 'editor.weightNormal');
        if (field === 'fontStyle') return ui(/italic|oblique/.test(value) ? 'editor.styleItalic' : 'editor.styleUpright');
        if (field === 'lineHeight') return value === 'normal' ? '' : String(Math.round(parseFloat(value) / fontSize * 100) / 100);
        if (field === 'textTransform') return ui(value === 'uppercase' ? 'editor.caseUpper' : 'editor.caseAsTyped');
        if (field === 'letterSpacing') return value === 'normal' || !parseFloat(value) ? '' : Math.round(parseFloat(value) / fontSize * 100) / 100 + 'em';
        if (field === 'columnCount') return value === 'auto' ? '1' : value;
        if (field === 'padding') return pixels(computed.paddingTop) ? pixels(computed.paddingTop) + ' px' : ui('editor.paddingNone');
        if (field === 'borderRadius') {   // (a radius in % stays a %: 50 % and more is a circle)
          const radius = computed.borderTopLeftRadius;
          if (/%/.test(radius)) return parseFloat(radius) >= 50 ? ui('editor.cornersCircle') : Math.round(parseFloat(radius)) + ' %';
          return pixels(radius) ? pixels(radius) + ' px' : ui('editor.cornersSquare');
        }
        if (field === 'border') return pixels(computed.borderTopWidth) && computed.borderTopStyle !== 'none' ? pixels(computed.borderTopWidth) + ' px' : ui('editor.edgeNone');
        return '';
      };
      const choice = (field, label) => {
        const current = common(item => item.style[field] || '');
        const chosen = current === MIXED ? MIXED : ((STYLE_CHOICES[field].find(([value]) => value === current || (value && written(field, value) === current)) || [current])[0]);
        const now = current === '' ? nowOf(field) : '';
        return editor.field(label, '<select data-tool-field="' + field + '"' + disabled + '>' + mixedOption(current) +
          STYLE_CHOICES[field].map(([value, text]) => option(value, (/^editor\./.test(text) ? ui(text) : text) + (value === '' && now ? ' (' + now + ')' : ''), chosen)).join('') + '</select>');
      };
      // a picture, a video or a QR code has no words: no text size, font, colour, alignment … for it (only what it can use)
      const textual = !members.every(item => item.matches('img, video, .image-frame, .video-frame, .qr-code'));
      // a shape without words: its colour (it draws in it) but no text size, alignment or text options
      const wordless = members.every(item => item.matches('.icon-art') || (item.matches('.shape') && !item.querySelector(':scope > .shape-text')));
      // More text options (font, weight, slant, line height, capitals, letter spacing, columns, text fill, up or down in its box):
      // folded under a line of its own, open when one of them is used here or when it was opened last (editorTools.moreTextOpen)
      const moreTextUsed = members.some(item => ['fontFamily', 'fontWeight', 'fontStyle', 'lineHeight', 'textTransform', 'letterSpacing', 'columnCount', 'alignContent'].some(name => item.style[name]) ||
        item.style.getPropertyValue('--text-gradient').trim() || item.style.getPropertyValue('--text-outline').trim());
      const shadow = common(item => item.style.getPropertyValue('--element-shadow').trim());
      const opacity = common(item => item.style.getPropertyValue('--element-opacity').trim());
      const gradient = common(item => item.style.getPropertyValue('--text-outline').trim() ? 'outline' : item.style.getPropertyValue('--text-gradient').trim());
      const boxFill = common(item => item.style.backdropFilter ? 'frosted' : item.style.backgroundColor || '');
      const fill = common(item => item.style.getPropertyValue('--shape-fill').trim(), shapes), stroke = common(item => item.style.getPropertyValue('--shape-stroke').trim(), shapes);
      return '<h4 data-ui="editor.sectionStyle"></h4>' + (members.length > 1 ? '<p class="editor-note is-tip">' + escapeHtml(ui('editor.styleForAll', { count: members.length })) + '</p>' : '') + (this.textOf(element) ? editorLayers.textStylesHtml(element, disabled) : '') + (textual ? '<div class="editor-row">' +   // text styles (section 20)
        (wordless ? '' : editor.field('editor.textSize', '<select data-tool-field="fontSize"' + disabled + '>' + mixedOption(size) + STYLE_SIZES.map(value => option(value, value || ui('editor.sizeNormal') + (computed && size === '' ? ' (' + pixels(getComputedStyle(editorCanvas.sizeHolderOf(element)).fontSize) + ' px)' : ''), size)).join('') +
          (size && size !== MIXED && !STYLE_SIZES.includes(size) ? option(size, size, size) : '') + '</select>')) +   // (a size of its own, e.g. from Fit the text to its box)
        editor.field('editor.colour', '<select data-tool-field="color"' + disabled + '>' + mixedOption(colour) + Object.keys(STYLE_COLOURS).map(value => option(value, ui(STYLE_COLOURS[value]), colour)).join('') +
          option('custom', ui('editor.colourCustom'), isOwnColour ? 'custom' : '') + '</select>') +
        (isOwnColour ? editor.field('editor.colourPick', '<input type="color" data-tool-field="colorCustom"' + disabled + ' value="' + (this.toHex(colour) || '#ffffff') + '">') : '') +
        '</div>' + this.usedColoursHtml(disabled) + (window.EyeDropper ? '<div class="editor-buttons"><button data-action="pick-colour"' + disabled + ' data-ui="editor.pickColour" data-ui-title="editor.pickColourTooltip"></button></div>' : '') : '') +
        '<div class="editor-row">' +
        (textual && !wordless ? editor.field('editor.align', '<select data-tool-field="textAlign"' + disabled + '>' + mixedOption(align) + ['', 'left', 'center', 'right'].map(value => option(value, ui('editor.align' + (value || 'default').replace(/^./, c => c.toUpperCase())), align)).join('') + '</select>') : '') +
        editor.field('editor.rotate', '<input type="number" min="-360" max="360" step="1" data-tool-field="rotate"' + disabled + (rotate === MIXED ? ' value="" placeholder="' + escapeHtml(ui('editor.mixed')) + '"' : ' value="' + rotate + '"') + '>') +
        '</div>' +
        // ★ one click: an edge, a light tint and a glow in the accent colour (again: off)
        (members.length === 1 && textual && !wordless ? '<div class="editor-buttons"><button data-action="stand-out"' + disabled + ' aria-pressed="' + element.hasAttribute('data-stand-out') + '" data-ui="editor.standOut" data-ui-title="editor.standOutTooltip"></button></div>' : '') +
        (members.length === 1 && this.canFitText(element) ? '<div class="editor-buttons"><button data-action="fit-text"' + disabled + ' data-ui="editor.fitText" data-ui-title="editor.fitTextTooltip"></button></div>' +
          '<label class="editor-check"><input type="checkbox" data-tool-field="keepFitting"' + disabled + (element.hasAttribute('data-fit-text') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.keepFitting')) + '</span></label>' : '') +
        (textual && !wordless ? '<details class="editor-more-text"' + (moreTextUsed || this.moreTextOpen ? ' open' : '') + '><summary>' + escapeHtml(ui('editor.moreTextOptions')) + '</summary>' +
          '<div class="editor-row">' + choice('fontFamily', 'editor.font') + choice('fontWeight', 'editor.weight') + '</div>' +
          '<div class="editor-row">' + choice('fontStyle', 'editor.italic') + choice('lineHeight', 'editor.lineHeight') + choice('textTransform', 'editor.case') + '</div>' +
          (members.every(item => this.canFillText(item)) ? '<div class="editor-row">' + editor.field('editor.textFill', '<select data-tool-field="textGradient"' + disabled + '>' + mixedOption(gradient) + TEXT_GRADIENTS.map(([value, label]) => option(value, ui(label), gradient)).join('') + '</select>') + '</div>' : '') +
          '<div class="editor-row">' + choice('letterSpacing', 'editor.letterSpacing') +
          // (Text columns: a block of text or a list; a grid or flex block lays its items out itself)
          (members.every(item => item.matches('.big-list') || !/grid|flex/.test(getComputedStyle(item).display)) && !shapes.length ? choice('columnCount', 'editor.columns') : '') +
          (shapes.length ? '' : choice('alignContent', 'editor.valign')) + '</div></details>' : '') +
        (shapes.length || members.some(item => item.matches('.icon-badge, .icon-art, .image-frame[data-frame], .video-frame[data-frame]')) ? '' : '<div class="editor-row">' + choice('border', 'editor.edge') + choice('padding', 'editor.padding') + '</div>' +
          '<div class="editor-row">' +
          // (no Box with Text fill, whose letters the background would fill, nor with the Highlight effect, whose tint it would hide)
          (members.some(item => item.style.getPropertyValue('--text-gradient').trim() || item.style.getPropertyValue('--text-outline').trim() || item.getAttribute('data-reveal-effect') === 'highlight') ? '' : editor.field('editor.box', '<select data-tool-field="boxFill"' + disabled + '>' + mixedOption(boxFill) + BOX_FILLS.map(([value, label]) => option(value, ui(label), boxFill)).join('') + '</select>')) + '</div>') +   // (a box: its text up, middle or down, room inside, a background)
        '<div class="editor-row">' + (shapes.length === members.length || members.every(item => item.matches('.icon-art')) ? '' : choice('borderRadius', 'editor.corners')) +   // (a shape draws itself: no corners)

          editor.field('editor.shadow', '<select data-tool-field="shadow"' + disabled + '>' + mixedOption(shadow) + SHADOWS.map(([value, label]) => option(value, ui(label), shadow)).join('') + '</select>') +
        editor.field('editor.opacity', '<select data-tool-field="opacity"' + disabled + '>' + mixedOption(opacity) + OPACITIES.map(value => option(value, value ? Math.round(Number(value) * 100) + ' %' : ui('editor.opacityFull'), opacity)).join('') + '</select>') + '</div>' +
        (shapes.length ? '<div class="editor-row">' + (flatShape ? '' :
          editor.field('editor.shapeFill', '<select data-tool-field="shapeFill"' + disabled + '>' + mixedOption(fill) + SHAPE_FILLS.map(([value, label]) => option(value, ui(label), fill)).join('') + '</select>')) +
          editor.field(flatShape ? 'editor.shapeThickness' : 'editor.shapeStroke', '<select data-tool-field="shapeStroke"' + disabled + '>' + mixedOption(stroke) +
            SHAPE_STROKES.filter(([value]) => !(flatShape && value === '0px')).map(([value, label]) => option(value, ui(label), stroke)).join('') + '</select>') + '</div>' +
          (members.length === 1 && element.matches('.shape[data-connect]') ? '<label class="editor-check"><input type="checkbox" data-tool-field="connectFollow" checked' + disabled + '><span>' + escapeHtml(ui('editor.connectFollow')) + '</span></label>' : '') +
          (members.length === 1 && element.matches('.shape') && (element.querySelector(':scope > .shape-text') || !element.matches(LINE_SHAPES)) ? '<div class="editor-buttons">' + (element.querySelector(':scope > .shape-text')
            ? '<button data-action="shape-text-remove"' + disabled + ' data-ui="editor.shapeTextRemove"></button>' : '<button data-action="shape-text-add"' + disabled + ' data-ui="editor.shapeTextAdd"></button>') + '</div>' : '') +
          (members.length === 1 && element.matches('.shape') ? editor.field('editor.shapeKind', '<select data-tool-field="shapeKind"' + disabled + '>' +
            Object.keys(SHAPES).map(kind => option(kind, ui('editor.shapeKind_' + kind), element.getAttribute('data-shape') || '')).join('') + '</select>') : '') +
          '<label class="editor-check"><input type="checkbox" data-tool-field="shapeDraw"' + disabled + (shapes.every(item => item.hasAttribute('data-draw')) ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.shapeDraw')) + '</span></label>' : '') +
        (members.length === 1 && element.matches('.icon-badge') ? '<p class="editor-note is-tip" data-ui="editor.iconPick"></p><div class="editor-buttons editor-icons">' +
          ICONS.map(icon => '<button data-action="set-icon" data-icon="' + icon + '"' + disabled + (element.textContent.trim() === icon ? ' class="is-current"' : '') + ' aria-label="' + icon + '">' + icon + '</button>').join('') + '</div>' : '') +
        (members.every(item => item.matches('.icon-art')) ? editorIcons.panelHtml(members, disabled) : '') +   // an icon of the library (section 19b)
        (members.every(item => flipTargetOf(item)) ? '<div class="editor-buttons"><button data-action="flip-x"' + disabled + ' data-ui="editor.flipX"></button><button data-action="flip-y"' + disabled + ' data-ui="editor.flipY"></button></div>' : '') +
        (editorCanvas.isFree(element) ? '<div class="editor-buttons"><button data-action="to-front"' + placeDisabled + ' data-ui="editor.toFront"></button><button data-action="layer-forward"' + placeDisabled + ' data-ui="editor.layerForward" data-ui-title="cmd.layerForward"></button>' +
          '<button data-action="layer-back"' + placeDisabled + ' data-ui="editor.layerBack" data-ui-title="cmd.layerBack"></button><button data-action="to-back"' + placeDisabled + ' data-ui="editor.toBack"></button></div>' : '') +
        (editorCanvas.isFree(element) && members.length === 1 && !element.hasAttribute('data-group') ? '<p class="editor-note" data-ui="editor.repeatNote"></p><div class="editor-buttons">' +   // Repeat in a row (copies side by side)
          [2, 3, 4, 5].map(count => '<button data-action="repeat-row" data-count="' + count + '"' + placeDisabled + ' title="' + escapeHtml(ui('editor.repeatRowTooltip')) + '">→ × ' + count + '</button>').join('') + '</div><div class="editor-buttons">' +
          [2, 3, 4].map(count => '<button data-action="repeat-column" data-count="' + count + '"' + placeDisabled + ' title="' + escapeHtml(ui('editor.repeatColumnTooltip')) + '">↓ × ' + count + '</button>').join('') + '</div>' : '') +
        (editorCanvas.isFree(element) && members.length === 1 ? '<p class="editor-note">' + escapeHtml(ui('editor.alignOnSlide')) + '</p><div class="editor-buttons editor-align-slide">' +   // one element: lined up on the slide
          ['left', 'centre', 'right', 'top', 'middle', 'bottom'].map(edge => '<button data-action="align-' + edge + '"' + placeDisabled + ' data-ui="editor.align' + edge.replace(/^./, c => c.toUpperCase()) + 's"></button>').join('') + '</div>' +
          (element.hasAttribute('data-group') ? '' : '<p class="editor-note" data-ui="editor.fillNote"></p><div class="editor-buttons editor-fill">' + FILL_AREAS.map(area => '<button data-action="fill-' + area + '"' + placeDisabled + ' data-ui="editor.fill_' + area + '"></button>').join('') + '</div>') : '') +
        editorLayers.styleButtonsHtml(disabled) +   // Copy style / Paste style (section 20)
        this.copyToSlidesHtml(members, disabled);
    },
    /** ⧉ Copy to other slides…: freely placed elements (a badge, a logo, a shape) onto the slides you tick, in the same place. */
    copyToSlidesHtml(members, disabled) {
      if (!members.every(item => editorCanvas.isFree(item))) return '';
      if (this.copyToOpen && this.copyToKey !== this.copyToKeyNow()) { this.copyToOpen = false; this.copyToTicked = new Set(); }   // another slide or element: closed again
      if (!this.copyToOpen) return '<div class="editor-buttons"><button data-action="copy-to-open"' + disabled + ' data-ui="editor.copyToSlides" data-ui-title="editor.copyToSlidesTooltip"></button></div>';
      const others = editor.modelScenes().filter(scene => scene !== editor.selected && !isScriptedSlide(scene));   // (not a slide with its own script: the editor leaves those as they are)
      return '<h4 data-ui="editor.copyToSlides"></h4><div class="editor-copy-to">' +
        '<label class="editor-check"><input type="checkbox" data-copy-all' + (others.length && others.every(scene => this.copyToTicked.has(scene.getAttribute('data-name'))) ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.copyToAll')) + '</span></label>' +
        others.map(scene => '<label class="editor-check"><input type="checkbox" data-copy-slide="' + escapeHtml(scene.getAttribute('data-name')) + '"' + (this.copyToTicked.has(scene.getAttribute('data-name')) ? ' checked' : '') + '><span>' +
          escapeHtml(scene.getAttribute('data-title') || scene.getAttribute('data-name')) + '</span></label>').join('') + '</div>' +
        '<div class="editor-buttons"><button data-action="copy-to-run" data-ui="editor.copyToRun"></button><button data-action="copy-to-cancel" data-ui="editor.cancel"></button></div>';
    },
    /** Which slide and element the list was opened for (it closes when that changes). */
    copyToKeyNow() { return (editor.selected && editor.selected.getAttribute('data-name')) + '|' + String(editorCanvas.selectedPath); },
    copyToSlides() {
      const element = editorCanvas.selected;
      const members = this.group.length > 1 ? this.inDocumentOrder(this.group) : element ? [element] : [];
      const body = editor.element.querySelector('.editor-panel-body');
      const names = Array.from(this.copyToTicked);   // (kept while the panel redraws)
      if (!body) return;
      if (!members.length || !members.every(item => editorCanvas.isFree(item))) return;
      if (!names.length) { showToast(ui('editor.copyToNone')); return; }
      const assets = editor.modelAssets();
      const html = members.map(member => this.copyHtml(member, assets, {})).join('');
      const scenes = editor.modelScenes().filter(scene => names.includes(scene.getAttribute('data-name')));
      editor.nextLabel = ui('editor.copyToSlides');
      editor.edit(() => scenes.forEach(scene => {
        const template = document.createElement('template');
        template.innerHTML = html;
        Array.from(template.content.children).forEach(block => {
          editorLayers.unmark(block);   // a copy starts unlocked and visible
          const copy = editor.model.importNode(block, true);
          const notes = scene.querySelector(':scope > .speaker-notes');
          const before = notes && notes.previousSibling && notes.previousSibling.nodeType === Node.TEXT_NODE ? notes.previousSibling : notes;
          scene.insertBefore(editor.model.createTextNode('\n    '), before);
          scene.insertBefore(copy, before);
          editorCode.adoptRules(copy, scene);   // its own rules (Code tab), on that slide too
        });
        this.closeClickGaps(scene);   // a copy that appears on click 3 on a slide with no clicks: on click 1 there
        editor.changed(scene);
      }));
      editor.nextLabel = null;
      this.copyToOpen = false;
      this.copyToTicked = new Set();
      editor.renderPanel();
      showToast(ui('editor.copyToDone', { count: scenes.length }));
    },
    /** Fit the text to its box: a text placed freely with a height of its own gets the largest size (in %) at which
        all of it fits inside its box (bigger when there is room, smaller when it runs out). */
    canFitText(element) {
      return !!element && editorCanvas.isFree(element) && editorCanvas.freeValue(element, '--h') > 0 && !!this.textOf(element) && !element.matches('.shape, .icon-badge, .icon-art, .group, img, video, .image-frame, .video-frame');
    },
    /** The largest size (in %) at which all of the element's text fits in its box, or null when even a fifth does not. */
    bestFitSize(element) {
      if (!element.getClientRects().length || !element.clientHeight) return null;   // hidden (or no box): nothing to measure
      const before = element.style.fontSize;
      const fits = percent => {
        element.style.fontSize = percent + '%';
        return element.scrollHeight <= element.clientHeight + 1 && element.scrollWidth <= element.clientWidth + 1;
      };
      let low = 20, high = 800;   // (between a fifth and eight times its usual size)
      const room = fits(low);
      if (room) while (high - low > 1) { const middle = Math.floor((low + high) / 2); if (fits(middle)) low = middle; else high = middle; }
      element.style.fontSize = before;   // (only measured here)
      return room ? low + '%' : null;   // (always a size of its own: without one it would take its CSS size, which can differ from 100%)
    },
    /** Keep fitting (data-fit-text): after typing in it or resizing it, the text gets its best size again (no message;
        part of that same change). True when its size changed. */
    refit(element) {
      if (!element || !element.hasAttribute('data-fit-text') || !this.canFitText(element)) return false;
      if (/^shrink/.test(element.getAttribute('data-fit-text'))) return this.refitShrinking(element);   // (new text boxes: only smaller, down to half)
      const size = this.bestFitSize(element);
      if (!size || size === element.style.fontSize) return false;
      element.style.fontSize = size;
      rememberTextSize(element);   // (fitted: remembered as a % of its own size)
      return true;
    },
    fitText() {
      const element = editorCanvas.selected;
      if (!this.canFitText(element)) return;
      if (editorCanvas.locked()) { showToast(ui('editor.scriptedNote')); return; }
      const before = element.style.fontSize;
      const size = this.bestFitSize(element);
      if (!size) { showToast(ui('editor.fitTextNoRoom')); return; }
      if (size === before) { showToast(ui('editor.fitTextDone')); return; }
      editor.nextLabel = ui('editor.fitText');
      try {
        editorCanvas.change(() => { element.style.fontSize = size; rememberTextSize(element); if (!element.getAttribute('style')) element.removeAttribute('style'); });
      } finally { editor.nextLabel = null; }
      showToast(ui('editor.fitTextDone'));
    },
    /** Flip across (x) or up-down (y): its picture mirrored (--flip-x / --flip-y: -1, css/05), again to undo it; the selection, or all of a group. */
    flip(axis) {
      const element = editorCanvas.selected;
      if (!element || editorCanvas.locked()) return;
      const chosen = this.group.length > 1 ? this.group.slice() : [element];
      if (!chosen.every(item => flipTargetOf(item))) { showToast(ui('editor.flipNotText')); return; }
      const targets = Array.from(new Set(chosen.map(flipTargetOf)));
      if (editorLayers.refuses(targets)) return;
      editorCanvas.change(() => targets.forEach(item => {
        const property = axis === 'x' ? '--flip-x' : '--flip-y';
        if (item.style.getPropertyValue(property).trim() === '-1') item.style.removeProperty(property); else item.style.setProperty(property, '-1');
        if (!item.getAttribute('style')) item.removeAttribute('style');
      }));
    },
    /** Text fill is for a text itself: not a box with a background of its own (a card would lose it), not the Highlight
        or Strike click effects (they colour the text themselves). */
    canFillText(item) {
      if (!this.textOf(item) || ['highlight', 'strike', 'underline'].includes(item.getAttribute('data-reveal-effect'))) return false;
      const style = getComputedStyle(item);
      if (item.style.getPropertyValue('--text-outline').trim()) return true;   // (to take Outline off again)
      return style.backgroundImage === 'none' || !!item.style.getPropertyValue('--text-gradient') ? /rgba\(.*,\s*0\)|transparent/.test(style.backgroundColor) : false;
    },
    /** Image fit (Element tab, Image). */
    imageFitHtml(image, disabled) {
      const fit = image.style.objectFit || '';
      const option = (value, label) => '<option value="' + value + '"' + (value === fit ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>';
      // the focus: which part of the image stays in view when it is cut (cover) or where it sits (contain); plain object-position
      const focus = image.style.objectPosition || '';
      const focusOption = ([value, label]) => '<option value="' + escapeHtml(value) + '"' + (value === focus ? ' selected' : '') + '>' + escapeHtml(/^editor\./.test(label) ? ui(label) : label) + '</option>';
      const focusChoices = IMAGE_FOCUS.concat(focus && !IMAGE_FOCUS.some(([value]) => value === focus) ? [[focus, focus]] : []);   // written by hand
      const zoom = this.imageZoomOf(image);
      const zoomChoices = IMAGE_ZOOMS.concat(zoom && !IMAGE_ZOOMS.includes(zoom) ? [zoom] : []);   // written by hand
      const zoomOption = value => '<option value="' + value + '"' + (value === zoom ? ' selected' : '') + '>' + escapeHtml(value === 'custom' ? ui('editor.zoomCustom') : value ? value + '%' : ui('editor.zoomWhole')) + '</option>';
      return editor.field('editor.imageFit', '<select data-tool-field="objectFit"' + disabled + '>' + option('', 'editor.fitDefault') + option('contain', 'editor.fitContain') + option('cover', 'editor.fitCover') + option('fill', 'editor.fitFill') + '</select>', ui('editor.imageFitNote')) +
        editor.field('editor.imageZoom', '<select data-tool-field="imageZoom"' + disabled + '>' + zoomChoices.map(zoomOption).join('') + '</select>', ui('editor.imageZoomNote')) +
        this.frameFieldHtml(image, disabled) +
        editor.field('editor.imageLook', '<select data-tool-field="imageLook"' + disabled + '>' + IMAGE_LOOKS
          // a duotone is an SVG filter, and Chrome cannot animate a filter list with one in it: not for an image that blurs or glows on its own click
          .filter(([value]) => !(value.startsWith('url(') && value !== lookParts(image).preset && image.matches('[data-reveal-effect="blur"], [data-reveal-effect="glow"]')))
          .map(([value, label]) => '<option value="' + escapeHtml(value) + '"' + (value === lookParts(image).preset ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>',
          lookParts(image).preset.startsWith('url(') ? ui('editor.imageLookDuotoneNote') : '') +
        this.adjustFieldsHtml(image, disabled) +
        (image.parentElement && image.parentElement !== editorCanvas.scene && getComputedStyle(image.parentElement).overflow === 'hidden' && !image.hasAttribute('data-animation') && !image.closest('.screenshot') ?   // (not the screenshot switcher: it moves and zooms its own pictures)   // in a frame that cuts it: room to zoom
          editor.field('editor.kenBurns', '<select data-tool-field="kenBurns"' + disabled + '>' + [['off', 'editor.kenBurnsOff'], ['', 'editor.kenBurnsIn'], ['out', 'editor.kenBurnsOut'], ['left', 'editor.kenBurnsLeft'], ['right', 'editor.kenBurnsRight']]
            .map(([value, label]) => '<option value="' + value + '"' + ((image.hasAttribute('data-ken-burns') ? (['out', 'left', 'right'].includes(image.getAttribute('data-ken-burns')) ? image.getAttribute('data-ken-burns') : '') : 'off') === value ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>') : '') +
        (fit === 'fill' && !zoom ? '' : editor.field('editor.imageFocus', '<select data-tool-field="objectPosition"' + disabled + '>' + focusChoices.map(focusOption).join('') + '</select>', ui('editor.imageFocusNote')));
    },
    /** Brightness, Contrast and Colour sliders (Image section) and, when one is moved, a button that puts all three back. */
    adjustFieldsHtml(image, disabled) {
      const { adjust } = lookParts(image);
      return '<div class="editor-row editor-adjust">' + ADJUSTS.map(([name, label, min, max], index) =>
        editor.field(label, '<input type="range" data-tool-field="adjust-' + name + '" min="' + min + '" max="' + max + '" step="5" value="' + Math.round(adjust[index] * 100) + '"' + disabled + ' title="' + Math.round(adjust[index] * 100) + ' %">')).join('') + '</div>' +
        (adjust.every(part => part === 1) ? '' : '<div class="editor-buttons"><button data-action="adjust-reset"' + disabled + ' data-ui="editor.adjustReset"></button></div>');
    },
    /** While a slider moves: the picture on the canvas follows at once (the canvas is a copy; the change on letting go is the undo step). */
    previewAdjust(input) {
      const element = editorCanvas.selected;
      const image = element && (element.matches('img') ? element : element.querySelector('img'));
      const index = ADJUSTS.findIndex(([name]) => input.dataset.toolField === 'adjust-' + name);
      if (!image || index < 0) return;
      const parts = lookParts(image);
      parts.adjust[index] = Number(input.value) / 100;
      setLook(image, parts.preset, parts.adjust);
      input.title = input.value + ' %';
    },
    /** Frame (Image, Video): a browser window, a phone or a polaroid around a picture or video in its frame (data-frame, css/05). */
    frameFieldHtml(media, disabled) {
      const frame = media.parentElement && media.parentElement.matches('.image-frame, .video-frame') ? media.parentElement : null;
      if (!frame) return '';
      const current = frame.getAttribute('data-frame') || '';
      return editor.field('editor.imageFrame', '<select data-tool-field="imageFrame"' + disabled + '>' +
        [['', 'editor.frameNone'], ['browser', 'editor.frameBrowser'], ['phone', 'editor.framePhone'], ['polaroid', 'editor.framePolaroid']].map(([value, label]) => '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>') +
        (current === 'polaroid' ? editor.field('editor.frameCaption', '<input data-tool-field="frameCaption" maxlength="60"' + disabled + ' value="' + escapeHtml(frame.getAttribute('data-caption') || '') + '">', ui('editor.frameCaptionNote')) : '');
    },
    /** A polaroid's caption, handwritten on its wide bottom edge. The frame cuts what is inside it, so the caption
        cannot be an element in it: it is a picture of the text (an SVG in --caption, css/05). data-caption keeps the
        text itself, for this field. */
    setFrameCaption(frame, text) {
      const caption = String(text || '').trim().slice(0, 60);
      if (!caption) { frame.removeAttribute('data-caption'); frame.style.removeProperty('--caption'); return; }
      const xml = caption.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const fonts = 'Segoe Print, Bradley Hand, Comic Sans MS, cursive';
      // as wide as the text (measured with the same fonts) plus a margin: in a narrow polaroid the whole caption gets smaller
      const measure = (this.captionCanvas || (this.captionCanvas = document.createElement('canvas'))).getContext('2d');
      measure.font = '26px ' + fonts.split(', ').map(font => (/ /.test(font) ? '"' + font + '"' : font)).join(', ');
      const width = Math.ceil(measure.measureText(caption).width) + 48;
      const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + width + " 62' preserveAspectRatio='xMidYMid meet'><text x='" + width / 2 + "' y='41' text-anchor='middle' " +
        "font-family='" + fonts + "' font-size='26' fill='#3b3a36'>" + xml + '</text></svg>';
      frame.setAttribute('data-caption', caption);
      frame.style.setProperty('--caption', 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
    },
    /** The image's zoom in % read back from its object-view-box: inset(top right bottom left); '' = none,
        'custom' = one this field did not write (other units, not the same cut both ways, another function). */
    imageZoomOf(image) {
      const written = (image.style.getPropertyValue('object-view-box') || '').trim();
      if (!written || written === 'none') return '';
      if (image.hasAttribute('data-crop')) return 'custom';   // ✂ Crop made it: not a Zoom
      const match = written.match(/^inset\(([^)]*)\)$/);
      const parts = match ? match[1].trim().split(/\s+/) : [];
      if (!parts.length || parts.length > 4 || parts.some(part => !/^[\d.]+%$|^0$/.test(part))) return 'custom';
      // the browser writes it short, as CSS does: inset(25%) = all four sides, inset(0% 25% 50%) = top, left and right, bottom
      const sides = parts.map(part => parseFloat(part));
      const top = sides[0], right = sides.length > 1 ? sides[1] : top, bottom = sides.length > 2 ? sides[2] : top, left = sides.length > 3 ? sides[3] : right;
      if (Math.abs((top + bottom) - (right + left)) > 0.1) return 'custom';   // a crop, not a zoom
      const shown = 1 - (right + left) / 100;   // the part of the width (and height) still in view
      return shown > 0 && shown < 1 ? String(Math.round(100 / shown)) : '';
    },
    /** Writes the zoom: the part shown is 1/zoom of the width and height, placed by the focus (object-position). */
    setImageView(image, zoom) {
      const factor = parseFloat(zoom) / 100;
      if (!(factor > 1)) { image.style.removeProperty('object-view-box'); return; }
      const [x, y] = (image.style.objectPosition || '50% 50%').split(/\s+/).map(part => clamp(parseFloat(part), 0, 100) / 100);
      const cut = (1 - 1 / factor) * 100;   // % of the image left out, per direction
      const percent = value => (Math.round(value * 100) / 100) + '%';
      const across = Number.isFinite(x) ? x : 0.5, down = Number.isFinite(y) ? y : 0.5;
      image.style.setProperty('object-view-box', 'inset(' + [cut * down, cut * (1 - across), cut * (1 - down), cut * across].map(percent).join(' ') + ')');
    },

    /* ---- Slide tab: background and save as template ---- */
    /** ✓ Check the presentation: loose ends in the file, each [slide, element or null, text]. */
    /** Example text: what Insert and the layouts put in until you type over it ("Topic", "How it works", "Point 3").
        The canvas underlines it (dotted) and Check the presentation lists it. A layout's text is an example only while it
        carries data-sample (set when the layout was added, gone once you type in it): the same words typed on purpose are
        yours. The slide itself carries data-samples from then on, also after its last mark is gone, so it is never matched by
        words again. A slide without data-samples (the stock deck, older editors) is matched by the layout words instead. Insert's place-holders ("Point 3", "New heading") are examples by their words. */
    isSampleElement(element) {
      const text = element ? element.textContent.trim() : '';
      if (!text) return false;
      if (element.closest('[data-sample]')) return true;
      const marked = Array.from(element.querySelectorAll('[data-sample]')).map(node => node.textContent).join('').replace(/\s+/g, '');
      if (marked && marked === text.replace(/\s+/g, '')) return true;   // (all its words are examples)
      // a slide that never had marks (the stock deck, an older editor): matched by words, as before;
      // a slide that has or had them (data-samples): only its marks (and Insert's place-holders) count
      const scene = element.closest('section.scene');
      return this.isSampleText(text, !!scene && (scene.hasAttribute('data-samples') || !!scene.querySelector('[data-sample]')));
    },
    /** Whether a text is an example: one of Insert's place-holders, or (`patternsOnly` false) also a layout's words. */
    isSampleText(text, patternsOnly) {
      text = (text || '').trim();
      if (!text) return false;
      if (!this.samples || this.samples.model !== editor.model) {
        const layoutTexts = new Set();
        editor.templateScenes().forEach(scene => scene.querySelectorAll('*').forEach(element => {
          if (element.children.length || element.closest('.speaker-notes, svg, script, style')) return;
          const words = element.textContent.trim();
          if (words.length >= 3 && !/^[\d\s.,:%+-]+$/.test(words)) layoutTexts.add(words);   // (not a bare number: real numbers look like that)
        }));
        this.samples = { model: editor.model, layoutTexts, patterns: this.placeholderPatterns() };
      }
      return (!patternsOnly && this.samples.layoutTexts.has(text)) || this.samples.patterns.some(pattern => pattern.test(text));
    },
    /** A slide just made from a layout: each of its texts that is still the layout's example gets data-sample. */
    markLayoutSamples(scene) {
      let marked = false;
      scene.querySelectorAll('*').forEach(element => {
        if (element.children.length || element.closest('.speaker-notes, svg, script, style')) return;
        if (this.isSampleText(element.textContent)) { element.setAttribute('data-sample', ''); marked = true; }
      });
      if (marked) scene.setAttribute('data-samples', '');   // (the slide knows it came with examples: what is typed in later is never matched by its words)
    },
    /** Typed in: the text (and any text it is part of or holds) is no longer an example. */
    unmarkSample(element) {
      if (!element || element.nodeType !== Node.ELEMENT_NODE) return;
      [element, ...element.querySelectorAll('[data-sample]')].forEach(node => node.removeAttribute('data-sample'));
      for (let node = element.parentElement; node && !node.matches('section.scene'); node = node.parentElement) node.removeAttribute('data-sample');
    },
    placeholderPatterns() {
      return ['editor.newHeading', 'editor.newText', 'editor.newEyebrow', 'editor.newCardTitle', 'editor.newCardText', 'editor.newQuote', 'editor.newColumnText', 'editor.newStepText',
        'editor.newNumberLabel', 'editor.newAgendaNote', 'editor.newLabel', 'editor.newProgressLabel', 'editor.newCell', 'editor.newPoint', 'editor.newColumn', 'editor.newColumnTitle', 'editor.newStep', 'editor.newMilestone', 'editor.newRow']
        .map(key => new RegExp('^' + ui(key, { number: '\u0000' }).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('\u0000', '\\d+') + '$'));
    },
