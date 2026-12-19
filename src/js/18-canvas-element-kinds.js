//@ Section 18: editorCanvas methods for the Element tab's sections by kind of element (picture, video, sound, number, progress, chart, QR code, break, agenda item, quiz answer, table, link, cards per row, list).
//@ inside: const editorCanvas = { ... } (from 18-canvas-element)
//@ uses: escapeHtml, ui, picturePopout, pictureTools, editorTools, videoTrim, editorCaptions, editor, documentDecimalMark, CONFIG, chartRowsOf, chartSeriesOf, chartRowsText, editorGrid, editorCanvas, chartCrowded, chartColumnLabels, editorLesson, LIST_BULLETS (from 03-helpers, 04-texts, 08-picture-popout, 19d-picture-tools, 19-tools-animations-2, 18-canvas-video-trim, 17-editor-captions, 17-editor-core-editor, 05b-numbers, 01-config, 07-components-charts, 19c-grid, 18-editor-canvas, 07-components-charts-2, 17-editor-narration-record)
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
          pictureTools.sectionHtml(element, image) +   // Shape, Make a colour transparent (js 19d)
          this.elementCheckHtml('popout', picturePopout.opens(image), 'editor.popout') + '<p class="editor-note is-tip">' + escapeHtml(ui('editor.popoutNote')) + '</p>' +   // a click while presenting shows it full screen (js 08); round 296: after Shape and Crop, its long words behind About this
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
      const inText = !number.closest('.progress, .progress-ring');   // a number counted in a text or a big number (round 301: "1 in 3" needs words: it can stop counting); a progress bar or ring is drawn from it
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
        (many ? '' : '<p class="editor-note" data-star-note>' + escapeHtml(ui('editor.chartStarNote')) + '</p>') +   // (round 296: the * rule in sight, not only behind the ⓘ)
        (type === 'pie' || element.getAttribute('data-stack') === 'percent' ? '' : field('editor.chartMax', '<input type="number" min="0" step="any" data-element-field="chartMax" placeholder="' + escapeHtml(ui('editor.chartMaxAuto')) + '" value="' + escapeHtml(element.getAttribute('data-max') || '') + '">', ui('editor.chartMaxNote'))) +   // (the axis end: 20 for marks out of 20)
        (many && !element.hasAttribute('data-story') ? editorCanvas.chartColoursHtml(element, series) : '') +
        (many && /^h?stacked$/.test(type) ? field('editor.chartGap', '<select data-element-field="chartGap">' + [['', 'editor.chartGapNone'], ['3', 'editor.chartGapThin'], ['7', 'editor.chartGapWide']].map(([value, label]) => option(value, ui(label), element.getAttribute('data-stack-gap') || '')).join('') + '</select>') +
          this.elementCheckHtml('chartTotals', element.getAttribute('data-totals') ? element.getAttribute('data-totals') !== 'none' : element.getAttribute('data-stack') !== 'percent', 'editor.chartTotals') : '') +
        (type === 'pie' || element.getAttribute('data-stack') === 'percent' ? '' : '<div class="editor-row">' + field('editor.chartTarget', '<input type="number" step="any" data-element-field="chartTarget" value="' + escapeHtml(element.getAttribute('data-target') || '') + '">') + field('editor.chartTargetLabel', '<input data-element-field="chartTargetLabel" value="' + escapeHtml(element.getAttribute('data-target-label') || '') + '">') + '</div>') +   // (a target line: one or several series; not for shares of 100%)
        (many ? field('editor.chartLabels', '<select data-element-field="chartLabels">' + [['', 'editor.chartLabelsAuto'], ['all', 'editor.chartLabelsAll'], ['last', 'editor.chartLabelsLast'], ['none', 'editor.chartLabelsNone']].map(([value, label]) => option(value, ui(label), element.getAttribute('data-labels') || '')).join('') + '</select>') +
          field('editor.chartLead', '<select data-element-field="chartLead">' + names.map(([value, label]) => option(value, label, (series.find(item => item.highlight) || { name: '' }).name)).join('') + '</select>') +
          field('editor.chartCompare', '<select data-element-field="chartCompare">' + names.map(([value, label]) => option(value, label, element.getAttribute('data-compare') || '')).join('') + '</select>') +
          field('editor.chartBetter', '<select data-element-field="chartBetter">' + [['', 'editor.chartBetterHigher'], ['lower', 'editor.chartBetterLower']].map(([value, label]) => option(value, ui(label), element.getAttribute('data-better') || '')).join('') + '</select>') +
          this.elementCheckHtml('chartRevealSeries', element.hasAttribute('data-reveal-series'), 'editor.chartRevealSeries') +
          this.elementCheckHtml('chartStory', element.hasAttribute('data-story'), 'editor.chartStory') +
          (type === 'hbar' && element.hasAttribute('data-story') ? this.elementCheckHtml('chartSort', element.hasAttribute('data-sort'), 'editor.chartSort') : '') : '') +
        (many && chartCrowded.has(element) ? '<p class="editor-note is-warning">' + escapeHtml(ui('editor.chartCrowded')) + '</p>' : '') +
        (!many && /^(bar|line)?$/.test(type) && chartColumnLabels(element, rows).tight ? '<p class="editor-note is-warning">' + escapeHtml(ui('editor.chartLabelsTight')) + '</p>' : '');   // (the labels had to shrink or be cut)
    },
    /** A quiz answer: the right-answer switch, what a narrated copy says when it is chosen, and where extra help goes after it. */
    lessonSectionHtml(element) {
      const { field } = this.panelBuilders();
      const quizAnswer = element.closest('.quiz-answers > *');
      if (!quizAnswer || !this.scene.contains(quizAnswer)) return '';
      // first the right-answer switch (it moves the click step and the Correct mark to this answer), then what a narrated copy says, then where extra help goes
      const isRight = !!quizAnswer.querySelector('.quiz-correct');
      return '<h4 data-ui="editor.sectionLesson"></h4>' +
        '<label class="editor-check"><input type="checkbox" data-element-field="lessonRight"' + (isRight ? ' checked disabled' : '') + '><span>' + escapeHtml(ui('editor.lessonRight')) + '</span></label><p class="editor-note">' + escapeHtml(ui('editor.lessonRightNote')) + '</p>' +
        '<h4 data-ui="editor.sectionNarrated"></h4>' + field('editor.lessonFeedback', '<textarea rows="3" maxlength="600" data-element-field="lessonFeedback" placeholder="' + escapeHtml(ui('editor.lessonFeedbackPlaceholder')) + '">' + escapeHtml(quizAnswer.getAttribute('data-feedback') || '') + '</textarea>', ui('editor.lessonFeedbackNote')) +
        field('editor.lessonBranch', '<select data-element-field="lessonBranch">' + editorLesson.branchOptionsHtml(quizAnswer) + '</select>', ui('editor.lessonBranchNote'));
    },
    /** A table (or a cell of it): add and remove rows and columns, highlight a row, header row, style and how the rows appear. */
    tableSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      const table = element.closest('table.data-table');
      if (!table || !this.scene.contains(table)) return '';
      const tableButton = (action, label) => '<button data-action="' + action + '" data-ui="' + label + '"></button>';
      return '<h4 data-ui="editor.sectionTable"></h4><div class="editor-buttons">' + tableButton('table-add-row', 'editor.tableAddRow') + tableButton('table-add-column', 'editor.tableAddColumn') + '</div>' +
          '<div class="editor-buttons">' + tableButton('table-remove-row', 'editor.tableRemoveRow') + tableButton('table-remove-column', 'editor.tableRemoveColumn') + '</div><div class="editor-buttons">' + tableButton('table-as-chart', 'editor.tableAsChart') + '</div><p class="editor-note is-tip">' + escapeHtml(ui('editor.tableNote')) + '</p>' +
          (element.closest('tbody tr') ? '<div class="editor-buttons">' + tableButton('table-highlight-row', element.closest('tr').classList.contains('is-highlight') ? 'editor.tableUnhighlightRow' : 'editor.tableHighlightRow') + '</div>' : '') +
          this.elementCheckHtml('tableHeader', table.hasAttribute('data-table-header'), 'editor.tableHeader') +
          this.elementCheckHtml('tableNumbers', table.hasAttribute('data-table-numbers'), 'editor.tableNumbers') +
          field('editor.tableStyle', '<select data-element-field="tableStyle">' + ['', 'striped', 'grid'].map(value => option(value, ui('editor.tableStyle_' + (value || 'lines')), table.getAttribute('data-table-style') || '')).join('') + '</select>') +
          '<p class="editor-note">' + escapeHtml(ui('editor.tableRowsAppear')) + '</p><div class="editor-buttons">' + tableButton('table-rows-sequence', 'editor.tableRowsSequence') + tableButton('table-rows-clicks', 'editor.tableRowsClicks') + tableButton('table-rows-plain', 'editor.tableRowsPlain') + '</div>';
    },
    /** A link to a slide or a web page while presenting (not for an agenda item, which has its own). */
    linkSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      if (element.matches('.agenda-item')) return '';
      const goto = element.getAttribute('data-goto') || '';
      return '<h5 class="editor-subhead" data-ui="editor.sectionLink"></h5>' + field('editor.linkSlide', '<select data-element-field="linkSlide">' + option('', ui('editor.linkNone'), goto) + (goto && !editor.modelScenes().some(scene => scene.getAttribute('data-name') === goto) ? option(goto, ui('editor.linkMissing', { name: goto }), goto) : '') + editor.modelScenes().filter(scene => scene !== editor.selected).map(scene => option(scene.getAttribute('data-name'), scene.getAttribute('data-title') || scene.getAttribute('data-name'), goto)).join('') + '</select>') +
          field('editor.linkUrl', '<input type="text" data-element-field="linkUrl" placeholder="https://…" value="' + escapeHtml(element.getAttribute('data-href') || '') + '">', '', 'always') +
          (goto ? this.elementCheckHtml('linkBack', element.hasAttribute('data-goto-back'), 'editor.linkBack') : '');
    },
    /** Cards, numbers or an agenda: how many next to each other. */
    perRowFieldHtml(element) {
      const { field, option } = this.panelBuilders();
      if (!element.matches('.cards, .stats, .agenda')) return '';
      const perRow = element.style.getPropertyValue('--per-row').trim();
      return field('editor.perRow', '<select data-element-field="perRow">' + ['', '1', '2', '3', '4', '5', '6'].map(value => option(value, value || ui('editor.perRowDefault'), perRow)).join('') + '</select>');
    },
    /** A list (or a point of it): its bullets. */
    listSectionHtml(element) {
      const { field, option } = this.panelBuilders();
      const list = element.closest('.big-list');
      if (!list || !this.scene.contains(list)) return '';
      return '<h4 data-ui="editor.sectionList"></h4>' + this.listRevealHtml(list) + field('editor.bullets', '<select data-element-field="bullets">' +
        LIST_BULLETS.map(value => option(value, ui('editor.bullets_' + (value || 'square')), list.getAttribute('data-bullets') || '')).join('') + '</select>', ui('editor.bulletsNote'));
    },
    /** Round 306: the List card's first row, Points appear: All at once / One per click (the whole list, one undo step). */
    listRevealHtml(list) {
      const points = this.itemsOf(list);
      if (points.length < 2) return '';
      const steps = points.map(point => point.getAttribute('data-reveal-step'));
      const perClick = steps.every(Boolean) && new Set(steps).size === steps.length, atOnce = steps.every(step => !step);
      const pill = (action, key, on) => '<button type="button" class="editor-list-reveal" data-action="' + action + '" aria-pressed="' + on + '" data-ui="' + key + '"></button>';
      return '<p class="editor-note" data-ui="editor.listReveal"></p><div class="editor-buttons editor-list-reveals">' + pill('list-all-at-once', 'editor.listAllAtOnce', atOnce) + pill('anim-list-clicks', 'editor.listPerClick', perClick) + '</div>';
    },
    /** A tick box of the Element tab: the element's field `name`, ticked or not, with the words of `labelKey`. */
    elementCheckHtml(name, checked, labelKey) {
      return '<label class="editor-check"><input type="checkbox" data-element-field="' + name + '"' + (checked ? ' checked' : '') + '><span>' + escapeHtml(ui(labelKey)) + '</span></label>';
    },
