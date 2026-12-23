//@ Section 17: aiAssistant continued (round 241): the proposal as rows: each row names its text (Title, Point 2, Card 3 text), shows old and new words as a diff, outlines its text on the slide on hover and focus, marks a change the request did not name, starts unticked when it still fails the check or was not asked for (round 242), and keeps a keys-and-touch pair as one row; each row sums up what was asked against what came back and may offer Try again (17-editor-ai-assistant-point).
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-answer)
//@ uses: AI_SHEET_ROWS, uiIcon, AI_RETRY_KINDS, AI_UNTICK_GOT, aiDiffParts, aiDiffHtml, aiTargetName, aiTargetFacts, aiNamedTargets, aiRowAsked, aiFailReason, aiRowSummary, aiTextLanguage, aiBaseLanguage, AI_LANGUAGE_ENGLISH, aiPathIn, aiAtPath, editor, editorCanvas, editorLanguages, machineTranslation, escapeHtml, ui, countText (from 17-editor-ai-rows, 17-editor-ai-assistant, 17-editor-core, 18-editor-canvas, 17-editor-languages, 04-texts, 03-helpers, 17-editor-ai-requests, 16-model-helpers, 17-editor-ai, 17-editor-core-editor, 17-editor-translate-run, 17-editor-ai-review-sheet, 03b-icons)
//@ where: editor-only
    /** The rows of the proposal `result`: [{ picks (action numbers), name, body (HTML), asked, reason (why it still fails the check, '' when it passes), targets (model elements to outline), facts, type, before, after (the first change's old and new words), retry (Try again can ask for it) }]. */
    rowsOf(result) {
      const ctx = result.ctx, scene = ctx.scene, all = scene ? this.textsOf(scene) : [], named = aiNamedTargets(ctx.request || '');
      const lang = ctx.code || editorLanguages.originalCode(), english = 'en';
      const factsOf = element => { const own = element && element.closest ? element.closest('section.scene') || scene : scene; return element && own ? aiTargetFacts(element, own, own === scene ? all : this.textsOf(own)) : null; };   // (round 255: Proofread every slide: a text of another slide is named on its own slide)
      const diff = (before, after, language) => aiDiffHtml(aiDiffParts(before, after), language);
      const elementOf = id => (id && id[0] === 'b' ? ctx.blocks[Number(id.slice(1)) - 1] : ctx.elements[Number(String(id).slice(1))]) || null;
      const clickWords = (step, effect) => (Number(step) ? ui('ai.clickOn', { step, effect: effect || '—' }) : ui('ai.clickNone'));
      const items = result.actions.map((action, at) => {
        const item = { picks: [at], action, facts: null, name: '', body: '', targets: [], asked: true };
        if (action.type === 'rewrite') {
          const element = elementOf(action.target);
          item.facts = factsOf(element); item.targets = [element];
          item.before = ctx.texts[Number(action.target.slice(1))] || ''; item.after = action.text;
          item.body = diff(item.before, action.text, lang);
          if (action.slide) item.name = ui('ai.tTextOn', { name: aiTargetName(item.facts) || ui('ai.thisText'), number: editor.modelScenes().indexOf(this.sceneNamed(action.slide)) + 1 });   // (round 255: Proofread every slide: the row names its slide)
        } else if (action.type === 'addPoint') {
          const element = elementOf(action.after), after = factsOf(element);
          item.name = ui('ai.tNewPoint', { name: aiTargetName(after && Object.assign({}, after, { twin: null })) || ui('ai.thisText') });
          item.facts = after && after.kind === 'point' ? { kind: 'point', number: after.number + 1, last: true } : { kind: 'point', number: 0 };
          item.targets = [element]; item.before = ''; item.after = action.text; item.body = diff('', action.text, lang);
        } else if (action.type === 'setNotes') {
          const own = action.slide ? this.sceneNamed(action.slide) : scene, aside = own ? speakerNotesOf(own) : null;
          const holder = aside && ctx.code ? Object.assign(document.createElement('template'), { innerHTML: aside.getAttribute('data-tr-' + ctx.code) || '' }).content : aside;   // (round 253: with a translation on the canvas, that language's notes are the ones before)
          const paragraphs = !holder ? [] : (holder.children.length ? Array.from(holder.children).filter(part => !part.matches('[data-sample]')).map(part => part.textContent.trim()) : [holder.textContent.trim()]).filter(Boolean);
          item.before = paragraphs.length ? paragraphs.join('\n') : action.slide ? '' : ctx.notes || ''; item.after = action.text;
          if (action.slide) { item.name = ui('ai.tNotesOf', { number: editor.modelScenes().indexOf(own) + 1, title: own ? editorLanguages.headingOf(own) || action.slide : action.slide }); item.existing = paragraphs.length > 0; }   // (round 253: Notes for every slide: a row a slide; notes it has already start unticked)
          item.facts = { kind: 'notes' }; item.body = diff(item.before, action.text, lang);   // (paragraph by paragraph: their words never run together)
        } else if (action.type === 'setClick') {
          const element = elementOf(action.target), holder = element && (action.target[0] === 'b' ? element : element.closest('[data-reveal-step]'));
          const before = holder && scene && scene.contains(holder) ? clickWords(holder.getAttribute('data-reveal-step'), holder.getAttribute('data-reveal-effect')) : clickWords(0);
          item.facts = action.target[0] === 'b' ? null : factsOf(element);
          item.name = action.target[0] === 'b' ? ui('ai.tBlock', { number: action.target.slice(1) }) : '';
          item.targets = [element]; item.body = diff(before, clickWords(action.step, action.effect), english);
        } else if (action.type === 'setTime') {
          const target = action.slide ? this.sceneNamed(action.slide) : scene, number = target ? editor.modelScenes().indexOf(target) + 1 : '?';
          item.name = action.slide ? ui('ai.tTimeOf', { number }) : ui('ai.tTime');
          if (target) action.seen = target.getAttribute('data-estimate') || '';
          item.body = diff(target && target.getAttribute('data-estimate') ? target.getAttribute('data-estimate') + ' s' : '', action.seconds + ' s', english);
        } else if (action.type === 'addSlide' || action.type === 'suggestChart') {
          const lines = action.type === 'addSlide' ? action.texts : action.data.map(row => row.label + ': ' + row.value);
          const at = action.at ? this.sceneNamed(action.at) : null, where = at ? { number: editor.modelScenes().indexOf(at) + 1, title: editorLanguages.headingOf(at) || action.at } : null;   // (round 251: the row says where the new slide goes)
          item.name = action.first ? ui(action.type === 'addSlide' ? 'ai.tNewSlideFirst' : 'ai.tNewChartFirst', { layout: action.layout }) : action.type === 'addSlide' ? ui(where ? 'ai.tNewSlideAt' : 'ai.tNewSlide', Object.assign({ layout: action.layout }, where)) : ui(where ? 'ai.tNewChartAt' : 'ai.tNewChart', where || {});
          item.body = '<div class="ai-new-slide" lang="' + escapeHtml(lang) + '">' + (action.title ? '<ins class="ai-new-title"><span class="sr-only" lang="en">' + escapeHtml(ui('ai.added')) + ' </span>' + escapeHtml(action.title) + '</ins>' : '') +
            (lines.length ? '<ul>' + lines.map(line => '<li><ins><span class="sr-only" lang="en">' + escapeHtml(ui('ai.added')) + ' </span>' + escapeHtml(line) + '</ins></li>').join('') + '</ul>' : '') + '</div>';
        } else {
          item.name = ui({ translateSlide: 'ai.tTranslation', reorder: 'ai.tOrder', splitSlide: 'ai.tSplit', translate: 'ai.tTranslateDeck' }[action.type] || 'ai.tChange');
          item.body = '<span class="ai-row-what">' + this.describeHtml(action) + '</span>' + this.translateDetail(action, result);
        }
        if (item.facts && ['rewrite', 'addPoint', 'setNotes', 'setClick'].includes(action.type)) item.asked = aiRowAsked(named, item.facts);
        return item;
      });
      const rows = [];
      items.forEach(item => {   // (a keys-and-touch pair of the same kind of change is one row)
        const twin = item.facts && item.facts.twin, mate = twin && rows.find(row => row.twin === twin && row.type === item.action.type);
        if (mate) { mate.parts.push(item); return; }
        rows.push({ twin, type: item.action.type, parts: [item] });
      });
      const failing = result.failing || new Map();
      return rows.map(row => {
        const first = row.parts[0], paired = row.parts.length > 1, side = first.facts && first.facts.side;
        const own = first.facts ? aiTargetName(Object.assign({}, first.facts, { twin: null })) : '';
        const name = first.name || (paired ? aiTargetName(first.facts) : side && first.facts.twin ? ui(side === 'keys' ? 'ai.tKeysOnly' : 'ai.tTouchOnly', { name: own }) : own);
        const body = paired ? row.parts.map(part => '<div class="ai-twin-part"><span class="ai-twin-side">' + escapeHtml(ui(part.facts.side === 'keys' ? 'ai.sideKeys' : 'ai.sideTouch')) + '</span> ' + part.body + '</div>').join('') : first.body;
        const failed = row.parts.map(part => failing.get(part.action)).find(Boolean) || '';
        return { picks: [].concat(...row.parts.map(part => part.picks)), name, body, asked: row.parts.every(part => part.asked), reason: failed ? aiFailReason(failed) || ui('ai.rowFailedPlain') : '', targets: [].concat(...row.parts.map(part => part.targets)).filter(Boolean),
          facts: first.facts, type: row.type, before: first.before, after: first.after, action: first.action, retry: AI_RETRY_KINDS.includes(row.type) && !first.action.slide, existing: !!first.existing };
      });
    },
    /** A translation of a slide, text by text (round 243): the original as plain context, the translation it replaces struck through, the new one added; a text that had a translation offers Keep mine. Folded past three texts. */
    translateDetail(action, result) {
      if (action.type !== 'translateSlide') return '';
      const from = result.source || editorLanguages.originalCode().split('-')[0], said = key => '<span class="sr-only" lang="en">' + escapeHtml(ui(key)) + ' </span>', at = result.actions.indexOf(action);
      const list = '<ul class="ai-diff ai-tr-list">' + action.items.map((item, index) => {
        const mine = item.old ? machineTranslation.plainOf(item.old) : '', fresh = machineTranslation.plainOf(item.value), keep = at + ':' + index;
        return '<li class="ai-tr-item"><span class="ai-tr-source" lang="' + escapeHtml(from) + '">' + said('ai.trOriginal') + escapeHtml(machineTranslation.plainOf(item.words)) + '</span>' +
          '<span class="ai-tr-words">' + (mine && mine !== fresh ? '<del lang="' + escapeHtml(action.language) + '">' + said('ai.removed') + escapeHtml(mine) + '</del> ' : '') + '<ins lang="' + escapeHtml(action.language) + '">' + said('ai.added') + escapeHtml(fresh) + '</ins></span>' +
          (mine && mine !== fresh ? '<label class="ai-tr-keep"><input type="checkbox" data-ai-keep="' + keep + '"> <span>' + escapeHtml(ui('ai.keepMine')) + '</span></label>' : '') + '</li>';
      }).join('') + '</ul>';
      return action.items.length <= 3 ? list : '<details><summary>' + escapeHtml(ui('ai.showTexts')) + '</summary>' + list + '</details>';   // (a selected text or two: their old and new words in view, as for a rewrite)
    },
    /** Lists the proposed changes as rows, each with a tick box (a row that still fails the check, that the request did not ask for, or whose words are not what was asked (round 243) starts unticked), what was asked against what came back, Try again; Apply sits in the footer under the rows. */
    drawActions() {
      const result = this.result, list = this.panel.querySelector('.ai-actions');
      this.panel.querySelector('.ai-changes').innerHTML = '';
      this.outlineRow(null);
      if (!result) { list.innerHTML = ''; this.rows = []; this.drawApply(false); this.drawRetryNamed(); return; }
      const rows = this.rows = this.rowsOf(result), id = 'aiRow' + this.askId + '-';
      const sums = rows.map(row => this.summaryOf(row)), off = rows.map((row, at) => !row.reason && row.asked && !!sums[at] && !sums[at].ok && (AI_UNTICK_GOT.includes(sums[at].got[0]) || (sums[at].got[0] === 'ai.gotLanguage' && sums[at].named)));   // (a language problem alone never unticks a row, unless the request named the language (round 250): the detector misreads short texts; nor do notes that are shorter or reworded: said, still ticked)
      const failed = rows.filter(row => row.reason).length, extra = rows.filter(row => !row.reason && !row.asked).length, offCount = off.filter(Boolean).length;
      const noteOf = (row, at) => row.reason ? ui('ai.rowFailed', { reason: row.reason }) + (row.asked ? '' : ' ' + ui('ai.notAskedNote')) : !row.asked ? ui('ai.notAskedUnticked') : row.existing ? ui('ai.notesHaveUnticked') : off[at] ? ui('ai.offUnticked') : '';
      const why = [result.rejected.length ? countText(result.rejected.length, 'ai.assistantRejectedOne', 'ai.assistantRejected') + ' ' + Array.from(new Set(result.rejected.map(item => ui(item.reason)))).join(' ') : '',
        failed ? countText(failed, 'ai.failedUntickedOne', 'ai.failedUnticked') : '', extra ? countText(extra, 'ai.extraUntickedOne', 'ai.extraUnticked') : '', offCount ? countText(offCount, 'ai.offUntickedOne', 'ai.offUntickedMany') : '',
        rows.some(row => row.existing) ? countText(rows.filter(row => row.existing).length, 'ai.notesHaveOne', 'ai.notesHaveMany') : ''].filter(Boolean);
      const whyHtml = why.length < 2 ? why.map(line => '<p class="editor-note">' + escapeHtml(line) + '</p>').join('') : '<details class="ai-why"><summary>' + escapeHtml(ui('ai.whyFold', { count: why.length })) + '</summary>' + why.map(line => '<p class="editor-note">' + escapeHtml(line) + '</p>').join('') + '</details>';   // (round 255: the notes about the rows are one line, opened on demand: the rows keep the room)
      list.innerHTML = '<div class="ai-proposal-head"><h3 class="ai-heading">' + escapeHtml(ui('ai.proposal')) + '</h3>' + (rows.length >= AI_SHEET_ROWS ? '<button type="button" class="ai-sheet-open" data-ai="sheet">' + uiIcon('list') + escapeHtml(ui('ai.sheetOpen', { count: rows.length })) + '</button>' : '') + '</div>' + whyHtml + (rows.length ? '<ul class="ai-action-list ai-rows">' + rows.map((row, at) => {
        const note = noteOf(row, at);
        return '<li class="ai-row' + (row.asked ? '' : ' is-extra') + (row.reason ? ' is-failed' : '') + (off[at] ? ' is-off' : '') + '" data-ai-row="' + at + '"><div class="ai-row-head"><input type="checkbox" id="' + id + at + '" data-ai-pick="' + row.picks.join(' ') + '"' + (note ? '' : ' checked') +
          ' aria-describedby="' + id + at + 'b' + (note ? ' ' + id + at + 'n' : '') + (sums[at] ? ' ' + id + at + 's' : '') + '"><label for="' + id + at + '" class="ai-row-name">' + escapeHtml(row.name) + '</label>' +
          (row.asked ? '' : '<span class="ai-row-tag is-extra">' + escapeHtml(ui('ai.notAsked')) + '</span>') + (row.reason ? '<span class="ai-row-tag is-failed">' + escapeHtml(ui('ai.checkFailed')) + '</span>' : '') + this.retryHtml(row, at) + '</div>' +
          '<div class="ai-row-body" id="' + id + at + 'b">' + row.body + '</div>' + this.summaryHtml(row, id + at + 's') +
          (note ? '<p class="ai-row-note" id="' + id + at + 'n">' + escapeHtml(note) + '</p>' : '') + '</li>';
      }).join('') + '</ul>' : '');
      this.foldLog(rows.length >= AI_SHEET_ROWS);
      this.drawApply(rows.length > 0);
      this.drawRetryNamed();
    },
    /** Round 255: with many rows, the notes of the run (checks, facts lost on slide 7, …) fold into one line above the rows; `on` false: they show as they are. */
    foldLog(on) {
      const log = this.panel.querySelector('.ai-log'), fold = this.panel.querySelector('.ai-log-fold');
      if (fold && (!on || log.children.length < 2)) { fold.replaceWith(log); return; }
      if (!on || fold || log.children.length < 2) return;
      const details = document.createElement('details'), summary = document.createElement('summary');
      details.className = 'ai-log-fold';
      summary.textContent = ui('ai.logFold', { count: log.children.length });
      log.replaceWith(details);
      details.append(summary, log);
    },
    /** True while a chip of the newest "Understood as" line (the one of the proposal listed) differs from the route the proposal was made for (its Ask again shows). */
    routeChanged() { const line = this.panel && this.panel.querySelector('.ai-understood'); return !!(line && line.querySelector('[data-route-again]:not([hidden])')); },
    /** Round 243: Apply in the footer under the rows, beside the status line, so it is in view however long the proposal is (`on` false: it goes). */
    drawApply(on) {
      const bar = this.panel && this.panel.querySelector('.ai-apply-bar');
      if (!bar) return;
      bar.parentElement.classList.toggle('has-apply', !!on);
      const was = this.panel.classList.contains('has-proposal');
      this.panel.classList.toggle('has-proposal', !!on);   // (round 244: a short window folds the ask field while a proposal is listed: editor-ai.css)
      if (!on || !was) this.panel.classList.remove('is-composing');
      if (!on) { bar.innerHTML = ''; bar.hidden = true; const named = this.panel.querySelector('.ai-retry-named'); if (named) { named.hidden = true; named.innerHTML = ''; } return; }
      if (!bar.querySelector('[data-ai="apply"]')) bar.innerHTML = '<button type="button" class="ai-compose-open" data-ai="compose">' + escapeHtml(ui('ai.askOther')) + '</button><button type="button" class="is-primary" data-ai="apply">' + escapeHtml(ui('ai.assistantApply')) + '</button>';
      this.drawApplyState();
      bar.hidden = false;
      const compose = this.panel.querySelector('.ai-compose');
      if ((was || this.pointAsked) && compose && compose.contains(document.activeElement) && !compose.getClientRects().length && !matchMedia('(max-height: 420px)').matches) this.panel.classList.add('is-composing');   // (round 257: a laptop window folds the field too, but a person typing in it keeps it; round 293: only a proposal drawn again or one of point and ask, whose buttons stay at hand; never a new one after Enter, which would crush the rows)
      else if (compose && compose.contains(document.activeElement) && !compose.getClientRects().length) { const heading = this.panel.querySelector('.ai-actions .ai-heading'); if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); } }   // (the folded ask field had the keyboard: it goes to the proposal)
    },
    /** Round 293: Apply's state, one rule: off while an "Understood as" chip differs (the proposal is for the route before: Ask again first); marked unavailable while no row is ticked (aria-disabled: a press still says why). */
    drawApplyState() {
      const go = this.panel && this.panel.querySelector('.ai-apply-bar [data-ai="apply"]');
      if (!go) return;
      const differs = this.routeChanged(), boxes = Array.from(this.panel.querySelectorAll('.ai-actions [data-ai-pick]')), none = boxes.length > 0 && !boxes.some(input => input.checked);
      go.disabled = differs;
      if (none && !differs) go.setAttribute('aria-disabled', 'true'); else go.removeAttribute('aria-disabled');
      if (differs || none) go.title = ui(differs ? 'ai.routeAskFirst' : 'ai.noneTicked'); else go.removeAttribute('title');
    },
    /** Round 244: New question, in a short window with a proposal listed: the folded ask field comes back (no longer fixed over the rows) and gets the keyboard. */
    openCompose() {
      const compose = this.panel && this.panel.querySelector('.ai-compose');
      if (!compose) return;
      this.panel.classList.add('is-composing');
      const textarea = compose.querySelector('textarea');
      textarea.focus({ preventScroll: true });
      compose.scrollIntoView({ block: 'nearest' });
    },
    /** The rows follow the pointer and the keyboard: the row under the pointer, else the one with the keyboard, has its text outlined on the slide. */
    bindRows(list) {
      const rowOf = node => { const row = node && node.closest && node.closest('[data-ai-row]'); return row && list.contains(row) ? row : null; };
      const now = () => rowOf(list.querySelector('[data-ai-row]:hover')) || rowOf(list.contains(document.activeElement) ? document.activeElement : null);
      list.addEventListener('pointerover', event => this.outlineRow(rowOf(event.target)));
      list.addEventListener('pointerleave', () => this.outlineRow(now()));
      list.addEventListener('focusin', event => this.outlineRow(rowOf(event.target)));
      list.addEventListener('focusout', () => requestAnimationFrame(() => this.outlineRow(now())));
    },
    /** Outlines on the slide the texts of the row `element` (null: the outline goes); only while the canvas shows the slide the proposal is about. */
    outlineRow(element) {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      let box = overlay.querySelector('.ai-target-box');
      const row = element && this.rows ? this.rows[Number(element.dataset.aiRow)] : null, ctx = this.result && this.result.ctx;
      const twins = row && ctx && ctx.scene && editor.selected === ctx.scene && editorCanvas.scene ? row.targets.filter(target => ctx.scene.contains(target)).map(target => { const twin = aiAtPath(editorCanvas.scene, aiPathIn(ctx.scene, target)); return twin && twin.tagName === target.tagName ? twin : null; }).filter(Boolean) : [];
      const rects = twins.map(twin => editorCanvas.boxInStage(twin)).filter(rect => rect.width > 0 && rect.height > 0);   // (the hidden version of a keys-and-touch pair has no box)
      if (!rects.length) { if (box) box.hidden = true; return; }
      if (!box) { box = document.createElement('div'); box.className = 'ai-target-box'; overlay.appendChild(box); }
      const left = Math.min(...rects.map(rect => rect.left)), top = Math.min(...rects.map(rect => rect.top));
      const right = Math.max(...rects.map(rect => rect.left + rect.width)), bottom = Math.max(...rects.map(rect => rect.top + rect.height));
      const pad = 4 / (editorCanvas.scale || 1);   // (a little room around the words, in the slide's own pixels)
      box.hidden = false;
      Object.assign(box.style, { left: (left - pad) + 'px', top: (top - pad) + 'px', width: (right - left + 2 * pad) + 'px', height: (bottom - top + 2 * pad) + 'px' });
    },
