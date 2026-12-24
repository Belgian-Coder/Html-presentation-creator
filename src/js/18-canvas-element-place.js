//@ Section 18: editorCanvas methods for lesson, link, place and appear changes from the Element tab.
//@ inside: const editorCanvas = { ... } (from 18-canvas-element-2)
//@ uses: editor, stepsOf, ui, editorLayers, clamp, chartHeaderRow, editorTools, animationName, chartSeriesOf, chartRowsOf, chartNoteSplit, chartCellText (from 17-editor-core-editor, 03-helpers, 04-texts, 20-editor-extras, 07-components-charts, 19-tools-animations-2, 07-components-motion, 07-components-charts-3)
//@ where: editor-only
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
        zoomIn: () => { const level = parseFloat(value); if (value === 'off') element.setAttribute('data-zoom-in', 'off'); else if (level > 1) element.setAttribute('data-zoom-in', String(clamp(level, 1.1, 4))); else element.removeAttribute('data-zoom-in'); },   // Zoom in on this click (section 6)
        until: () => { if (value) element.setAttribute('data-until', value); else element.removeAttribute('data-until'); },
        appear: () => this.setAppear(element, value),
        order: () => element.style.setProperty('--order', clamp(parseInt(value, 10) || 0, 0, 40)),
        step: () => { this.setClickNumber(element, clamp(parseInt(value, 10) || 1, 1, 40)); },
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
      element.removeAttribute('data-editor-step-added');   // (chosen by a person from now on)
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
    /** The next click of the slide (one after its last click step, at most 40): a new "on a click" item comes after the ones already there. */
    nextClickStep(scene = this.scene) { return Math.min(stepsOf(scene) + 1, 40); },
    /** A typed click number: the click the element appears on; a video or sound that also plays on a click stays as many clicks after it, and one that only plays gets it as its play click. */
    setClickNumber(element, number) {
      const appears = revealStepOf(element), plays = element.matches(':is(video, audio)[data-play-step]') ? playStepOf(element) : 0;
      if (appears || !plays) element.setAttribute('data-reveal-step', number);
      element.removeAttribute('data-editor-step-added');   // (a click a person chose is theirs: Animation › None leaves it)
      if (appears) element.querySelectorAll(':is(video, audio)[data-play-step]').forEach(media => media.setAttribute('data-play-step', clamp(number + Math.max(0, playStepOf(media) - appears), 1, 40)));   // (the clip in its frame, the sound in its badge)
      if (plays) element.setAttribute('data-play-step', appears ? clamp(number + Math.max(0, plays - appears), 1, 40) : number);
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
      const names = Array.from(table.rows).flatMap(row => Array.from(row.cells).slice(0, 1).concat(row === table.rows[0] ? Array.from(row.cells).slice(1) : [])).filter(each => each.tagName === 'TH');   // (row and series names with their translations and comments)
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
      const keepNames = () => {
        const fresh = Array.from(table.rows).flatMap(row => Array.from(row.cells).slice(0, 1).concat(row === table.rows[0] ? Array.from(row.cells).slice(1) : [])).filter(each => each.tagName === 'TH');
        const words = fresh.map(each => each.textContent);
        fresh.forEach((each, at) => {   // (the one with the same words, else, when none left and none came, the one in its place: a renamed one)
          const before = names.find(name => name.textContent === each.textContent) || (names.length === fresh.length && !words.includes(names[at].textContent) ? names[at] : null);
          if (before) before.getAttributeNames().filter(name => /^data-(?:tr-|trans-state$|editor-note|review-ids$|rid$)/.test(name) || (name === 'lang' && before.hasAttribute('data-tr-marked'))).forEach(name => each.setAttribute(name, before.getAttribute(name)));
        });
      };
      const keepTranslations = () => Array.from(table.rows).forEach(row => Array.from(row.cells).forEach((each, c) => {   // (the translations of a callout that has not changed: same row label, series name and note text)
        const before = c && each.hasAttribute('data-note') ? old.get(noteKey(row, table.rows[0].querySelectorAll('th').length > 1 ? table.rows[0].cells[c] : null, each)) : null;
        if (before) before.getAttributeNames().filter(name => name.startsWith('data-tr-')).forEach(name => each.setAttribute(name, before.getAttribute(name)));
      }));
      if (lines.length && chartCells(lines[0]).length > 1) {
        const heads = chartCells(lines[0]), head = document.createElement('tr');
        const headCell = name => {   // (a series name; "Ours [Ahead on every test @2]" is a story highlight: that click brings it forward with its takeaway)
          const part = chartNoteSplit(name.replace(/^\*\s*/, '')), focus = /@\s*\d+\s*\]\s*$/.test(name), node = cell('th', chartWords(focus ? part.value : name.replace(/^\*\s*/, '')), name.startsWith('*'));
          if (focus) node.setAttribute('data-focus-step', String(part.step));
          if (focus && part.note) node.setAttribute('data-takeaway', part.note);
          return node;
        };
        head.append(cell('th', chartWords(heads[0])), ...heads.slice(1).map(headCell));
        const renamed = heads.length - 1 === oldSeries.length;   // (a new name in the same column keeps that column's colour)
        head.querySelectorAll('th').forEach((th, k) => { const colour = colours.get(th.textContent) || (renamed && k && !oldSeries.some(item => item.name === th.textContent) ? oldSeries[k - 1].colour : ''); if (colour) th.setAttribute('data-colour', colour); });
        table.appendChild(document.createElement('thead')).appendChild(head);
        lines.slice(1).forEach(line => {
          const parts = chartCells(line), row = document.createElement('tr');
          row.append(cell('th', chartWords(parts[0])), ...heads.slice(1).map((x, s) => valueCell(parts[s + 1] || '0')));
          table.appendChild(row);
        });
        keepTranslations();
        keepNames();
        return;
      }
      lines.filter((line, at) => !(at === 0 && line.includes('\t') && (/\p{L}/u.test(line.split('\t')[1] || '') || !/\d/.test(line.split('\t')[1] || '')))).forEach((line, at) => {   // (a header row copied from a spreadsheet, "Quarter⇥Sales": no bar)
        const highlight = line.startsWith('*');
        const plain = line.replace(/^\*/, '');
        // label: value; else a row pasted from a spreadsheet (a tab) or "Q1 34" (a number at the end)
        const [label, value] = this.chartLineSplit(plain, at);
        const row = document.createElement('tr');
        if (highlight) row.className = 'is-highlight';
        row.append(cell('th', chartWords(label.trim())), valueCell(value.trim() || '0'));
        table.appendChild(row);
      });
      keepTranslations();
      keepNames();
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
      if (count === 1) { this.writeChartRows(figure, rows.map(row => (row.highlight ? '*' : '') + chartEscape(row.label, true) + ': ' + chartCellText(row.values[0])).join('\n')); said(); return; }
      const head = Array.from(figure.querySelectorAll('table tr')).find(chartHeaderRow);
      const written = series.length > 1 ? chartCells(chartRowsText(figure).split('\n')[0]).slice(1) : series.map(item => (item.highlight ? '*' : '') + chartEscape(item.name, true));   // (with their story highlights)
      const names = written.slice(0, count);
      while (names.length < count) names.push(ui('chart.seriesName', { n: names.length + 1 }));
      const lines = rows.map(row => {
        const cells = row.values.map(chartCellText).slice(0, count);
        while (cells.length < count) cells.push(String(Math.round(row.values[row.values.length - 1].value * .8)));
        return [chartEscape(row.label)].concat(cells).join(' | ');
      });
      this.writeChartRows(figure, [([head ? chartEscape(head.querySelector('th').textContent.trim()) : ''].concat(names)).join(' | ')].concat(lines).join('\n'));
      said();
    },
