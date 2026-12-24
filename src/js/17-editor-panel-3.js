//@ Section 17: editor methods for the All slides tab, notes lines and panel changes (the Slide and All slides fields), third part of 17-editor-panel.
//@ inside: const editor = { ... } (from 17-editor-panel-2)
//@ uses: slideChapters, editor, escapeHtml, editorTools, editorCanvas, deck, editorLayers, showToast (from 17-editor-core-editor, 03-helpers, 19-tools-animations-2, 18-editor-canvas, 02-state, 20-editor-extras, 03c-interface, 13-settings-panel, 07-cover-title, 17-editor-layouts)
//@ where: editor-only
    /** The All slides tab: title, timings, fonts, footer, number format and the deck's other settings. */
    deckPanelHtml() {
      const deckElement = this.model.getElementById('deck');
      const style = deckElement.getAttribute('style') || '';
      const valueOf = name => { const match = style.match(new RegExp(name + ':\\s*(\\d+)ms')); return match ? match[1] : Math.round(cssTimeMs(deck, name)) || 0; };   // (none of its own: what the deck shows now)
      return '<h4 data-ui="editor.sectionDeckBasics"></h4>' + this.field('editor.deckTitle', '<input data-deck-field="title" value="' + escapeHtml(this.model.title) + '">') +
        this.themeGalleryHtml() +
        '<h4 data-ui="editor.sectionFonts"></h4><div class="editor-row">' + ['fontHeadings', 'fontText'].map(field => {
          const current = deckElement.getAttribute(field === 'fontHeadings' ? 'data-font-headings' : 'data-font-text') || '';
          return this.field(field === 'fontHeadings' ? 'editor.fontAllHeadings' : 'editor.fontAllText', '<select data-deck-field="' + field + '">' +
            DECK_FONTS.filter(([value]) => value !== (field === 'fontHeadings' ? 'display' : 'body')).map(([value, label]) => '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>');
        }).join('') + '</div>' +
        // the text of every slide bigger, for a large room (css/05: the slides' layout grows with it)
        this.field('editor.textScale', '<select data-deck-field="textScale">' + ['', 'bigger', 'biggest'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-text-scale') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.textScale_' + (value || 'normal'))) + '</option>').join('') + '</select>', ui('editor.textScaleNote')) +
        // (the theme first, as people look for it here; then the timing of all slides, its two times together, then their footer, progress line and numbers)
        '<h4 data-ui="editor.sectionDeckTiming"></h4>' +
        this.field('editor.deckStagger', '<input type="number" min="0" max="2000" step="10" data-step-by="10" data-deck-field="stagger" value="' + valueOf('--reveal-stagger') + '">', ui('editor.deckStaggerNote')) +
        this.field('editor.deckEnterDelay', '<input type="number" min="0" max="3000" step="10" data-step-by="10" data-deck-field="enterDelay" value="' + valueOf('--scene-enter-delay') + '">', ui('editor.deckEnterDelayNote')) +
        '<label class="editor-check"><input type="checkbox" data-deck-field="loop"' + (deckElement.hasAttribute('data-loop') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.deckLoop')) + '</span></label>' +
        '<h4 data-ui="editor.sectionDeckFooter"></h4>' +
        this.field('editor.progressLine', '<select data-deck-field="progressLine">' + ['', 'top', 'bottom'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-progress-line') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.progressLine_' + (value || 'none'))) + '</option>').join('') + '</select>', ui('editor.progressLineNote')) +
        this.field('editor.deckFooter', '<select data-deck-field="footer">' + ['', 'number', 'text', 'both'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-footer') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.footer_' + (value || 'none'))) + '</option>').join('') + '</select>', ui('editor.deckFooterNote')) +
        (['text', 'both'].includes(deckElement.getAttribute('data-footer')) ? this.field('editor.deckFooterText', '<input data-deck-field="footerText" value="' + escapeHtml(deckElement.getAttribute('data-footer-text') || '') + '">') : '') +
        this.field('editor.deckDecimal', '<select data-deck-field="decimal">' + ['', '.', ',', ' ,'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-thousands') === ' ' ? ' ' : '') + (deckElement.getAttribute('data-decimal') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.decimal_' + ({ '': 'auto', '.': 'point', ',': 'comma', ' ,': 'spaceComma' })[value])) + '</option>').join('') + '</select>', ui('editor.deckDecimalNote')) +
        editorRoutes.deckSectionHtml() +   // Talk versions
        editorLayers.logoPanelHtml() +
        mediaInventory.panelHtml() +   // Pictures and media…
        linkMap.panelHtml() +   // Links between slides…
        editorTables.panelHtml() +   // Data tables… and Reusable blocks…
        editorTools.findReplaceHtml() +
        editorTools.checkHtml() +   // ✓ Check the presentation
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.deckNote', { id: deckElement.getAttribute('data-deck-id') || '' })) + '</p>';
    },
    /** Speaker notes as text: one line per paragraph, "2: text" for a line of click step 2 (noteLinesText). */
    notesToText(scene) {
      const notes = speakerNotesOf(scene);
      if (!notes) return '';
      const inLanguage = editorLanguages.notesTextOf(notes);   // (another language shown: its translation of the notes)
      if (inLanguage) return inLanguage.join('\n');
      return noteLinesText(noteLinesOfNotes(notes));   // (round 252: every word of the notes is a line, also bare words, headings and quotes)
    },
    /** Writes the speaker notes from the Notes field ("2: text" lights up on click 2). */
    textToNotes(scene, text) { this.writeNoteLines(scene, noteLinesOf(text)); },
    /** Writes the speaker notes from `lines` ([{ step, text }]): unchanged lines keep their formatting (mergeSpeakerNotes); the notes go only when no word at all is left in them. */
    writeNoteLines(scene, lines) {
      if (editorLanguages.writeNotes(scene, noteLinesText(lines))) return;   // (another language shown: the notes are its translation)
      const words = lines.some(line => String(line.text).trim());
      if (!words && !speakerNotesOf(scene)) return;
      const notes = ensureSpeakerNotes(scene, created => { if (editorLanguages.code()) created.setAttribute('data-tr-orig', ''); });   // (the canvas in another language: the notes made now are its translation)
      mergeSpeakerNotes(notes, lines);
      const translated = Array.from(notes.attributes).some(attribute => /^data-tr-(?!orig$)/.test(attribute.name) && attribute.value);
      if (!words && !translated && !notes.textContent.trim() && !notes.querySelector('img, svg, video, audio, canvas, iframe')) removeSpeakerNotes(scene);   // (round 252: never while words the lines did not show, or a translation, are in them)
    },
    /** A panel field changed: a number is kept within its limits, and the undo step is named after the field. */
    onPanelChange(event) {
      const input = event.target;
      this.leftField = input;   // (Tab out of a field: the change comes after the keyboard left it; focusSignature)
      // a number outside what the field takes: it is kept within, and said (not corrected without a word)
      if (input.type === 'number' && input.value !== '' && ((input.min !== '' && Number(input.value) < Number(input.min)) || (input.max !== '' && Number(input.value) > Number(input.max))))
        showToast(ui('editor.numberKeptWithin', { min: input.min || '…', max: input.max || '…' }));
      const label = input.closest('.editor-field, .editor-check');   // the field's name names the undo step (History list)
      this.nextLabel = label ? historyLabel((label.querySelector('span') || label).textContent) : null;
      try { this.onPanelChangeNamed(event); } finally { this.nextLabel = null; }
    },
    /** Sends a panel change to the part it belongs to: the Code tab, the Slide tab, All slides, Copy to, or the element. */
    onPanelChangeNamed(event) {
      const input = event.target;
      if (editorTools.playStep >= 0) editorTools.stopPlaying();   // see runAction
      if (input.matches('textarea[data-code], select[data-code-snippet]')) { editorCode.onChange(input); return; }   // the Code tab (section 20e)
      if (input.matches('textarea[data-html]')) { editorCode.onHtmlChange(input); return; }
      if (input.matches('textarea[data-js], select[data-js-snippet]')) { editorCode.onJsChange(input); return; }
      const scene = this.selected;
      if (input.hasAttribute('data-cue-part') && scene) { editorCues.fromForm(input, scene); return; }   // a field of a production cue's row (round 298)
      if (input.hasAttribute('data-title-scope')) return;   // (round 254: read when the Chapter field changes)
      if (input.dataset.slideField && scene) {
        this.onSlideFieldChange(input, scene);
      } else if (input.dataset.logoField) {
        editorLayers.setLogo(input);
      } else if (input.hasAttribute('data-copy-all')) {   // Copy to other slides: all of them, or none
        input.closest('.editor-copy-to').querySelectorAll('[data-copy-slide]').forEach(box => {
          box.checked = input.checked;
          if (input.checked) editorTools.copyToTicked.add(box.getAttribute('data-copy-slide')); else editorTools.copyToTicked.delete(box.getAttribute('data-copy-slide'));
        });
      } else if (input.hasAttribute('data-copy-slide')) {   // (kept outside the panel: a redraw keeps the ticks)
        if (input.checked) editorTools.copyToTicked.add(input.getAttribute('data-copy-slide')); else editorTools.copyToTicked.delete(input.getAttribute('data-copy-slide'));
      } else if (input.dataset.deckField) {
        this.onDeckFieldChange(input);
      } else if (!editorTools.onPanelChange(event)) {
        editorCanvas.onPanelChange(event);
      }
    },
    manySlideFields: ['estimate', 'hideLogo', 'noFooter', 'speaker'],   // the Slide-tab fields that apply to every picked slide
    /** A field of the Slide tab changed (data-slide-field): its name, time, title, transition, speaker, cues and the rest, one undo step each. */
    onSlideFieldChange(input, scene, each) {
      const field = input.dataset.slideField;
      const targets = !each && this.manySlideFields.includes(field) ? this.slideTargets(scene) : [scene];
      if (field === 'estimate' && targets.length > 1 && parseMinutesSeconds(input.value) === null) { showToast(ui('editor.badTime')); this.renderPanel(); return; }   // (a bad time says so once, not once per picked slide)
      if (targets.length > 1) {   // (round 284: several picked slides, one undo step; time, logo and footer draw the editor once, not once a slide)
        this.asOneStep(ui('editor.historyPickedField', { count: targets.length }), () => {
          if (field === 'speaker') { targets.forEach(one => this.onSlideFieldChange(input, one, true)); return; }
          this.edit(() => targets.forEach(one => {
            if (field === 'estimate') one.setAttribute('data-estimate', parseMinutesSeconds(input.value)); else one.toggleAttribute(field === 'hideLogo' ? 'data-hide-logo' : 'data-no-footer', input.checked);
            this.changedNodes.add(one);
          }));
          if (field === 'estimate') this.forgetBrowserTimes(targets.map(one => one.getAttribute('data-name')));
        });
        this.renderPanel();
        return;
      }
      const value = input.type === 'checkbox' ? input.checked : input.value;
      if (field === 'name') {
        const name = String(value).trim().toLowerCase();
        const taken = name !== scene.getAttribute('data-name') && this.modelScenes().some(other => other.getAttribute('data-name') === name);
        if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || taken) { showToast(ui(taken ? 'editor.nameTaken' : 'editor.badName')); this.renderPanel(); return; }
        const oldName = scene.getAttribute('data-name');
        this.edit(() => {
          scene.setAttribute('data-name', name);
          this.renameLinks(oldName, name);
        }, { node: scene });
      } else if (field === 'estimate') {
        const seconds = parseMinutesSeconds(value);
        if (seconds === null) { showToast(ui('editor.badTime')); this.renderPanel(); return; }
        this.edit(() => scene.setAttribute('data-estimate', seconds), { node: scene });
        this.forgetBrowserTimes([scene.getAttribute('data-name')]);   // the editor's time wins from now on
      } else if (field === 'title') slideChapters.retitle(scene, value, (input.closest('.editor-panel-body') || document).querySelector('[data-title-scope]'));   // (round 254: the chapter's name: the whole chapter or only this slide, one undo step)
      else if (field === 'transitionSpeed') {
        this.edit(() => { if (['fast', 'slow'].includes(value)) scene.setAttribute('data-transition-speed', value); else scene.removeAttribute('data-transition-speed'); }, { node: scene });
        editorLayers.previewTransition();   // you see it at once (section 20)
      }
      else if (field === 'advance') {   // Moves on by itself after … seconds (section 8)
        const seconds = Math.round(Number(value));
        this.edit(() => { if (seconds > 0) scene.setAttribute('data-advance', Math.min(seconds, CONFIG.selfRunningMaxSeconds)); else scene.removeAttribute('data-advance'); }, { node: scene });
      }
      else if (field === 'backup') { this.edit(() => this.slideTargets(scene).forEach(one => { one.toggleAttribute('data-backup', value); this.changedNodes.add(one); }), { node: scene }); showToast(ui(value ? 'editor.backupOn' : 'editor.backupOff')); }
      else if (field === 'speaker') editorSpeakers.assign(scene, value);   // the chapter's speaker
      else if (field.startsWith('cam') || field.startsWith('zoom')) editorCamera.assign(scene, field, value);   // where the camera is in the OBS window
      else if (field === 'cues') editorCues.assign(scene, value);   // the production cues of the slide
      else if (field === 'speakerRole') editorCues.assignRole(scene, value);   // the role of the speaker, for the broadcast overlay
      else if (field === 'rejoin') editorLesson.assignRejoin(scene, value);   // where extra help ends
      else if (field === 'skip') { this.edit(() => this.slideTargets(scene).forEach(one => { one.toggleAttribute('data-skip', value); this.changedNodes.add(one); }), { node: scene }); this.renderAll(); }   // (its mark in the slide list)
      else if (field === 'opening') this.edit(() => { if (value) scene.setAttribute('data-opening', 'cinematic'); else scene.removeAttribute('data-opening'); }, { node: scene });   // the cinematic title opening (section 8)
      else if (field === 'hideLogo') this.edit(() => scene.toggleAttribute('data-hide-logo', value), { node: scene });
      else if (field === 'noFooter') this.edit(() => scene.toggleAttribute('data-no-footer', value), { node: scene });
      else if (field === 'notes') this.edit(() => this.textToNotes(scene, value), { node: scene });
    },
    /** A field of the All slides tab changed (data-deck-field): the title, looping, fonts, text size, progress line, number format, footer, timings. */
    onDeckFieldChange(input) {
      const field = input.dataset.deckField;
      if (field === 'title') { this.edit(() => { this.model.title = input.value; }); return; }
      const deckElement = this.model.getElementById('deck');
      if (field === 'loop') { this.edit(() => deckElement.toggleAttribute('data-loop', input.checked)); return; }   // self-running: after the last slide, the first again (section 8)
      if (field === 'smartTransitions') { this.edit(() => deckElement.toggleAttribute('data-smart-transitions', input.checked)); return; }   // a slide without a transition gets one from its context (section 8)
      if (field === 'fontHeadings' || field === 'fontText') {   // All slides › Fonts: every title, or all running text (css/05)
        const name = field === 'fontHeadings' ? 'data-font-headings' : 'data-font-text';
        this.edit(() => { if (DECK_FONTS.some(([value]) => value === input.value) && input.value) deckElement.setAttribute(name, input.value); else deckElement.removeAttribute(name); });
        return;
      }
      if (field === 'textScale') {   // All slides › Text size: bigger for a classroom or a large room
        this.edit(() => { if (['bigger', 'biggest'].includes(input.value)) deckElement.setAttribute('data-text-scale', input.value); else deckElement.removeAttribute('data-text-scale'); });
        editorCommands.checkOverflow();
        return;
      }
      if (field === 'progressLine') {   // a thin bar that grows with the talk (section 7)
        this.edit(() => { if (['top', 'bottom'].includes(input.value)) deckElement.setAttribute('data-progress-line', input.value); else deckElement.removeAttribute('data-progress-line'); });
        return;
      }
      if (field === 'decimal') {   // how numbers are written in charts and counted numbers (section 5, documentDecimalMark)
        this.edit(() => {   // (" ,": "1 234,5", a decimal comma and a narrow space between thousands)
          const mark = input.value.trim();
          if (['.', ','].includes(mark)) deckElement.setAttribute('data-decimal', mark); else deckElement.removeAttribute('data-decimal');
          if (input.value === ' ,') deckElement.setAttribute('data-thousands', ' '); else deckElement.removeAttribute('data-thousands');
        });
        this.renderAll();
        return;
      }
      if (field === 'footer' || field === 'footerText') {   // a footer on every slide (section 7)
        const attribute = field === 'footer' ? 'data-footer' : 'data-footer-text', value = input.value.trim();
        this.edit(() => { if (value) deckElement.setAttribute(attribute, value); else deckElement.removeAttribute(attribute); });
        this.renderAll();
        return;
      }
      const property = field === 'stagger' ? '--reveal-stagger' : '--scene-enter-delay';
      const ms = clamp(parseInt(input.value, 10) || 0, 0, field === 'stagger' ? 2000 : 3000);
      this.edit(() => {
        const rest = (deckElement.getAttribute('style') || '').split(';').map(part => part.trim()).filter(part => part && !part.startsWith(property));
        rest.push(property + ': ' + ms + 'ms');
        deckElement.setAttribute('style', rest.join('; '));
      });
    },

