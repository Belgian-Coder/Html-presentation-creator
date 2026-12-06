//@ Section 18: editorCanvas methods for keyframe editor and the Element tab, second half of 18-canvas-element.
//@ inside: const editorCanvas = { ... } (from 18-canvas-element)
//@ uses: editor, escapeHtml, editorLayers, CONFIG, stage, editorTools, clamp, showToast, splitCountUpTyped (from 14-texts, 17-editor-core, 03-helpers, 20-editor-extras, 01-config, 02-state, 19-tools-animations-2, 03c-interface)
//@ where: editor-only
    keyframeEditorHtml(name, definition) {
      const field = (label, input) => editor.field(label, input);
      const option = (value, label, current) => '<option value="' + escapeHtml(value) + '"' + (String(value) === String(current) ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const frames = sortedKeyframes(definition);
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
        '<table class="editor-keyframe-table"><thead><tr>' + shownFields.map(key => '<th>' + escapeHtml(ui('editor.key' + key.replace(/^./, c => c.toUpperCase()))) + '</th>').join('') + '<th>' + escapeHtml(ui('editor.keyEase')) + '</th><th></th></tr></thead><tbody>' +
        frames.map((frame, index) => '<tr>' + shownFields.map(key => '<td><input type="number" step="any" data-keyframe="' + index + '" data-key="' + key + '"' +
          ' value="' + (frame[key] === undefined ? '' : escapeHtml(String(frame[key]))) + '" placeholder="' + (key === 'at' ? '' : KEYFRAME_DEFAULTS[key]) + '"></td>').join('') +
          '<td>' + (index < frames.length - 1 ? '<button class="keyframe-ease" data-action="motion-ease-row" data-index="' + index + '" title="' + escapeHtml(ui('editor.keyEaseTooltip')) + '">' + escapeHtml(editorMotion.easeLabel(frame.ease || '')) + '</button>' : '') + '</td>' +
          '<td><button data-action="remove-keyframe" data-index="' + index + '" title="' + escapeHtml(ui('editor.removeKeyframe')) + '">×</button></td></tr>').join('') +
        '</tbody></table>' +
        (unusedExtras.length ? '<select class="editor-add-property" data-anim-add-property aria-label="' + escapeHtml(ui('editor.tlLaneAdd')) + '"><option value="">' + escapeHtml(ui('editor.tlLaneAdd')) + '</option>' +
          unusedExtras.map(key => '<option value="' + key + '">' + escapeHtml(ui('editor.key' + key.replace(/^./, c => c.toUpperCase()))) + '</option>').join('') + '</select>' : '') +
        '<div class="editor-buttons"><button data-action="add-keyframe" data-ui="editor.addKeyframe"></button>' +
        '<button data-action="preview-animation" data-ui="editor.previewAnimation"></button>' +
        '<button data-action="copy-animation" data-ui="editor.copyAnimation"></button>' +
        '<button data-action="motion-mine-save" data-ui="editor.mineSave" data-ui-title="editor.mineSaveTooltip"></button></div></div>';   // My animations (section 20b)
    },

    /* ---- Element changes ---- */
    /** The switches of a video or sound in the Element tab, as small chips with a picture: Sound (not muted), Loop, Autoplay
        (with the slide; off: on a click, its number chosen next to them) and, for a sound, Hide its speaker. They are the
        fields `sound`, `loop`, `autoplay` and `soundHidden` of onPanelChange. */
    mediaTogglesHtml(media, names) {
      const TOGGLES = {
        sound: ['volume', 'editor.toggleSound', 'sound', !media.hasAttribute('muted')],
        loop: ['repeat', 'editor.toggleLoop', 'loop', media.hasAttribute('loop')],
        autoplay: ['play', 'editor.toggleAutoplay', 'autoplay', !playStepOf(media)],
        hidden: ['eyeOff', 'editor.toggleHidden', 'soundHidden', !!media.parentElement && media.parentElement.hasAttribute('data-badge-hidden')],
      };
      const chips = names.map(name => {
        const [icon, label, field, on] = TOGGLES[name];
        return '<label class="media-toggle"><input type="checkbox" data-element-field="' + field + '"' + (on ? ' checked' : '') + '>' + uiIcon(icon) + '<span>' + escapeHtml(ui(label)) + '</span></label>';
      }).join('');
      const clicks = playStepOf(media) ? editor.field('editor.videoPlays', '<select data-element-field="playStep">' + [1, 2, 3, 4].map(n =>
        '<option value="' + n + '"' + (n === playStepOf(media) ? ' selected' : '') + '>' + escapeHtml(ui('editor.onClick', { number: n })) + '</option>').join('') + '</select>') : '';
      return '<div class="media-toggles" role="group" aria-label="' + escapeHtml(ui('editor.mediaToggles')) + '">' + chips + '</div>' + clicks;
    },
    /** Its own animation plays with the slide or on a click (an animation that others use too gets a copy of its own). */
    setAnimationTrigger(element, trigger) {
      const definitions = editor.animations();
      let name = element.getAttribute('data-animation');
      if (!definitions[name] || definitions[name].trigger === trigger) return;
      const users = scope => scope.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length;   // (the slide on the canvas may not be written back yet)
      const same = (a, b) => JSON.stringify(Object.assign({}, a, { trigger: '' })) === JSON.stringify(Object.assign({}, b, { trigger: '' }));
      const base = name.replace(/(-\d+)+$/, '');
      const twin = Object.keys(definitions).find(other => other !== name && (other === base || other.startsWith(base + '-')) && definitions[other].trigger === trigger && same(definitions[other], definitions[name]));   // (a copy made before: used again, no rise-3, rise-4…)
      if (twin) { this.chooseAnimation(element, twin); return; }
      if (users(editor.model) - users(editor.selected) + users(this.scene) > 1) {
        let copy = base + '-2';
        for (let n = 3; hasOwn(definitions, copy); n++) copy = base + '-' + n;
        definitions[copy] = JSON.parse(JSON.stringify(definitions[name]));
        name = copy;
      }
      definitions[name].trigger = trigger;
      editor.saveAnimations(definitions);
      this.chooseAnimation(element, name);   // (its click is added or taken away there)
    },
    onPanelChange(event) {
      const input = event.target;
      if (input.matches('[data-anim-add-property]')) {   // + property: stretch or slant in every keyframe at its normal value
        const key = input.value;
        if (EXTRA_KEYFRAME_FIELDS.includes(key)) this.editKeyframes(frames => frames.forEach(frame => { frame[key] = KEYFRAME_DEFAULTS[key]; }));
        return;
      }
      const element = this.selected;
      if (!element) return;
      if (input.dataset.keyframe !== undefined || input.dataset.animField) { this.changeAnimation(input); return; }
      if (input.dataset.fxSetting) { editorEffects.apply(input); return; }   // a field of the Effect section
      if (input.dataset.tableField) { editorTables.onField(input); return; }   // a field of the Data table section (round 19B)
      if (input.hasAttribute('data-caption-preview')) { editorCaptions.setPreview(input.checked); return; }   // the long-caption preview switch (round 22B)
      const field = input.dataset.elementField;
      if (!field) return;
      if (['free', '--x', '--y', '--w', '--h'].includes(field) && editorLayers.refuses([element])) { editor.renderPanel(); return; }
      const value = input.type === 'checkbox' ? input.checked : input.value;
      // a web address: checked before anything is recorded (a refused one leaves no undo step); "#name" is a slide of this file
      let linkAddress = '';
      if (field === 'linkUrl') {
        linkAddress = String(value || '').trim();
        if (linkAddress.startsWith('#')) {
          const name = linkAddress.slice(1);
          if (!editor.modelScenes().some(scene => scene.getAttribute('data-name') === name)) { showToast(ui('editor.linkNoSlide', { name })); editor.renderPanel(); return; }
          this.change(() => { element.setAttribute('data-goto', name); element.removeAttribute('data-href'); });
          return;
        }
        if (linkAddress && !/^(https?:|mailto:)/i.test(linkAddress)) {
          if (/^[a-z][a-z0-9+.-]*:(?!\d+(\/|$))/i.test(linkAddress)) { showToast(ui('editor.linkRefused')); editor.renderPanel(); return; }   // (a port, "example.com:8080", is no scheme)
          linkAddress = 'https://' + linkAddress;   // "example.com"
        }
      }
      const media = element.matches('img, video, audio') ? element : element.querySelector('img, video, audio');
      const numberElement = element.matches('.count-up') ? element : element.querySelector('.count-up');
      const changes = {
        alt: () => media.setAttribute('alt', value),
        captionPlace: () => { if (['below', 'top', 'bottom'].includes(value)) media.setAttribute('data-caption-place', value); else media.removeAttribute('data-caption-place'); },   // where the captions sit (round 22B)
        playStep: () => { if (Number(value)) media.setAttribute('data-play-step', value); else media.removeAttribute('data-play-step'); },
        sound: () => { media.toggleAttribute('muted', !value); },
        loop: () => { media.toggleAttribute('loop', !!value); },   // a clip or sound that starts again at its end (background music)
        autoplay: () => { if (value) media.removeAttribute('data-play-step'); else media.setAttribute('data-play-step', '1'); },   // with the slide, or on its first click (the number is chosen next to it)
        soundHidden: () => { element.toggleAttribute('data-badge-hidden', !!value); },   // its speaker not shown while presenting (css/05)
        countUp: () => {
          const parts = splitCountUpTyped(value);   // ("1,2 Md €": 1,2 counts, " Md €" goes into the text after it)
          if (!parts) { showToast(this.badNumberText()); return; }
          const separator = countUpSeparator(parts.number, parts.value, numberElement.hasAttribute('data-separator'));   // ("12.500,5": a point between the thousands, as typed; the language's only for a counter without a choice)
          if (separator) numberElement.setAttribute('data-separator', separator);
          writeTextItem({ kind: 'number', element: numberElement, typed: parts.number }, parts.value);
          this.placeCountUpWords(numberElement, parts);
        },
        countFrom: () => { const from = parseFloat(value); if (Number.isFinite(from) && from !== 0) numberElement.setAttribute('data-from', String(from)); else numberElement.removeAttribute('data-from'); },
        countDuration: () => { const ms = clamp(parseInt(value, 10) || 0, 0, 20000); if (ms && ms !== CONFIG.countUp.durationMs) numberElement.setAttribute('data-duration', String(ms)); else numberElement.removeAttribute('data-duration'); },
        countStyle: () => { if (value === 'roll') numberElement.setAttribute('data-count-style', 'roll'); else numberElement.removeAttribute('data-count-style'); },
        countSeparator: () => {
          const separator = value === ' ,' ? ' ' : value;   // (" ,": 12 500,5, a space and a decimal comma)
          numberElement.setAttribute('data-separator', [',', ' ', '.'].includes(separator) ? separator : '');   // (None stays None: "" is a choice, typing a number keeps it)
          if (value === ' ,') numberElement.setAttribute('data-decimal', ',');
          else if ((value === ' ' || value === ',') && numberElement.getAttribute('data-decimal') === ',') numberElement.removeAttribute('data-decimal');
          numberElement.textContent = countUpText(numberElement, parseFloat(numberElement.dataset.to)); },
        chartType: () => { element.setAttribute('data-chart', ['bar', 'stacked', 'hstacked', 'hbar', 'line', 'area', 'pie'].includes(value) ? value : value === 'stacked100' ? 'stacked' : 'bar'); this.setOrRemove(element, 'data-stack', value === 'stacked100' ? 'percent' : ''); },   // (100% stacked: stacked bars as shares)
        chartColour: () => this.setChartColour(element, Number(input.dataset.series), value),
        chartGap: () => this.setOrRemove(element, 'data-stack-gap', value),
        chartTotals: () => this.setOrRemove(element, 'data-totals', value === (element.getAttribute('data-stack') !== 'percent') ? '' : value ? 'show' : 'none'),
        chartSeries: () => this.setChartSeries(element, clamp(parseInt(value, 10) || 1, 1, 8)),
        chartLabels: () => this.setOrRemove(element, 'data-labels', value),
        chartTarget: () => this.setOrRemove(element, 'data-target', Number.isFinite(parseFloat(value)) ? String(parseFloat(value)) : ''),
        chartTargetLabel: () => this.setOrRemove(element, 'data-target-label', value.trim()),
        chartCompare: () => this.setOrRemove(element, 'data-compare', value),
        chartBetter: () => this.setOrRemove(element, 'data-better', value),
        chartLead: () => Array.from(element.querySelectorAll('table tr')).filter(chartHeaderRow).forEach(row => Array.from(row.querySelectorAll('th')).slice(1).forEach(cell => cell.classList.toggle('is-highlight', value !== '' && cell.textContent.trim() === value))),
        chartRevealSeries: () => { element.toggleAttribute('data-reveal-series', !!value); if (value) element.removeAttribute('data-story'); },   // (a story chart already shows one column per click)
        chartStory: () => { element.toggleAttribute('data-story', !!value); if (value) element.removeAttribute('data-reveal-series'); },
        chartSort: () => this.setOrRemove(element, 'data-sort', value ? 'value' : ''),
        chartUnit: () => { if (value) element.setAttribute('data-unit', value); else element.removeAttribute('data-unit'); },
        chartRows: () => { if (input.dataset.gridDrop) { element.removeAttribute('data-target'); element.removeAttribute('data-target-label'); delete input.dataset.gridDrop; } if (input.dataset.gridTarget) { const kept = JSON.parse(input.dataset.gridTarget); element.setAttribute('data-target', String(kept.value)); if (kept.label) element.setAttribute('data-target-label', kept.label); delete input.dataset.gridTarget; } if (input.dataset.gridSamples) { editorTools.remarkSamples(element.closest('section.scene'), element); delete input.dataset.gridSamples; } if (input.dataset.gridDecimal) { editor.model.getElementById('deck').setAttribute('data-decimal', input.dataset.gridDecimal); delete input.dataset.gridDecimal; } if (input.dataset.gridUnit !== undefined) { this.setOrRemove(element, 'data-unit', input.dataset.gridUnit); delete input.dataset.gridUnit; } this.writeChartRows(element, value); },   // (a grid paste may bring its unit)
        animTrigger: () => this.setAnimationTrigger(element, value === 'click' ? 'click' : 'slide'),
        qr: () => {   // the address of the code; the link written beside it follows while it still shows what the old address gave (round 32A)
          const old = element.getAttribute('data-qr') || '';
          element.setAttribute('data-qr', value.trim());
          followQrLink(element, old, value);
        },
        tableHeader: () => { const table = element.closest('table.data-table'); if (table) table.toggleAttribute('data-table-header', !!value); },   // the header row in the accent colour (css/05)
        tableStyle: () => { const table = element.closest('table.data-table'); if (table) { if (['striped', 'grid'].includes(value)) table.setAttribute('data-table-style', value); else table.removeAttribute('data-table-style'); } },   // lines (the default), striped rows, a full grid (css/05)
        bullets: () => { const list = element.closest('.big-list'); if (list) { if (LIST_BULLETS.includes(value) && value) list.setAttribute('data-bullets', value); else list.removeAttribute('data-bullets'); } },
        progress: () => {
          const percent = clamp(Math.round(Number(value) || 0), 0, 100);
          element.style.setProperty('--value', element.matches('.progress-ring') ? String(percent) : percent + '%');   // (a ring: a plain number, its circle counts to 100)
          const fill = element.querySelector('.ring-fill');
          if (fill) { fill.setAttribute('stroke-dasharray', percent + ' 100'); if (percent) fill.removeAttribute('visibility'); else fill.setAttribute('visibility', 'hidden'); }   // (0: no round dot)
          const label = element.querySelector('.progress-value');
          if (label) label.textContent = percent + ' %';
        },
        minutes: () => {   // the break's length; the slide shows it at once (while presenting it counts down from it)
          const time = (element.closest('.break-timer') || element).querySelector('.break-time'), minutes = clamp(parseInt(value, 10) || 10, 1, 240);
          time.setAttribute('data-minutes', minutes);
          time.textContent = String(minutes).padStart(2, '0') + ':00';
        },
        goto: () => { if (value) element.setAttribute('data-goto', value); else element.removeAttribute('data-goto'); },
        lessonFeedback: () => {   // the feedback of a quiz answer in a narrated copy (data-feedback on the answer)
          const answer = element.closest('.quiz-answers > *'), text = String(value).replace(/\s+/g, ' ').trim().slice(0, 600);
          if (!answer) return;
          if (text) answer.setAttribute('data-feedback', text); else answer.removeAttribute('data-feedback');
        },
        lessonRight: () => {   // this answer becomes the right one: it takes the click step, its look and the Correct mark of the old right answer, which takes this answer's place in the appearing order
          const answer = element.closest('.quiz-answers > *'), old = answer && Array.from(answer.parentElement.children).find(card => card.querySelector('.quiz-correct'));
          if (!value || !old || old === answer) return;
          for (const name of ['data-reveal-step', 'data-reveal-effect', 'data-focus', 'data-confetti']) {
            const mine = answer.getAttribute(name), theirs = old.getAttribute(name);
            if (theirs === null) answer.removeAttribute(name); else answer.setAttribute(name, theirs);
            if (mine === null) old.removeAttribute(name); else old.setAttribute(name, mine);
          }
          const order = answer.style.getPropertyValue('--order');
          if (answer.classList.contains('reveal')) {   // (an older quiz, each answer appearing on its own: the old right answer takes this one's place in the order)
            answer.classList.remove('reveal'); answer.style.removeProperty('--order'); if (!answer.getAttribute('style')) answer.removeAttribute('style');
            old.classList.add('reveal'); old.style.setProperty('--order', order || '2');
          }
          answer.append(old.querySelector('.quiz-correct'));
        },
        lessonBranch: () => {   // the slide a quiz answer sends the learner to (data-branch on the answer, round 33B)
          const answer = element.closest('.quiz-answers > *');
          if (!answer) return;
          if (value) answer.setAttribute('data-branch', value); else answer.removeAttribute('data-branch');
        },
        linkSlide: () => { if (value) { element.setAttribute('data-goto', value); element.removeAttribute('data-href'); } else { element.removeAttribute('data-goto'); element.removeAttribute('data-goto-back'); } },
        linkUrl: () => {   // a web address (or mail) instead of a slide (checked above: never javascript: and the like)
          if (!linkAddress) { element.removeAttribute('data-href'); return; }
          element.setAttribute('data-href', linkAddress);
          element.removeAttribute('data-goto'); element.removeAttribute('data-goto-back');
        },
        perRow: () => { if (/^[1-6]$/.test(String(value))) element.style.setProperty('--per-row', value); else element.style.removeProperty('--per-row'); if (!element.getAttribute('style')) element.removeAttribute('style'); },
        linkBack: () => element.toggleAttribute('data-goto-back', !!value),
        focus: () => element.toggleAttribute('data-focus', !!value),
        confetti: () => { if (value === 'none') element.removeAttribute('data-confetti'); else element.setAttribute('data-confetti', ['stars', 'hearts', 'emoji'].includes(value) ? value : ''); },   // 🎉 on its click (section 6)
        keepRatio: () => element.toggleAttribute('data-keep-ratio', !!value),   // its corners keep its proportions (Shift frees them)
        zoomIn: () => { const level = parseFloat(value); if (level > 1) element.setAttribute('data-zoom-in', String(clamp(level, 1.1, 4))); else element.removeAttribute('data-zoom-in'); },   // Zoom in on this click (section 6)   // Dim the rest on this click (section 6)
        until: () => { if (value) element.setAttribute('data-until', value); else element.removeAttribute('data-until'); },
        appear: () => this.setAppear(element, value),
        order: () => element.style.setProperty('--order', clamp(parseInt(value, 10) || 0, 0, 40)),
        step: () => element.setAttribute('data-reveal-step', clamp(parseInt(value, 10) || 1, 1, 20)),
        effect: () => { if (value) element.setAttribute('data-reveal-effect', value); else element.removeAttribute('data-reveal-effect'); this.dropHidingEffect(element); },
        speed: () => editorLayers.setSpeed(element, value),
        ease: () => editorLayers.setEase(element, value),
        editorName: () => editorLayers.applyName(element, value),
        animation: () => this.chooseAnimation(element, value),
        morph: () => { const name = animationName(value); if (name) element.setAttribute('data-morph', name); else element.removeAttribute('data-morph'); },
        free: () => this.setFree(element, value),
        '--x': () => element.style.setProperty('--x', (parseFloat(value) || 0) + 'px'),
        '--y': () => element.style.setProperty('--y', (parseFloat(value) || 0) + 'px'),
        '--w': () => element.style.setProperty('--w', Math.max(40, parseFloat(value) || 40) + 'px'),
        '--h': () => { if ((parseFloat(value) || 0) > 0) element.style.setProperty('--h', Math.max(4, parseFloat(value)) + 'px'); else element.style.removeProperty('--h'); },
      };
      if (changes[field] && ['--x', '--y', '--w', '--h'].includes(field)) { const set = changes[field]; changes[field] = () => { this.unlinkConnector(element); set(); }; }   // (a connected arrow placed by hand)
      if (changes[field] && ['--w', '--h'].includes(field) && element.hasAttribute('data-keep-ratio') && this.freeValue(element, '--w') && this.freeValue(element, '--h')) {   // Keeps its proportions: the other side follows
        const set = changes[field], ratio = this.freeValue(element, '--h') / this.freeValue(element, '--w');
        changes[field] = () => {
          set();
          if (!this.freeValue(element, field)) return;   // (cleared: as high as its content, or no width of its own: nothing to follow)
          if (field === '--w') element.style.setProperty('--h', Math.max(4, Math.round(this.freeValue(element, '--w') * ratio)) + 'px');
          else {
            const width = Math.max(40, Math.round(this.freeValue(element, '--h') / ratio));   // (never narrower than a drag allows: the height then follows that width)
            element.style.setProperty('--w', width + 'px');
            element.style.setProperty('--h', Math.round(width * ratio) + 'px');
          }
        };
      }
      if (changes[field] && ['--w', '--h'].includes(field)) { const set = changes[field]; changes[field] = () => { set(); editorTools.refit(element); }; }   // Keep fitting: the text fills its new size
      if (changes[field]) this.change(changes[field], { keepClicks: field === 'step', rerender: field.startsWith('chart') || ['qr', 'appear', 'free', 'animation', 'animTrigger', 'captionPlace'].includes(field) });
      if (['appear', 'effect', 'speed', 'ease'].includes(field)) editorLayers.previewAppear(this.selected);   // you see the change at once (section 20)
    },
    setAppear(element, mode) {
      const speed = editorLayers.speedOf(element), ease = editorLayers.easeOf(element);
      element.classList.toggle('reveal', mode === 'slide');
      if (mode === 'slide' && !element.style.getPropertyValue('--order')) element.style.setProperty('--order', this.nextOrder());
      if (mode !== 'slide') element.style.removeProperty('--order');
      if (mode === 'click') { if (!element.hasAttribute('data-reveal-step')) element.setAttribute('data-reveal-step', 1); }
      else { element.removeAttribute('data-reveal-step'); element.removeAttribute('data-reveal-effect'); }
      // (nothing appears: nothing to celebrate, and no control for it then; inside a click item it appears with that click)
      if (mode === 'always' && !(element.parentElement && element.parentElement.closest('[data-reveal-step]'))) element.removeAttribute('data-confetti');
      editorLayers.setSpeed(element, mode === 'always' ? '' : speed);   // kept for the new way it appears; nothing appears: no speed
      editorLayers.setEase(element, mode === 'always' ? '' : ease);
      if (!element.getAttribute('style')) element.removeAttribute('style');
    },
    nextOrder() {
      return Array.from(this.scene.querySelectorAll('[style*="--order"]')).reduce((highest, element) => Math.max(highest, parseFloat(element.style.getPropertyValue('--order')) || 0), -1) + 1;
    },
    /** An attribute set to `value`, or taken away when the value is empty. */
    setOrRemove(element, name, value) { if (value) element.setAttribute(name, value); else element.removeAttribute(name); },
    /** The table of a chart written from the Rows field. One line "label: value" per row (a * in front: amber); with several series the first line is the header "| Ours | *Rival A" and the rows are "label | 12 | 9". */
    writeChartRows(figure, text) {
      const oldSeries = chartSeriesOf(figure, chartRowsOf(figure)), colours = new Map(oldSeries.filter(item => item.colour).map(item => [item.name, item.colour]));   // (a section keeps its colour when its name stays, or when it is renamed in the same column)
      let table = figure.querySelector('table');
      if (!table) { table = document.createElement('table'); figure.appendChild(table); }
      const noteKey = (row, head, each) => (row.cells[0] ? row.cells[0].textContent.trim() : '') + '|' + (head ? head.textContent.trim() : '') + '|' + each.getAttribute('data-note');
      const oldHead = table.rows[0] && table.rows[0].querySelector('th') && table.rows[0].querySelectorAll('th').length > 1 ? table.rows[0] : null;
      const old = new Map();   // (callouts with their translations: found again by row, series and note text, so a moved series or a reordered paste keeps them)
      Array.from(table.rows).forEach(row => Array.from(row.cells).forEach((each, c) => { if (c && each.hasAttribute('data-note')) old.set(noteKey(row, oldHead && oldHead.cells[c], each), each); }));
      table.innerHTML = '';
      const lines = String(text).split('\n').map(line => line.trim()).filter(Boolean);
      const cell = (tag, value, highlight) => { const node = document.createElement(tag); node.textContent = value; if (highlight) node.className = 'is-highlight'; return node; };
      const valueCell = text => {   // (a number, with its callout in brackets: "34 [v2 launch @2]")
        const part = chartNoteSplit(text), node = cell('td', part.value || '0');
        if (part.note) node.setAttribute('data-note', part.note);
        if (part.note && part.step) node.setAttribute('data-note-step', String(part.step));
        return node;
      };
      const keepTranslations = () => Array.from(table.rows).forEach(row => Array.from(row.cells).forEach((each, c) => {   // (the translations of a callout that has not changed: same row label, series name and note text)
        const before = c && each.hasAttribute('data-note') ? old.get(noteKey(row, table.rows[0].querySelectorAll('th').length > 1 ? table.rows[0].cells[c] : null, each)) : null;
        if (before) before.getAttributeNames().filter(name => name.startsWith('data-tr-')).forEach(name => each.setAttribute(name, before.getAttribute(name)));
      }));
      if (lines.length && lines[0].includes('|')) {
        const heads = lines[0].split('|').map(part => part.trim()), head = document.createElement('tr');
        head.append(cell('th', heads[0]), ...heads.slice(1).map(name => cell('th', name.replace(/^\*\s*/, ''), name.startsWith('*'))));
        const renamed = heads.length - 1 === oldSeries.length;   // (a new name in the same column keeps that column's colour)
        head.querySelectorAll('th').forEach((th, k) => { const colour = colours.get(th.textContent) || (renamed && k && !oldSeries.some(item => item.name === th.textContent) ? oldSeries[k - 1].colour : ''); if (colour) th.setAttribute('data-colour', colour); });
        table.appendChild(document.createElement('thead')).appendChild(head);
        lines.slice(1).forEach(line => {
          const parts = line.split('|').map(part => part.trim()), row = document.createElement('tr');
          row.append(cell('th', parts[0]), ...heads.slice(1).map((x, s) => valueCell(parts[s + 1] || '0')));
          table.appendChild(row);
        });
        keepTranslations();
        return;
      }
      lines.filter((line, at) => !(at === 0 && line.includes('\t') && (/\p{L}/u.test(line.split('\t')[1] || '') || !/\d/.test(line.split('\t')[1] || '')))).forEach(line => {   // (a header row copied from a spreadsheet, "Quarter⇥Sales": no bar)
        const highlight = line.startsWith('*');
        const plain = line.replace(/^\*/, '');
        // label: value; else a row pasted from a spreadsheet (a tab) or "Q1 34" (a number at the end)
        const [label, value] = this.chartLineSplit(plain);
        const row = document.createElement('tr');
        if (highlight) row.className = 'is-highlight';
        row.append(cell('th', label.trim()), valueCell(value.trim() || '0'));
        table.appendChild(row);
      });
      keepTranslations();
    },
    /** One chart line as [label, value]: cut at the last ": " outside a callout (a time label "09:00: 34" keeps its colon), else at a tab, else before a number at the end ("Q1 34", "09:00 34"), else at the first colon. */
    chartLineSplit(line) {
      const note = line.indexOf('['), colon = line.lastIndexOf(': ', note < 0 ? line.length : note);
      if (colon >= 0) return [line.slice(0, colon), line.slice(colon + 1)];
      if (line.includes('\t')) return line.split('\t').slice(0, 2);
      const ending = line.match(/^(.*\S)\s+([-−]?[$€£¥]?\s?[\d.,]+\s*(?:%|k|K|M|bn)?\s*[$€£¥]?)$/);
      if (ending) return [ending[1], ending[2]];
      const first = line.indexOf(':');
      return first < 0 ? [line, ''] : [line.slice(0, first), line.slice(first + 1)];
    },
    /** The chart gets `count` series: columns are added (about 80% of the last one) or taken off the end, and the table is written again. */
    setChartSeries(figure, count) {
      const rows = chartRowsOf(figure), series = chartSeriesOf(figure, rows);
      if (count === series.length) return;
      if (count === 1) { this.writeChartRows(figure, rows.map(row => (row.highlight ? '*' : '') + row.label + ': ' + chartCellText(row.values[0])).join('\n')); return; }
      const head = Array.from(figure.querySelectorAll('table tr')).find(chartHeaderRow);
      const names = series.map(item => (item.highlight ? '*' : '') + item.name).slice(0, count);
      while (names.length < count) names.push(ui('chart.seriesName', { n: names.length + 1 }));
      const lines = rows.map(row => {
        const cells = row.values.map(chartCellText).slice(0, count);
        while (cells.length < count) cells.push(String(Math.round(row.values[row.values.length - 1].value * .8)));
        return [row.label].concat(cells).join(' | ');
      });
      this.writeChartRows(figure, [([head ? head.querySelector('th').textContent.trim() : ''].concat(names)).join(' | ')].concat(lines).join('\n'));
    },
    chooseAnimation(element, value) {
      if (!value) { element.removeAttribute('data-animation'); return; }
      const definitions = editor.animations();
      let name = value;
      if (value.startsWith('preset:')) {
        name = value.slice(7);
        definitions[name] = JSON.parse(JSON.stringify(ANIMATION_PRESETS[name]));
      } else if (value === 'new') {
        name = animationName('animation');
        for (let n = 2; hasOwn(definitions, name); n++) name = 'animation-' + n;
        definitions[name] = JSON.parse(JSON.stringify(ANIMATION_PRESETS.rise));
      }
      editor.saveAnimations(definitions);
      editorLayers.setSpeed(element, '');   // its own duration counts (Speed would override it)
      editorLayers.setEase(element, '');
      element.setAttribute('data-animation', name);
      element.classList.remove('reveal');   // its own animation replaces the usual rise-in
      element.style.removeProperty('--order');
      if (definitions[name].trigger === 'click' && !element.hasAttribute('data-reveal-step')) { element.setAttribute('data-reveal-step', 1); element.setAttribute('data-editor-step-added', ''); }
      else if (definitions[name].trigger !== 'click' && element.hasAttribute('data-editor-step-added')) { element.removeAttribute('data-reveal-step'); element.removeAttribute('data-editor-step-added'); }   // (the click an earlier click animation added goes)   // removed again with the animation (section 20b)
      element.removeAttribute('data-split'); element.removeAttribute('data-split-effect'); element.removeAttribute('data-split-order');   // its own animation decides how it appears (not word by word)
      element.style.removeProperty('--split-stagger');
      if (definitions[name].trigger === 'click') this.dropHidingEffect(element);
      if (!element.getAttribute('style')) element.removeAttribute('style');
    },
    /** An animation on the element's click replaces a click effect that hides it (it would hide the animation). */
    dropHidingEffect(element) {
      if (this.clickAnimationOf(element) && ['leave', 'fade-out'].includes(element.getAttribute('data-reveal-effect'))) element.removeAttribute('data-reveal-effect');
      if (element.hasAttribute('data-animation') && EMPHASIS_EFFECTS.includes(element.getAttribute('data-reveal-effect'))) element.removeAttribute('data-reveal-effect');   // its shake, pulse or jump would stop its own animation
    },
    /** True when the element has an animation that plays on its click. */
    clickAnimationOf(element) {
      const definition = editor.animations()[element.getAttribute('data-animation')];
      return !!definition && definition.trigger === 'click';
    },
    /** A field of the keyframe editor changed: the definition in the ANIMATIONS block changes. */
    changeAnimation(input) {
      const element = this.selected;
      const name = element.getAttribute('data-animation');
      const definitions = editor.animations();
      const definition = definitions[name];
      if (!definition) return;
      if (this.recordedInput !== input) { editor.record(); this.recordedInput = input; }   // one undo step per field
      if (input.dataset.keyframe !== undefined) {
        const frames = sortedKeyframes(definition);
        const frame = frames[Number(input.dataset.keyframe)];
        if (!frame) return;
        if (input.value === '' && input.dataset.key !== 'at') delete frame[input.dataset.key];
        else frame[input.dataset.key] = Number(input.value);
        definition.keyframes = frames;
      } else {
        const field = input.dataset.animField;
        if (field === 'alternate') definition.alternate = input.checked;
        else if (field === 'repeat') definition.repeat = /^inf/i.test(input.value.trim()) ? 'infinite' : Math.max(1, parseInt(input.value, 10) || 1);
        else if (field === 'duration' || field === 'delay') definition[field] = Math.max(0, parseInt(input.value, 10) || 0);
        else if (field === 'origin') { if (originShift(input.value)) definition.origin = input.value; else delete definition.origin; }   // (the middle: none)
        else definition[field] = input.value;
        if (field === 'trigger') this.setTriggerForAll(name, input.value);
      }
      editor.saveAnimations(definitions);
      editor.changed(editor.selected);
      if (input.dataset.keyframe === undefined || input.dataset.key === 'at') { this.recordedInput = null; editor.renderPanel(); }
    },
    /** "On its click" needs a click step on every element that plays this animation, "with the slide" none. */
    setTriggerForAll(name, trigger) {
      const users = scope => Array.from(scope.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]'));
      const fix = element => {
        if (trigger === 'click' && !element.hasAttribute('data-reveal-step')) element.setAttribute('data-reveal-step', 1);
        if (trigger === 'click') this.dropHidingEffect(element);
        if (trigger === 'slide' && !element.hasAttribute('data-reveal-effect')) element.removeAttribute('data-reveal-step');
      };
      users(this.scene).forEach(fix);
      this.writeBack();
      users(editor.model).forEach(element => { fix(element); editor.changedNodes.add(element.closest('section.scene') || element); });
    },
    /** Plays the selected element's animation on the canvas (the canvas itself stays still). */
    /** Plays the selected element's animation (or `definition`, e.g. a preset under the pointer) on the still canvas.
        { loop: true }: again and again, with a short rest in its end state, until stopPreview (the pointer left it). */
    previewAnimation(definitionToShow, { loop = false } = {}) {
      const element = this.selected;
      const definition = definitionToShow || (element && editor.animations()[element.getAttribute('data-animation')]);
      if (!definition) return;
      const { keyframes, timing } = webAnimation(definition, element ? (parseFloat(element.style.getPropertyValue('--element-opacity')) || 1) : 1);   // (times its own opacity, Style)
      this.stopPreview();   // one preview at a time
      const hiddenUntilClick = Array.from(this.scene.querySelectorAll('[data-reveal-step]:not(.is-revealed)'));
      hiddenUntilClick.forEach(item => item.classList.add('is-revealed'));   // keep click items visible meanwhile
      element.classList.add('is-previewing');   // the still rules skip .is-previewing, so the preview can move it
      // a few seconds at most: fewer rounds of a long animation (a single very long one plays faster)
      const duration = timing.duration, cap = CONFIG.editor.previewMaxMs;
      const rounds = Math.max(1, Math.min(definition.repeat === 'infinite' ? 3 : Math.max(1, Number(definition.repeat) || 1), Math.floor(cap / duration)));
      const animation = element.animate(keyframes, Object.assign(timing, {
        delay: Math.min(1000, Math.max(0, Number(definition.delay) || 0)),
        iterations: loop ? Infinity : rounds, endDelay: loop ? CONFIG.editor.previewLoopRestMs : 0,
      }));
      if (duration > cap) animation.playbackRate = duration / cap;
      const done = () => {
        if (this.previewRun && this.previewRun.animation !== animation) return;   // a newer preview owns the element now
        this.previewRun = null;
        element.classList.remove('is-previewing');
        hiddenUntilClick.forEach(item => item.classList.remove('is-revealed'));
      };
      this.previewRun = { animation, done, loop };
      animation.onfinish = done;
      animation.oncancel = done;
    },

    /** Ends a running preview (another preview, another element). */
    stopPreview() {
      const run = this.previewRun;
      if (!run) return;
      this.previewRun = null;
      try { run.animation.cancel(); } catch (e) { /* already gone */ }
      run.done();
    },

