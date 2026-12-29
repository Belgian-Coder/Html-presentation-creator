//@ Section 10: rehearsals methods that draw the report view (second half of 10-rehearsals).
//@ inside: const rehearsals = { ... } (from 10-rehearsals; the object ends here)
//@ uses: presentGuarded, storage, CONFIG, presenter, editorIsOpen, state, rehearsalAudio, timePlan, addNode, rehearsalCoach, showToast, talkRoutes, goToSlide, firstSlideOfTalk
//@ where: shared
    /** No runs yet: a small picture, a title, one line and (with a presenter view) the Start rehearsal button. */
    renderEmpty(box) {
      const empty = addNode(box, 'div', 'rehearsal-empty');
      empty.innerHTML = uiIcon('timer') + '<b>' + escapeHtml(ui('rehearse.noneTitle')) + '</b><p>' + escapeHtml(ui('rehearse.none')) + '</p>';
      if (!hasPresenterView()) return;
      const start = addNode(empty, 'button', 'is-primary', ui('rehearse.startNow'));
      start.addEventListener('click', () => this.startFromFirstSlide());
    },
    /** Rehearse from the first slide: the editor and Settings close, the presenter view opens, and the rehearsal starts (it says so in a message); round 301: through presentGuarded. */
    startFromFirstSlide() {
      presentGuarded(() => {
        if (editorIsOpen()) editor.close();
        settingsPanel.close(true);
        if (!presenter.panel) openPresenterView();
        goToSlide(firstSlideOfTalk());
        if (!rehearsals.rehearsing) rehearsals.toggle();
      }, 'rehearse');
    },
    /** The Rehearsals view in `box` (Settings, or the editor's window when inEditor): the runs to pick, the picked run as a timeline
        against the plan (and against a second run), then per slide the plan and each run as a bar, the last run's time per click and the
        clicks pressed before the slide had finished. */
    renderView(box, inEditor) {
      if (!box) return;
      const runs = this.shownRuns(), version = talkRoutes.activeName();   // (round 252: a talk version presented shows its own runs and slides)
      const slides = this.slideList(inEditor || editorIsOpen());   // (Settings while the editor is open: the slides and speakers of its talk)
      const noteClass = inEditor ? 'editor-note' : 'settings-note';
      box.innerHTML = '';
      rehearsalAudio.decorate(box, inEditor);   // (the voice recordings: the player, press-to-hear and the list; they come after the box is drawn)
      if (runs.length || version) addNode(box, 'p', noteClass, version ? ui('rehearse.noteVersion', { version }) : ui('rehearse.note'));
      if (version) this.drawVersionBar(box, talkRoutes.active, runs[runs.length - 1]);
      this.renderSpeakers(box, slides, runs);   // (the time per speaker)
      if (!runs.length) { this.renderEmpty(box); this.renderOptions(box); return; }
      this.drawPicked(addNode(box, 'div', 'rehearsal-picked'), runs, slides, box);
      const averages = this.averages(runs), measured = this.measured(runs);
      const listed = new Set(slides.map(slide => slide.name));
      const longest = Math.max(1, ...slides.map(slide => slide.planSeconds * 1000), ...runs.flatMap(run => Object.keys(run.slides).filter(name => listed.has(name)).map(name => Number(run.slides[name].ms) || 0)));
      const rehearsed = new Set(runs.flatMap(run => Object.keys(run.slides))), later = slides.filter(slide => !rehearsed.has(slide.name));
      addNode(box, 'p', 'rehearsal-legend', ui('rehearse.barsLegend'));
      const grid = addNode(box, 'div', 'rehearsal-slides');
      slides.filter(slide => rehearsed.has(slide.name)).forEach(slide => this.renderSlideRow(grid, slide, runs, { averages, measured, longest }));
      if (later.length) {   // (the slides no run reached yet: folded, so the report shows what was rehearsed)
        const fold = addNode(box, 'details', 'rehearsal-later');
        addNode(fold, 'summary', '', ui(later.length === 1 ? 'rehearse.notReachedOne' : 'rehearse.notReached', { count: later.length }));
        const rest = addNode(fold, 'div', 'rehearsal-slides');
        later.forEach(slide => this.renderSlideRow(rest, slide, runs, { averages, measured, longest }));
      }
      this.markPicked(box);
      const actions = addNode(box, 'div', 'rehearsal-actions');
      if (hasPresenterView()) {
        const start = addNode(actions, 'button', 'is-primary', ui('rehearse.startNow'));
        start.type = 'button';
        start.addEventListener('click', () => this.startFromFirstSlide());
      }
      if (inEditor) {   // (Settings has it in the Time card: Plan from)
        const usePlan = addNode(actions, 'button', '', ui('rehearse.usePlan'));
        usePlan.type = 'button';
        usePlan.dataset.rehearsal = 'plan';
        usePlan.addEventListener('click', () => this.usePlan(box));
      }
      const clear = addNode(actions, 'button', '', ui('rehearse.clear'));
      clear.type = 'button';
      clear.dataset.rehearsal = 'clear';
      clear.addEventListener('click', () => {
        const inFile = new Set(rehearsalAudio.kept(inEditor).map(item => item.id));
        const others = rehearsals.stored().filter(run => (run.route || '') !== talkRoutes.activeId());   // (other talk versions keep their runs, also one with no slide to play now)
        const voice = rehearsals.stored().filter(run => !others.some(other => other.at === run.at)).some(run => run.audio && !inFile.has(run.audio));   // (their recordings go with them: the question says so)
        if (!askToConfirm(ui(voice ? 'rehearse.confirmClearVoice' : 'rehearse.confirmClear'))) return;
        const voices = rehearsals.stored().map(run => run.audio).filter(id => id && !inFile.has(id) && !others.some(run => run.audio === id));
        storage.write(CONFIG.storageKeys.rehearsals, others.length ? others : null);
        this.renderView(box, inEditor);
        Promise.all(voices.filter(id => !rehearsalAudio.isMaking(id)).map(id => { rehearsalAudio.release(id); return rehearsalAudio.forget(id); })).finally(() => this.renderView(box, inEditor));   // (at once, also one put together after a crash: prune would let that one wait a day)
      });
      addNode(box, 'div', 'rehearsal-numbers').hidden = true;
      this.renderOptions(box);
    },
    /** The two switches under the Rehearsals view: a record of each run, and the voice. */
    renderOptions(box) {
      const always = addNode(box, 'label', 'rehearsal-always');
      const checkbox = addNode(always, 'input');
      checkbox.type = 'checkbox';
      checkbox.checked = this.recordAlways() === 'yes';
      checkbox.addEventListener('change', () => this.setRecordAlways(checkbox.checked));
      addNode(always, 'span', '', ui('rehearse.always'));
      const voiceLabel = addNode(box, 'label', 'rehearsal-always');   // Record my voice while I rehearse
      const voiceBox = addNode(voiceLabel, 'input');
      voiceBox.type = 'checkbox';
      voiceBox.checked = rehearsalAudio.wanted();
      voiceBox.addEventListener('change', () => rehearsalAudio.setWanted(voiceBox.checked));
      addNode(voiceLabel, 'span', '', ui('rehearse.voice'));
      addNode(box, 'p', 'rehearsal-voice-note', ui('rehearse.voiceNote'));
      rehearsalCoach.renderOptions(box);   // (the Presenter Coach)
    },
    /** One slide's card in the Rehearsals view: its plan, what the runs measured, a bar per run, the last run's click times and
        the click most often left before it finished. `numbers`: { averages, measured, longest } of all the runs. */
    renderSlideRow(grid, slide, runs, numbers) {
      const { averages, measured, longest } = numbers;
      const card = addNode(grid, 'div', 'rehearsal-slide');
      card.dataset.name = slide.name;
      const head = addNode(card, 'div', 'rehearsal-head');
      addNode(head, 'b', '', String(slide.number));
      const heading = slide.heading || slide.title;   // (the slide's own heading: slides of one chapter differ; the chapter goes in the small line)
      addNode(head, 'span', '', heading).title = heading;
      if (slide.speaker) addNode(head, 'i', 'rehearsal-speaker', slide.speaker);
      const plan = formatMinutesSeconds(slide.planSeconds);
      addNode(head, 'small', '', ui('rehearse.summaryNoRuns', { plan }));
      if (heading !== slide.title) addNode(card, 'p', 'rehearsal-chapter', slide.title);
      if (hasOwn(measured, slide.name)) {   // what was measured (and over how many runs), then the plan it proposes
        const seen = measured[slide.name];
        addNode(card, 'p', 'rehearsal-measured', ui(seen.count === 1 ? 'rehearse.measuredOne' : 'rehearse.measuredMany', { average: this.shortTime(seen.meanMs), runs: seen.count }) + ' · ' +
          (hasOwn(averages, slide.name) ? ui('rehearse.proposed', { proposed: formatMinutesSeconds(averages[slide.name]) }) : ui('rehearse.noProposal', { seconds: this.passMs / 1000 })));
      }
      const bar = (ms, classes, label, runAt) => {
        const row = addNode(card, 'div', ['rehearsal-bar'].concat(classes).filter(Boolean).join(' '));
        row.title = labelValue(label, formatMinutesSeconds(ms / 1000)) + (runAt !== undefined && slide.planSeconds ? ' (' + ui('rehearse.diffToPlan', { diff: this.deltaText(ms - slide.planSeconds * 1000) }) + ')' : '');
        if (runAt !== undefined) row.dataset.run = String(runAt);   // (which run: a bar presses to hear it)
        const track = addNode(row, 'span', 'rehearsal-track');
        addNode(track, 'i').style.setProperty('--bar', clamp(ms / longest * 100, 0, 100).toFixed(1) + '%');
        const time = addNode(row, 'em', '', formatMinutesSeconds(ms / 1000));
        if (runAt !== undefined && slide.planSeconds) {
          track.style.setProperty('--plan', clamp(slide.planSeconds * 1000 / longest * 100, 0, 100).toFixed(1) + '%');   // (a tick where the plan ends)
          addNode(time, 'small', '', this.deltaText(ms - slide.planSeconds * 1000));
        }
      };
      bar(slide.planSeconds * 1000, ['is-plan'], ui('rehearse.planLabel'));
      const timed = runs.map(run => (hasOwn(run.slides, slide.name) ? { run, slide: run.slides[slide.name] } : null)).filter(Boolean);
      timed.forEach(({ run, slide: entry }) => {
        const ms = Number(entry.ms) || 0, status = slide.planSeconds ? this.statusOf(ms - slide.planSeconds * 1000, CONFIG.pace.slideMarginMs) : '';
        bar(ms, status && 'is-' + status, this.whenText(run.at), run.at);
      });
      const last = timed.length ? timed[timed.length - 1].slide : null;
      if (last && Array.isArray(last.steps) && last.steps.length > 1) {
        const times = last.steps.map((ms, click) => (click ? click + ': ' : ui('rehearse.clickStart') + ' ') + this.shortTime(Number(ms) || 0)).join(' · ');   // (a click is often a few seconds)
        addNode(card, 'p', 'rehearsal-clicks', ui('rehearse.clicks', { times })).dataset.run = String(timed[timed.length - 1].run.at);   // (its click times press to hear)
      }
      // one line per slide: the click most often left before it finished, counted against the runs that reached that
      // click (a run that left the slide earlier never had the chance; the slide's entrance, click 0, is not counted)
      let worst = null;
      new Set(timed.flatMap(({ slide: entry }) => (Array.isArray(entry.early) ? entry.early : []).filter(click => click > 0))).forEach(click => {
        const reached = timed.filter(({ slide: entry }) => Array.isArray(entry.steps) && entry.steps.length > click);
        const count = reached.filter(({ slide: entry }) => Array.isArray(entry.early) && entry.early.includes(click)).length;
        if (count && (!worst || count / reached.length > worst.count / worst.runs)) worst = { click, count, runs: reached.length };
      });
      if (worst) addNode(card, 'p', 'rehearsal-early', ui('rehearse.earlyClickAt', worst));
      rehearsalCoach.renderSlide(card, timed);   // (pace, fillers, pauses, read aloud)
    },
    /** The bars of the picked run stand out; the bars of the other runs are quieter. */
    markPicked(box) {
      box.querySelectorAll('.rehearsal-bar[data-run]').forEach(bar => bar.classList.toggle('is-picked', bar.dataset.run === String(this.pickedAt)));
    },
    /** The runs as buttons (newest first), the picked run as a timeline (one block per slide, as wide as its time, coloured ahead / on time /
        behind against the plan) over a strip of the plan, and, when a second run is chosen, that run's strip with the difference. */
    drawPicked(holder, runs, slides, box) {
      const run = runs.find(one => one.at === this.pickedAt) || runs[runs.length - 1];
      const before = runs[runs.indexOf(run) - 1];
      const other = this.comparedAt === 0 ? null : runs.find(one => one.at === this.comparedAt && one !== run) || before || null;   // (the run before it, until another is chosen)
      this.pickedAt = run.at;
      holder.innerHTML = '';
      const redraw = () => this.drawPicked(holder, runs, slides, box);
      this.drawRunChips(holder, runs, run, slides, redraw);
      const mine = this.drawRunTotal(holder, run, slides);
      rehearsalCoach.renderRun(holder, run);   // (the coach's summary of this run)
      this.drawStrips(holder, run, other, mine, box);
      this.drawBridges(holder, run, slides);
      if (runs.length > 1) this.drawCompareChoice(holder, runs, run, other, redraw);
      if (box) this.markPicked(box);
    },
    /** The runs as buttons, newest first; a press picks that run. */
    drawRunChips(holder, runs, run, slides, redraw) {
      const chips = addNode(holder, 'div', 'rehearsal-runs');
      runs.slice().reverse().forEach(one => {
        const result = this.runStatus(one, slides), chip = addNode(chips, 'button', 'rehearsal-run' + (result.status ? ' is-' + result.status : ''));
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(one === run));
        chip.title = ui('rehearse.runLine', { when: this.whenText(one.at), kind: ui(one.kind === 'rehearsal' ? 'rehearse.kindRehearsal' : 'rehearse.kindRun'), slides: Object.keys(one.slides).length, time: formatMinutesSeconds((Number(one.totalMs) || 0) / 1000) });
        addNode(chip, 'b', '', this.whenText(one.at));
        addNode(chip, 'small', '', formatMinutesSeconds(result.ms / 1000) + (result.status ? ' · ' + this.deltaText(result.diff) : ''));
        chip.addEventListener('click', event => { const byKey = event.detail === 0; this.pickedAt = one.at; this.comparedAt = undefined; redraw(); if (byKey) holder.querySelector('.rehearsal-run[aria-pressed="true"]').focus(); });   // (keep the keyboard's place; a mouse press leaves no ring next to the fill: one state)
      });
    },
    /** The picked run's total time, against the plan when there is one; gives back its runStatus. */
    drawRunTotal(holder, run, slides) {
      const mine = this.runStatus(run, slides), total = addNode(holder, 'p', 'rehearsal-total');
      addNode(total, 'b', '', formatMinutesSeconds(mine.ms / 1000));
      if (mine.status) {
        addNode(total, 'span', '', ui('rehearse.totalLine', { plan: formatMinutesSeconds(mine.planMs / 1000) }));
        const time = formatMinutesSeconds(Math.abs(mine.diff) / 1000), part = mine.reached.length < slides.length ? ' ' + ui('rehearse.reachedOf', { reached: mine.reached.length, total: slides.length }) : '';
        addNode(total, 'em', 'rehearsal-badge is-' + mine.status, ui({ ahead: 'rehearse.shorterThanPlan', ontime: 'rehearse.statusOnTime', behind: 'rehearse.longerThanPlan' }[mine.status], { time }) + part);   // ("1:00 shorter than planned (2 of 26 slides)")
      }
      return mine;
    },
    /** The timelines: the plan, the picked run (coloured against the plan) and the compared run with the difference; a block press shows its slide's card. */
    drawStrips(holder, run, other, mine, box) {
      const reached = mine.reached, margin = CONFIG.pace.slideMarginMs;
      const sum = list => list.reduce((all, ms) => all + ms, 0), msOf = (source, slide) => Number(source.slides[slide.name] && source.slides[slide.name].ms) || 0;
      const widest = Math.max(1, mine.planMs, mine.ms, other ? sum(reached.map(slide => msOf(other, slide))) : 0);
      const strip = (label, valueOf, coloured, withDiff) => {   // one strip of blocks, one per slide the picked run reached
        const row = addNode(holder, 'div', 'rehearsal-strip');
        addNode(row, 'span', 'rehearsal-strip-label', label);
        const track = addNode(row, 'div', 'rehearsal-strip-track');
        track.style.width = (sum(reached.map(valueOf)) / widest * 100).toFixed(1) + '%';
        reached.forEach(slide => {
          const ms = valueOf(slide);
          if (!ms) return;
          const block = addNode(track, 'button', 'rehearsal-block' + (coloured && slide.planSeconds ? ' is-' + this.statusOf(ms - slide.planSeconds * 1000, margin) : ''), ms / widest >= .04 ? String(slide.number) : '');   // (a thin block: its number is in its tooltip)
          block.type = 'button';
          block.style.flexGrow = String(ms);
          block.title = labelValue(slide.number + '. ' + slide.title, formatMinutesSeconds(ms / 1000)) + (withDiff && slide.planSeconds ? ' (' + ui('rehearse.diffToPlan', { diff: this.deltaText(ms - slide.planSeconds * 1000) }) + ')' : '');   // (round 247 S9: every run's block says its difference to the plan)
          block.addEventListener('click', () => {
            const card = box.querySelector('.rehearsal-slide[data-name="' + CSS.escape(slide.name) + '"]');
            if (!card) return;
            card.scrollIntoView({ block: 'nearest' });
            playAgain(card, 'is-flash');
          });
        });
      };
      if (mine.planMs) strip(ui('rehearse.legendPlan'), slide => slide.planSeconds * 1000, false, false);
      strip(this.whenText(run.at), slide => msOf(run, slide), true, true);
      if (mine.planMs) this.drawLegend(holder);
      if (!other) return;
      strip(this.whenText(other.at), slide => msOf(other, slide), false, true);
      addNode(holder, 'p', 'rehearsal-compare-total', ui('rehearse.compareTotal', { diff: this.deltaText(mine.ms - sum(reached.map(slide => msOf(other, slide)))), when: this.whenText(other.at) }));
    },
    /** Round 247 S9: what the colours of the run's blocks and bars mean (shorter, within the margin, longer than planned). */
    drawLegend(holder) {
      const legend = addNode(holder, 'p', 'rehearsal-legend');
      [['ahead', 'rehearse.legendAhead'], ['ontime', 'rehearse.legendOnTime'], ['behind', 'rehearse.legendBehind']].forEach(([status, key]) => addNode(legend, 'span', 'is-' + status, ui(key, { margin: formatMinutesSeconds(CONFIG.pace.slideMarginMs / 1000) })));
    },
    /** Round 247, the bridge coach: the slides of the picked run left before their written bridge (→) was due, with the bridge and how early (the first time each). */
    drawBridges(holder, run, slides) {
      const early = slides.filter(slide => hasOwn(run.slides, slide.name) && Array.isArray(run.slides[slide.name].bridges) && run.slides[slide.name].bridges.length);
      if (!early.length) return;
      const box = addNode(holder, 'div', 'rehearsal-bridges');
      addNode(box, 'p', 'rehearsal-bridges-head', ui('rehearse.bridgesHeading', { count: early.length }));
      const list = addNode(box, 'ul');
      early.forEach(slide => {
        const first = run.slides[slide.name].bridges[0], scene = scenes.find(one => one.dataset.name === slide.name);
        const bridge = scene ? bridgeSentence(notesLinesOf(scene.querySelector('.speaker-notes'))) : '';
        const when = first.left > 0 ? ui(first.left === 1 ? 'rehearse.bridgeClickLeft' : 'rehearse.bridgeClicksLeft', { clicks: first.left }) : ui('rehearse.bridgeEarly', { time: formatMinutesSeconds(first.ms / 1000) });
        addNode(list, 'li', '', ui('rehearse.bridgeLine', { slide: slide.number + '. ' + (slide.heading || slide.title), bridge: bridge || '→', when }));
      });
    },
    /** The "Compare with" choice of another run (or none). */
    drawCompareChoice(holder, runs, run, other, redraw) {
      const label = addNode(holder, 'label', 'rehearsal-compare');
      addNode(label, 'span', '', ui('rehearse.compareWith'));
      const select = addNode(label, 'select');
      [{ at: 0, text: ui('rehearse.compareNone') }].concat(runs.filter(one => one !== run).map(one => ({ at: one.at, text: this.whenText(one.at) }))).forEach(item => {
        const option = addNode(select, 'option', '', item.text);
        option.value = String(item.at);
        option.selected = item.at === (other ? other.at : 0);
      });
      select.addEventListener('change', () => { this.comparedAt = Number(select.value); redraw(); holder.querySelector('.rehearsal-compare select').focus(); });
    },
    /** The report per speaker, all over the slides their latest run reached: the plan, that run, and the average of the kept runs that reached all of them
        ("Anna · plan 6:00 · last run 6:40 · average 6:20 (3 runs)"). Nothing when no chapter has a speaker, or before the first rehearsal. */
    renderSpeakers(box, slides, runs) {
      const names = [...new Set(slides.map(slide => slide.speaker).filter(Boolean))];
      if (!names.length || !runs.length) return;
      const list = addNode(box, 'ul', 'rehearsal-speakers');
      names.forEach(name => {
        const own = slides.filter(slide => slide.speaker === name);
        const latest = runs.filter(run => own.some(slide => hasOwn(run.slides, slide.name))).pop();
        const same = latest ? own.filter(slide => hasOwn(latest.slides, slide.name)) : own;
        const times = latest ? runs.filter(run => same.every(slide => hasOwn(run.slides, slide.name))).map(run => same.reduce((sum, slide) => sum + (Number(run.slides[slide.name].ms) || 0), 0)) : [];
        const plan = formatMinutesSeconds(same.reduce((sum, slide) => sum + slide.planSeconds, 0));
        const part = same.length < own.length ? ' ' + ui('rehearse.reachedOf', { reached: same.length, total: own.length }) : '';
        const line = addNode(list, 'li', '', (times.length
          ? ui(times.length === 1 ? 'rehearse.speakerLineOne' : 'rehearse.speakerLine', { name, plan, last: formatMinutesSeconds(times[times.length - 1] / 1000), average: formatMinutesSeconds(times.reduce((sum, ms) => sum + ms, 0) / times.length / 1000), runs: times.length })
          : ui('rehearse.speakerPlan', { name, plan })) + part);
        line.dataset.speaker = name;
      });
    },
    /** "Use my average times as the plan" (the editor's Rehearsals…): the proposed plan, old → new per slide, with a button that writes it. */
    usePlan(box) {
      const averages = this.averages(this.shownRuns()), version = talkRoutes.activeName();
      const slides = this.slideList(true).filter(slide => hasOwn(averages, slide.name));
      Object.keys(averages).filter(name => !slides.some(slide => slide.name === name)).forEach(name => delete averages[name]);   // (only the slides the preview can list get new times: no backup slide)
      if (!slides.length) { showToast(ui('rehearse.noTimes')); return; }
      const changes = slides.filter(slide => slide.planSeconds !== averages[slide.name]);
      if (!changes.length) { showToast(ui('rehearse.planSame')); return; }
      const numbers = box.querySelector('.rehearsal-numbers');
      numbers.innerHTML = '<p></p><ul></ul><button type="button"></button>';
      numbers.querySelector('p').textContent = ui('rehearse.planPreview', { seconds: this.passMs / 1000 });
      changes.forEach(slide => {
        const item = document.createElement('li');
        item.textContent = ui('rehearse.planChange', { slide: slide.number + '. ' + slide.title, from: formatMinutesSeconds(slide.planSeconds), to: formatMinutesSeconds(averages[slide.name]) });
        numbers.querySelector('ul').appendChild(item);
      });
      const button = numbers.querySelector('button');
      button.dataset.rehearsal = 'write';
      button.textContent = ui(changes.length === 1 ? 'rehearse.writePlan1' : 'rehearse.writePlan', { count: changes.length });
      button.addEventListener('click', () => {
        if (!editorIsOpen()) return;
        const route = timePlan.setMany(averages, version ? ui('rehearse.historyVersion', { version }) : ui('rehearse.historyPlan'), true);   // (the file and this browser's plan, ONE undo step; a version presented: its own times in data-routes)
        showToast(route ? ui('rehearse.planWrittenVersion', { count: changes.length, version: route.name }) : ui('rehearse.planWritten', { count: changes.length }));
        this.renderView(box, true);
      });
      numbers.hidden = false;
      button.focus();
    },
  };
  /** The written transition of a slide's notes (round 245): the first paragraph that starts with → or ->, without the arrow; '' when there is none. */
  function bridgeSentence(lines) {
    for (const line of lines) {
      const plain = String(line || '').replace(/\s+/g, ' ').trim(), found = /^(?:→|->)\s*(.+)$/.exec(plain);
      if (found) return found[1].length > 200 ? found[1].slice(0, 199).replace(/\s+\S*$/, '') + '…' : found[1];
    }
    return '';
  }
  /** The lines of a slide's notes as plain texts, whatever they are written in (paragraphs, list lines, headings, quotes, loose words), without example tips and the touch twin of a line (they are not the speaker's words); a <br> starts a line of its own (round 247: "Own line<br>→ next" is two lines, the second a bridge, as dropBridgeLines reads it). */
  function notesLinesOf(notes) {
    if (!notes) return [];
    const own = notes.cloneNode(true), lines = [];
    own.querySelectorAll('[data-sample], .on-touch').forEach(tip => tip.remove());
    const block = /^(p|li|h[1-6]|blockquote|div|dt|dd|pre|figcaption|caption|td|th|address|summary|ul|ol|dl|table|thead|tbody|tfoot|tr|section|article|figure|header|footer|aside|nav|details|main|hr)$/;
    let run = '';
    const close = () => { if (run.trim()) lines.push(run); run = ''; };
    const walk = box => Array.from(box.childNodes).forEach(node => {
      if (node.nodeType === 3) run += node.textContent;
      else if (node.localName === 'br') close();
      else if (node.nodeType === 1) { const apart = block.test(node.localName); if (apart) close(); walk(node); if (apart) close(); }
    });
    walk(own);
    close();
    return lines;
  }

  /** Round 246: true when the presenter's written bridge (→) is due: at the slide's last click (a slide with clicks, all done), or in its last seconds of planned time (CONFIG.presenter.bridgeDueMs) or after, while the timer runs. */
  function bridgeDue({ steps, left, plannedMs, spentMs, timing }) {
    if (steps > 0 && left === 0) return true;
    return !!timing && plannedMs > 0 && plannedMs - spentMs <= CONFIG.presenter.bridgeDueMs;
  }
  /** Round 247, the bridge coach: a slide with a written bridge left at click `step` of `steps` after `spentMs` of its `plannedMs`: { left (clicks), ms (how early) } when the bridge was not due yet, else null (a slide with neither clicks nor a plan never makes it due). */
  function bridgeLeftEarly({ steps, step, plannedMs, spentMs }) {
    const left = Math.max(0, steps - step);
    if ((!steps && !plannedMs) || bridgeDue({ steps, left, plannedMs, spentMs, timing: true })) return null;
    return { left, ms: Math.max(0, Math.round(plannedMs - spentMs - CONFIG.presenter.bridgeDueMs)) };
  }
