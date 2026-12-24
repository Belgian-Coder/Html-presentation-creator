//@ Section 19: editorTools methods for Check my slides, part 3: groups and summary, the result list; continues in 19-tools-check-go.
//@ inside: const editorTools = { ... } (from 19-tools-check-findings)
//@ uses: editor, deck, countText, ui, whenIdle, escapeHtml, uiIcon, aiWriting, editorLanguages (from 17-editor-core-editor, 02-state, 17-editor-core, 04-texts, 03-helpers, 03b-icons, 17-editor-ai-writing, 17-editor-languages)
//@ where: editor-only
    CHECK_MAX_WORDS: 70,
    CHECK_FIXES: { shrink: 'editor.checkFixShrink', split: 'editor.checkFixSplit', colour: 'editor.checkFixColour', alt: 'editor.checkFixAlt', remove: 'editor.checkFixRemove', drop: 'editor.checkFixRemove', captions: 'editor.checkFixCaptions', video: 'editor.checkFixVideo', big: 'editor.checkFixBig', advance: 'editor.checkFixAdvance', centre: 'editor.checkFixCentre', rename: 'editor.checkFixRename', picture: 'editor.checkFixPicture', delete: 'editor.checkFixDeletePicture' },
    // a row with more than one finding: its Fix button for all of them (with the count); Split slide is for one list only
    CHECK_FIXES_ALL: { delete: 'editor.checkFixDeleteAll', shrink: 'editor.checkFixShrinkAll', colour: 'editor.checkFixColourAll', alt: 'editor.checkFixAlt', remove: 'editor.checkFixRemoveSamples', drop: 'editor.checkFixRemoveAll', big: 'editor.checkFixBig' },
    // the kinds in the order of the list (real problems first, then comments, then example texts) and a row's text for several
    CHECK_KINDS: { time: '', route: 'editor.checkGroupRoute', camera: 'editor.checkGroupCamera', negative: 'editor.checkGroupNegative', total: 'editor.checkGroupTotal', fit: 'editor.checkGroupFit', contrast: 'editor.checkGroupContrast', alt: 'editor.checkGroupAlt', big: 'editor.checkGroupBig', words: '', link: 'editor.checkGroupLink', dupname: '', missing: 'editor.checkGroupMissing', qr: 'editor.checkGroupQr', note: 'editor.checkGroupNote', advance: '', title: '', eye: 'editor.checkGroupEye', heavy: '', captions: 'editor.checkGroupCaptions', video: 'editor.checkGroupVideo', narration: '', translation: '', empty: 'editor.checkGroupEmpty', tip: '', sample: 'editor.checkGroupSample' },
    /** True when a QR code's text is a link or an address a phone can open (https://…, www.site.be, mailto:, tel:, WIFI:, an e-mail address); deck.py validate has the same rule. */
    qrIsLink(text) {
      return /^(?:wifi:.+|[a-z][a-z0-9+.-]*:\S+|[^\s@]+@[^\s@]+\.[a-z]{2,}|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/:?#]\S*)?)$/i.test(text);
    },
    /** The findings as rows: one per slide and kind, { scene, kind, items }, real problems first and example texts last. */
    checkGroups(findings) {
      const groups = [], byKey = new Map(), kinds = Object.keys(this.CHECK_KINDS);
      findings.forEach(finding => {
        const [scene, , , , kind] = finding;
        if (!byKey.has(scene)) byKey.set(scene, new Map());   // (the slide itself, not its name: two slides can share one)
        const rows = byKey.get(scene);
        if (!rows.has(kind)) { rows.set(kind, { scene, kind, items: [] }); groups.push(rows.get(kind)); }
        rows.get(kind).items.push(finding);
      });
      return groups.map((group, order) => [group, order]).sort((a, b) => kinds.indexOf(a[0].kind) - kinds.indexOf(b[0].kind) || a[1] - b[1]).map(pair => pair[0]);
    },
    /** The line at the top: "4 problems, 1 comment, 2 slides without a title, 23 slides with example texts" (a missing
        title and example texts are shown quiet, so they are not counted as problems). */
    checkSummary(groups) {
      const count = kinds => groups.filter(group => kinds.includes(group.kind)).reduce((sum, group) => sum + group.items.length, 0);
      const problems = count(['time', 'route', 'camera', 'negative', 'total', 'fit', 'contrast', 'alt', 'big', 'words', 'link', 'qr', 'video', 'advance', 'dupname', 'missing']), notes = count(['note']), untitled = count(['title']);
      const translations = groups.filter(group => group.kind === 'translation').reduce((sum, group) => sum + (group.items[0][5] || 0), 0), samples = groups.filter(group => group.kind === 'sample').length, empty = count(['empty']), eye = count(['eye']), heavy = count(['heavy']), captionless = count(['captions']), unspoken = groups.filter(group => group.kind === 'narration').reduce((sum, group) => sum + (group.items[0][5] || 0), 0);
      const part = (number, one, many) => countText(number, one, many);
      const tips = groups.filter(group => group.kind === 'tip').reduce((sum, group) => sum + (group.items[0][5] || 0), 0);   // (starter tips still in the notes)
      const toLookAt = heavy || eye || empty || captionless || unspoken || translations;   // (round 302: rows shown as something to look at: never "No problems" or "Nothing wrong" next to them)
      const unfinishedOnly = !problems && samples > 0 && !toLookAt;   // (round 265: no problems but example texts left is not a green "No problems")
      const parts = [problems ? part(problems, 'editor.checkSummaryProblem', 'editor.checkSummaryProblems') : unfinishedOnly ? ui('editor.checkSummaryNothingWrong') : toLookAt ? '' : ui('editor.checkSummaryNoProblems'),
        notes ? part(notes, 'editor.checkSummaryComment', 'editor.checkSummaryComments') : '',
        untitled ? part(untitled, 'editor.checkSummaryNoTitle', 'editor.checkSummaryNoTitles') : '',
        empty ? part(empty, 'editor.checkEmptyOne', 'editor.checkGroupEmpty') : '',
        eye ? part(eye, 'editor.checkSummaryEye', 'editor.checkSummaryEyes') : '',
        heavy ? part(heavy, 'editor.checkSummaryHeavy', 'editor.checkSummaryHeavies') : '',
        translations ? part(translations, 'editor.checkSummaryTranslation', 'editor.checkSummaryTranslations') : '',
        captionless ? part(captionless, 'editor.checkSummaryCaption', 'editor.checkSummaryCaptions') : '',
        unspoken ? part(unspoken, 'editor.checkSummaryNarration', 'editor.checkSummaryNarrations') : '',
        tips ? part(tips, 'editor.checkSummaryTip', 'editor.checkSummaryTips') : '',
        samples ? part(samples, unfinishedOnly ? 'editor.checkSummaryUnfinishedOne' : 'editor.checkSummarySample', unfinishedOnly ? 'editor.checkSummaryUnfinished' : 'editor.checkSummarySamples') : ''].filter(Boolean);
      if (!unfinishedOnly) return parts.join(', ');
      const last = parts.pop();   // (the unfinished slides come first after "but")
      return parts[0] + ' ' + [last].concat(parts.slice(1)).join(', ');
    },
    /** A row's Fix buttons as [fix, its findings], from all of the row's findings (not only the first). With several,
        only fixes that work on all at once; Split slide only when one finding has it. */
    groupFixes(group) {
      const byFix = new Map();
      group.items.forEach(item => (item[3] || []).forEach(fix => { if (!byFix.has(fix)) byFix.set(fix, []); byFix.get(fix).push(item); }));
      return Array.from(byFix.entries()).filter(([fix, items]) => !['minimum', 'stay'].includes(fix) && (items.length === 1 || this.CHECK_FIXES_ALL[fix]));
    },
    /** A row's text: the finding's own text for one, else the count (example texts: the count and the first two texts). */
    checkGroupText(group) {
      const items = group.items;
      if (items.length === 1 || !this.CHECK_KINDS[group.kind]) return items[0][2];
      if (group.kind !== 'sample') return ui(this.CHECK_KINDS[group.kind], { count: items.length });
      const texts = Array.from(new Set(items.map(item => item[1].textContent.trim())));
      const shown = texts.slice(0, 2).map(text => '"' + (text.length > 28 ? text.slice(0, 26) + '…' : text) + '"').join(', ') + (texts.length > 2 ? ', …' : '');
      return ui('editor.checkGroupSample', { count: items.length, texts: shown });
    },
    /** Measures the slides 8 at a time in idle moments (typing and clicks stay quick), shows "Checking n of N", then draws the panel. */
    measureInSteps(pending) {
      const run = this.checkRun = {};
      let done = 0;
      const step = () => {
        if (this.checkRun !== run || !this.checkOpen || !editor.isOpen()) return;
        this.measureScenes(pending.slice(done, done + 8));
        done += 8;
        const note = editor.element.querySelector('[data-check-progress]');
        if (done < pending.length) { if (note) note.textContent = ui('editor.checkProgress', { done, total: pending.length }); whenIdle(step); return; }
        this.checkReady = true;
        editor.renderPanel();
        this.showCheckResult();
      };
      whenIdle(step);
    },
    /** Scrolls the check's heading and result into view and puts the keyboard on the summary (once the results are drawn; also after the panel opens). */
    showCheckResult() {
      const show = () => {
        const body = editor.element && editor.element.querySelector('.editor-panel-body');
        const target = body && (body.querySelector('.editor-check-summary') || body.querySelector('[data-check-progress]') || body.querySelector('[data-action="check-deck"]'));
        if (!target) return;
        editor.unfoldAround(target);   // (in a folded section: it opens)
        target.scrollIntoView({ block: 'start' });
        const first = target.matches('.editor-check-summary') ? body.querySelector('.editor-check-item [data-action="check-go"]') : null;   // (round 302: the keyboard on the first result's Go, so Enter goes there; the summary is said first)
        if (first && document.activeElement !== first) { announce(target.textContent.trim()); first.focus({ preventScroll: true }); return; }
        if (first) return;
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      };
      show();
      requestAnimationFrame(show);   // (a panel that is just opening has its size a moment later)
    },
    /** A slide as a result row names it: its number and heading ("3 · One file, four sides"); a slide without a heading: its chapter title. */
    checkSlideName(scene) {
      const heading = scene.querySelector('h1, h2'), copy = heading ? heading.cloneNode(true) : null;
      if (copy) copy.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith(' '));
      const words = (copy ? copy.textContent.replace(/\s+/g, ' ').trim() : '') || editorLanguages.firstTextOf(scene) || (scene.getAttribute('data-title') || '').trim() || scene.getAttribute('data-name');
      const number = editor.modelScenes().indexOf(scene) + 1, short = words.length > 48 ? words.slice(0, 46) + '…' : words;
      return number ? number + ' · ' + short : short;
    },
    /** The Check my slides section: the button, or the result grouped by kind with Go and Fix. */
    checkHtml() {
      if (!this.checkOpen) return '<div class="editor-buttons"><button data-action="check-deck" data-ui="editor.checkDeck"></button></div>';
      if (!this.checkReady && !this.checkedOnce) {   // (the first run on a big deck: measured a few slides at a time, then drawn; later redraws measure at once)
        const pending = this.cachedMeasures(editor.modelScenes()).todo.map(([scene]) => scene);
        if (pending.length > 8) { this.measureInSteps(pending); return '<h4 data-ui="cmd.checkDeck"></h4><p class="editor-note" data-check-progress>' + escapeHtml(ui('editor.checkProgress', { done: 0, total: pending.length })) + '</p>'; }
      }
      this.checkReady = false;
      this.checkedOnce = true;
      const groups = this.checkGroups(this.deckFindings());
      this.checkTargets = groups;
      const deckElement = editor.model.getElementById('deck');
      const fixButton = ([fix, items], index) => {
        const label = items.length > 1 ? this.CHECK_FIXES_ALL[fix] : this.CHECK_FIXES[fix];
        const tooltip = { remove: 'editor.checkFixRemoveTooltip', drop: 'editor.checkFixDropTooltip' }[fix] || 'editor.checkFixTooltip';
        return '<button data-action="check-fix" data-fix="' + fix + '" data-index="' + index + '" title="' + escapeHtml(ui(tooltip)) + '">' + escapeHtml(ui(label, { count: items.length })) + '</button>';
      };
      const deckButtons = { time: ['check-fit-time', 'editor.checkFitTime'], tip: ['check-remove-tips', 'editor.checkFixRemoveAll'] };   // (a row for the whole deck: its one button)
      const row = (group, index) => {
        const fixes = this.groupFixes(group);
        const firstSample = group.kind === 'sample' && (index === 0 || groups[index - 1].kind !== 'sample');
        const atHalf = group.kind === 'fit' && group.items.every(item => (item[3] || []).includes('minimum'));   // (all its texts are at half size: no Shrink button, this instead)
        return (firstSample ? '<p class="editor-check-heading">' + escapeHtml(ui('editor.checkSamplesHeading')) + '</p>' : '') +
          '<div class="editor-check-item is-' + group.kind + (group.scene ? ' is-go' : '') + '"' + (group.scene ? ' data-check-go="' + index + '"' : '') + '><p>' + (group.scene ? '<b>' + escapeHtml(this.checkSlideName(group.scene)) + '</b> ' : '') + escapeHtml(this.checkGroupText(group)) + (group.kind === 'route' && group.items.length > 1 ? '<ul class="editor-check-lines">' + group.items.map(item => '<li>' + escapeHtml(item[5]) + '</li>').join('') + '</ul>' : '') +'</p>' +
          (atHalf ? '<p class="editor-note">' + escapeHtml(ui('editor.checkAtHalf')) + '</p>' : '') +
          (group.kind === 'empty' && group.items.every(item => (item[3] || []).includes('stay')) ? '<p class="editor-note">' + escapeHtml(countText(group.items.length, 'editor.checkEmptyStayOne', 'editor.checkEmptyStay')) + '</p>' : '') +
          (deckButtons[group.kind] ? '<div class="editor-buttons"><button data-action="' + deckButtons[group.kind][0] + '">' + escapeHtml(ui(deckButtons[group.kind][1], { minutes: deckElement.getAttribute('data-talk-minutes'), count: this.starterTips().length })) + '</button></div>' : '') +
           (group.kind === 'translation' ? '<div class="editor-buttons"><button data-action="check-go" data-index="' + index + '" data-ui="editor.checkTranslate"></button></div>' : '') +
          (group.scene ? '<div class="editor-buttons"><button data-action="check-go" data-index="' + index + '" data-ui="editor.checkGo" aria-label="' + escapeHtml(ui('editor.checkGoLabel', { title: this.checkSlideName(group.scene) })) + '"></button>' + fixes.map(entry => fixButton(entry, index)).join('') + '</div>' : '') + '</div>';
      };
      const again = '<div class="editor-buttons"><button data-action="check-deck" data-ui="editor.checkAgain"></button></div>';   // (right under the summary line: never below the AI proofreading)
      return '<h4 data-ui="cmd.checkDeck"></h4>' +
        editor.field('editor.checkTalkMinutes', '<input type="number" min="0" max="600" step="1" data-tool-field="talkMinutes" value="' + escapeHtml((deckElement && deckElement.getAttribute('data-talk-minutes')) || '') + '">', ui('editor.checkTalkMinutesNote')) +
        (groups.length ? (summary => (good => '<p class="editor-check-summary ' + (good ? 'is-good' : 'is-warn') + '" tabindex="-1">' + uiIcon(good ? 'check' : 'alert') + '<span>' + escapeHtml(summary) + '</span></p>')(summary.startsWith(ui('editor.checkSummaryNoProblems')) && !groups.some(group => group.kind === 'heavy' || group.kind === 'eye')))(this.checkSummary(groups)) + again + '<div class="editor-check-list">' + groups.map(row).join('') + '</div>' : '<p class="editor-check-summary is-good" tabindex="-1">' + uiIcon('check') + '<span>' + escapeHtml(ui('editor.checkAllGood')) + '</span></p>' + again) +
        aiWriting.checkHtml();   // proofreading with the on-device AI (nothing when the browser cannot)
    },
    /** The canvas twins of model elements of one slide: that slide shown, each found by a mark the model carries only
        for a moment (null for one not found). */
