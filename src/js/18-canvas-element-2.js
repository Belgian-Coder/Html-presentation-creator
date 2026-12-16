//@ Section 18: editorCanvas methods for element changes from the Element tab, and chart rows and series.
//@ inside: const editorCanvas = { ... } (from 18-canvas-element-sections)
//@ uses: editor, stepsOf, playStepOf, uiIcon, escapeHtml, ui, hasOwn, EXTRA_KEYFRAME_FIELDS, KEYFRAME_DEFAULTS, editorEffects, editorTables, editorCaptions, editorLayers, showToast, splitCountUpTyped, countUpSeparator, writeTextItem, clamp, CONFIG, countUpText, chartColour, chartHeaderRow, chartRows, editorTools, deck, followQrLink, LIST_BULLETS, animationName, chartSeriesOf, chartRowsOf, chartNoteSplit, chartCellText, ANIMATION_PRESETS, EMPHASIS_EFFECTS, sortedKeyframes, originShift, state, webAnimation (from 17-editor-core-editor, 07-components-media, 03b-icons, 03-helpers, 04-texts, 18-editor-canvas, 07-components-motion, 18-canvas-effects, 19c-tables, 17-editor-captions, 20-editor-extras, 03c-interface, 14-texts, 01-config, 05c-count-ups, 07-fx-charts-3, 07-components-charts, 19-tools-animations-2, 02-state, 07-qr-code, 07-components-charts-3)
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
    /** A field of the Element tab changed: the matching change runs on the selected element in one undo step. */
    onPanelChange(event) {
      const input = event.target;
      if (input.matches('[data-anim-add-property]')) { this.addKeyframeProperty(input.value); return; }
      const element = this.selected;
      if (!element || this.panelChangeElsewhere(input)) return;
      const field = input.dataset.elementField;
      if (!field) return;
      if (['free', '--x', '--y', '--w', '--h'].includes(field) && editorLayers.refuses([element])) { editor.renderPanel(); return; }
      const value = input.type === 'checkbox' ? input.checked : input.value;
      const linkAddress = field === 'linkUrl' ? this.checkedLinkAddress(element, value) : '';
      if (linkAddress === null) return;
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
      if (linkAddress && !/^(https?:|mailto:)/i.test(linkAddress)) {
        if (/^[a-z][a-z0-9+.-]*:(?!\d+(\/|$))/i.test(linkAddress)) { showToast(ui('editor.linkRefused')); editor.renderPanel(); return null; }   // (a port, "example.com:8080", is no scheme)
        linkAddress = 'https://' + linkAddress;
      }
      return linkAddress;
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
    /** Writes the chart's rows from the Element tab's grid `value`, with what a grid paste left on its `input`: a target dropped or kept, sample marks, the deck's decimal sign, the unit. */
    writeChartGrid(element, input, value) {
      const left = input.dataset;
      if (left.gridDrop) { element.removeAttribute('data-target'); element.removeAttribute('data-target-label'); delete left.gridDrop; }
      if (left.gridTarget) { const kept = JSON.parse(left.gridTarget); element.setAttribute('data-target', String(kept.value)); if (kept.label) element.setAttribute('data-target-label', kept.label); delete left.gridTarget; }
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
    /** The Element tab's changes to a quiz answer and to a link, by field name. */
    lessonAndLinkChanges({ element, value, linkAddress }) {
      return {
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
        lessonBranch: () => {   // the slide a quiz answer sends the learner to (data-branch on the answer)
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
        linkBack: () => element.toggleAttribute('data-goto-back', !!value),
      };
    },
    /** The Element tab's changes to the click extras, how the element appears, its animation and its free place, by field name. */
    placeAndAppearChanges({ element, value }) {
      return {
        animTrigger: () => this.setAnimationTrigger(element, value === 'click' ? 'click' : 'slide'),
        perRow: () => { if (/^[1-6]$/.test(String(value))) element.style.setProperty('--per-row', value); else element.style.removeProperty('--per-row'); if (!element.getAttribute('style')) element.removeAttribute('style'); },
        focus: () => element.toggleAttribute('data-focus', !!value),
        confetti: () => { if (value === 'none') element.removeAttribute('data-confetti'); else element.setAttribute('data-confetti', ['stars', 'hearts', 'emoji'].includes(value) ? value : ''); },   // 🎉 on its click (section 6)
        keepRatio: () => element.toggleAttribute('data-keep-ratio', !!value),   // its corners keep its proportions (Shift frees them)
        zoomIn: () => { const level = parseFloat(value); if (level > 1) element.setAttribute('data-zoom-in', String(clamp(level, 1.1, 4))); else element.removeAttribute('data-zoom-in'); },   // Zoom in on this click (section 6)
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
    },
    /** A change of the free place or size, with what follows it: a connected arrow becomes an ordinary one, Keep the ratio moves
        the other side, and Keep fitting fits the text to the new size. */
    withPlaceFollowUps(element, field, change) {
      if (!['--x', '--y', '--w', '--h'].includes(field)) return change;
      let set = () => { this.unlinkConnector(element); change(); };
      if (['--w', '--h'].includes(field) && element.hasAttribute('data-keep-ratio') && this.freeValue(element, '--w') && this.freeValue(element, '--h')) {
        const setOne = set, ratio = this.freeValue(element, '--h') / this.freeValue(element, '--w');
        set = () => {
          setOne();
          if (!this.freeValue(element, field)) return;   // (cleared: as high as its content, or no width of its own: nothing to follow)
          if (field === '--w') element.style.setProperty('--h', Math.max(4, Math.round(this.freeValue(element, '--w') * ratio)) + 'px');
          else {
            const width = Math.max(40, Math.round(this.freeValue(element, '--h') / ratio));   // (never narrower than a drag allows: the height then follows that width)
            element.style.setProperty('--w', width + 'px');
            element.style.setProperty('--h', Math.round(width * ratio) + 'px');
          }
        };
      }
      if (!['--w', '--h'].includes(field)) return set;
      const placed = set;
      return () => { placed(); editorTools.refit(element); };
    },
    /** How the element appears: always, with the slide (in the slide's order) or on a click; its speed and easing stay. */
    setAppear(element, mode) {
      const speed = editorLayers.speedOf(element), ease = editorLayers.easeOf(element);
      element.classList.toggle('reveal', mode === 'slide');
      if (mode === 'slide' && !element.style.getPropertyValue('--order')) element.style.setProperty('--order', this.nextOrder());
      if (mode !== 'slide') element.style.removeProperty('--order');
      if (mode === 'click') { if (!element.hasAttribute('data-reveal-step')) element.setAttribute('data-reveal-step', this.nextClickStep()); }
      else { element.removeAttribute('data-reveal-step'); element.removeAttribute('data-reveal-effect'); }
      // (nothing appears: nothing to celebrate, and no control for it then; inside a click item it appears with that click)
      if (mode === 'always' && !(element.parentElement && element.parentElement.closest('[data-reveal-step]'))) element.removeAttribute('data-confetti');
      editorLayers.setSpeed(element, mode === 'always' ? '' : speed);   // kept for the new way it appears; nothing appears: no speed
      editorLayers.setEase(element, mode === 'always' ? '' : ease);
      if (!element.getAttribute('style')) element.removeAttribute('style');
    },
    /** The next free place in the slide's appearing order (one after the highest --order). */
    nextOrder() {
      return Array.from(this.scene.querySelectorAll('[style*="--order"]')).reduce((highest, element) => Math.max(highest, parseFloat(element.style.getPropertyValue('--order')) || 0), -1) + 1;
    },
    /** The next click of the slide (one after its last click step, at most 20): a new "on a click" item comes after the ones already there. */
    nextClickStep(scene = this.scene) { return Math.min(stepsOf(scene) + 1, 20); },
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
        const headCell = name => {   // (a series name; "Ours [Ahead on every test @2]" is a story highlight: that click brings it forward with its takeaway)
          const part = chartNoteSplit(name.replace(/^\*\s*/, '')), focus = /@\s*\d+\s*\]\s*$/.test(name), node = cell('th', focus ? part.value : name.replace(/^\*\s*/, ''), name.startsWith('*'));
          if (focus) node.setAttribute('data-focus-step', String(part.step));
          if (focus && part.note) node.setAttribute('data-takeaway', part.note);
          return node;
        };
        head.append(cell('th', heads[0]), ...heads.slice(1).map(headCell));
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
      lines.filter((line, at) => !(at === 0 && line.includes('\t') && (/\p{L}/u.test(line.split('\t')[1] || '') || !/\d/.test(line.split('\t')[1] || '')))).forEach((line, at) => {   // (a header row copied from a spreadsheet, "Quarter⇥Sales": no bar)
        const highlight = line.startsWith('*');
        const plain = line.replace(/^\*/, '');
        // label: value; else a row pasted from a spreadsheet (a tab) or "Q1 34" (a number at the end)
        const [label, value] = this.chartLineSplit(plain, at);
        const row = document.createElement('tr');
        if (highlight) row.className = 'is-highlight';
        row.append(cell('th', label.trim()), valueCell(value.trim() || '0'));
        table.appendChild(row);
      });
      keepTranslations();
    },
    /** One chart line as [label, value] (`at`: its place, for a line of only a number): cut at the last ": " outside a callout (a time label "09:00: 34" keeps its colon), else at a tab, else before a number at the end ("Q1 34", "09:00 34"), else at the first colon. */
    chartLineSplit(line, at = 0) {
      if (/^[-−]?[$€£¥]?\s?(?:\d{1,2}(?:[   ]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)*)\s?(?:%|k|K|M|bn)?\s?[$€£¥]?$/.test(line)) return [String(at + 1), line];   // (round 264: a line of only a number is a value, thousands groups of one space after one or two digits ("1 250"; "2023 45" and "100 200" are label and value); its label is its place, 1, 2, 3)
      const note = line.indexOf('['), colon = line.lastIndexOf(': ', note < 0 ? line.length : note);
      if (colon >= 0) return [line.slice(0, colon), line.slice(colon + 1)];
      if (line.includes('\t')) return line.split('\t').slice(0, 2);
      const ending = line.match(/^(.*?\S)\s+([-−]?[$€£¥]?\s?[\d.,][\d.,  ]*\s*(?:%|k|K|M|bn)?\s*[$€£¥]?)$/);   // (the shortest label: a currency sign before the number goes with the value)
      if (ending) return [ending[1], ending[2]];
      const first = line.indexOf(':');
      return first < 0 ? [line, ''] : [line.slice(0, first), line.slice(first + 1)];
    },
    /** The chart gets `count` series: columns are added (about 80% of the last one) or taken off the end, and the table is written again. */
    setChartSeries(figure, count) {
      const rows = chartRowsOf(figure), series = chartSeriesOf(figure, rows);
      if (count === series.length) return;
      const gone = count < series.length ? series.slice(count).map(item => '“' + item.name + '”').join(', ') : '';
      const said = () => { if (gone) setTimeout(() => editor.undoToast(ui('editor.chartSeriesGone', { names: gone }))); };   // (round 252: fewer series takes columns of numbers out: said, with Undo, never silently; final review: only once the rows were written (the change's undo step is made), and Undo takes back only that step)
      if (count === 1) { this.writeChartRows(figure, rows.map(row => (row.highlight ? '*' : '') + row.label + ': ' + chartCellText(row.values[0])).join('\n')); said(); return; }
      const head = Array.from(figure.querySelectorAll('table tr')).find(chartHeaderRow);
      const names = series.map(item => (item.highlight ? '*' : '') + item.name).slice(0, count);
      while (names.length < count) names.push(ui('chart.seriesName', { n: names.length + 1 }));
      const lines = rows.map(row => {
        const cells = row.values.map(chartCellText).slice(0, count);
        while (cells.length < count) cells.push(String(Math.round(row.values[row.values.length - 1].value * .8)));
        return [row.label].concat(cells).join(' | ');
      });
      this.writeChartRows(figure, [([head ? head.querySelector('th').textContent.trim() : ''].concat(names)).join(' | ')].concat(lines).join('\n'));
      said();
    },
