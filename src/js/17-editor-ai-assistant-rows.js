//@ Section 17: aiAssistant continued (round 241): the proposal as rows: each row names its text (Title, Point 2, Card 3 text), shows old and new words as a diff, outlines its text on the slide on hover and focus, marks a change the request did not name, starts unticked when it still fails the check, and keeps a keys-and-touch pair as one row.
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-ask-2)
//@ uses: aiDiffParts, aiDiffHtml, aiTargetName, aiTargetFacts, aiNamedTargets, aiRowAsked, aiFailReason, aiPathIn, aiAtPath, editor, editorCanvas, editorLanguages, machineTranslation, escapeHtml, ui, countText (from 17-editor-ai-rows, 17-editor-ai-assistant, 17-editor-core, 18-editor-canvas, 17-editor-languages, 04-texts, 03-helpers)
//@ where: editor-only
    /** The rows of the proposal `result`: [{ picks (action numbers), name, body (HTML), asked, reason (why it still fails the check, '' when it passes), targets (model elements to outline) }]. */
    rowsOf(result) {
      const ctx = result.ctx, scene = ctx.scene, all = scene ? this.textsOf(scene) : [], named = aiNamedTargets(ctx.request || '');
      const lang = ctx.code || editorLanguages.originalCode(), english = 'en';
      const factsOf = element => (element && scene ? aiTargetFacts(element, scene, all) : null);
      const diff = (before, after, language) => aiDiffHtml(aiDiffParts(before, after), language);
      const elementOf = id => (id && id[0] === 'b' ? ctx.blocks[Number(id.slice(1)) - 1] : ctx.elements[Number(String(id).slice(1))]) || null;
      const clickWords = (step, effect) => (Number(step) ? ui('ai.clickOn', { step, effect: effect || '—' }) : ui('ai.clickNone'));
      const items = result.actions.map((action, at) => {
        const item = { picks: [at], action, facts: null, name: '', body: '', targets: [], asked: true };
        if (action.type === 'rewrite') {
          const element = elementOf(action.target);
          item.facts = factsOf(element); item.targets = [element];
          item.body = diff(ctx.texts[Number(action.target.slice(1))] || '', action.text, lang);
        } else if (action.type === 'addPoint') {
          const element = elementOf(action.after), after = factsOf(element);
          item.name = ui('ai.tNewPoint', { name: aiTargetName(after && Object.assign({}, after, { twin: null })) || ui('ai.thisText') });
          item.facts = after && after.kind === 'point' ? { kind: 'point', number: after.number + 1, last: true } : { kind: 'point', number: 0 };
          item.targets = [element]; item.body = diff('', action.text, lang);
        } else if (action.type === 'setNotes') {
          const aside = !ctx.code && scene ? scene.querySelector(':scope > aside.speaker-notes') : null, paragraphs = aside ? Array.from(aside.children, part => part.textContent.trim()).filter(Boolean) : [];
          item.facts = { kind: 'notes' }; item.body = diff(paragraphs.length ? paragraphs.join('\n') : ctx.notes || '', action.text, lang);   // (paragraph by paragraph: their words never run together)
        } else if (action.type === 'setClick') {
          const element = elementOf(action.target), holder = element && (action.target[0] === 'b' ? element : element.closest('[data-reveal-step]'));
          const before = holder && scene && scene.contains(holder) ? clickWords(holder.getAttribute('data-reveal-step'), holder.getAttribute('data-reveal-effect')) : clickWords(0);
          item.facts = action.target[0] === 'b' ? null : factsOf(element);
          item.name = action.target[0] === 'b' ? ui('ai.tBlock', { number: action.target.slice(1) }) : '';
          item.targets = [element]; item.body = diff(before, clickWords(action.step, action.effect), english);
        } else if (action.type === 'setTime') {
          const target = action.slide ? this.sceneNamed(action.slide) : scene, number = target ? editor.modelScenes().indexOf(target) + 1 : '?';
          item.name = action.slide ? ui('ai.tTimeOf', { number }) : ui('ai.tTime');
          item.body = diff(target && target.getAttribute('data-estimate') ? target.getAttribute('data-estimate') + ' s' : '', action.seconds + ' s', english);
        } else if (action.type === 'addSlide' || action.type === 'suggestChart') {
          const lines = action.type === 'addSlide' ? action.texts : action.data.map(row => row.label + ': ' + row.value);
          item.name = action.type === 'addSlide' ? ui('ai.tNewSlide', { layout: action.layout }) : ui('ai.tNewChart');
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
        return { picks: [].concat(...row.parts.map(part => part.picks)), name, body, asked: row.parts.every(part => part.asked), reason: failed ? aiFailReason(failed) || ui('ai.rowFailedPlain') : '', targets: [].concat(...row.parts.map(part => part.targets)).filter(Boolean) };
      });
    },
    /** A translation of a slide: its texts old and new, folded (the row's body says what it does). */
    translateDetail(action, result) {
      if (action.type !== 'translateSlide') return '';
      const from = result.source || editorLanguages.originalCode().split('-')[0], said = key => '<span class="sr-only" lang="en">' + escapeHtml(ui(key)) + ' </span>';
      return '<details><summary>' + escapeHtml(ui('ai.showTexts')) + '</summary><ul class="ai-diff">' + action.items.map(item => '<li><del lang="' + escapeHtml(from) + '">' + said('ai.removed') + escapeHtml(machineTranslation.plainOf(item.words)) + '</del> <ins lang="' + escapeHtml(action.language) + '">' + said('ai.added') + escapeHtml(machineTranslation.plainOf(item.value)) + '</ins></li>').join('') + '</ul></details>';
    },
    /** Lists the proposed changes as rows, each with a tick box (a row that still fails the check starts unticked), and the button that applies the ticked ones. */
    drawActions() {
      const result = this.result, list = this.panel.querySelector('.ai-actions');
      this.panel.querySelector('.ai-changes').innerHTML = '';
      this.outlineRow(null);
      if (!result) { list.innerHTML = ''; this.rows = []; return; }
      const rows = this.rows = this.rowsOf(result), id = 'aiRow' + this.askId + '-';
      const failed = rows.filter(row => row.reason).length;
      list.innerHTML = '<h3 class="ai-heading">' + escapeHtml(ui('ai.proposal')) + '</h3>' + (rows.length ? '<ul class="ai-action-list ai-rows">' + rows.map((row, at) =>
        '<li class="ai-row' + (row.asked ? '' : ' is-extra') + (row.reason ? ' is-failed' : '') + '" data-ai-row="' + at + '"><div class="ai-row-head"><input type="checkbox" id="' + id + at + '" data-ai-pick="' + row.picks.join(' ') + '"' + (row.reason ? '' : ' checked') +
        ' aria-describedby="' + id + at + 'b' + (row.reason || !row.asked ? ' ' + id + at + 'n' : '') + '"><label for="' + id + at + '" class="ai-row-name">' + escapeHtml(row.name) + '</label>' +
        (row.asked ? '' : '<span class="ai-row-tag is-extra">' + escapeHtml(ui('ai.notAsked')) + '</span>') + (row.reason ? '<span class="ai-row-tag is-failed">' + escapeHtml(ui('ai.checkFailed')) + '</span>' : '') + '</div>' +
        '<div class="ai-row-body" id="' + id + at + 'b">' + row.body + '</div>' +
        (row.reason || !row.asked ? '<p class="ai-row-note" id="' + id + at + 'n">' + escapeHtml([row.reason ? ui('ai.rowFailed', { reason: row.reason }) : '', row.asked ? '' : ui('ai.notAskedNote')].filter(Boolean).join(' ')) + '</p>' : '') + '</li>').join('') + '</ul>' : '') +
        (result.rejected.length ? '<p class="editor-note">' + escapeHtml(countText(result.rejected.length, 'ai.assistantRejectedOne', 'ai.assistantRejected')) + ' ' + escapeHtml(Array.from(new Set(result.rejected.map(item => ui(item.reason)))).join(' ')) + '</p>' : '') +
        (failed ? '<p class="editor-note">' + escapeHtml(countText(failed, 'ai.failedUntickedOne', 'ai.failedUnticked')) + '</p>' : '') +
        (rows.length ? '<div class="editor-buttons"><button type="button" class="is-primary" data-ai="apply">' + escapeHtml(ui('ai.assistantApply')) + '</button></div>' : '');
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
      const twins = row && ctx && ctx.scene && editor.selected === ctx.scene && editorCanvas.scene ? row.targets.map(target => { const twin = aiAtPath(editorCanvas.scene, aiPathIn(ctx.scene, target)); return twin && twin.tagName === target.tagName ? twin : null; }).filter(Boolean) : [];
      const rects = twins.map(twin => editorCanvas.boxInStage(twin)).filter(rect => rect.width > 0 && rect.height > 0);   // (the hidden version of a keys-and-touch pair has no box)
      if (!rects.length) { if (box) box.hidden = true; return; }
      if (!box) { box = document.createElement('div'); box.className = 'ai-target-box'; overlay.appendChild(box); }
      const left = Math.min(...rects.map(rect => rect.left)), top = Math.min(...rects.map(rect => rect.top));
      const right = Math.max(...rects.map(rect => rect.left + rect.width)), bottom = Math.max(...rects.map(rect => rect.top + rect.height));
      const pad = 4 / (editorCanvas.scale || 1);   // (a little room around the words, in the slide's own pixels)
      box.hidden = false;
      Object.assign(box.style, { left: (left - pad) + 'px', top: (top - pad) + 'px', width: (right - left + 2 * pad) + 'px', height: (bottom - top + 2 * pad) + 'px' });
    },
