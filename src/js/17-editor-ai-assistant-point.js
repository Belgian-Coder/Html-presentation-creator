//@ Section 17: aiAssistant continued (round 242): point and ask (with a text selected: Shorter, Punchier, Translate and Notes for exactly that text), the summary of each proposal row (what was asked against what came back), Try again on one row, and the status line after a proposal (a text the request named that no row changes, a message that only repeats the request).
//@ inside: const aiAssistant = { ... } (from 17-editor-ai-assistant-rows)
//@ uses: aiPairMate, aiPlainWords, aiRowAsked, aiRowSummary, aiEchoes, aiHasIds, aiMessageNamesOther, aiMissedTargets, aiNamedName, aiNamedTargets, aiTextLanguage, aiBaseLanguage, aiRewriteTuple, aiFailedText, AI_LANGUAGE_ENGLISH, AI_RETRY_KINDS, editor, editorLanguages, machineTranslation, uiIcon, escapeHtml, ui, countText (from 17-editor-ai-rows, 17-editor-ai-requests, 17-editor-ai, 17-editor-core, 17-editor-languages, 04-texts, 03b-icons, 03-helpers, 16-model-helpers, 17-editor-core-editor, 17-editor-translate-run)
//@ where: editor-only
    /* ---- Point and ask ---- */
    /** The language the Translate button puts a selected text into: the translation the canvas shows, else the first other language of the talk, else Dutch, French or English (not the slides' own). */
    pointLanguage() {
      const original = aiBaseLanguage(editorLanguages.originalCode()), shown = editorLanguages.code() ? aiBaseLanguage(editorLanguages.code()) : '';
      if (shown && shown !== original && AI_LANGUAGE_ENGLISH[shown]) return shown;   // (round 242: the language on screen is the one being translated into)
      const listed = editorLanguages.list().map(entry => aiBaseLanguage(entry.code)).find(code => code !== original && AI_LANGUAGE_ENGLISH[code]);
      return listed || ['nl', 'fr', 'en'].find(code => code !== original) || 'en';
    },
    /** The point-and-ask buttons: { kind: [label, request, icon] }; the request is what the ask field shows. */
    pointAsks() {
      const code = this.pointLanguage(), language = AI_LANGUAGE_ENGLISH[code], from = AI_LANGUAGE_ENGLISH[aiBaseLanguage(editorLanguages.originalCode())] || editorLanguages.originalCode();
      const again = this.pointTranslated(code);   // (round 243: the canvas shows this translation of the selected text: the button says it starts again from the original)
      return { shorter: [ui('ai.pointShorter'), ui('ai.pointShorterAsk'), 'cut'], punchier: [ui('ai.pointPunchier'), ui('ai.pointPunchierAsk'), 'lightbulb'],
        translate: [again ? ui('ai.pointTranslateAgain', { from }) : ui('ai.pointTranslate', { language }), ui('ai.pointTranslateAsk', { language }), 'globe'], notes: [ui('ai.pointNotes'), ui('ai.pointNotesAsk'), 'comment'] };
    },
    /** True when the canvas shows the translation in `code` and the selected text has one: Translate would write it again from the original. */
    pointTranslated(code) {
      const pick = this.pick && this.pick.scene === editor.selected ? this.pick : null, mark = 'data-tr-' + code, shown = editorLanguages.code();
      return !!pick && !!code && !!shown && aiBaseLanguage(shown) === code && pick.elements.some(element => element.hasAttribute(mark) || !!element.querySelector('[' + mark + ']'));
    },
    /** The point-and-ask bar's markup (made once with the panel; drawPoint shows it while a text is selected). */
    pointHtml() {
      const asks = this.pointAsks();
      return '<div class="ai-point" role="group" aria-labelledby="aiPointLabel" hidden><p class="ai-point-label" id="aiPointLabel"><span class="ai-point-lead">' + escapeHtml(ui('ai.pointLead')) + '</span> <span class="ai-point-what"></span></p><div class="ai-point-buttons">' +
        Object.keys(asks).map(kind => '<button type="button" class="ai-point-button" data-ai-point="' + kind + '" title="' + escapeHtml(asks[kind][1]) + '">' + uiIcon(asks[kind][2]) + '<span>' + escapeHtml(asks[kind][0]) + '</span></button>').join('') + '</div></div>';
    },
    /** Shows the point-and-ask bar while a text is selected on the slide: the text it works on, the four buttons (waiting while a question runs). */
    drawPoint() {
      const bar = this.panel && this.panel.querySelector('.ai-point');
      if (!bar) return;
      const pick = this.pick && this.pick.scene === editor.selected ? this.pick : null;
      if (bar.hidden !== !pick) bar.hidden = !pick;
      if (!pick) return;
      const what = bar.querySelector('.ai-point-what');
      if (what.textContent !== pick.label) what.textContent = pick.label;
      const busy = !!this.controller || !!this.stopping, translate = bar.querySelector('[data-ai-point="translate"] span'), asks = this.pointAsks();
      if (translate.textContent !== asks.translate[0]) { translate.textContent = asks.translate[0]; translate.parentElement.title = asks.translate[1]; }   // (a language added to the talk: the button follows)
      bar.querySelectorAll('[data-ai-point]').forEach(button => { if (button.disabled !== busy) button.disabled = busy; });
    },
    /** Asks for one point-and-ask button: the request goes in the ask field and is asked about exactly the selected text, whatever the scope chip says. */
    askPoint(kind) {
      const asks = this.pointAsks(), chosen = this.pick && this.pick.scene === editor.selected ? this.pick : null;
      if (!asks[kind] || !chosen || this.controller || this.stopping) return;
      const mates = chosen.elements.map(element => aiPairMate(element, chosen.scene)).filter(mate => mate && !chosen.elements.includes(mate));
      const pick = mates.length ? Object.assign({}, chosen, { elements: chosen.elements.concat(mates) }) : chosen;   // (round 244: the keys text of a keys-and-touch pair brings its touch twin, as "every text" does: phone viewers see the same change)
      const textarea = this.panel.querySelector('textarea');
      textarea.value = this.request = asks[kind][1];
      this.ask(textarea.value, { point: kind, pick });
    },
    /** Speaker notes asked for one selected text are added after the notes the slide has (the model wrote only the new ones). */
    keepOldNotes(actions, ctx) {
      const aside = !ctx.code && ctx.scene ? speakerNotesOf(ctx.scene) : null;
      const old = (aside ? noteLinesText(noteLinesOfNotes(aside)) : String(ctx.notes || '')).trim();   // (one line a part, with its click number)
      if (!old) return;
      const same = text => aiPlainWords(text).toLowerCase();   // (round 244: the old notes given back with ' for ’ are still the old notes)
      const had = new Set(old.split('\n').map(same));
      actions.forEach(action => { if (action && action.type === 'setNotes' && !same(action.text).includes(same(old))) action.text = [old].concat(action.text.split(/\n+/).map(line => line.trim()).filter(line => line && !had.has(same(line)))).join('\n'); });   // (only all the old notes count as given back; repeated lines are not added twice)
    },

    /* ---- What was asked against what came back ---- */
    /** A row summed up: { asked: [key, values], got: [key, values], ok, named (the request names a language) }, or null for a row that is not new words (a click step, a time, a new slide). */
    summaryOf(row) {
      const result = this.result;
      if (!result || !row) return null;
      if (row.type === 'translateSlide') {
        const action = row.action, name = AI_LANGUAGE_ENGLISH[aiBaseLanguage(action.language)] || action.name, found = aiTextLanguage(action.items.map(item => machineTranslation.plainOf(item.value)).join(' '), 4);
        const off = !!found && found !== aiBaseLanguage(action.language), plainOf = value => machineTranslation.plainOf(value).toLowerCase();
        if (action.items.every(item => plainOf(item.value) === plainOf(item.words))) return { asked: ['ai.askTranslate', { language: name }], got: ['ai.gotSame', {}], ok: false };   // (round 243: a small model may give the words back untranslated)
        return { asked: ['ai.askTranslate', { language: name }], got: off ? ['ai.gotLanguage', { found: AI_LANGUAGE_ENGLISH[found] || found, want: name }] : [action.items.length === 1 ? 'ai.gotTranslatedOne' : 'ai.gotTranslated', { count: action.items.length, language: name }], ok: !off };
      }
      if (!AI_RETRY_KINDS.includes(row.type)) return null;
      const named = aiLanguageIn(result.ctx.request || ''), want = aiBaseLanguage(named || result.ctx.code || editorLanguages.originalCode()), found = aiTextLanguage(row.after, named ? 2 : 4);   // (round 250: "… in het Frans": the new words must be French)
      const asked = row.type === 'addPoint' ? 'point' : row.type === 'setNotes' ? (['shorter', 'longer'].includes(result.asked) ? result.asked : 'notes') : result.asked === 'notes' || !result.asked ? 'rewrite' : result.asked;
      const ctx = result.ctx, others = row.type === 'rewrite' ? [this.chapterOf(ctx)].concat((ctx.texts || []).filter(text => text !== row.before)) : [];   // (round 243: the chapter title or another text of the slide written back)
      const sum = aiRowSummary(asked, row.before, row.after, { found: found ? AI_LANGUAGE_ENGLISH[found] || found : '', want: AI_LANGUAGE_ENGLISH[want] || '', others, request: ctx.request || '' });
      return { asked: [sum.asked, {}], got: sum.got, ok: sum.ok, named: !!named };
    },
    /** A row's summary as a line under its words ('' when it has none): "Asked: shorter · Result: 12 → 7 words", marked when it is not what was asked. */
    summaryHtml(row, id) {
      const sum = this.summaryOf(row);
      if (!sum) return '';
      return '<p class="ai-row-sum ' + (sum.ok ? 'is-ok' : 'is-off') + '" id="' + id + '">' + uiIcon(sum.ok ? 'check' : 'alert') +
        '<span class="ai-sum-asked"><span class="ai-sum-label">' + escapeHtml(ui('ai.sumAsked')) + '</span> ' + escapeHtml(ui(sum.asked[0], sum.asked[1])) + '</span> ' +
        '<span class="ai-sum-got"><span class="ai-sum-label">' + escapeHtml(ui('ai.sumGot')) + '</span> ' + escapeHtml(ui(sum.got[0], sum.got[1])) + '</span></p>';
    },
    /** The Try again button of a row the model wrote ('' for the others). */
    retryHtml(row, at) {
      if (!row.retry) return '';
      return '<button type="button" class="ai-row-retry" data-ai-retry="' + at + '" aria-label="' + escapeHtml(ui('ai.retryRow', { name: row.name })) + '" title="' + escapeHtml(ui('ai.retryRow', { name: row.name })) + '">' + uiIcon('rotateCcw') + '<span>' + escapeHtml(ui('ai.retry')) + '</span></button>';
    },
    /** The chapter title of the proposal's slide (in the language the canvas shows), '' when there is none. */
    chapterOf(ctx) {
      const scene = ctx && ctx.scene;
      if (!scene) return '';
      return (ctx.code && scene.getAttribute('data-tr-' + ctx.code)) || scene.getAttribute('data-title') || '';
    },
    /** The status line once a proposal is listed: the model's message, unless it only repeats the request, names something no row changes (round 243), or a text the request named got no change (then that is said). */
    doneLine(message, request) {
      const rows = this.rows || [], missed = aiMissedTargets(aiNamedTargets(request), rows);
      const kinds = rows.map(row => row.facts && row.facts.kind).filter(Boolean), offTopic = aiMessageNamesOther(message, this.chapterOf(this.result && this.result.ctx), kinds);
      const pointed = !!(this.result && this.result.ctx && this.result.ctx.point) || !!(this.base && this.base.provider === 'local');   // (round 250: the small local model's own sentence is often broken ("Kortere titel en toevoeg …"): the done line)   // (round 245: point and ask: the model's message only says the English request again, in other words: the done line)
      if (!missed.length) return message && !pointed && !aiEchoes(message, request) && !offTopic && !aiHasIds(message) ? message : ui('ai.assistantDone');   // (round 246: never a text's id such as t0)
      const others = rows.filter(row => !row.asked).length;
      return ui('ai.noChangeTo', { name: missed.map(aiNamedName).join(', ') }) + ' ' + (others === rows.length ? countText(others, 'ai.otherChangeOne', 'ai.otherChanges') : ui('ai.assistantDone'));
    },

    /** Round 244: "Try the title again" beside the status line, when a text the request named got no change or came back with the same words ('' otherwise). */
    drawRetryNamed() {
      const holder = this.panel && this.panel.querySelector('.ai-retry-named');
      if (!holder) return;
      const result = this.result, rows = this.rows || [], named = result && !result.ctx.picked ? aiNamedTargets(result.ctx.request || '') : [];
      const absent = named.length ? this.absentNamed(result.ctx) : [], here = item => !absent.some(gone => gone.kind === item.kind && gone.number === item.number);   // (round 245: never "Try point 2 again" on a slide without point 2)
      let item = named.length ? aiMissedTargets(named, rows).filter(here)[0] || null : null, at = -1;
      if (!item && named.length) {
        at = rows.findIndex(row => row.retry && row.asked && row.facts && aiRowAsked(named, row.facts) && (sum => !!sum && sum.got[0] === 'ai.gotSame')(this.summaryOf(row)));
        if (at >= 0) item = named.find(each => aiRowAsked([each], rows[at].facts));
      }
      holder.hidden = !item;
      if (!item) { holder.innerHTML = ''; return; }
      const name = aiNamedName(item), bare = /\d/.test(name) || /^a /i.test(name);   // ("Try point 2 again", "Try a point again", "Try the title again")
      holder.innerHTML = '<button type="button" class="ai-row-retry" data-ai="retry-named" data-ai-row-at="' + at + '">' + uiIcon('rotateCcw') + '<span>' + escapeHtml(ui(bare ? 'ai.retryNamed' : 'ai.retryNamedThe', { name: name[0].toLowerCase() + name.slice(1) })) + '</span></button>';
    },
    /** Round 244: Try again for the named text: the row that came back with the same words, else (no row) the request asked once more. */
    retryNamed(at) {
      const result = this.result;
      if (!result || this.controller || this.stopping) return;
      if (at >= 0 && this.rows && this.rows[at]) { this.retryRow(at); return; }
      const textarea = this.panel.querySelector('textarea');
      textarea.value = this.request = result.ctx.request;
      if (this.panel.contains(document.activeElement) || document.activeElement === document.body) textarea.focus({ preventScroll: true });   // (round 245: the button goes with the old proposal: the keyboard waits in the ask field, never on the page)
      this.ask(result.ctx.request);
    },

    /* ---- Try again on one row ---- */
    /** The model asked again for the change of one row only (its text, its point or its notes); the other rows and their ticks stay as they are. */
    async retryRow(at) {
      const result = this.result, row = this.rows && this.rows[at], panel = this.panel;
      if (!result || !row || !row.retry || this.controller || this.stopping) return;
      const ctx = result.ctx, olds = row.picks.map(pick => result.actions[pick]), progress = panel.querySelector('.ai-progress');
      const same = (element, index) => this.wordsOf(element, ctx.code).replace(/\s+/g, ' ').trim() === String(ctx.texts[index] || '').replace(/\s+/g, ' ').trim();
      if (!ctx.scene || !editor.modelScenes().includes(ctx.scene) || !ctx.elements.every(same)) { progress.textContent = ui('ai.retryStale'); return; }   // (the slide changed since: the old context would undo that)
      const ticks = new Map(Array.from(panel.querySelectorAll('.ai-actions [data-ai-pick]'), input => [input.dataset.aiPick, input.checked]));
      const controller = this.controller = new AbortController(), signal = controller.signal, mine = ++this.askId;
      const say = text => { if (this.askId === mine) progress.textContent = text; };
      const run = { request: ctx.request, scope: ctx.scope, controller, signal, mine, say, note: () => {}, session: null, began: Date.now() };
      const holder = panel.querySelector('[data-ai-row="' + at + '"]');
      if (holder) { holder.classList.add('is-busy'); holder.setAttribute('aria-busy', 'true'); }
      panel.querySelectorAll('.ai-actions button, .ai-actions input, .ai-apply-bar button').forEach(control => { control.disabled = true; });
      panel.querySelector('[data-ai="ask"]').disabled = true; panel.querySelector('[data-ai="stop"]').hidden = false;
      this.drawPoint();
      clearInterval(this.ticker);
      this.ticker = setInterval(() => this.tick(run), 1000);
      let changed = false;
      try {
        say(ui('ai.retrying', { name: row.name }));
        const language = await this.languageOf(), base = await this.readySession(language, run);
        if (!base) return;
        const targets = olds.map(action => action.target).filter(Boolean);
        const schema = row.type === 'rewrite' && base.provider === 'local' ? aiRewriteTuple(this.schemaFor(base, ['rewrite'], ctx), targets) : this.schemaFor(base, [row.type], ctx);
        if (!schema.properties.actions.prefixItems) schema.properties.actions.maxItems = Math.max(1, targets.length);
        const answer = await this.modelAsker(run.session, schema, ctx, base.provider, signal).ask(this.retryPrompt(row, olds, ctx, language));
        const fresh = olds.map(old => answer.ok.find(action => action.type === old.type && (old.type !== 'rewrite' || action.target === old.target)) || null);
        if (ctx.point === 'notes') this.keepOldNotes(fresh, ctx);
        if (!fresh.some((action, index) => action && JSON.stringify(action) !== JSON.stringify(olds[index]))) { say(ui('ai.retryNothing', { name: row.name })); return; }
        const actions = result.actions.slice();
        fresh.forEach((action, index) => { if (action) actions[row.picks[index]] = action; });
        const problems = await this.selfCheck(actions, ctx, language, signal);
        if (signal.aborted || this.result !== result) { say(ui('ai.stopped')); return; }   // (Stop during the check: the row keeps its old words)
        fresh.forEach((action, index) => { if (action) result.actions[row.picks[index]] = action; });
        const failing = result.failing = result.failing || new Map();
        olds.forEach(old => failing.delete(old));
        problems.forEach(problem => { if (problem.subject && !problem.language && fresh.includes(problem.subject) && !failing.has(problem.subject)) failing.set(problem.subject, problem.text); });
        changed = true;
        say(ui('ai.retryDone', { name: row.name }));
      } catch (error) {
        say(signal.aborted ? ui('ai.stopped') : aiFailedText(error));
      } finally {
        this.endAsk(run);
        if (this.result === result) {
          const keyOf = this.rows[at] && this.rows[at].picks.join(' ');
          this.drawActions();
          panel.querySelectorAll('.ai-actions [data-ai-pick]').forEach(input => { if (ticks.has(input.dataset.aiPick) && !(changed && input.dataset.aiPick === keyOf)) input.checked = ticks.get(input.dataset.aiPick); });
          this.drawApplyState();   // (the other rows keep the ticks the person set; the new words start ticked when they pass)
          const again = panel.querySelector('[data-ai-retry="' + at + '"]');
          if (again && (panel.contains(document.activeElement) || document.activeElement === document.body)) again.focus({ preventScroll: true });   // (the keyboard stays on the row it tried again)
        }
        this.drawPoint();
      }
    },
    /** What the model is told for Try again: the slide, the request, its last try and how it fell short, and which text to write again. */
    retryPrompt(row, olds, ctx, language) {
      const slideName = AI_LANGUAGE_ENGLISH[language.code] || language.name, sum = this.summaryOf(row);
      const last = olds.map(action => (action.target ? action.target + ': ' : '') + '"' + String(action.text || '').slice(0, 600) + '"').join('; ');
      const what = row.type === 'setNotes' ? 'the speaker notes' : row.type === 'addPoint' ? 'the new point' : olds.map(action => action.target).join(', ');
      return ctx.text + '\n\nRequest: ' + ctx.request + '\nYour last try for ' + what + ' was ' + last + (sum && !sum.ok ? ' (' + ui(sum.got[0], sum.got[1]) + ')' : '') + '.\nTry again for ' + what + ' only: other words, as the request asks, in ' + slideName + '.';
    },
