//@ Section 18: editorCanvas methods for your own guides, the Element tab and element changes.
//@ inside: const editorCanvas = { ... } (from 18-canvas-select)
//@ uses: editor, escapeHtml, editorLayers, CONFIG, stage, editorTools, clamp, showToast (from 17-editor-core, 03-helpers, 20-editor-extras, 01-config, 02-state, 19-tools-animations)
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
    /** A change by a key that you press several times in a row (arrows): one undo step for the whole run. */
    changeByKeys(label, changeFunction) {
      const last = editor.history[editor.history.length - 1];
      const target = (editor.selected ? editor.selected.getAttribute('data-name') : '') + ':' + (this.selected ? this.pathOf(this.selected).join('/') : '');   // the same element on the same slide
      const sameRun = last && last.label === ui(label) && Date.now() - (this.lastKeyChangeAt || 0) < CONFIG.editor.keyRunMs && !editor.future.length && this.lastKeyTarget === target;
      this.lastKeyChangeAt = Date.now();
      this.lastKeyTarget = target;
      if (!sameRun) { editor.nextLabel = ui(label); this.change(changeFunction); editor.nextLabel = null; return; }
      this.finishTyping();
      changeFunction();
      this.writeBack();
      this.selectedPath = this.selected ? this.pathOf(this.selected) : null;
      this.drawSelection();
      editor.renderSlideList();
      editor.renderPanel();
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
    elementPanelHtml() {
      const element = this.selected;
      if (!element) return emptyState('pointer', 'editor.elementEmptyTitle', 'editor.elementEmptyNext', '<div class="editor-buttons"><button data-action="select-first" data-ui="editor.selectFirst"></button><button data-action="insert-menu" data-ui="editor.insertMenu"></button></div>');   // (nothing selected: what to do next)
      const field = (label, input, note) => editor.field(label, input, note);
      const placeDisabled = editorLayers.isLocked(element) ? ' disabled' : '';   // locked in the Layers tab: it stays where it is
      const step = revealStepOf(element);
      const appear = element.hasAttribute('data-reveal-step') ? 'click' : element.classList.contains('reveal') ? 'slide' : 'always';
      const option = (value, label, current) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      // where it sits, in plain words (Slide › Cards › Card › Heading); a click on a part selects that one, its code shows on hover
      const path = [];
      for (let node = element, depth = 0; node && node !== this.scene; node = node.parentElement, depth++) path.unshift({ node, depth });
      let html = '<p class="editor-path"><span>' + escapeHtml(ui('editor.partSlide')) + '</span>' + path.map(({ node, depth }) => ' › ' + (depth
        ? '<button type="button" data-action="select-part" data-depth="' + depth + '" title="' + escapeHtml(ui('editor.pathTooltip', { name: this.partNameOf(node).toLowerCase() })) + '">' + escapeHtml(this.partNameOf(node)) + '</button>'
        : '<b>' + escapeHtml(this.partNameOf(node)) + '</b>')).join('') + '</p>' +
        '<div class="editor-buttons ctl-actions">' +   // the element's own actions, as icons
          [['parent', 'editor.selectParent', 'parent'], ['up', 'editor.moveUp', 'arrowUp'], ['down', 'editor.moveDown', 'arrowDown'], ['duplicate', 'editor.duplicate', 'copy'], ['delete', 'editor.delete', 'trash']].map(([action, key, icon]) =>
            '<button class="is-icon" data-action="' + action + '" data-ui-title="' + key + '" data-ui-aria-label="' + key + '">' + uiIcon(icon) + '</button>').join('') +
        '</div>';
      html += editorTools.groupSectionHtml();
      if (element.matches('.image-placeholder')) html += '<div class="editor-buttons"><button data-action="fill-placeholder" data-ui="editor.fillPlaceholder"></button></div>';   // (a place for a picture: choose one)
      // a text: Bold / Accent / Plain first (they work on the words selected on the slide)
      const textSection = '<h4 data-ui="editor.sectionText"></h4><div class="editor-buttons"><button data-action="bold" data-ui="editor.bold"></button><button data-action="accent" data-ui="editor.accent"></button><button data-action="plain" data-ui="editor.plain"></button></div>' +
        '<p class="editor-note is-tip" data-ui="editor.textNote"></p>';
      const isText = !element.matches('.image-placeholder') && (element.hasAttribute('contenteditable') || !!element.querySelector('[contenteditable]'));   // (a place for a picture is no text; also while the slide plays, contenteditable false)
      if (isText) html += textSection;
      if (isText) html += editorTools.fitWarningHtml(element);   // Text does not fit: Shrink to fit, Split slide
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
        const number = element.matches('.count-up') ? element : element.querySelector('.count-up');
        const inText = !number.closest('.stat-value, .progress, .progress-ring');   // a number counted in a text (Count up): it can stop again
        html += '<h4 data-ui="editor.sectionNumber"></h4>' + (inText ? '<div class="editor-buttons"><button data-action="count-up-off" data-ui="editor.countUpOff"></button></div>' : '') + field('editor.numberValue', '<input data-element-field="countUp" value="' + escapeHtml(number.getAttribute('data-to') || '0') + '">', ui('editor.numberNote')) +
          '<div class="editor-row">' + field('editor.numberFrom', '<input type="number" step="any" data-element-field="countFrom" value="' + escapeHtml(number.getAttribute('data-from') || '0') + '">') +
          field('editor.numberDuration', '<input type="number" min="100" max="20000" step="100" data-element-field="countDuration" value="' + escapeHtml(number.getAttribute('data-duration') || String(CONFIG.countUp.durationMs)) + '">') + '</div>' +
          field('editor.numberSeparator', '<select data-element-field="countSeparator">' + [['', 'editor.separatorNone'], [',', 'editor.separatorComma'], [' ', 'editor.separatorSpace'], ['.', 'editor.separatorDot']].map(([value, label]) => option(value, ui(label), number.getAttribute('data-separator') || '')).join('') + '</select>') +
          field('editor.countStyle', '<select data-element-field="countStyle">' + [['', 'editor.countStyleCount'], ['roll', 'editor.countStyleRoll']].map(([value, label]) => option(value, ui(label), number.getAttribute('data-count-style') || '')).join('') + '</select>');
      } else if (kind === 'progress') {   // how far the bar fills (--value) and the number next to it
        html += '<h4 data-ui="' + (element.matches('.progress-ring') ? 'editor.sectionRing' : 'editor.sectionProgress') + '"></h4>' + field('editor.progressValue', '<input type="number" min="0" max="100" step="1" data-element-field="progress" value="' + (parseFloat(element.style.getPropertyValue('--value')) || 0) + '">', ui('editor.progressNote'));
      } else if (kind === 'chart') {
        const rows = chartRowsOf(element).map(row => (row.highlight ? '*' : '') + row.label + ': ' + row.valueText).join('\n');
        html += '<h4 data-ui="editor.sectionChart"></h4>' +
          field('editor.chartType', '<select data-element-field="chartType">' + option('bar', ui('chart.kindBar'), element.getAttribute('data-chart') || 'bar') + option('hbar', ui('chart.kindBarsH'), element.getAttribute('data-chart')) + option('line', ui('chart.kindLine'), element.getAttribute('data-chart')) + option('pie', ui('chart.kindPie'), element.getAttribute('data-chart')) + '</select>') +
          field('editor.chartUnit', '<input data-element-field="chartUnit" value="' + escapeHtml(element.getAttribute('data-unit') || '') + '">') +
          field('editor.chartRows', '<textarea rows="6" data-element-field="chartRows">' + escapeHtml(rows) + '</textarea>' + editorGrid.buttonHtml({ mode: 'pair', flag: '*', min: 1, max: 12 }), ui('editor.chartRowsNote')) +
          (/^(bar|line)?$/.test(element.getAttribute('data-chart') || '') && chartColumnLabels(element, chartRowsOf(element)).tight ? '<p class="editor-note is-warning">' + escapeHtml(ui('editor.chartLabelsTight')) + '</p>' : '');   // (the labels had to shrink or be cut)
      } else if (kind === 'qr') {
        html += '<h4 data-ui="editor.sectionQr"></h4>' + field('editor.qrLink', '<input data-element-field="qr" value="' + escapeHtml(element.getAttribute('data-qr') || '') + '">');
      } else if (kind === 'break') {
        const time = (element.closest('.break-timer') || element).querySelector('.break-time');
        if (time) html += '<h4 data-ui="editor.sectionBreak"></h4>' + field('editor.breakMinutes', '<input type="number" min="1" max="240" data-element-field="minutes" value="' + escapeHtml(time.getAttribute('data-minutes') || '10') + '">');
      } else if (kind === 'agenda') {
        const slideOptions = current => option('', '—', current) + editor.modelScenes().map(scene => option(scene.getAttribute('data-name'), scene.getAttribute('data-title') || scene.getAttribute('data-name'), current)).join('');
        html += '<h4 data-ui="editor.sectionAgenda"></h4>' +
          field('editor.agendaGoto', '<select data-element-field="goto">' + slideOptions(element.getAttribute('data-goto') || '') + '</select>') +
          field('editor.agendaUntil', '<select data-element-field="until">' + slideOptions(element.getAttribute('data-until') || '') + '</select>', ui('editor.agendaUntilNote'));
      }
      const quizAnswer = element.closest('.quiz-answers > *');   // a quiz answer: what a narrated copy says when the viewer chooses it (round 28B)
      if (quizAnswer && this.scene.contains(quizAnswer)) {   // the quiz answer: first the right-answer switch, then what a narrated copy says: a switch that moves the click step and the Correct mark to this answer
        html += '<h4 data-ui="editor.sectionLesson"></h4>';
        const isRight = !!quizAnswer.querySelector('.quiz-correct');
        html += '<label class="editor-check"><input type="checkbox" data-element-field="lessonRight"' + (isRight ? ' checked disabled' : '') + '><span>' + escapeHtml(ui('editor.lessonRight')) + '</span></label><p class="editor-note">' + escapeHtml(ui('editor.lessonRightNote')) + '</p>';
      }
      if (quizAnswer && this.scene.contains(quizAnswer)) html += '<h4 data-ui="editor.sectionNarrated"></h4>' + field('editor.lessonFeedback', '<textarea rows="3" maxlength="600" data-element-field="lessonFeedback" placeholder="' + escapeHtml(ui('editor.lessonFeedbackPlaceholder')) + '">' + escapeHtml(quizAnswer.getAttribute('data-feedback') || '') + '</textarea>', ui('editor.lessonFeedbackNote'));
      if (quizAnswer && this.scene.contains(quizAnswer)) html += field('editor.lessonBranch', '<select data-element-field="lessonBranch">' + editorLesson.branchOptionsHtml(quizAnswer) + '</select>', ui('editor.lessonBranchNote'));   // (extra help after this answer: round 33B)
      html += editorEffects.sectionHtml(element);   // an effect's own fields (Effect section)
      html += editorTables.sectionHtml(element) + editorBlocks.sectionHtml(element);   // Data table and Reusable block (round 19B)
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
      // a link to a slide or a web page while presenting (section 7): lower down, near the end, folded at first unless it has one
      let linkHtml = '';
      if (!element.matches('.agenda-item')) {
        const goto = element.getAttribute('data-goto') || '';
        linkHtml = '<h5 class="editor-subhead" data-ui="editor.sectionLink"></h5>' + field('editor.linkSlide', '<select data-element-field="linkSlide">' + option('', ui('editor.linkNone'), goto) + (goto && !editor.modelScenes().some(scene => scene.getAttribute('data-name') === goto) ? option(goto, ui('editor.linkMissing', { name: goto }), goto) : '') + editor.modelScenes().filter(scene => scene !== editor.selected).map(scene => option(scene.getAttribute('data-name'), scene.getAttribute('data-title') || scene.getAttribute('data-name'), goto)).join('') + '</select>') +
          field('editor.linkUrl', '<input type="text" data-element-field="linkUrl" placeholder="https://…" value="' + escapeHtml(element.getAttribute('data-href') || '') + '">') +
          (goto ? '<label class="editor-check"><input type="checkbox" data-element-field="linkBack"' + (element.hasAttribute('data-goto-back') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.linkBack')) + '</span></label>' : '');
      }
      let perRowHtml = '';
      if (element.matches('.cards, .stats, .agenda')) {   // how many next to each other
        const perRow = element.style.getPropertyValue('--per-row').trim();
        perRowHtml = field('editor.perRow', '<select data-element-field="perRow">' + ['', '1', '2', '3', '4', '5', '6'].map(value => option(value, value || ui('editor.perRowDefault'), perRow)).join('') + '</select>');
      }
      const list = element.closest('.big-list');   // a list (or a point of it): its bullets
      if (list && this.scene.contains(list)) html += '<h4 data-ui="editor.sectionList"></h4>' + field('editor.bullets', '<select data-element-field="bullets">' +
        LIST_BULLETS.map(value => option(value, ui('editor.bullets_' + (value || 'square')), list.getAttribute('data-bullets') || '')).join('') + '</select>', ui('editor.bulletsNote'));
      // its name and a note for the editor (only for the editor, section 20): in More at the end, folded at first (rarely needed)
      const moreHtml = '<h5 class="editor-subhead" data-ui="editor.sectionMore"></h5>' + editorLayers.nameFieldHtml(element);
      html += editorTools.styleSectionHtml(element);
      // where it sits, how it turns, its layer, lined up on the slide
      html += '<h4 data-ui="editor.sectionLayout"></h4><label class="editor-check"><input type="checkbox" data-element-field="free"' + (element.hasAttribute('data-group') ? ' disabled title="' + escapeHtml(ui('editor.groupStaysFree')) + '"' : placeDisabled) + (this.isFree(element) ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.placeFreely')) + '</span></label>';
      if (this.isFree(element)) {
        const sizes = ['--x', '--y', '--w', '--h'];   // height 0: as high as its content
        html += '<div class="editor-row">' + sizes.map(name => field('editor.free' + name.slice(2).toUpperCase(), '<input type="number" data-element-field="' + name + '"' + placeDisabled + ' value="' + Math.round(this.freeValue(element, name)) + '">')).join('') + '</div>';
        if ((this.freeValue(element, '--h') || element.hasAttribute('data-keep-ratio')) && !element.matches('img, video, .image-frame, .video-frame, .icon-badge, .icon-art') && !element.querySelector(':scope > img, :scope > video')) html += '<label class="editor-check"><input type="checkbox" data-element-field="keepRatio"' + placeDisabled + (element.hasAttribute('data-keep-ratio') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.keepRatio')) + '</span></label>';   // (pictures always do)
        if (this.freeValue(element, '--h') && !element.matches('.shape, .icon-art')) html += '<div class="editor-buttons"><button data-action="auto-height"' + placeDisabled + ' data-ui="editor.autoHeight" data-ui-title="editor.autoHeightTooltip"></button></div>';   // a text grows with its text again
        html += editorLayers.lineUpHtml(element, placeDisabled);   // section 20
      }
      html += editorTools.arrangeHtml(element) + perRowHtml;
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
          field('editor.effect', '<select data-element-field="effect">' + EFFECTS.filter(effect => !(this.clickAnimationOf(element) && ['leave', 'fade-out'].includes(effect)) && !(EMPHASIS_EFFECTS.includes(effect) && element.hasAttribute('data-animation')) && !(effect === 'circled' && !this.canBeCircled(element)) && !(effect === 'tick' && !element.matches('.big-list > li')) && !(['blur', 'glow'].includes(effect) && !this.effectFits(element, effect))).map(effect => option(effect, ui('editor.effect' + (effect || 'none').replace(/(^|-)(.)/g, (whole, dash, letter) => letter.toUpperCase())), element.getAttribute('data-reveal-effect') || '')).join('') + '</select>') +
          '<label class="editor-check"><input type="checkbox" data-element-field="focus"' + (element.hasAttribute('data-focus') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.focus')) + '</span></label>' +
          field('editor.stepZoomIn', '<select data-element-field="zoomIn">' + ['', '1.3', '1.6', '2', '2.5'].map(value => option(value, value ? value + ' ×' : ui('editor.stepZoomNone'), element.hasAttribute('data-zoom-in') ? element.getAttribute('data-zoom-in') : '')).join('') +
            (element.hasAttribute('data-zoom-in') && !['1.3', '1.6', '2', '2.5'].includes(element.getAttribute('data-zoom-in')) ? option(element.getAttribute('data-zoom-in'), (parseFloat(element.getAttribute('data-zoom-in')) || CONFIG.stepZoomLevel) + ' ×', element.getAttribute('data-zoom-in')) : '') + '</select>');   // (written by hand: the zoom it gives)
      }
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
      // advanced, folded at first: its own movement, gliding to another slide, a new block after this one, a link, a name and a note
      html += (isText || element.matches('img, video, .image-frame, .video-frame, .qr-code') ? '' : textSection) +   // (a picture has no words to make bold)
        '<h4 data-ui="editor.sectionAdvanced"></h4>' + advanced + linkHtml + moreHtml;
      return html;
    },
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
          const number = parseCountUpValue(value);
          if (number === null) { showToast(ui('editor.badNumber')); return; }
          writeTextItem({ kind: 'number', element: numberElement }, number);
        },
        countFrom: () => { const from = parseFloat(value); if (Number.isFinite(from) && from !== 0) numberElement.setAttribute('data-from', String(from)); else numberElement.removeAttribute('data-from'); },
        countDuration: () => { const ms = clamp(parseInt(value, 10) || 0, 0, 20000); if (ms && ms !== CONFIG.countUp.durationMs) numberElement.setAttribute('data-duration', String(ms)); else numberElement.removeAttribute('data-duration'); },
        countStyle: () => { if (value === 'roll') numberElement.setAttribute('data-count-style', 'roll'); else numberElement.removeAttribute('data-count-style'); },
        countSeparator: () => { if ([',', ' ', '.'].includes(value)) numberElement.setAttribute('data-separator', value); else numberElement.removeAttribute('data-separator'); numberElement.textContent = countUpText(numberElement, parseFloat(numberElement.dataset.to)); },
        chartType: () => element.setAttribute('data-chart', ['bar', 'hbar', 'line', 'pie'].includes(value) ? value : 'bar'),
        chartUnit: () => { if (value) element.setAttribute('data-unit', value); else element.removeAttribute('data-unit'); },
        chartRows: () => this.writeChartRows(element, value),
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
      if (changes[field]) this.change(changes[field], { keepClicks: field === 'step', rerender: ['chartRows', 'chartType', 'chartUnit', 'qr', 'appear', 'free', 'animation', 'animTrigger', 'captionPlace'].includes(field) });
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
    writeChartRows(figure, text) {
      let table = figure.querySelector('table');
      if (!table) { table = document.createElement('table'); figure.appendChild(table); }
      table.innerHTML = '';
      String(text).split('\n').map(line => line.trim()).filter(Boolean).filter((line, at) => !(at === 0 && line.includes('\t') && (/\p{L}/u.test(line.split('\t')[1] || '') || !/\d/.test(line.split('\t')[1] || '')))).forEach(line => {   // (a header row copied from a spreadsheet, "Quarter⇥Sales": no bar)
        const highlight = line.startsWith('*');
        const plain = line.replace(/^\*/, '');
        // label: value; else a row pasted from a spreadsheet (a tab) or "Q1 34" (a number at the end)
        const [label, ...rest] = plain.includes(':') ? plain.split(':') : plain.includes('\t') ? plain.split('\t').slice(0, 2) : (plain.match(/^(.*\S)\s+([-−]?[$€£¥]?\s?[\d.,]+\s*(?:%|k|K|M|bn)?\s*[$€£¥]?)$/) || [null, plain]).slice(1);
        const row = document.createElement('tr');
        if (highlight) row.className = 'is-highlight';
        const head = document.createElement('th'), cell = document.createElement('td');
        head.textContent = label.trim();
        cell.textContent = rest.join(':').trim() || '0';
        row.append(head, cell);
        table.appendChild(row);
      });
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

