//@ Section 18: editorCanvas methods for the Element tab's sections (kind, number, chart, quiz, table, link, list, layout, appears, advanced, keyframes).
//@ inside: const editorCanvas = { ... } (from 18-canvas-element)
//@ uses: agenda, ui, editor, escapeHtml, editorTools, editorCaptions, documentDecimalMark, CONFIG, chartRowsOf, chartSeriesOf, chartRows, chartRowsText, editorGrid, editorCanvas, chartCrowded, chartColumnLabels, editorLesson, LIST_BULLETS, editorLayers, revealStepOf, animationLabel, effectLabel, EMPHASIS_EFFECTS, SPLIT_STAGGER_MS, SPLIT_EFFECTS, splitOrder, SPLIT_ORDERS, ANIMATION_PRESETS, editorControls, editorMotion, INSERT_BLOCKS, FREE_TEXTS, SHAPES, effects, EFFECTS, sortedKeyframes, originShift, ANIMATION_ORIGINS, KEYFRAME_FIELDS, EXTRA_KEYFRAME_FIELDS, EASINGS, KEYFRAME_DEFAULTS, motion (from 07-components-media, 04-texts, 17-editor-core-editor, 03-helpers, 19-tools-animations-2, 17-editor-captions, 05b-numbers, 01-config, 07-components-charts, 07-fx-charts-3, 19c-grid, 18-editor-canvas, 07-components-charts-2, 17-editor-narration, 20-editor-extras, 07-components-motion, 18-canvas-controls, 20b-editor-motion, 19-tools-animations, 07-effects-registry, 05-sync)
//@ where: editor-only
    /** The section that belongs to the element's kind: picture, video, sound, number, progress, chart, QR code, break or agenda item. */
    kindSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      let html = '';
      // what belongs to its kind
      const kind = this.kindOf(element);
      if (kind === 'image') {
        const image = element.matches('img') ? element : element.querySelector('img');
        html += '<h4 data-ui="editor.sectionImage"></h4><div class="editor-buttons"><button data-action="replace-image" data-ui="' + (image.getAttribute('data-asset') === 'img/placeholder.svg' ? 'editor.choosePicture' : 'editor.replaceImage') + '"></button><button data-action="crop-image" data-ui="editor.cropButton" data-ui-title="editor.cropTooltip"></button></div>' +
          field('editor.altText', '<input data-element-field="alt" placeholder="' + escapeHtml(ui('editor.newImageAlt')) + '" value="' + escapeHtml(image.getAttribute('alt') || '') + '">', ui('editor.altTextNote')) +
          '<label class="editor-check"><input type="checkbox" data-element-field="popout"' + (picturePopout.opens(image) ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.popout')) + '</span></label><p class="editor-note">' + escapeHtml(ui('editor.popoutNote')) + '</p>' +   // a click while presenting shows it full screen (js 08)
          pictureTools.sectionHtml(element, image) +   // Shape, Make a colour transparent (js 19d)
          editorTools.imageFitHtml(image);
      } else if (kind === 'video') {
        const video = element.matches('video') ? element : element.querySelector('video');
        html += '<h4 data-ui="editor.sectionVideo"></h4><div class="editor-buttons"><button data-action="replace-video" data-ui="' + (video.getAttribute('data-asset') ? 'editor.replaceVideo' : 'editor.chooseVideoButton') + '"></button></div>' +
          this.mediaTogglesHtml(video, ['sound', 'loop', 'autoplay']) +
          (video.getAttribute('data-asset') ? videoTrim.sectionHtml(video) : '') +   // Start at, End at and the strip (js 18-canvas-video-trim)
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
      return '<h4 data-ui="editor.sectionNumber"></h4>' + (inText ? '<div class="editor-buttons"><button data-action="count-up-off" data-ui="editor.countUpOff"></button></div>' : '') + field('editor.numberValue', '<input data-element-field="countUp" value="' + escapeHtml(number.getAttribute('data-to') || '0') + '"><span class="editor-number-preview" data-number-preview aria-live="polite"></span>', ui(documentDecimalMark() === ',' ? 'editor.numberNoteComma' : 'editor.numberNote')) +
        '<div class="editor-row">' + field('editor.numberFrom', '<input type="number" step="any" data-element-field="countFrom" value="' + escapeHtml(number.getAttribute('data-from') || '0') + '">') +
        field('editor.numberDuration', '<input type="number" min="100" max="20000" step="100" data-element-field="countDuration" value="' + escapeHtml(number.getAttribute('data-duration') || String(CONFIG.countUp.durationMs)) + '">') + '</div>' +
        field('editor.numberSeparator', '<select data-element-field="countSeparator">' + [['auto', 'editor.separatorLanguage'], ['', 'editor.separatorNone'], [',', 'editor.separatorComma'], [' ', 'editor.separatorSpace'], [' ,', 'editor.separatorSpaceComma'], ['.', 'editor.separatorDot']].map(([value, label]) => option(value, ui(label), !number.hasAttribute('data-separator') ? 'auto' : number.getAttribute('data-separator') + (number.getAttribute('data-separator') === ' ' && number.getAttribute('data-decimal') === ',' ? ',' : ''))).join('') + '</select>') +
        field('editor.countStyle', '<select data-element-field="countStyle">' + [['', 'editor.countStyleCount'], ['roll', 'editor.countStyleRoll']].map(([value, label]) => option(value, ui(label), number.getAttribute('data-count-style') || '')).join('') + '</select>');
    },
    /** A chart: its type, unit, series, rows (and the grid button), colours, stacking, target line, labels, lead and compare series, warnings. */
    chartSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      const rows = chartRowsOf(element), series = chartSeriesOf(element, rows), type = element.getAttribute('data-chart') || 'bar', many = series.length > 1 && type !== 'pie';
      const names = [['', ui('editor.chartNoSeries')]].concat(series.map(item => [item.name, item.name]));
      return '<h4 data-ui="editor.sectionChart"></h4>' +
        field('editor.chartType', '<select data-element-field="chartType">' + [['bar', series.length > 1 ? 'chart.kindBar' : 'chart.kindBarOne'], ['stacked', 'chart.kindStacked'], ['stacked100', 'chart.kindStacked100'], ['hstacked', 'chart.kindStackedH'], ['hbar', 'chart.kindBarsH'], ['line', 'chart.kindLine'], ['area', 'chart.kindArea'], ['pie', 'chart.kindPie']].map(([value, label]) => option(value, ui(label), type === 'stacked' && element.getAttribute('data-stack') === 'percent' ? 'stacked100' : type)).join('') + '</select>') +
        field('editor.chartUnit', '<input data-element-field="chartUnit" value="' + escapeHtml(element.getAttribute('data-unit') || '') + '">') +
        (type === 'pie' ? '' : field('editor.chartSeries', '<input type="number" min="1" max="8" data-element-field="chartSeries" value="' + series.length + '">')) +
        field('editor.chartRows', '<textarea rows="6" data-element-field="chartRows">' + escapeHtml(chartRowsText(element)) + '</textarea>' + editorGrid.buttonHtml(editorGrid.chartSpec(element)), ui(many ? 'editor.chartSeriesNote' : 'editor.chartRowsNote')) +
        (type === 'pie' || element.getAttribute('data-stack') === 'percent' ? '' : field('editor.chartMax', '<input type="number" min="0" step="any" data-element-field="chartMax" placeholder="' + escapeHtml(ui('editor.chartMaxAuto')) + '" value="' + escapeHtml(element.getAttribute('data-max') || '') + '">', ui('editor.chartMaxNote'))) +   // (the axis end: 20 for marks out of 20)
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
      const quizAnswer = element.closest('.quiz-answers > *');   // a quiz answer: what a narrated copy says when the viewer chooses it
      if (quizAnswer && this.scene.contains(quizAnswer)) {   // the quiz answer: first the right-answer switch, then what a narrated copy says: a switch that moves the click step and the Correct mark to this answer
        html += '<h4 data-ui="editor.sectionLesson"></h4>';
        const isRight = !!quizAnswer.querySelector('.quiz-correct');
        html += '<label class="editor-check"><input type="checkbox" data-element-field="lessonRight"' + (isRight ? ' checked disabled' : '') + '><span>' + escapeHtml(ui('editor.lessonRight')) + '</span></label><p class="editor-note">' + escapeHtml(ui('editor.lessonRightNote')) + '</p>';
      }
      if (quizAnswer && this.scene.contains(quizAnswer)) html += '<h4 data-ui="editor.sectionNarrated"></h4>' + field('editor.lessonFeedback', '<textarea rows="3" maxlength="600" data-element-field="lessonFeedback" placeholder="' + escapeHtml(ui('editor.lessonFeedbackPlaceholder')) + '">' + escapeHtml(quizAnswer.getAttribute('data-feedback') || '') + '</textarea>', ui('editor.lessonFeedbackNote'));
      if (quizAnswer && this.scene.contains(quizAnswer)) html += field('editor.lessonBranch', '<select data-element-field="lessonBranch">' + editorLesson.branchOptionsHtml(quizAnswer) + '</select>', ui('editor.lessonBranchNote'));   // (extra help after this answer:)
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
          '<div class="editor-buttons">' + tableButton('table-remove-row', 'editor.tableRemoveRow') + tableButton('table-remove-column', 'editor.tableRemoveColumn') + '</div><div class="editor-buttons">' + tableButton('table-as-chart', 'editor.tableAsChart') + '</div><p class="editor-note is-tip">' + escapeHtml(ui('editor.tableNote')) + '</p>' +
          (element.closest('tbody tr') ? '<div class="editor-buttons">' + tableButton('table-highlight-row', element.closest('tr').classList.contains('is-highlight') ? 'editor.tableUnhighlightRow' : 'editor.tableHighlightRow') + '</div>' : '') +
          '<label class="editor-check"><input type="checkbox" data-element-field="tableHeader"' + (table.hasAttribute('data-table-header') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.tableHeader')) + '</span></label>' +
          '<label class="editor-check"><input type="checkbox" data-element-field="tableNumbers"' + (table.hasAttribute('data-table-numbers') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.tableNumbers')) + '</span></label>' +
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
      html += '<h4 data-ui="editor.sectionLayout"></h4><label class="editor-check"><input type="checkbox" data-element-field="free"' + (element.hasAttribute('data-group') ? ' disabled title="' + escapeHtml(ui('editor.groupStaysFree')) + '"' : placeDisabled) + (this.isFree(element) ? ' checked' : '') + '><span>' + escapeHtml(ui(editorTouch.on ? 'editor.placeFreelyTouch' : 'editor.placeFreely')) + '</span></label>';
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
      return EFFECTS.filter(effect => !(this.clickAnimationOf(element) && ['leave', 'fade-out'].includes(effect)) && !(EMPHASIS_EFFECTS.includes(effect) && element.hasAttribute('data-animation')) && !(effect === 'circled' && !this.canBeCircled(element)) && !(effect === 'tick' && !element.matches('.big-list > li')) && !(['blur', 'glow', 'strike'].includes(effect) && !this.effectFits(element, effect)));
    },
    /** The keyframe editor of animation `name`: its frames, timing, origin and trigger, under Advanced in the Element tab. */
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
          '<td><button data-action="remove-keyframe" data-index="' + index + '" title="' + escapeHtml(ui('editor.removeKeyframe')) + '" aria-label="' + escapeHtml(ui('editor.removeKeyframe')) + '">×</button></td></tr>').join('') +
        '</tbody></table>' +
        (unusedExtras.length ? '<select class="editor-add-property" data-anim-add-property aria-label="' + escapeHtml(ui('editor.tlLaneAdd')) + '"><option value="">' + escapeHtml(ui('editor.tlLaneAdd')) + '</option>' +
          unusedExtras.map(key => '<option value="' + key + '">' + escapeHtml(ui('editor.key' + key.replace(/^./, c => c.toUpperCase()))) + '</option>').join('') + '</select>' : '') +
        '<div class="editor-buttons"><button data-action="add-keyframe" data-ui="editor.addKeyframe"></button>' +
        '<button data-action="preview-animation" data-ui="editor.previewAnimation"></button>' +
        '<button data-action="copy-animation" data-ui="editor.copyAnimation"></button>' +
        '<button data-action="motion-mine-save" data-ui="editor.mineSave" data-ui-title="editor.mineSaveTooltip"></button></div></div>';   // My animations (section 20b)
    },

