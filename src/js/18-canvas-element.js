//@ Section 18: editorCanvas methods for your own guides, the Element tab and element changes, first half.
//@ inside: const editorCanvas = { ... } (from 18-canvas-select-2)
//@ uses: editor, escapeHtml, editorLayers, CONFIG, stage, editorTools, clamp, showToast, EFFECTS, EMPHASIS_EFFECTS, effectLabel, documentDecimalMark (from 05b-numbers, 17-editor-core, 18-editor-canvas, 03-helpers, 20-editor-extras, 01-config, 02-state, 19-tools-animations)
//@ where: editor-only
    /* ---- Your own guides (data-editor-guides="x640 y360" on the deck, in slide px; on every slide; the editor's only) ---- */
    userGuides() {
      const deckElement = editor.model && editor.model.getElementById('deck');
      return (deckElement && deckElement.getAttribute('data-editor-guides') || '').split(/\s+/).map(item => item.match(/^([xy])(\d+(?:\.\d+)?)$/)).filter(Boolean)
        .map(([, axis, at]) => ({ axis, at: Number(at) })).filter(guide => guide.at >= 0 && guide.at <= (guide.axis === 'x' ? CONFIG.stage.width : CONFIG.stage.height));
    },
    setUserGuides(guides, label) {
      const deckElement = editor.model.getElementById('deck');
      editor.nextLabel = ui(label);
      editor.edit(() => {
        const text = guides.map(guide => guide.axis + Math.round(guide.at)).join(' ');
        if (text) deckElement.setAttribute('data-editor-guides', text); else deckElement.removeAttribute('data-editor-guides');
      });
    },
    /** ┃ / ━ under the canvas: a new guide across the middle (the next one a little further). */
    addUserGuide(axis) {
      const guides = this.userGuides(), size = axis === 'x' ? CONFIG.stage.width : CONFIG.stage.height;
      let at = size / 2;
      while (guides.some(guide => guide.axis === axis && Math.abs(guide.at - at) < 1) && at < size - CONFIG.editor.gridPx) at += CONFIG.editor.gridPx;
      this.setUserGuides(guides.concat({ axis, at }), 'editor.historyGuide');
      showToast(ui('editor.guideAdded'));
    },
    drawUserGuides(overlay) {
      this.userGuides().forEach((guide, index) => {
        const line = document.createElement('div');
        line.className = 'editor-user-guide is-' + guide.axis;
        line.style[guide.axis === 'x' ? 'left' : 'top'] = guide.at + 'px';
        line.title = ui('editor.guideTooltip');
        line.addEventListener('pointerdown', event => this.dragUserGuide(event, index));
        line.addEventListener('dblclick', event => { event.stopPropagation(); this.setUserGuides(this.userGuides().filter((other, n) => n !== index), 'editor.historyGuideRemove'); });
        overlay.insertBefore(line, overlay.firstChild);   // under the selection: its handles stay on top
      });
    },
    /** Drag a guide: on the grid or the slide's middle (Alt: anywhere); let go outside the slide and it is gone. */
    dragUserGuide(event, index) {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      const line = event.currentTarget, guides = this.userGuides(), guide = guides[index];
      if (!guide) return;
      const size = guide.axis === 'x' ? CONFIG.stage.width : CONFIG.stage.height;
      let at = guide.at;
      const place = moveEvent => {
        const box = this.stageElement.getBoundingClientRect();
        const raw = guide.axis === 'x' ? (moveEvent.clientX - box.left) / this.scale : (moveEvent.clientY - box.top) / this.scale;
        at = moveEvent.altKey ? raw : Math.abs(raw - size / 2) < CONFIG.editor.snapPx ? size / 2 : Math.round(raw / CONFIG.editor.gridPx) * CONFIG.editor.gridPx;
        line.style[guide.axis === 'x' ? 'left' : 'top'] = at + 'px';
        line.classList.toggle('is-leaving', at < 0 || at > size);
      };
      const end = () => {
        window.removeEventListener('pointermove', place);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        if (Math.round(at) === Math.round(guide.at)) return;   // a click, no move
        if (at < 0 || at > size) this.setUserGuides(guides.filter((other, n) => n !== index), 'editor.historyGuideRemove');
        else this.setUserGuides(guides.map((other, n) => (n === index ? { axis: other.axis, at } : other)), 'editor.historyGuide');
      };
      window.addEventListener('pointermove', place);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    },
    showGuides(x, y, gaps) {
      const vertical = this.stageElement.querySelector('.editor-guide.is-vertical');
      const horizontal = this.stageElement.querySelector('.editor-guide.is-horizontal');
      if (!vertical) return;
      vertical.hidden = x === null;
      horizontal.hidden = y === null;
      if (x !== null) vertical.style.left = x + 'px';
      if (y !== null) horizontal.style.top = y + 'px';
      const overlay = this.stageElement.querySelector('.editor-overlay');
      if (overlay) {
        overlay.querySelectorAll('.editor-gap').forEach(mark => mark.remove());
        (gaps || []).forEach(gap => {   // a short bar across each equal gap
          const mark = document.createElement('div');
          mark.className = 'editor-gap is-' + gap.axis;
          const from = Math.min(gap.from, gap.to), length = Math.abs(gap.to - gap.from);
          Object.assign(mark.style, gap.axis === 'x' ? { left: from + 'px', width: length + 'px', top: gap.middle + 'px' } : { top: from + 'px', height: length + 'px', left: gap.middle + 'px' });
          overlay.appendChild(mark);
        });
      }
    },
    /** A connected arrow moved or turned by hand (keys, the panel, a drag): an ordinary arrow from now on (section 19). */
    unlinkConnector(element) {
      if (!element || !element.hasAttribute('data-connect')) return;
      element.removeAttribute('data-connect');
      showToast(ui('editor.connectUnlinked'));
    },
    nudge([dx, dy]) {
      const element = this.selected;
      if (editorLayers.refuses([element])) return;
      this.changeByKeys('editor.historyNudge', () => {
        this.unlinkConnector(element);
        element.style.setProperty('--x', this.freeValue(element, '--x') + dx + 'px');
        element.style.setProperty('--y', this.freeValue(element, '--y') + dy + 'px');
      });
    },
    /** Alt+← / → turns a freely placed element (15°; with Shift 1°). */
    turnBy(degrees) {
      const element = this.selected;
      if (!this.isFree(element) || editorLayers.refuses([element])) return;
      this.changeByKeys('editor.historyTurn', () => {
        this.unlinkConnector(element);
        let angle = (parseFloat(element.style.rotate) || 0) + degrees;
        angle = ((angle % 360) + 540) % 360 - 180;
        if (angle === -180) angle = 180;
        element.style.rotate = angle ? angle + 'deg' : '';
        if (!element.getAttribute('style')) element.removeAttribute('style');
      });
    },
    /** A change by a key that you press several times in a row (arrows): one undo step for the whole run (`runKey`: what the run belongs to; the selected element if not given). */
    changeByKeys(label, changeFunction, runKey) {
      const last = editor.history[editor.history.length - 1];
      const target = (editor.selected ? editor.selected.getAttribute('data-name') : '') + ':' + (runKey || (this.selected ? this.pathOf(this.selected).join('/') : ''));   // the same element on the same slide
      const sameRun = last && last.label === ui(label) && Date.now() - (this.lastKeyChangeAt || 0) < CONFIG.editor.keyRunMs && !editor.future.length && this.lastKeyTarget === target;
      this.lastKeyChangeAt = Date.now();
      this.lastKeyTarget = target;
      if (!sameRun) { editor.nextLabel = ui(label); this.change(changeFunction); editor.nextLabel = null; }
      else {
        this.finishTyping();
        changeFunction();
        this.writeBack();
        this.selectedPath = this.selected ? this.pathOf(this.selected) : null;
        this.drawSelection();
      }
      this.showPlaceFields();
      editor.redrawSoon(['list', 'panel'], CONFIG.editor.keyRedrawMs);   // (the rest when the run of presses ends)
    },
    /** The Element tab's X and Y fields follow a move at once (while the rest of the panel waits). */
    showPlaceFields() {
      if (!this.selected) return;
      ['--x', '--y'].forEach(name => {
        const input = editor.element.querySelector('.editor-panel-body input[data-element-field="' + name + '"]');
        if (input && input !== document.activeElement) input.value = Math.round(this.freeValue(this.selected, name));
      });
    },

    /* ---- The Element tab ---- */
    kindOf(element) {
      if (element.matches('.sound-badge')) return 'sound';
      if (element.matches('img')) return 'image';
      if (element.querySelector(':scope > img') && element.children.length === 1) return 'image';
      if (element.matches('video') || (element.querySelector(':scope > video') && element.children.length === 1)) return 'video';
      if (element.matches('.chart')) return 'chart';
      if (element.matches('.qr-code')) return 'qr';
      if (element.matches('.break-timer') || element.closest('.break-timer')) return 'break';
      if (element.matches('.agenda-item')) return 'agenda';
      if (element.matches('.count-up') || element.querySelectorAll('.count-up').length === 1) return 'number';
      if (element.matches('.progress, .progress-ring')) return 'progress';
      return 'block';
    },
    /** What an element is, in plain words, for the path at the top of the Element tab (its own name first, Layers tab). */
    partNameOf(node) {
      const own = editorLayers.cleanName(node.getAttribute('data-editor-name'));
      if (own) return own;
      const kinds = [['h1', 'editor.partTitle'], ['h2, h3, h4, h5', 'editor.partHeading'], ['img, .image-frame, .image-placeholder', 'editor.blockImage'], ['.sound-badge', 'editor.sectionSound'], ['video, .video-frame', 'editor.sectionVideo'],
        ['.icon-art', 'editor.iconArtName'], ['.shape', 'editor.blockShape'], ['.count-up, .stat', 'editor.partNumber'], ['.stats', 'editor.partNumbers'], ['.card', 'editor.partCard'], ['.quiz-answers', 'editor.partAnswers'], ['.cards', 'editor.partCards'],
        ['.progress-ring', 'editor.blockRing'], ['.progress', 'editor.blockProgress'], ['.agenda', 'editor.blockAgenda'], ['.quote', 'editor.blockQuote'], ['.break-timer', 'editor.blockBreak'], ['.qr-block, .qr-code', 'editor.blockQr'],
        ['.columns', 'editor.blockColumns'], ['.process-steps', 'editor.blockSteps'], ['.roadmap', 'editor.blockRoadmap'], ['ul, ol', 'editor.partList'], ['li', 'editor.partPoint'], ['table', 'editor.partTable'], ['tr', 'editor.partRow'], ['td, th', 'editor.partCell'], ['.chart', 'editor.sectionChart'],
        ['p, span, b, strong, i, em, small, label, a', 'editor.partText']];
      const kind = kinds.find(([selector]) => node.matches(selector));
      return ui(kind ? kind[1] : 'editor.partBox');
    },
    /** Insert › Today's date: typed at the cursor when you are typing in a text, else as a new text box. */
    insertDate() {
      const today = new Date().toLocaleDateString(document.documentElement.lang || undefined, { day: 'numeric', month: 'long', year: 'numeric' });
      const selection = window.getSelection();
      const node = selection.rangeCount ? selection.getRangeAt(0).startContainer : null;
      const host = node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement).closest('[contenteditable="true"]');
      if (host && this.scene && this.scene.contains(host)) { document.execCommand('insertText', false, today); return; }
      this.insertBlock('textbox', undefined, today);
    },
    /** The Element tab: every section for the selected element, from where it sits to the advanced fields (or what to do when nothing is selected). */
    elementPanelHtml() {
      const element = this.selected;
      if (!element) return emptyState('pointer', 'editor.elementEmptyTitle', 'editor.elementEmptyNext', '<div class="editor-buttons"><button data-action="select-first" data-ui="editor.selectFirst"></button><button data-action="insert-menu" data-ui="editor.insertMenu"></button></div>');   // (nothing selected: what to do next)
      const placeDisabled = editorLayers.isLocked(element) ? ' disabled' : '';   // locked in the Layers tab: it stays where it is
      const appear = element.hasAttribute('data-reveal-step') ? 'click' : element.classList.contains('reveal') ? 'slide' : 'always';
      let html = this.elementPathHtml(element);
      html += editorTools.groupSectionHtml();
      if (element.matches('.image-placeholder')) html += '<div class="editor-buttons"><button data-action="fill-placeholder" data-ui="editor.fillPlaceholder"></button></div>';   // (a place for a picture: choose one)
      // a text: Bold / Accent / Plain first (they work on the words selected on the slide)
      const textSection = '<h4 data-ui="editor.sectionText"></h4><div class="editor-buttons"><button data-action="bold" data-ui="editor.bold"></button><button data-action="accent" data-ui="editor.accent"></button><button data-action="plain" data-ui="editor.plain"></button></div>' +
        '<p class="editor-note is-tip" data-ui="editor.textNote"></p>';
      const isText = !element.matches('.image-placeholder') && (element.hasAttribute('contenteditable') || !!element.querySelector('[contenteditable]'));   // (a place for a picture is no text; also while the slide plays, contenteditable false)
      // the element's own section first (Chart, Number, Table, an effect…; a plain text: Text), then Layout and Style, then Reusable block, Data table and On-device AI (folded at first when the element is no text itself)
      const own = this.kindSectionHtml(element) + this.lessonSectionHtml(element) + editorEffects.sectionHtml(element) + this.tableSectionHtml(element);
      const foldFirst = section => (own && !element.hasAttribute('contenteditable') ? section.replace(/<h4 /g, '<h4 data-fold-first ') : section);
      const foldUnlessText = section => (isText ? foldFirst(section) : section.replace(/<h4 /g, '<h4 data-fold-first '));
      html += own;
      if (isText) html += foldFirst(textSection) + editorTools.fitWarningHtml(element);   // Text does not fit: Shrink to fit, Split slide
      const linkHtml = this.linkSectionHtml(element);   // (made here, shown at the end)
      const perRowHtml = this.perRowFieldHtml(element);
      html += this.listSectionHtml(element);
      // its name and a note for the editor (only for the editor, section 20): in More at the end, folded at first (rarely needed)
      const moreHtml = '<h5 class="editor-subhead" data-ui="editor.sectionMore"></h5>' + editorLayers.nameFieldHtml(element);
      html += this.layoutSectionHtml(element, placeDisabled);
      html += editorTools.styleSectionHtml(element);
      html += foldUnlessText(editorBlocks.sectionHtml(element) + editorTables.sectionHtml(element) + aiWriting.sectionHtml(element));   // (Data table and Reusable block, round 19B; On-device AI, round 60A: nothing when the browser has none)
      html += editorTools.arrangeHtml(element) + perRowHtml;
      html += this.appearSectionHtml(element, appear);
      html += this.appearDetailsHtml(element, appear, isText);
      // advanced, folded at first: its own movement, gliding to another slide, a new block after this one, a link, a name and a note
      html += (isText || element.matches('img, video, .image-frame, .video-frame, .qr-code') ? '' : textSection) +   // (a picture has no words to make bold)
        '<h4 data-ui="editor.sectionAdvanced"></h4>' + this.advancedSectionHtml(element) + linkHtml + moreHtml;
      return html;
    },
    /** The two small builders of the Element tab: a labelled field (editor.field) and an <option> marked selected when it is the current value. */
    panelBuilders() {
      return {
        field: (label, input, note, internet) => editor.field(label, input, note, internet),
        option: (value, label, current) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>',
      };
    },
    /** Where the element sits, in plain words (Slide › Cards › Card › Heading) with each part a button, and its own action icons. */
    elementPathHtml(element) {
      // where it sits, in plain words (Slide › Cards › Card › Heading); a click on a part selects that one, its code shows on hover
      const path = [];
      for (let node = element, depth = 0; node && node !== this.scene; node = node.parentElement, depth++) path.unshift({ node, depth });
      return '<p class="editor-path"><span>' + escapeHtml(ui('editor.partSlide')) + '</span>' + path.map(({ node, depth }) => ' › ' + (depth
        ? '<button type="button" data-action="select-part" data-depth="' + depth + '" title="' + escapeHtml(ui('editor.pathTooltip', { name: this.partNameOf(node).toLowerCase() })) + '">' + escapeHtml(this.partNameOf(node)) + '</button>'
        : '<b>' + escapeHtml(this.partNameOf(node)) + '</b>')).join('') + '</p>' +
        '<div class="editor-buttons ctl-actions">' +   // the element's own actions, as icons
          [['parent', 'editor.selectParent', 'parent'], ['up', 'editor.moveUp', 'arrowUp'], ['down', 'editor.moveDown', 'arrowDown'], ['duplicate', 'editor.duplicate', 'copy'], ['delete', 'editor.delete', 'trash']].map(([action, key, icon]) =>
            '<button class="is-icon" data-action="' + action + '" data-ui-title="' + key + '" data-ui-aria-label="' + key + '">' + uiIcon(icon) + '</button>').join('') +
        '</div>';
    },
    /** The section that belongs to the element's kind: picture, video, sound, number, progress, chart, QR code, break or agenda item. */
    kindSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      let html = '';
      // what belongs to its kind
      const kind = this.kindOf(element);
      if (kind === 'image') {
        const image = element.matches('img') ? element : element.querySelector('img');
        html += '<h4 data-ui="editor.sectionImage"></h4><div class="editor-buttons"><button data-action="replace-image" data-ui="editor.replaceImage"></button><button data-action="crop-image" data-ui="editor.cropButton" data-ui-title="editor.cropTooltip"></button><button data-action="image-circle" data-ui="editor.imageCircle"></button></div>' +
          field('editor.altText', '<input data-element-field="alt" placeholder="' + escapeHtml(ui('editor.newImageAlt')) + '" value="' + escapeHtml(image.getAttribute('alt') || '') + '">', ui('editor.altTextNote')) +
          editorTools.imageFitHtml(image);
      } else if (kind === 'video') {
        const video = element.matches('video') ? element : element.querySelector('video');
        html += '<h4 data-ui="editor.sectionVideo"></h4><div class="editor-buttons"><button data-action="replace-video" data-ui="' + (video.getAttribute('data-asset') ? 'editor.replaceVideo' : 'editor.chooseVideoButton') + '"></button></div>' +
          this.mediaTogglesHtml(video, ['sound', 'loop', 'autoplay']) +
          editorTools.frameFieldHtml(video) +   // a browser window, a phone or a polaroid around it
          editorCaptions.sectionHtml(video);   // Captions…
      } else if (kind === 'sound') {   // a sound (Insert › Sound): when it plays, again and again, its speaker shown or not
        const audio = element.querySelector('audio');
        html += '<h4 data-ui="editor.sectionSound"></h4><div class="editor-buttons"><button data-action="replace-sound" data-ui="editor.replaceSound"></button></div>' +
          this.mediaTogglesHtml(audio, ['loop', 'autoplay', 'hidden']) +
          '<p class="editor-note is-tip">' + escapeHtml(ui('editor.soundNote')) + '</p>' + editorCaptions.sectionHtml(audio);
      } else if (kind === 'number') {
        html += this.numberSectionHtml(element);
      } else if (kind === 'progress') {   // how far the bar fills (--value) and the number next to it
        html += '<h4 data-ui="' + (element.matches('.progress-ring') ? 'editor.sectionRing' : 'editor.sectionProgress') + '"></h4>' + field('editor.progressValue', '<input type="number" min="0" max="100" step="1" data-element-field="progress" value="' + (parseFloat(element.style.getPropertyValue('--value')) || 0) + '">', ui('editor.progressNote'));
      } else if (kind === 'chart') {
        html += this.chartSectionHtml(element);
      } else if (kind === 'qr') {
        html += '<h4 data-ui="editor.sectionQr"></h4>' + field('editor.qrLink', '<input data-element-field="qr" value="' + escapeHtml(element.getAttribute('data-qr') || '') + '">');   // (the code is drawn on this computer: no internet needed)
      } else if (kind === 'break') {
        const time = (element.closest('.break-timer') || element).querySelector('.break-time');
        if (time) html += '<h4 data-ui="editor.sectionBreak"></h4>' + field('editor.breakMinutes', '<input type="number" min="1" max="240" data-element-field="minutes" value="' + escapeHtml(time.getAttribute('data-minutes') || '10') + '">');
      } else if (kind === 'agenda') {
        const slideOptions = current => option('', '—', current) + editor.modelScenes().map(scene => option(scene.getAttribute('data-name'), scene.getAttribute('data-title') || scene.getAttribute('data-name'), current)).join('');
        html += '<h4 data-ui="editor.sectionAgenda"></h4>' +
          field('editor.agendaGoto', '<select data-element-field="goto">' + slideOptions(element.getAttribute('data-goto') || '') + '</select>') +
          field('editor.agendaUntil', '<select data-element-field="until">' + slideOptions(element.getAttribute('data-until') || '') + '</select>', ui('editor.agendaUntilNote'));
      }
      return html;
    },
    /** A counted number: its value, start, duration, thousands separator and count style (and Count up off for a number in a text). */
    numberSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      const number = element.matches('.count-up') ? element : element.querySelector('.count-up');
      const inText = !number.closest('.stat-value, .progress, .progress-ring');   // a number counted in a text (Count up): it can stop again
      return '<h4 data-ui="editor.sectionNumber"></h4>' + (inText ? '<div class="editor-buttons"><button data-action="count-up-off" data-ui="editor.countUpOff"></button></div>' : '') + field('editor.numberValue', '<input data-element-field="countUp" value="' + escapeHtml(number.getAttribute('data-to') || '0') + '">', ui(documentDecimalMark() === ',' ? 'editor.numberNoteComma' : 'editor.numberNote')) +
        '<div class="editor-row">' + field('editor.numberFrom', '<input type="number" step="any" data-element-field="countFrom" value="' + escapeHtml(number.getAttribute('data-from') || '0') + '">') +
        field('editor.numberDuration', '<input type="number" min="100" max="20000" step="100" data-element-field="countDuration" value="' + escapeHtml(number.getAttribute('data-duration') || String(CONFIG.countUp.durationMs)) + '">') + '</div>' +
        field('editor.numberSeparator', '<select data-element-field="countSeparator">' + [['', 'editor.separatorNone'], [',', 'editor.separatorComma'], [' ', 'editor.separatorSpace'], [' ,', 'editor.separatorSpaceComma'], ['.', 'editor.separatorDot']].map(([value, label]) => option(value, ui(label), (number.getAttribute('data-separator') || '') + (number.getAttribute('data-separator') === ' ' && number.getAttribute('data-decimal') === ',' ? ',' : ''))).join('') + '</select>') +
        field('editor.countStyle', '<select data-element-field="countStyle">' + [['', 'editor.countStyleCount'], ['roll', 'editor.countStyleRoll']].map(([value, label]) => option(value, ui(label), number.getAttribute('data-count-style') || '')).join('') + '</select>');
    },
    /** A chart: its type, unit, series, rows (and the grid button), colours, stacking, target line, labels, lead and compare series, warnings. */
    chartSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      const rows = chartRowsOf(element), series = chartSeriesOf(element, rows), type = element.getAttribute('data-chart') || 'bar', many = series.length > 1 && type !== 'pie';
      const names = [['', ui('editor.chartNoSeries')]].concat(series.map(item => [item.name, item.name]));
      return '<h4 data-ui="editor.sectionChart"></h4>' +
        field('editor.chartType', '<select data-element-field="chartType">' + [['bar', 'chart.kindBar'], ['stacked', 'chart.kindStacked'], ['stacked100', 'chart.kindStacked100'], ['hstacked', 'chart.kindStackedH'], ['hbar', 'chart.kindBarsH'], ['line', 'chart.kindLine'], ['area', 'chart.kindArea'], ['pie', 'chart.kindPie']].map(([value, label]) => option(value, ui(label), type === 'stacked' && element.getAttribute('data-stack') === 'percent' ? 'stacked100' : type)).join('') + '</select>') +
        field('editor.chartUnit', '<input data-element-field="chartUnit" value="' + escapeHtml(element.getAttribute('data-unit') || '') + '">') +
        (type === 'pie' ? '' : field('editor.chartSeries', '<input type="number" min="1" max="8" data-element-field="chartSeries" value="' + series.length + '">')) +
        field('editor.chartRows', '<textarea rows="6" data-element-field="chartRows">' + escapeHtml(chartRowsText(element)) + '</textarea>' + editorGrid.buttonHtml(editorGrid.chartSpec(element)), ui(many ? 'editor.chartSeriesNote' : 'editor.chartRowsNote')) +
        (many && !element.hasAttribute('data-story') ? editorCanvas.chartColoursHtml(element, series) : '') +
        (many && /^h?stacked$/.test(type) ? field('editor.chartGap', '<select data-element-field="chartGap">' + [['', 'editor.chartGapNone'], ['3', 'editor.chartGapThin'], ['7', 'editor.chartGapWide']].map(([value, label]) => option(value, ui(label), element.getAttribute('data-stack-gap') || '')).join('') + '</select>') +
          '<label class="editor-check"><input type="checkbox" data-element-field="chartTotals"' + ((element.getAttribute('data-totals') ? element.getAttribute('data-totals') !== 'none' : element.getAttribute('data-stack') !== 'percent') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.chartTotals')) + '</span></label>' : '') +
        (type === 'pie' || element.getAttribute('data-stack') === 'percent' ? '' : '<div class="editor-row">' + field('editor.chartTarget', '<input type="number" step="any" data-element-field="chartTarget" value="' + escapeHtml(element.getAttribute('data-target') || '') + '">') + field('editor.chartTargetLabel', '<input data-element-field="chartTargetLabel" value="' + escapeHtml(element.getAttribute('data-target-label') || '') + '">') + '</div>') +   // (a target line: one or several series; not for shares of 100%)
        (many ? field('editor.chartLabels', '<select data-element-field="chartLabels">' + [['', 'editor.chartLabelsAuto'], ['all', 'editor.chartLabelsAll'], ['last', 'editor.chartLabelsLast'], ['none', 'editor.chartLabelsNone']].map(([value, label]) => option(value, ui(label), element.getAttribute('data-labels') || '')).join('') + '</select>') +
          field('editor.chartLead', '<select data-element-field="chartLead">' + names.map(([value, label]) => option(value, label, (series.find(item => item.highlight) || { name: '' }).name)).join('') + '</select>') +
          field('editor.chartCompare', '<select data-element-field="chartCompare">' + names.map(([value, label]) => option(value, label, element.getAttribute('data-compare') || '')).join('') + '</select>') +
          field('editor.chartBetter', '<select data-element-field="chartBetter">' + [['', 'editor.chartBetterHigher'], ['lower', 'editor.chartBetterLower']].map(([value, label]) => option(value, ui(label), element.getAttribute('data-better') || '')).join('') + '</select>') +
          '<label class="editor-check"><input type="checkbox" data-element-field="chartRevealSeries"' + (element.hasAttribute('data-reveal-series') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.chartRevealSeries')) + '</span></label>' +
          '<label class="editor-check"><input type="checkbox" data-element-field="chartStory"' + (element.hasAttribute('data-story') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.chartStory')) + '</span></label>' +
          (type === 'hbar' && element.hasAttribute('data-story') ? '<label class="editor-check"><input type="checkbox" data-element-field="chartSort"' + (element.hasAttribute('data-sort') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.chartSort')) + '</span></label>' : '') : '') +
        (many && chartCrowded.has(element) ? '<p class="editor-note is-warning">' + escapeHtml(ui('editor.chartCrowded')) + '</p>' : '') +
        (!many && /^(bar|line)?$/.test(type) && chartColumnLabels(element, rows).tight ? '<p class="editor-note is-warning">' + escapeHtml(ui('editor.chartLabelsTight')) + '</p>' : '');   // (the labels had to shrink or be cut)
    },
    /** A quiz answer: the right-answer switch, what a narrated copy says when it is chosen, and where extra help goes after it. */
    lessonSectionHtml(element) {
      const { field } = this.panelBuilders();
      let html = '';
      const quizAnswer = element.closest('.quiz-answers > *');   // a quiz answer: what a narrated copy says when the viewer chooses it (round 28B)
      if (quizAnswer && this.scene.contains(quizAnswer)) {   // the quiz answer: first the right-answer switch, then what a narrated copy says: a switch that moves the click step and the Correct mark to this answer
        html += '<h4 data-ui="editor.sectionLesson"></h4>';
        const isRight = !!quizAnswer.querySelector('.quiz-correct');
        html += '<label class="editor-check"><input type="checkbox" data-element-field="lessonRight"' + (isRight ? ' checked disabled' : '') + '><span>' + escapeHtml(ui('editor.lessonRight')) + '</span></label><p class="editor-note">' + escapeHtml(ui('editor.lessonRightNote')) + '</p>';
      }
      if (quizAnswer && this.scene.contains(quizAnswer)) html += '<h4 data-ui="editor.sectionNarrated"></h4>' + field('editor.lessonFeedback', '<textarea rows="3" maxlength="600" data-element-field="lessonFeedback" placeholder="' + escapeHtml(ui('editor.lessonFeedbackPlaceholder')) + '">' + escapeHtml(quizAnswer.getAttribute('data-feedback') || '') + '</textarea>', ui('editor.lessonFeedbackNote'));
      if (quizAnswer && this.scene.contains(quizAnswer)) html += field('editor.lessonBranch', '<select data-element-field="lessonBranch">' + editorLesson.branchOptionsHtml(quizAnswer) + '</select>', ui('editor.lessonBranchNote'));   // (extra help after this answer: round 33B)
      return html;
    },
    /** A table (or a cell of it): add and remove rows and columns, highlight a row, header row, style and how the rows appear. */
    tableSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      let html = '';
      const table = element.closest('table.data-table');   // a table (or a cell of it): rows and columns
      if (table && this.scene.contains(table)) {
        const tableButton = (action, label) => '<button data-action="' + action + '" data-ui="' + label + '"></button>';
        html += '<h4 data-ui="editor.sectionTable"></h4><div class="editor-buttons">' + tableButton('table-add-row', 'editor.tableAddRow') + tableButton('table-add-column', 'editor.tableAddColumn') + '</div>' +
          '<div class="editor-buttons">' + tableButton('table-remove-row', 'editor.tableRemoveRow') + tableButton('table-remove-column', 'editor.tableRemoveColumn') + '</div><p class="editor-note is-tip">' + escapeHtml(ui('editor.tableNote')) + '</p>' +
          (element.closest('tbody tr') ? '<div class="editor-buttons">' + tableButton('table-highlight-row', element.closest('tr').classList.contains('is-highlight') ? 'editor.tableUnhighlightRow' : 'editor.tableHighlightRow') + '</div>' : '') +
          '<label class="editor-check"><input type="checkbox" data-element-field="tableHeader"' + (table.hasAttribute('data-table-header') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.tableHeader')) + '</span></label>' +
          field('editor.tableStyle', '<select data-element-field="tableStyle">' + ['', 'striped', 'grid'].map(value => option(value, ui('editor.tableStyle_' + (value || 'lines')), table.getAttribute('data-table-style') || '')).join('') + '</select>') +
          '<p class="editor-note">' + escapeHtml(ui('editor.tableRowsAppear')) + '</p><div class="editor-buttons">' + tableButton('table-rows-sequence', 'editor.tableRowsSequence') + tableButton('table-rows-clicks', 'editor.tableRowsClicks') + tableButton('table-rows-plain', 'editor.tableRowsPlain') + '</div>';
      }
      return html;
    },
    /** A link to a slide or a web page while presenting (not for an agenda item, which has its own). */
    linkSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      let linkHtml = '';
      if (!element.matches('.agenda-item')) {
        const goto = element.getAttribute('data-goto') || '';
        linkHtml = '<h5 class="editor-subhead" data-ui="editor.sectionLink"></h5>' + field('editor.linkSlide', '<select data-element-field="linkSlide">' + option('', ui('editor.linkNone'), goto) + (goto && !editor.modelScenes().some(scene => scene.getAttribute('data-name') === goto) ? option(goto, ui('editor.linkMissing', { name: goto }), goto) : '') + editor.modelScenes().filter(scene => scene !== editor.selected).map(scene => option(scene.getAttribute('data-name'), scene.getAttribute('data-title') || scene.getAttribute('data-name'), goto)).join('') + '</select>') +
          field('editor.linkUrl', '<input type="text" data-element-field="linkUrl" placeholder="https://…" value="' + escapeHtml(element.getAttribute('data-href') || '') + '">', '', 'always') +
          (goto ? '<label class="editor-check"><input type="checkbox" data-element-field="linkBack"' + (element.hasAttribute('data-goto-back') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.linkBack')) + '</span></label>' : '');
      }
      return linkHtml;
    },
    /** Cards, numbers or an agenda: how many next to each other. */
    perRowFieldHtml(element) {
      const { field, option } = this.panelBuilders();
      let perRowHtml = '';
      if (element.matches('.cards, .stats, .agenda')) {   // how many next to each other
        const perRow = element.style.getPropertyValue('--per-row').trim();
        perRowHtml = field('editor.perRow', '<select data-element-field="perRow">' + ['', '1', '2', '3', '4', '5', '6'].map(value => option(value, value || ui('editor.perRowDefault'), perRow)).join('') + '</select>');
      }
      return perRowHtml;
    },
    /** A list (or a point of it): its bullets. */
    listSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      let html = '';
      const list = element.closest('.big-list');   // a list (or a point of it): its bullets
      if (list && this.scene.contains(list)) html += '<h4 data-ui="editor.sectionList"></h4>' + field('editor.bullets', '<select data-element-field="bullets">' +
        LIST_BULLETS.map(value => option(value, ui('editor.bullets_' + (value || 'square')), list.getAttribute('data-bullets') || '')).join('') + '</select>', ui('editor.bulletsNote'));
      return html;
    },
    /** Layout: Place freely, its place and size, Keep the ratio, Auto height and lining up (greyed when the element is locked). */
    layoutSectionHtml(element, placeDisabled) {
      const { field } = this.panelBuilders();
      let html = '';
      // where it sits, how it turns, its layer, lined up on the slide
      html += '<h4 data-ui="editor.sectionLayout"></h4><label class="editor-check"><input type="checkbox" data-element-field="free"' + (element.hasAttribute('data-group') ? ' disabled title="' + escapeHtml(ui('editor.groupStaysFree')) + '"' : placeDisabled) + (this.isFree(element) ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.placeFreely')) + '</span></label>';
      if (this.isFree(element)) {
        const sizes = ['--x', '--y', '--w', '--h'];   // height 0: as high as its content
        html += '<div class="editor-row">' + sizes.map(name => field('editor.free' + name.slice(2).toUpperCase(), '<input type="number" data-element-field="' + name + '"' + placeDisabled + ' value="' + Math.round(this.freeValue(element, name)) + '">')).join('') + '</div>';
        if ((this.freeValue(element, '--h') || element.hasAttribute('data-keep-ratio')) && !element.matches('img, video, .image-frame, .video-frame, .icon-badge, .icon-art') && !element.querySelector(':scope > img, :scope > video')) html += '<label class="editor-check"><input type="checkbox" data-element-field="keepRatio"' + placeDisabled + (element.hasAttribute('data-keep-ratio') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.keepRatio')) + '</span></label>';   // (pictures always do)
        if (this.freeValue(element, '--h') && !element.matches('.shape, .icon-art')) html += '<div class="editor-buttons"><button data-action="auto-height"' + placeDisabled + ' data-ui="editor.autoHeight" data-ui-title="editor.autoHeightTooltip"></button></div>';   // a text grows with its text again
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
          field('editor.clickNumber', '<input type="number" min="1" max="20" data-element-field="step" value="' + (step || 1) + '">') +
          field('editor.effect', '<select data-element-field="effect">' + this.effectChoices(element).map(effect => option(effect, effectLabel(effect), element.getAttribute('data-reveal-effect') || '')).join('') + '</select>') +
          '<label class="editor-check"><input type="checkbox" data-element-field="focus"' + (element.hasAttribute('data-focus') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.focus')) + '</span></label>' +
          field('editor.stepZoomIn', '<select data-element-field="zoomIn">' + ['', '1.3', '1.6', '2', '2.5'].map(value => option(value, value ? value + ' ×' : ui('editor.stepZoomNone'), element.hasAttribute('data-zoom-in') ? element.getAttribute('data-zoom-in') : '')).join('') +
            (element.hasAttribute('data-zoom-in') && !['1.3', '1.6', '2', '2.5'].includes(element.getAttribute('data-zoom-in')) ? option(element.getAttribute('data-zoom-in'), (parseFloat(element.getAttribute('data-zoom-in')) || CONFIG.stepZoomLevel) + ' ×', element.getAttribute('data-zoom-in')) : '') + '</select>');   // (written by hand: the zoom it gives)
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
      advanced += '<h5 class="editor-subhead" data-ui="editor.sectionInsert"></h5><div class="editor-row"><select data-insert-kind>' +
        INSERT_BLOCKS.map(kindName => option(kindName, ui('editor.block' + kindName.replace(/^./, c => c.toUpperCase())), '')).join('') +
        '<optgroup label="' + escapeHtml(ui('editor.placedFreely')) + '">' + FREE_TEXTS.concat(Object.keys(SHAPES)).map(kindName => option(kindName, ui('editor.block' + kindName.replace(/^./, c => c.toUpperCase())), '')).join('') + '</optgroup>' +
        '</select><button data-action="insert" data-ui="editor.insert"></button></div>';
      return advanced;
    },
    /** The click effects this element can have: no Leave or Fade out with a click animation, no emphasis on an element with its own animation,
        Gets circled, Gets a tick, Blur and Glow only where they fit. */
    effectChoices(element) {
      return EFFECTS.filter(effect => !(this.clickAnimationOf(element) && ['leave', 'fade-out'].includes(effect)) && !(EMPHASIS_EFFECTS.includes(effect) && element.hasAttribute('data-animation')) && !(effect === 'circled' && !this.canBeCircled(element)) && !(effect === 'tick' && !element.matches('.big-list > li')) && !(['blur', 'glow'].includes(effect) && !this.effectFits(element, effect)));
    },
