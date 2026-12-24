//@ Section 18: editorCanvas methods for the Element tab's general sections (layout, appears, advanced, keyframes).
//@ inside: const editorCanvas = { ... } (from 18-canvas-element-kinds)
//@ uses: escapeHtml, ui, editorTouch, editorLayers, revealStepOf, editor, animationLabel, effectLabel, CONFIG, EMPHASIS_EFFECTS, SPLIT_STAGGER_MS, SPLIT_EFFECTS, SPLIT_ORDERS, ANIMATION_PRESETS, editorControls, editorMotion, INSERT_BLOCKS, FREE_TEXTS, SHAPES, EFFECTS, sortedKeyframes, originShift, ANIMATION_ORIGINS, KEYFRAME_FIELDS, EXTRA_KEYFRAME_FIELDS, EASINGS, KEYFRAME_DEFAULTS (from 03-helpers, 04-texts, 20f-editor-touch-start, 20-editor-extras, 17-editor-core-editor, 18-editor-canvas, 01-config, 18-canvas-controls, 20b-editor-motion, 19-tools-animations, 07-components-motion)
//@ where: editor-only
    /** Layout: Place freely, its place and size, Keep the ratio, Auto height and lining up (greyed when the element is locked). */
    layoutSectionHtml(element, placeDisabled) {
      const { field } = this.panelBuilders();
      let html = '';
      // where it sits, how it turns, its layer, lined up on the slide
      html += '<h4 data-ui="editor.sectionLayout"></h4><label class="editor-check"><input type="checkbox" data-element-field="free"' + (element.hasAttribute('data-group') ? ' disabled title="' + escapeHtml(ui('editor.groupStaysFree')) + '"' : placeDisabled) + (this.isFree(element) ? ' checked' : '') + '><span>' + escapeHtml(ui(editorTouch.on ? 'editor.placeFreelyTouch' : 'editor.placeFreely')) + '</span></label>';
      if (this.isFree(element)) {
        const sizes = ['--x', '--y', '--w', '--h'];   // height 0: as high as its content
        const autoHeight = !this.freeValue(element, '--h');   // (no height of its own: the field stays empty and says auto, with the height it has now)
        html += '<div class="editor-row">' + sizes.map(name => field('editor.free' + name.slice(2).toUpperCase(), '<input type="number" data-element-field="' + name + '"' + placeDisabled + (name === '--h' && autoHeight ? ' value="" placeholder="' + escapeHtml(ui('editor.freeHAuto')) + '" title="' + escapeHtml(ui('editor.freeHAutoHint', { height: Math.round(this.boxInStage(element).height) })) + '"' : ' value="' + Math.round(this.freeValue(element, name)) + '"') + '>')).join('') + '</div>';
        if ((this.freeValue(element, '--h') || element.hasAttribute('data-keep-ratio')) && !element.matches('img, video, .image-frame, .video-frame, .icon-badge, .icon-art') && !element.querySelector(':scope > img, :scope > video')) html += '<label class="editor-check"><input type="checkbox" data-element-field="keepRatio"' + placeDisabled + (element.hasAttribute('data-keep-ratio') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.keepRatio')) + '</span></label>';   // (pictures always do)
        if (!element.matches('.shape, .icon-art')) html += '<div class="editor-buttons"><button data-action="auto-height"' + (autoHeight ? ' disabled aria-disabled="true"' : '') + placeDisabled + ' data-ui="editor.autoHeight" data-ui-title="' + (autoHeight ? 'editor.autoHeightAlready' : 'editor.autoHeightTooltip') + '"></button></div>';   // a text grows with its text again
        html += editorLayers.lineUpHtml(element, placeDisabled);   // section 20
      }
      return html;
    },
    /** Appears: always, with the slide or on a click (or when its own animation plays), with the celebration, the order or the click's number, effect, Dim the rest and zoom. */
    appearSectionHtml(element, appear) {
      const { field, option } = this.panelBuilders();
      const step = revealStepOf(element);
      let html = '';
      // how it appears
      html += '<h4 data-ui="editor.sectionAppear"></h4>' +
        // an element with an animation of its own: When says whether that animation plays with the slide or on a click
        // (one place for "on a click" and its effect, as in PowerPoint's Start: On Click); else how it appears
        (element.hasAttribute('data-animation') && editor.animations()[element.getAttribute('data-animation')]
          ? field('editor.appear', '<select data-element-field="animTrigger">' + option('slide', ui('editor.appearSlide'), editor.animations()[element.getAttribute('data-animation')].trigger === 'click' ? 'click' : 'slide') +
            option('click', ui('editor.appearClick'), editor.animations()[element.getAttribute('data-animation')].trigger === 'click' ? 'click' : 'slide') + '</select>', ui('editor.appearWithOwnAnimation', { name: animationLabel(element.getAttribute('data-animation')) }))
          : field('editor.appear', '<select data-element-field="appear"' + (element.hasAttribute('data-animation') ? ' disabled' : '') + '>' + option('always', ui('editor.appearAlways'), appear) + option('slide', ui('editor.appearSlide'), appear) + option('click', ui('editor.appearClick'), appear) + '</select>'));
      // 🎉 Celebrate when it appears: on its click, or as it comes in with the slide
      const celebrateField = field('editor.confetti', '<select data-element-field="confetti">' + [['none', 'editor.confettiNone'], ['', 'editor.confettiPaper'], ['stars', 'editor.confettiStars'], ['hearts', 'editor.confettiHearts'], ['emoji', 'editor.confettiEmoji']]
            .map(([value, label]) => option(value, ui(label), element.hasAttribute('data-confetti') ? (['stars', 'hearts', 'emoji'].includes(element.getAttribute('data-confetti')) ? element.getAttribute('data-confetti') : '') : 'none')).join('') + '</select>');
      // (an element that is always there inside a click item appears with that click: it can celebrate then)
      const insideClickItem = appear === 'always' && !!element.parentElement && !!element.parentElement.closest('[data-reveal-step]');
      if (appear === 'slide' || insideClickItem) html += celebrateField;
      if (appear === 'slide') html += field('editor.order', '<input type="number" min="0" max="40" data-element-field="order" value="' + escapeHtml(String(parseFloat(element.style.getPropertyValue('--order')) || 0)) + '">', ui('editor.orderNote'));
      if (appear === 'click') {
        html += celebrateField +   // 🎉 right under Appears (a beginner looks for it there)
          field('editor.clickNumber', '<input type="number" min="1" max="40" data-element-field="step" value="' + (step || 1) + '">') +
          field('editor.effect', '<select data-element-field="effect">' + this.effectChoices(element).map(effect => option(effect, effectLabel(effect), element.getAttribute('data-reveal-effect') || '')).join('') + '</select>') +
          this.elementCheckHtml('focus', element.hasAttribute('data-focus'), 'editor.focus') +
          field('editor.stepZoomIn', '<select data-element-field="zoomIn">' + ['', '1.3', '1.6', '2', '2.5'].map(value => option(value, value ? value + ' ×' : ui('editor.stepZoomNone'), element.hasAttribute('data-zoom-in') ? element.getAttribute('data-zoom-in') : '')).join('') +
            (element.getAttribute('data-zoom-in') === 'off' || editor.model.getElementById('deck').getAttribute('data-auto-zoom') === 'on' ? option('off', ui('editor.stepZoomOff'), element.getAttribute('data-zoom-in')) : '') +
            (element.hasAttribute('data-zoom-in') && !['1.3', '1.6', '2', '2.5', 'off'].includes(element.getAttribute('data-zoom-in')) ? option(element.getAttribute('data-zoom-in'), (parseFloat(element.getAttribute('data-zoom-in')) || CONFIG.stepZoomLevel) + ' ×', element.getAttribute('data-zoom-in')) : '') + '</select>');   // (written by hand: the zoom it gives)
      }
      return html;
    },
    /** Below Appears: the click-only fields greyed, speed and easing, word by word or letter by letter, how items appear, Count up and the appear buttons. */
    appearDetailsHtml(element, appear, isText) {
      const { field, option } = this.panelBuilders();
      let html = '';
      // (not on a click: Dim the rest and Zoom in on it are shown greyed, with how to get them; Ctrl+K finds them too)
      if (appear !== 'click' && !element.hasAttribute('data-animation')) {
        const onlyOnClick = escapeHtml(ui('editor.clickOnlyNote'));
        html += '<label class="editor-check"><input type="checkbox" data-element-field="focus" disabled title="' + onlyOnClick + '"><span>' + escapeHtml(ui('editor.focus')) + '</span></label>' +
          field('editor.stepZoomIn', '<select data-element-field="zoomIn" disabled title="' + onlyOnClick + '"><option>' + escapeHtml(ui('editor.stepZoomNone')) + '</option></select>', ui('editor.clickOnlyNote'));
      }
      if (appear !== 'always' && !element.hasAttribute('data-animation') && !EMPHASIS_EFFECTS.includes(element.getAttribute('data-reveal-effect')))
        html += (['circled', 'tick'].includes(element.getAttribute('data-reveal-effect')) ? '' : '<div class="editor-row">' + editorLayers.speedFieldHtml(element) + editorLayers.easeFieldHtml(element) + '</div>') +
          (element.getAttribute('data-reveal-effect') === 'tick' ? '' : editorLayers.previewButtonHtml());   // (Gets circled: its ring keeps its own pace)   // section 20
      if (isText && appear !== 'always' && !element.hasAttribute('data-animation') && !['leave', 'fade-out', 'highlight', 'strike', 'underline', 'circled', 'tick', ...EMPHASIS_EFFECTS].includes(element.getAttribute('data-reveal-effect'))) {   // a text: whole, word by word, letter by letter (section 7)
        const split = element.getAttribute('data-split') || '';
        html += '<div class="editor-row">' + field('editor.splitText', '<select data-tool-field="split">' + option('', ui('editor.splitWhole'), split) + option('word', ui('editor.splitWord'), split) + option('letter', ui('editor.splitLetter'), split) + option('line', ui('editor.splitLine'), split) + '</select>') +
          (split ? field('editor.splitStagger', '<input type="number" min="0" max="2000" step="5" data-tool-field="splitStagger" value="' + (Number.isFinite(parseFloat(element.style.getPropertyValue('--split-stagger'))) ? parseFloat(element.style.getPropertyValue('--split-stagger')) : SPLIT_STAGGER_MS[split] || 60) + '">') : '') + '</div>';
        const splitEffect = element.getAttribute('data-split-effect') || '';
        const splitOrderValue = element.getAttribute('data-split-order') || '';
        if (split) html += '<div class="editor-row">' + field('editor.splitEffect', '<select data-tool-field="splitEffect">' + SPLIT_EFFECTS.map(effect => option(effect, ui('editor.splitEffect_' + (effect || 'rise')), splitEffect)).join('') + '</select>') +
          field('editor.splitOrder', '<select data-tool-field="splitOrder">' + SPLIT_ORDERS.map(how => option(how, ui('editor.splitOrder_' + (how || 'start')), splitOrderValue)).join('') + '</select>') + '</div>';
      }
      html += this.itemsAppearHtml(element);   // a block with items: how its items appear, in one click
      if (this.countableNumberOf(element)) html += '<div class="editor-buttons"><button data-action="count-up-on" data-ui="editor.countUpOn" data-ui-title="editor.countUpOnTooltip"></button></div>';
      html += editorLayers.appearButtonsHtml();
      return html;
    },
    /** Advanced: an animation with keyframes, gliding to another slide, and a new block inserted after this one. */
    advancedSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      // animation with keyframes
      const definitions = editor.animations();
      const current = element.getAttribute('data-animation') || '';
      const names = Object.keys(definitions);
      let advanced = '<h5 class="editor-subhead" data-ui="editor.sectionAnimation"></h5>' +
        field('editor.animation', '<select data-element-field="animation">' + option('', ui('editor.animationNone'), current) +
          (names.length ? '<optgroup label="' + escapeHtml(ui('editor.animationsInFile')) + '">' + names.map(name => option(name, animationLabel(name), current)).join('') + '</optgroup>' : '') +
          '<optgroup label="' + escapeHtml(ui('editor.animationPresets')) + '">' + Object.keys(ANIMATION_PRESETS).filter(name => !names.includes(name)).map(name => option('preset:' + name, animationLabel(name), current)).join('') + '</optgroup>' +
          option('new', ui('editor.animationNew'), current) + '</select>');
      if (current && definitions[current]) advanced += this.keyframeEditorHtml(current, definitions[current]);
      advanced += editorControls.subheads(editorMotion.morphSectionHtml(element));   // the name, where it glides, Pair with the next slide (section 20b)
      // insert a new block after this one
      const blockLabel = kindName => ui('editor.block' + kindName.replace(/^./, c => c.toUpperCase()));
      advanced += '<h5 class="editor-subhead" data-ui="editor.sectionInsert"></h5><div class="editor-row"><select data-insert-kind>' +
        INSERT_BLOCKS.map(kindName => option(kindName, blockLabel(kindName), '')).join('') +
        '<optgroup label="' + escapeHtml(ui('editor.placedFreely')) + '">' + FREE_TEXTS.concat(Object.keys(SHAPES)).map(kindName => option(kindName, blockLabel(kindName), '')).join('') + '</optgroup>' +
        '</select><button data-action="insert" data-ui="editor.insert"></button></div>';
      return advanced;
    },
    /** The click effects this element can have: no Leave or Fade out with a click animation, no emphasis on an element with its own animation,
        Gets circled, Gets a tick, Blur and Glow only where they fit. */
    effectChoices(element) {
      return EFFECTS.filter(effect => !(this.clickAnimationOf(element) && ['leave', 'fade-out'].includes(effect)) && !(EMPHASIS_EFFECTS.includes(effect) && element.hasAttribute('data-animation')) && !(effect === 'circled' && !this.canBeCircled(element)) && !(effect === 'tick' && !element.matches('.big-list > li')) && !(['blur', 'glow', 'strike'].includes(effect) && !this.effectFits(element, effect)));
    },
    /** The keyframe editor of animation `name`: its frames, timing, origin and trigger, under Advanced in the Element tab. */
    keyframeEditorHtml(name, definition) {
      const { field } = this.panelBuilders();
      // (its own option: it compares as text, for a definition's numbers and missing values)
      const option = (value, label, current) => '<option value="' + escapeHtml(value) + '"' + (String(value) === String(current) ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const frames = sortedKeyframes(definition);
      const keyLabel = key => ui('editor.key' + key.replace(/^./, c => c.toUpperCase()));
      const users = editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length;
      const usedKey = key => frames.some(frame => frame[key] !== undefined && frame[key] !== '');
      const shift = String(originShift(definition.origin));   // a value typed by hand ("top", "LEFT top") shows as the point it means; one that means nothing: the middle
      const shownOrigin = (ANIMATION_ORIGINS.find(([value]) => String(originShift(value)) === shift) || [''])[0];
      const shownFields = KEYFRAME_FIELDS.filter(key => !EXTRA_KEYFRAME_FIELDS.includes(key) || usedKey(key)), unusedExtras = EXTRA_KEYFRAME_FIELDS.filter(key => !usedKey(key));
      return '<div class="editor-keyframes">' +
        (users > 1 ? '<p class="editor-note">' + escapeHtml(ui('editor.animationShared', { count: users })) + '</p>' : '') +
        '<div class="editor-row">' +
          field('editor.animTrigger', '<select data-anim-field="trigger">' + option('slide', ui('editor.animWithSlide'), definition.trigger) + option('click', ui('editor.animOnClick'), definition.trigger) + '</select>') +
          field('editor.animEasing', '<select data-anim-field="easing">' + Object.keys(EASINGS).map(easing => option(easing, easing, definition.easing || 'ease-out')).join('') + '</select>') +
        '</div><div class="editor-row">' +
          field('editor.animDuration', '<input type="number" min="0" max="20000" step="50" data-anim-field="duration" value="' + (Number(definition.duration) || 800) + '">') +
          field('editor.animDelay', '<input type="number" min="0" max="20000" step="50" data-anim-field="delay" value="' + (Number(definition.delay) || 0) + '">') +
          (definition.trigger === 'click' ? '' : '<div class="editor-buttons"><button data-action="anim-after-previous" data-ui="editor.animAfterPrevious" data-ui-title="editor.animAfterPreviousTooltip"></button></div>') +
          field('editor.animRepeat', '<input data-anim-field="repeat" value="' + escapeHtml(String(definition.repeat || 1)) + '">') +
        '</div>' +
        field('editor.origin', '<select data-anim-field="origin">' + ANIMATION_ORIGINS.map(([value, label]) => option(value, ui(label), shownOrigin)).join('') + '</select>', ui('editor.originNote')) +
        '<label class="editor-check"><input type="checkbox" data-anim-field="alternate"' + (definition.alternate ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.animAlternate')) + '</span></label>' +
        '<table class="editor-keyframe-table"><thead><tr>' + shownFields.map(key => '<th>' + escapeHtml(keyLabel(key)) + '</th>').join('') + '<th>' + escapeHtml(ui('editor.keyEase')) + '</th><th></th></tr></thead><tbody>' +
        frames.map((frame, index) => '<tr>' + shownFields.map(key => '<td><input type="number" step="any" data-keyframe="' + index + '" data-key="' + key + '"' +
          ' value="' + (frame[key] === undefined ? '' : escapeHtml(String(frame[key]))) + '" placeholder="' + (key === 'at' ? '' : KEYFRAME_DEFAULTS[key]) + '"></td>').join('') +
          '<td>' + (index < frames.length - 1 ? '<button class="keyframe-ease" data-action="motion-ease-row" data-index="' + index + '" title="' + escapeHtml(ui('editor.keyEaseTooltip')) + '">' + escapeHtml(editorMotion.easeLabel(frame.ease || '')) + '</button>' : '') + '</td>' +
          '<td><button data-action="remove-keyframe" data-index="' + index + '" title="' + escapeHtml(ui('editor.removeKeyframe')) + '" aria-label="' + escapeHtml(ui('editor.removeKeyframe')) + '">×</button></td></tr>').join('') +
        '</tbody></table>' +
        (unusedExtras.length ? '<select class="editor-add-property" data-anim-add-property aria-label="' + escapeHtml(ui('editor.tlLaneAdd')) + '"><option value="">' + escapeHtml(ui('editor.tlLaneAdd')) + '</option>' +
          unusedExtras.map(key => '<option value="' + key + '">' + escapeHtml(keyLabel(key)) + '</option>').join('') + '</select>' : '') +
        '<div class="editor-buttons"><button data-action="add-keyframe" data-ui="editor.addKeyframe"></button>' +
        '<button data-action="preview-animation" data-ui="editor.previewAnimation"></button>' +
        '<button data-action="copy-animation" data-ui="editor.copyAnimation"></button>' +
        '<button data-action="motion-mine-save" data-ui="editor.mineSave" data-ui-title="editor.mineSaveTooltip"></button></div></div>';   // My animations (section 20b)
    },

