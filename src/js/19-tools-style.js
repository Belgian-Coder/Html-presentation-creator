//@ Section 19: editorTools methods for the Style section of the Element tab, arranging, copy to slides and fitting text.
//@ inside: const editorTools = { ... } (from 19-tools-animations-2)
//@ uses: escapeHtml, ui, editor, textSizeOf, editorCanvas, hasOwn, STYLE_COLOURS, LINE_SHAPES, nowOf, STYLE_CHOICES, editorControls, designedFontPx, BOX_FILLS, editorLayers, SHADOWS, TEXT_GRADIENTS, SHAPE_FILLS, SHAPE_STROKES, SHAPES, ICONS, editorIcons, uiIcon, flipTargetOf, FILL_AREAS, showToast, scenes, editorReview, editorCode, rememberTextSize, effects (from 03-helpers, 04-texts, 17-editor-core-editor, 19-tools-animations, 18-editor-canvas, 20-editor-gallery, 18-canvas-controls, 20-editor-extras, 19b-icon-library, 03b-icons, 03c-interface, 02-state, 20e-editor-code, 07-effects-registry, 17-editor-review)
//@ where: editor-only
    /* ---- Style section of the Element tab ---- */
    styleSectionHtml(element) {
      // several selected: every field shows their common value, or "mixed" (a change gives all of them the new value)
      const members = this.group.length > 1 ? this.group : [element];
      const kit = this.styleFieldKit(element, members);
      const { MIXED, common, mixedOption, option, choice, mixedHint } = kit;
      const align = common(item => item.style.textAlign || '');
      const shapes = members.filter(item => item.matches('.shape'));
      // a picture, a video or a QR code has no words: no text size, font, colour, alignment … for it (only what it can use)
      const textual = !members.every(item => item.matches('img, video, .image-frame, .video-frame, .qr-code'));
      // a shape without words: its colour (it draws in it) but no text size, alignment or text options
      const wordless = members.every(item => item.matches('.icon-art, .formula') || (item.matches('.shape') && !item.querySelector(':scope > .shape-text')));
      const shadow = common(item => item.style.getPropertyValue('--element-shadow').trim());
      const opacity = common(item => item.style.getPropertyValue('--element-opacity').trim());
      return '<h4 data-ui="editor.sectionStyle"></h4>' + (members.length > 1 ? '<p class="editor-note is-tip">' + escapeHtml(ui('editor.styleForAll', { count: members.length })) + '</p>' : '') + (this.textOf(element) ? editorLayers.textStylesHtml(element) : '') +   // text styles (section 20)
        (textual && !wordless ? this.styleSizeHtml(kit, element) : '') +
        (textual ? this.styleColourHtml(kit, element) : '') +
        (textual && !wordless ? editor.field('editor.align', '<select data-tool-field="textAlign">' + mixedOption(align) + ['', 'left', 'center', 'right'].map(value => option(value, ui('editor.align' + (value || 'default').replace(/^./, c => c.toUpperCase())), align)).join('') + '</select>') : '') +
        editor.field('editor.opacity', '<input type="number" min="5" max="100" step="5" data-slider="5,100,100" data-unit="%" data-tool-field="opacity" value="' + (opacity === MIXED ? '' : opacity ? Math.round(Number(opacity) * 100) : 100) + '"' + mixedHint(opacity === MIXED ? '' : 1) + '>') +
        '<div class="editor-row">' + (shapes.length === members.length || members.every(item => item.matches('.icon-art')) ? '' : choice('borderRadius', 'editor.corners')) +   // (a shape draws itself: no corners)
          editor.field('editor.shadow', '<select data-tool-field="shadow">' + mixedOption(shadow) + SHADOWS.map(([value, label]) => option(value, ui(label), shadow)).join('') + '</select>') + '</div>' +
        // ★ one click: an edge, a light tint and a glow in the accent colour (again: off)
        (members.length === 1 && textual && !wordless ? '<div class="editor-buttons"><button data-action="stand-out" aria-pressed="' + element.hasAttribute('data-stand-out') + '" data-ui="editor.standOut" data-ui-title="editor.standOutTooltip"></button></div>' : '') +
        (members.length === 1 && this.canFitText(element) ? '<div class="editor-buttons"><button data-action="fit-text" data-ui="editor.fitText" data-ui-title="editor.fitTextTooltip"></button></div>' +
          '<label class="editor-check"><input type="checkbox" data-tool-field="keepFitting"' + (element.hasAttribute('data-fit-text') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.keepFitting')) + '</span></label>' : '') +
        (textual && !wordless ? this.styleMoreTextHtml(kit, members, shapes) : '') +
        this.styleBoxHtml(kit, members, shapes) +
        (shapes.length ? this.shapeStyleHtml(element, members, shapes, kit) : '') +
        (members.length === 1 && element.matches('.icon-badge') ? '<p class="editor-note is-tip" data-ui="editor.iconPick"></p><div class="editor-buttons editor-icons">' +
          ICONS.map(icon => '<button data-action="set-icon" data-icon="' + icon + '"' + (element.textContent.trim() === icon ? ' class="is-current"' : '') + ' aria-label="' + icon + '">' + icon + '</button>').join('') + '</div>' : '') +
        (members.every(item => item.matches('.icon-art')) ? editorIcons.panelHtml(members) : '') +   // an icon of the library (section 19b)
        (members.length === 1 && element.matches('.formula') ? editorFormula.panelHtml(element) : '') +   // a formula: change it, its size (section 19e)
        editorLayers.styleButtonsHtml();   // Copy style / Paste style (section 20)
    },
    /** The helpers the Style section's fields share: the common value of the selected `members` (or MIXED), options, a choice field of STYLE_CHOICES, a grid and a folded group. */
    styleFieldKit(element, members) {
      const MIXED = '\u0000mixed';
      const common = (read, list = members) => { const values = list.map(read); return values.every(value => value === values[0]) ? values[0] : MIXED; };
      const mixedOption = current => (current === MIXED ? '<option value="" selected disabled>' + escapeHtml(ui('editor.mixed')) + '</option>' : '');
      const option = (value, label, current) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      // the browser writes some values its own way ("0px none" as "0px"): each choice is compared as the browser writes it
      const probe = document.createElement('div');
      const written = (field, value) => { probe.style[field] = ''; probe.style[field] = value; return probe.style[field]; };
      // "As it is" says what that is now (one element selected): "As it is (Bold)", "As it is (1.3)", "As it is (24 px)"
      const computed = members.length === 1 ? getComputedStyle(element) : null;
      const choice = (field, label) => {
        const current = common(item => item.style[field] || '');
        const chosen = current === MIXED ? MIXED : ((STYLE_CHOICES[field].find(([value]) => value === current || (value && written(field, value) === current)) || [current])[0]);
        const now = current === '' ? this.styleNowOf(computed, field) : '';
        return editor.field(label, '<select data-tool-field="' + field + '">' + mixedOption(current) +
          STYLE_CHOICES[field].map(([value, text]) => option(value, value === '' && now ? now : /^editor\./.test(text) ? ui(text) : text, chosen)).join('') + '</select>');
      };
      const mixedHint = value => (value === '' ? ' placeholder="' + escapeHtml(ui('editor.mixed')) + '"' : '');
      // the rows of More text options and of the box, as a quiet two-column grid (a long value never runs into the next field)
      const grid = rows => '<div class="editor-row is-grid">' + rows.join('') + '</div>';
      // folded under a line of its own, open when one of them is used here or when it was opened last (editorControls.moreOpen)
      const group = (key, used, label, content) => '<details class="editor-more-text" data-more="' + key + '"' + (used || editorControls.moreOpen[key] ? ' open' : '') + '><summary>' + escapeHtml(ui(label)) + '</summary>' + content + '</details>';
      return { MIXED, common, mixedOption, option, choice, mixedHint, grid, group, computed };
    },
    /** The Text size field: in % of the text's own designed size (a size of its own, in px, from Fit the text, is shown as that %). */
    styleSizeHtml({ MIXED, common, mixedHint, computed }, element) {
      const pixels = value => Math.round(parseFloat(value) || 0);
      const size = common(item => textSizeOf(editorCanvas.sizeHolderOf(item)));   // (a shape's text: its shape's size; in % of its own designed size)
      const holder = editorCanvas.sizeHolderOf(element);
      const sizeNumber = size === MIXED ? '' : size === '' ? 100 : /^[\d.]+%$/.test(size) ? parseFloat(size) : Math.round(pixels(getComputedStyle(holder).fontSize) / designedFontPx(holder) * 100);
      const sizeUnit = '%' + (computed ? ' · ' + pixels(getComputedStyle(this.shownTextOf(holder)).fontSize) + ' px' : '');
      return editor.field('editor.textSize', '<input type="number" min="25" max="400" step="5" data-slider="25,400,100" data-unit="' + escapeHtml(sizeUnit) + '" data-tool-field="fontSize" value="' + sizeNumber + '"' + mixedHint(sizeNumber) + '>');
    },
    /** The element whose words are shown: the element itself when it holds text of its own, else its first point or direct child with words (a list's first point, not a word made bold inside it). */
    shownTextOf(element) {
      const own = node => Array.from(node.childNodes).some(child => child.nodeType === 3 && child.textContent.trim());
      if (own(element)) return element;
      const point = element.querySelector(':scope > li');
      if (point) return point;
      return Array.from(element.children).find(child => child.textContent.trim()) || Array.from(element.querySelectorAll('*')).find(own) || element;
    },
    /** The Colour field: the theme's colours, a colour of its own (the picker starts from the colour it has now), the colours used in the deck and Pick from screen. */
    styleColourHtml({ MIXED, common, mixedOption, option }, element) {
      const colour = common(item => item.style.color || '');
      const isOwnColour = !!colour && colour !== MIXED && !hasOwn(STYLE_COLOURS, colour);
      const colourNow = this.toHex(isOwnColour ? colour : getComputedStyle(element).color) || '#ffffff';
      return editor.field('editor.colour', '<select data-tool-field="color">' + mixedOption(colour) + Object.keys(STYLE_COLOURS).map(value => option(value, ui(STYLE_COLOURS[value]), colour)).join('') +
          option('custom', ui('editor.colourCustom'), isOwnColour ? 'custom' : '') + '</select><input type="color" class="ctl-custom" data-tool-field="colorCustom" value="' + colourNow + '" title="' + escapeHtml(ui('editor.colourPick')) + '" aria-label="' + escapeHtml(ui('editor.colourPick')) + '">') +
        this.usedColoursHtml() + (window.EyeDropper ? '<div class="editor-buttons"><button data-action="pick-colour" data-ui="editor.pickColour" data-ui-title="editor.pickColourTooltip"></button></div>' : '');
    },
    /** More text options, folded (font, weight, slant, line height, capitals, text fill, letter spacing, columns, up or down in its box): open when one is used here or was opened last. */
    styleMoreTextHtml({ common, mixedOption, option, choice, grid, group }, members, shapes) {
      const used = members.some(item => ['fontFamily', 'fontWeight', 'fontStyle', 'lineHeight', 'textTransform', 'letterSpacing', 'columnCount', 'alignContent'].some(name => item.style[name]) ||
        item.style.getPropertyValue('--text-gradient').trim() || item.style.getPropertyValue('--text-outline').trim());
      const gradient = common(item => item.style.getPropertyValue('--text-outline').trim() ? 'outline' : item.style.getPropertyValue('--text-gradient').trim());
      return group('text', used, 'editor.moreTextOptions', grid([choice('fontFamily', 'editor.font'), choice('fontWeight', 'editor.weight'), choice('fontStyle', 'editor.italic'), choice('lineHeight', 'editor.lineHeight'), choice('textTransform', 'editor.case'),
        members.every(item => this.canFillText(item)) ? editor.field('editor.textFill', '<select data-tool-field="textGradient">' + mixedOption(gradient) + TEXT_GRADIENTS.map(([value, label]) => option(value, ui(label), gradient)).join('') + '</select>') : '', choice('letterSpacing', 'editor.letterSpacing'),
        // (Text columns: a block of text or a list; a grid or flex block lays its items out itself)
        members.every(item => item.matches('.big-list') || !/grid|flex/.test(getComputedStyle(item).display)) && !shapes.length ? choice('columnCount', 'editor.columns') : '',
        shapes.length ? '' : choice('alignContent', 'editor.valign')]));
    },
    /** More box options, folded (an edge, room inside, a background); none for a shape, an icon or a framed picture. */
    styleBoxHtml({ common, mixedOption, option, choice, grid, group }, members, shapes) {
      if (shapes.length || members.some(item => item.matches('.icon-badge, .icon-art, .image-frame[data-frame], .video-frame[data-frame]'))) return '';
      const boxUsed = members.some(item => ['border', 'padding', 'backgroundColor', 'backdropFilter'].some(name => item.style[name]));
      const boxFill = common(item => item.style.backdropFilter ? 'frosted' : item.style.backgroundColor || '');
      return group('box', boxUsed, 'editor.moreBoxOptions', grid([choice('border', 'editor.edge'), choice('padding', 'editor.padding'),
        // (no Box with Text fill, whose letters the background would fill, nor with the Highlight effect, whose tint it would hide)
        members.some(item => item.style.getPropertyValue('--text-gradient').trim() || item.style.getPropertyValue('--text-outline').trim() || item.getAttribute('data-reveal-effect') === 'highlight') ? '' : editor.field('editor.box', '<select data-tool-field="boxFill">' + mixedOption(boxFill) + BOX_FILLS.map(([value, label]) => option(value, ui(label), boxFill)).join('') + '</select>')]));
    },
    /** What "As it is" stands for in the Style section's choice `field`, read from the element's `computed` style ("Bold", "1.3", "24 px"); '' without one. */
    styleNowOf(computed, field) {
      if (!computed) return '';
      const pixels = value => Math.round(parseFloat(value) || 0);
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
    },
    /** The shape rows of the Style section: fill (not for a line), outline or thickness, follow its connection, its text, its kind and Draw itself. */
    shapeStyleHtml(element, members, shapes, { common, mixedOption, option }) {
      const flatShape = shapes.every(item => item.matches(LINE_SHAPES));   // nothing to fill; its outline is the line itself
      const fill = common(item => item.style.getPropertyValue('--shape-fill').trim(), shapes), stroke = common(item => item.style.getPropertyValue('--shape-stroke').trim(), shapes);
      return '<div class="editor-row">' + (flatShape ? '' :
        editor.field('editor.shapeFill', '<select data-tool-field="shapeFill">' + mixedOption(fill) + SHAPE_FILLS.map(([value, label]) => option(value, ui(label), fill)).join('') + '</select>')) +
        editor.field(flatShape ? 'editor.shapeThickness' : 'editor.shapeStroke', '<select data-tool-field="shapeStroke">' + mixedOption(stroke) +
          SHAPE_STROKES.filter(([value]) => !(flatShape && value === '0px')).map(([value, label]) => option(value, ui(label), stroke)).join('') + '</select>') + '</div>' +
        (members.length === 1 && element.matches('.shape[data-connect]') ? '<label class="editor-check"><input type="checkbox" data-tool-field="connectFollow" checked><span>' + escapeHtml(ui('editor.connectFollow')) + '</span></label>' : '') +
        (members.length === 1 && element.matches('.shape') && (element.querySelector(':scope > .shape-text') || !element.matches(LINE_SHAPES)) ? '<div class="editor-buttons">' + (element.querySelector(':scope > .shape-text')
          ? '<button data-action="shape-text-remove" data-ui="editor.shapeTextRemove"></button>' : '<button data-action="shape-text-add" data-ui="editor.shapeTextAdd"></button>') + '</div>' : '') +
        (members.length === 1 && element.matches('.shape') ? editor.field('editor.shapeKind', '<select data-tool-field="shapeKind">' +
          Object.keys(SHAPES).map(kind => option(kind, ui('editor.shapeKind_' + kind), element.getAttribute('data-shape') || '')).join('') + '</select>') : '') +
        '<label class="editor-check"><input type="checkbox" data-tool-field="shapeDraw"' + (shapes.every(item => item.hasAttribute('data-draw')) ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.shapeDraw')) + '</span></label>';
    },
    /** The rest of the Layout section (the position fields are drawn by the Element tab): rotation, mirror, order of the layers,
        lined up on the slide, how many in a row, and (folded) fill the slide, repeat, copy to other slides. */
    arrangeHtml(element) {
      const members = this.group.length > 1 ? this.group : [element];
      const turns = members.map(item => parseFloat(item.style.rotate) || 0);
      const rotate = turns.every(turn => turn === turns[0]) ? turns[0] : '';
      const placeDisabled = editorLayers.isLocked(element) ? ' disabled' : '';   // locked in the Layers tab
      const free = editorCanvas.isFree(element), single = members.length === 1;
      const icons = (action, items, disabled) => '<div class="editor-buttons ctl-icons">' + items.map(([name, key, icon]) => '<button class="is-icon" data-action="' + name + '"' + (disabled || '') + ' data-ui-title="' + key + '" data-ui-aria-label="' + key + '">' + uiIcon(icon) + '</button>').join('') + '</div>';
      let html = editor.field('editor.rotate', '<input type="number" min="-360" max="360" step="1" data-slider="-360,360,0" data-unit="°" data-tool-field="rotate" value="' + rotate + '"' + (rotate === '' ? ' placeholder="' + escapeHtml(ui('editor.mixed')) + '"' : '') + '>');
      if (members.every(item => flipTargetOf(item))) html += icons('flip', [['flip-x', 'editor.flipX', 'flipX'], ['flip-y', 'editor.flipY', 'flipY']]);
      if (free) html += icons('order', [['to-front', 'editor.toFront', 'toFront'], ['layer-forward', 'editor.layerForward', 'forward'], ['layer-back', 'editor.layerBack', 'backward'], ['to-back', 'editor.toBack', 'toBack']], placeDisabled);
      if (free && single) html += '<p class="editor-note" data-ui="editor.alignOnSlide"></p>' + icons('align', ['left', 'centre', 'right', 'top', 'middle', 'bottom'].map(edge => ['align-' + edge, 'editor.align' + edge.replace(/^./, c => c.toUpperCase()) + 's', 'edge' + edge.replace(/^./, c => c.toUpperCase())]), placeDisabled);
      const more = [];
      if (free && single && !element.hasAttribute('data-group')) more.push('<p class="editor-note" data-ui="editor.fillNote"></p><div class="editor-buttons editor-fill">' + FILL_AREAS.map(area => '<button data-action="fill-' + area + '"' + placeDisabled + ' data-ui="editor.fill_' + area + '"></button>').join('') + '</div>');
      if (free && single && !element.hasAttribute('data-group')) more.push('<p class="editor-note" data-ui="editor.repeatNote"></p><div class="editor-buttons">' +   // Repeat in a row (copies side by side)
        [2, 3, 4, 5].map(count => '<button data-action="repeat-row" data-count="' + count + '"' + placeDisabled + ' title="' + escapeHtml(ui('editor.repeatRowTooltip')) + '">→ × ' + count + '</button>').join('') + '</div><div class="editor-buttons">' +
        [2, 3, 4].map(count => '<button data-action="repeat-column" data-count="' + count + '"' + placeDisabled + ' title="' + escapeHtml(ui('editor.repeatColumnTooltip')) + '">↓ × ' + count + '</button>').join('') + '</div>');
      const copyTo = this.copyToSlidesHtml(members);
      if (copyTo) more.push(copyTo);
      return html + (more.length ? '<details class="editor-more-text" data-more="layout"' + (editorControls.moreOpen.layout || this.copyToOpen ? ' open' : '') + '><summary>' + escapeHtml(ui('editor.moreLayoutOptions')) + '</summary>' + more.join('') + '</details>' : '');
    },
    /** ⧉ Copy to other slides…: freely placed elements (a badge, a logo, a shape) onto the slides you tick, in the same place. */
    copyToSlidesHtml(members) {
      if (!members.every(item => editorCanvas.isFree(item))) return '';
      if (this.copyToOpen && this.copyToKey !== this.copyToKeyNow()) { this.copyToOpen = false; this.copyToTicked = new Set(); }   // another slide or element: closed again
      if (!this.copyToOpen) return '<div class="editor-buttons"><button data-action="copy-to-open" data-ui="editor.copyToSlides" data-ui-title="editor.copyToSlidesTooltip"></button></div>';
      const others = editor.modelScenes().filter(scene => scene !== editor.selected);
      return '<h4 data-ui="editor.copyToSlides"></h4><div class="editor-copy-to">' +
        '<label class="editor-check"><input type="checkbox" data-copy-all' + (others.length && others.every(scene => this.copyToTicked.has(scene.getAttribute('data-name'))) ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.copyToAll')) + '</span></label>' +
        others.map(scene => '<label class="editor-check"><input type="checkbox" data-copy-slide="' + escapeHtml(scene.getAttribute('data-name')) + '"' + (this.copyToTicked.has(scene.getAttribute('data-name')) ? ' checked' : '') + '><span>' +
          escapeHtml(scene.getAttribute('data-title') || scene.getAttribute('data-name')) + '</span></label>').join('') + '</div>' +
        '<div class="editor-buttons"><button data-action="copy-to-run" data-ui="editor.copyToRun"></button><button data-action="copy-to-cancel" data-ui="editor.cancel"></button></div>';
    },
    /** Which slide and element the list was opened for (it closes when that changes). */
    copyToKeyNow() { return (editor.selected && editor.selected.getAttribute('data-name')) + '|' + String(editorCanvas.selectedPath); },
    /** Copy to slides: the selection is copied onto the ticked slides, at the same place, in one undo step. */
    copyToSlides() {
      const element = editorCanvas.selected;
      const members = this.group.length > 1 ? this.inDocumentOrder(this.group) : element ? [element] : [];
      const body = editor.element.querySelector('.editor-panel-body');
      const names = Array.from(this.copyToTicked);   // (kept while the panel redraws)
      if (!body) return;
      if (!members.length || !members.every(item => editorCanvas.isFree(item))) return;
      if (!names.length) { showToast(ui('editor.copyToNone')); return; }
      const assets = editor.modelAssets();
      const holder = editor.model.createElement('div');
      holder.innerHTML = members.map(member => this.copyHtml(member, assets, {})).join('');
      editorCanvas.stripRuntime(holder);   // (these go straight into the file: no canvas marks or running effect's parts)
      const html = holder.innerHTML;
      const scenes = editor.modelScenes().filter(scene => names.includes(scene.getAttribute('data-name')));
      editor.nextLabel = ui('editor.copyToSlides');
      editor.edit(() => scenes.forEach(scene => {
        const template = document.createElement('template');
        template.innerHTML = html;
        Array.from(template.content.children).forEach(block => {
          const copy = editor.model.importNode(editorCanvas.freshCopy(block, scene), true);   // (unlocked, visible, no comments or review ids, no glide name the slide already has)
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
      editor.undoToast(ui('editor.copyToDone', { count: scenes.length }));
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
    /** Fit the text: the largest size at which the text fills its box without running out. */
    fitText() {
      const element = editorCanvas.selected;
      if (!this.canFitText(element) || editorLayers.refuses([element])) return;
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
      if (!element) return;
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
