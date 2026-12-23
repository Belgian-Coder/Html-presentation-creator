//@ Section 18: editorCanvas methods for the Element tab: video and sound switches, animation triggers, the panel change handler, media, chart and content changes; continues in 18-canvas-element-place.
//@ inside: const editorCanvas = { ... } (from 18-canvas-element-sections)
//@ uses: editor, playStepOf, uiIcon, escapeHtml, ui, hasOwn, EXTRA_KEYFRAME_FIELDS, KEYFRAME_DEFAULTS, editorEffects, editorTables, editorCaptions, editorLayers, showToast, splitCountUpTyped, trimTimeParse, writeTextItem, clamp, CONFIG, countUpText, chartColour, chartHeaderRow, chartRows, editorTools, deck, followQrLink, LIST_BULLETS, picturePopout, videoTrim (from 17-editor-core-editor, 07-components-media, 03b-icons, 03-helpers, 04-texts, 18-editor-canvas, 07-components-motion, 18-canvas-effects, 19c-tables, 17-editor-captions, 20-editor-extras, 03c-interface, 14-texts, 01-config, 05c-count-ups, 07-fx-charts-3, 07-components-charts, 19-tools-animations-2, 02-state, 07-qr-code, 08-picture-popout, 18-canvas-video-trim, 07-media-trim)
//@ where: editor-only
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
    /** Its own animation plays with the slide or on a click (an animation that others use too gets a copy of its own; `copied`: always a copy). */
    setAnimationTrigger(element, trigger, copied = false) {
      const definitions = editor.animations();
      let name = element.getAttribute('data-animation');
      if (!definitions[name] || definitions[name].trigger === trigger) return;
      const users = scope => scope.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length;   // (the slide on the canvas may not be written back yet)
      const same = (a, b) => JSON.stringify(Object.assign({}, a, { trigger: '' })) === JSON.stringify(Object.assign({}, b, { trigger: '' }));
      const base = name.replace(/(-\d+)+$/, '');
      const twin = Object.keys(definitions).find(other => other !== name && (other === base || other.startsWith(base + '-')) && definitions[other].trigger === trigger && same(definitions[other], definitions[name]));   // (a copy made before: used again, no rise-3, rise-4…)
      if (twin) { this.chooseAnimation(element, twin, trigger === 'slide'); return; }
      if (users(editor.model) - users(editor.selected) + users(this.scene) > 1 || copied) {
        let copy = base + '-2';
        for (let n = 3; hasOwn(definitions, copy); n++) copy = base + '-' + n;
        definitions[copy] = JSON.parse(JSON.stringify(definitions[name]));
        name = copy;
      }
      definitions[name].trigger = trigger;
      editor.saveAnimations(definitions);
      this.chooseAnimation(element, name, trigger === 'slide');   // (its click is added or taken away there)
    },
    /** A field of the Element tab changed: the matching change runs on the selected element in one undo step. */
    onPanelChange(event) {
      const input = event.target;
      if (input.matches('[data-anim-add-property]')) { this.addKeyframeProperty(input.value); return; }
      const element = this.selected;
      if (!element) return;
      // locked in the Layers tab: nothing of it changes (its name, and the captions shown while editing, are the editor's own)
      const elementChange = input.dataset.keyframe !== undefined || input.dataset.animField || input.dataset.fxSetting || (input.dataset.elementField && input.dataset.elementField !== 'editorName');
      if (elementChange && editorLayers.refuses([element])) { editor.renderPanel(); return; }
      if (this.panelChangeElsewhere(input)) return;
      const field = input.dataset.elementField;
      if (!field) return;
      const value = input.type === 'checkbox' ? input.checked : input.value;
      const linkAddress = field === 'linkUrl' ? this.checkedLinkAddress(element, value) : '';
      if (linkAddress === null || this.refusedTyped(field, value)) return;
      const context = { element, input, value, linkAddress };
      const changes = Object.assign({}, this.mediaChanges(context), this.chartChanges(context), this.contentChanges(context), this.lessonAndLinkChanges(context), this.placeAndAppearChanges(context));
      const change = changes[field] && this.withPlaceFollowUps(element, field, changes[field]);
      if (change) this.change(change, { keepClicks: field === 'step', rerender: field.startsWith('chart') || ['qr', 'appear', 'free', 'animation', 'animTrigger', 'captionPlace'].includes(field) });
      if (['appear', 'effect', 'speed', 'ease'].includes(field)) editorLayers.previewAppear(this.selected);   // you see the change at once (section 20)
    },
    /** + property: stretch or slant added to every keyframe at its normal value. */
    addKeyframeProperty(key) {
      if (EXTRA_KEYFRAME_FIELDS.includes(key)) this.editKeyframes(frames => frames.forEach(frame => { frame[key] = KEYFRAME_DEFAULTS[key]; }));
    },
    /** A field that another part handles (keyframes, an effect setting, a data table, the caption preview): handed over, true. */
    panelChangeElsewhere(input) {
      if (input.dataset.keyframe !== undefined || input.dataset.animField) { this.changeAnimation(input); return true; }
      if (input.dataset.fxSetting) { editorEffects.apply(input); return true; }
      if (input.dataset.tableField) { editorTables.onField(input); return true; }
      if (input.hasAttribute('data-caption-preview')) { editorCaptions.setPreview(input.checked); return true; }
      return false;
    },
    /** The Link field's web address, checked before anything is recorded (a refused one leaves no undo step): null when it was
        refused or was "#name", a slide of this file (written here); else the address ("example.com" gets https://). */
    checkedLinkAddress(element, value) {
      let linkAddress = String(value || '').trim();
      if (linkAddress.startsWith('#')) {
        const name = linkAddress.slice(1);
        if (!editor.modelScenes().some(scene => scene.getAttribute('data-name') === name)) { showToast(ui('editor.linkNoSlide', { name })); editor.renderPanel(); return null; }
        this.change(() => { element.setAttribute('data-goto', name); element.removeAttribute('data-href'); });
        return null;
      }
      if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/.]+$/.test(linkAddress)) return 'mailto:' + linkAddress;
      if (linkAddress && !/^(https?:|mailto:)/i.test(linkAddress)) {
        if (/^[a-z][a-z0-9+.-]*:(?!\d+(\/|$))/i.test(linkAddress)) { showToast(ui('editor.linkRefused')); editor.renderPanel(); return null; }   // (a port, "example.com:8080", is no scheme)
        linkAddress = 'https://' + linkAddress;
      }
      return linkAddress;
    },
    /** A typed number or clip time that cannot be read is refused before anything is recorded (no empty undo step, Redo stays): true, with a message. */
    refusedTyped(field, value) {
      let message = '';
      if (field === 'countUp' && !splitCountUpTyped(value)) message = this.badNumberText();
      if ((field === 'trimStart' || field === 'trimEnd') && String(value).trim() !== '' && trimTimeParse(value) === null) message = ui('editor.trimBadTime');
      if (!message) return false;
      showToast(message);
      editor.renderPanel();
      return true;
    },
    /** The Element tab's changes to a picture, video or sound and to a counted number, by field name. */
    mediaChanges({ element, value }) {
      const media = element.matches('img, video, audio') ? element : element.querySelector('img, video, audio');
      const numberElement = element.matches('.count-up') ? element : element.querySelector('.count-up');
      return {
        alt: () => media.setAttribute('alt', value),
        captionPlace: () => { if (['below', 'top', 'bottom'].includes(value)) media.setAttribute('data-caption-place', value); else media.removeAttribute('data-caption-place'); },   // where the captions sit
        playStep: () => { if (Number(value)) media.setAttribute('data-play-step', value); else media.removeAttribute('data-play-step'); },
        sound: () => { media.toggleAttribute('muted', !value); },
        loop: () => { media.toggleAttribute('loop', !!value); },   // a clip or sound that starts again at its end (background music)
        autoplay: () => { if (value) media.removeAttribute('data-play-step'); else media.setAttribute('data-play-step', '1'); },   // with the slide, or on its first click (the number is chosen next to it)
        soundHidden: () => { element.toggleAttribute('data-badge-hidden', !!value); },   // its speaker not shown while presenting (css/05)
        popout: () => { if (!!value === picturePopout.byDefault(media)) media.removeAttribute('data-popout'); else media.setAttribute('data-popout', value ? 'on' : 'off'); },   // opens full screen when clicked (the default needs no mark)
        trimStart: () => videoTrim.typed(media, 'trimStart', value),   // the part of the video that plays (js 18-canvas-video-trim)
        trimEnd: () => videoTrim.typed(media, 'trimEnd', value),
        countUp: () => {
          const parts = splitCountUpTyped(value);   // ("1,2 Md €": 1,2 counts, " Md €" goes into the text after it)
          if (!parts) { showToast(this.badNumberText()); return; }
          writeTextItem({ kind: 'number', element: numberElement }, parts.value);   // (written as the shown language writes numbers, unless a separator is chosen)
          this.placeCountUpWords(numberElement, parts);
        },
        countFrom: () => { const from = parseFloat(value); if (Number.isFinite(from) && from !== 0) numberElement.setAttribute('data-from', String(from)); else numberElement.removeAttribute('data-from'); },
        countDuration: () => { const ms = clamp(parseInt(value, 10) || 0, 0, 20000); if (ms && ms !== CONFIG.countUp.durationMs) numberElement.setAttribute('data-duration', String(ms)); else numberElement.removeAttribute('data-duration'); },
        countStyle: () => { if (value === 'roll') numberElement.setAttribute('data-count-style', 'roll'); else numberElement.removeAttribute('data-count-style'); },
        countSeparator: () => {
          const separator = value === ' ,' ? ' ' : value;   // (" ,": 12 500,5, a space and a decimal comma)
          numberElement.removeAttribute('data-decimal');
          if (value === 'auto') numberElement.removeAttribute('data-separator');   // (as the language the slides are shown in writes it)
          else numberElement.setAttribute('data-separator', [',', ' ', '.'].includes(separator) ? separator : '');   // (None stays None: "" is a choice)
          if (value === ' ,') numberElement.setAttribute('data-decimal', ',');
          numberElement.textContent = countUpText(numberElement, parseFloat(numberElement.dataset.to)); },
      };
    },
    /** The Element tab's changes to a chart, by field name. */
    chartChanges({ element, input, value }) {
      return {
        chartType: () => { element.setAttribute('data-chart', ['bar', 'stacked', 'hstacked', 'hbar', 'line', 'area', 'pie'].includes(value) ? value : value === 'stacked100' ? 'stacked' : 'bar'); this.setOrRemove(element, 'data-stack', value === 'stacked100' ? 'percent' : ''); },   // (100% stacked: stacked bars as shares)
        chartColour: () => this.setChartColour(element, Number(input.dataset.series), value),
        chartGap: () => this.setOrRemove(element, 'data-stack-gap', value),
        chartTotals: () => this.setOrRemove(element, 'data-totals', value === (element.getAttribute('data-stack') !== 'percent') ? '' : value ? 'show' : 'none'),
        chartSeries: () => this.setChartSeries(element, clamp(parseInt(value, 10) || 1, 1, 8)),
        chartLabels: () => this.setOrRemove(element, 'data-labels', value),
        chartTarget: () => this.setOrRemove(element, 'data-target', Number.isFinite(parseFloat(value)) ? String(parseFloat(value)) : ''),
        chartMax: () => this.setOrRemove(element, 'data-max', parseFloat(value) > 0 ? String(parseFloat(value)) : ''),   // (the axis reaches at least this far: marks out of 20)
        chartTargetLabel: () => this.setOrRemove(element, 'data-target-label', value.trim()),
        chartCompare: () => this.setOrRemove(element, 'data-compare', value),
        chartBetter: () => this.setOrRemove(element, 'data-better', value),
        chartLead: () => Array.from(element.querySelectorAll('table tr')).filter(chartHeaderRow).forEach(row => Array.from(row.querySelectorAll('th')).slice(1).forEach(cell => cell.classList.toggle('is-highlight', value !== '' && cell.textContent.trim() === value))),
        chartRevealSeries: () => { element.toggleAttribute('data-reveal-series', !!value); if (value) element.removeAttribute('data-story'); },   // (a story chart already shows one column per click)
        chartStory: () => { element.toggleAttribute('data-story', !!value); if (value) element.removeAttribute('data-reveal-series'); },
        chartSort: () => this.setOrRemove(element, 'data-sort', value ? 'value' : ''),
        chartUnit: () => { if (value) element.setAttribute('data-unit', value); else element.removeAttribute('data-unit'); },
        chartRows: () => this.writeChartGrid(element, input, value),
      };
    },
    /** Writes the chart's rows from the Element tab's grid `value`, with what a grid paste left on its `input`: a target dropped or kept, the series it is compared with, sample marks, the deck's decimal sign, the unit. */
    writeChartGrid(element, input, value) {
      const left = input.dataset;
      if (left.gridDrop) { element.removeAttribute('data-target'); element.removeAttribute('data-target-label'); delete left.gridDrop; }
      if (left.gridTarget) { const kept = JSON.parse(left.gridTarget); element.setAttribute('data-target', String(kept.value)); if (kept.label) element.setAttribute('data-target-label', kept.label); delete left.gridTarget; }
      if (left.gridCompare !== undefined) { if (left.gridCompare) element.setAttribute('data-compare', left.gridCompare); else element.removeAttribute('data-compare'); delete left.gridCompare; }   // (compared with another series)
      if (left.gridSamples) { editorTools.remarkSamples(element.closest('section.scene'), element); delete left.gridSamples; }
      if (left.gridDecimal) { editor.model.getElementById('deck').setAttribute('data-decimal', left.gridDecimal); delete left.gridDecimal; }
      if (left.gridUnit !== undefined) { this.setOrRemove(element, 'data-unit', left.gridUnit); delete left.gridUnit; }   // (a grid paste may bring its unit)
      this.writeChartRows(element, value);
    },
    /** The Element tab's changes to a QR code, a table, a list, a progress bar, a break timer and a slide jump, by field name. */
    contentChanges({ element, value }) {
      return {
        qr: () => {   // the address of the code; the link written beside it follows while it still shows what the old address gave
          const old = element.getAttribute('data-qr') || '';
          element.setAttribute('data-qr', value.trim());
          followQrLink(element, old, value);
        },
        tableHeader: () => { const table = element.closest('table.data-table'); if (table) table.toggleAttribute('data-table-header', !!value); },   // the header row in the accent colour (css/05)
        tableNumbers: () => { const table = element.closest('table.data-table'); if (table) table.toggleAttribute('data-table-numbers', !!value); },   // the columns after the first to the right (css/05)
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
      };
    },
