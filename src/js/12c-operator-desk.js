//@ Section 12c: operatorDesk, the production cues at the desk and the operator window.
//@ uses: DECK_ID, deck, productionCues, talkRoutes, runSkips, isBackupSlide, isSkipped, scenes, stepsOf, sync, slideHeadingOf, titleOf, nextSlideIndex, makeStillCopy, CONFIG, isTouchScreen, slideWordsSpan, markInterface (from 02-state, 10-speakers-cues, 10-talk-routes, 03-helpers, 05-sync, 04b-languages, 03c-interface, 10-stills-print, 01-config)
//@ where: presenter-only
  /* ---- Production cues at the desk (`productionCues` in section 10 says what the file means) ----
     The presenting window works out, at every slide and click, which cues wait, stand by (amber), go (green) or are done. A cue
     goes at its "stop" (a played slide at one of its clicks, in the order of the talk being presented) and stands by from the stop
     N clicks or N slides before it. Every change is a line of the log with its time. The operator window (More › Operator window…,
     ?view=operator) gets the state and the log (message cues) and answers with its acknowledgements (message cue-ack: Ready for a
     stand by, Done for a go); the presenter view's small light shows the cue that needs attention most. A cue of kind Lower third
     is not for the operator: it shows a lower third in the broadcast overlay (broadcastOverlay). The log lives in the presenting
     window (a reload of the operator window asks for it again; a reload of the presenter starts a new one). Nothing is saved. */
  const operatorDesk = {
    items: [],       // presenting window: the cues in play order: { id, cue, index, line, step, goAt, standAt, solo }
    states: {},      // presenting window: cue id -> 'wait', 'standby', 'go' or 'done'
    acks: {},        // presenting window: cue id -> { standby: time, go: time }
    log: [],         // presenting window: [{ n, at, event, id, kind, text, where }] (events: standby, go, ack-standby, ack-go, missed)
    seq: 0,
    spot: '',        // the slide, click and talk version the states were worked out for
    pos: -1,         // the stop the talk is at
    // the operator window
    box: null,
    data: null,      // the presenter's last message
    receivedAt: 0,
    askedAt: 0,
    shown: {},       // what is on screen: a part is drawn again only when its words change
    heard: 0,        // the last log line a sound was made for
    primed: false,
    settings: { beep: false },
    KEY: DECK_ID + '-deck.operator',
    STALE_MS: 90000,   // as the confidence monitor: a busy presenter window may answer late
    LOG_MAX: 300,    // the log keeps its last 300 lines

    /** True when a slide of the talk has cues (looked up each time: the slides can change while the talk is open). */
    enabled() { return productionCues.any(); },
    /** A key for the chosen talk version and the slides left out in this run. */
    routeKey() { return talkRoutes.activeId() + '|' + Array.from(runSkips, scene => scene.dataset.name).join(','); },

    /** The talk's stops: [{ index, step }] for every played slide (not a backup slide, not skipped) in the order being presented, each at its clicks; `order`: those slides, `firstOf`: slide -> its first stop. */
    stops() {
      const order = talkRoutes.printOrder().filter(index => !isBackupSlide(index) && !isSkipped(scenes[index]));
      const list = [], firstOf = new Map();
      order.forEach(index => { firstOf.set(index, list.length); for (let step = 0, last = stepsOf(scenes[index]); step <= last; step++) list.push({ index, step }); });
      return { list, order, firstOf };
    },
    /** Every cue of the deck in play order with its stops (-1: the slide is not played, so the cue goes only while that slide shows its click). */
    plan() {
      const map = this.stops(), items = [];
      scenes.forEach((scene, index) => productionCues.of(scene).forEach((cue, at) => {
        const steps = stepsOf(scene), step = cue.click === 'end' ? steps : cue.click === 'start' ? 0 : Math.min(cue.click, steps);
        const item = { id: scene.dataset.name + '#' + (at + 1), cue, index, line: at + 1, step, goAt: -1, standAt: -1, solo: !map.firstOf.has(index) };
        if (!item.solo) {
          item.goAt = map.firstOf.get(index) + step;
          if (cue.standN <= 0) item.standAt = item.goAt;
          else if (cue.standUnit === 'click') item.standAt = Math.max(0, item.goAt - cue.standN);
          else item.standAt = map.firstOf.get(map.order[Math.max(0, map.order.indexOf(index) - cue.standN)]);
        }
        items.push(item);
      }));
      items.sort((a, b) => (a.solo ? 1e9 : a.goAt) - (b.solo ? 1e9 : b.goAt) || a.index - b.index || a.line - b.line);
      return { items, stops: map.list };
    },
    /** 'wait', 'standby', 'go' or 'done' for a cue when the talk is at stop `pos` (slide `index`, click `step`). */
    stateOf(item, pos, index, step) {
      if (item.solo) return index === item.index && step === item.step ? 'go' : 'wait';
      if (pos < item.standAt) return 'wait';
      if (pos < item.goAt) return 'standby';
      return pos === item.goAt ? 'go' : 'done';
    },
    /** Presenting window: after a slide or click changed (presenterView.update), the cues are worked out again. */
    check() {
      if (sync.isAudience || (!this.enabled() && !extraWindows.of('operator').length)) return;
      this.startDemo();   // (a Demo cue that waited for the end of Hold)
      const key = state.currentIndex + ':' + state.step + '|' + this.routeKey();
      if (key === this.spot) return;
      this.spot = key;
      runSafely('production cues', () => (this.enabled() ? this.evaluate() : this.broadcast()));   // (without cues the window still shows Now and Next at once)
    },
    /** Works out every cue's state, notes what changed and tells the operator window and the light. */
    evaluate() {
      const plan = this.plan(), index = state.currentIndex, step = state.step;
      this.items = plan.items;
      let pos = plan.stops.findIndex(stop => stop.index === index && stop.step === step);
      if (pos < 0) pos = this.pos;   // (a backup slide: the talk's place stays where it was)
      this.pos = pos;
      obsLink.follow(plan.items, pos, index, step);
      const before = this.lastAt, backOnSlide = !!before && before.index === index && before.step > step;
      this.lastAt = { index, step };
      if (this.demoCue && (this.demoCue.index !== index || this.demoCue.step !== step)) this.demoCue = null;   // (the talk left that click during a Hold)
      plan.items.forEach(item => {
        const was = this.states[item.id] || 'wait', now = this.stateOf(item, pos, index, step);
        if (now === was) return;
        this.states[item.id] = now;
        this.moved(item, was, now);
        if (item.cue.demo && now === 'go' && was !== 'done' && !backOnSlide && item.index === index && item.step === step) this.demoCue = item;
      });
      this.startDemo();
      this.broadcast();
    },
    /** Starts the demo of a Demo cue that just went: not on Hold or a blank screen, and only after the message of the window that moved the talk is done (nothing is sent during one). */
    startDemo() {
      const item = this.demoCue;
      if (!item || audienceHold.on || isBlank()) return;
      this.demoCue = null;
      setTimeout(() => { if (item.index === state.currentIndex && item.step === state.step && !audienceHold.on && !isBlank() && demoMode.stream) demoMode.set(true); }, 0);
    },
    /** A cue changed state: what to note, and what an acknowledgement is worth now. */
    moved(item, was, now) {
      if (item.cue.obs) return;
      if (item.cue.overlay) {
        if (now === 'go') broadcastOverlay.fromCue(item);
        else if (now !== 'done' && broadcastOverlay.heldCue && broadcastOverlay.heldCue.id === item.id) broadcastOverlay.heldCue = null;   // (its click was undone while on hold: it does not come at the release)
        return;
      }
      const acks = this.acks[item.id] || (this.acks[item.id] = {});
      if (now === 'wait' || (was === 'done' && now !== 'done')) { delete this.acks[item.id]; if (now === 'wait') return; }   // (a cue that comes again needs a new answer)
      if (now === 'standby') { delete acks.go; this.note(item, 'standby'); }
      else if (now === 'go') this.note(item, 'go');
      else if (now === 'done' && (was === 'go' || was === 'standby') && !acks.go) this.note(item, 'missed');   // (standby, then jumped past)
    },
    /** One line of the log. */
    note(item, event) {
      this.log.push({ n: ++this.seq, at: Date.now(), event, id: item.id, kind: item.cue.kind, text: item.cue.text, where: titleOf(scenes[item.index]) });
      if (this.log.length > this.LOG_MAX) this.log.splice(0, this.log.length - this.LOG_MAX);
    },
    /** The operator's acknowledgement: phase 'standby' (Ready) or 'go' (Done), once for each. */
    onAck(payload) {
      const id = String(payload.id || ''), phase = payload.phase === 'go' ? 'go' : 'standby', item = this.items.find(other => other.id === id), now = this.states[id];
      if (!item || item.cue.overlay || item.cue.obs) return;
      const allowed = phase === 'go' ? now === 'go' || now === 'done' : now === 'standby' || now === 'go';
      const acks = this.acks[id] || (this.acks[id] = {});
      if (!allowed || acks[phase]) return;
      acks[phase] = Date.now();
      this.note(item, phase === 'go' ? 'ack-go' : 'ack-standby');
      this.broadcast();
    },
    /** What the operator window shows. */
    payload() {
      const index = state.currentIndex, scene = scenes[index];
      const last = !scene || state.step >= stepsOf(scene), nextIndex = last ? nextSlideIndex(index) : index;   // (what the next click shows: a click of this slide, or the next slide)
      const heading = scene ? slideHeadingOf(scene) : '', chapter = scene ? titleOf(scene) : '';
      return {
        session: this.session || (this.session = Math.random().toString(36).slice(2, 8)),
        now: Date.now(),
        held: audienceHold.on,   // (the audience flag; black or white comes with the blank message)
        slide: { number: slideNumberText(index), total: talkLength(), words: isBackupSlide(index) ? slideCounterText(index) : '', title: heading + (chapter && chapter !== heading ? ' · ' + chapter : ''), index, step: state.step },   // (the slide's own heading, then its chapter)
        next: nextIndex >= 0 ? { index: nextIndex, step: last ? 0 : state.step + 1, title: slideHeadingOf(scenes[nextIndex]) } : null,
        cues: this.items.filter(item => !item.cue.overlay && !item.cue.obs).map(item => ({
          id: item.id, kind: item.cue.kind, text: item.cue.text, slide: ui('operator.cueSlide', { number: slideNumberText(item.index), title: slideHeadingOf(scenes[item.index]) }), number: slideNumberText(item.index), when: productionCues.timing(item.cue),
          away: item.solo ? -1 : Math.max(0, item.goAt - this.pos), state: this.states[item.id] || 'wait', ackStandby: (this.acks[item.id] || {}).standby || 0, ackGo: (this.acks[item.id] || {}).go || 0,
        })),
        log: this.log.slice(-80),
      };
    },
    /** Tells every open operator window and the light. */
    broadcast() {
      this.renderLight();
      const targets = extraWindows.of('operator').filter(item => !extraWindows.keepsBack(item, 'cues'));
      if (!targets.length) return;
      const payload = this.payload();
      targets.forEach(item => postToWindow(item.win, 'cues', payload));
    },
    /** One operator window (just opened, or asking): the state now. */
    sendTo(item) {
      this.check();
      if (!this.items.length && this.enabled()) this.evaluate();
      postToWindow(item.win, 'cues', this.payload());
    },
    /** The presenter view's light: the cue that needs attention most (a go not answered, a stand by not answered, else one that was answered). */
    renderLight() {
      const light = presenter.panel && presenter.panel.querySelector('.presenter-cue-light');
      if (!light) return;
      const live = this.items.filter(item => !item.cue.overlay && !item.cue.obs && (this.states[item.id] === 'go' || this.states[item.id] === 'standby'));
      const answered = item => { const acks = this.acks[item.id] || {}; return this.states[item.id] === 'go' ? !!acks.go : !!acks.standby; };
      const open = live.filter(item => !answered(item));
      const pick = open.find(item => this.states[item.id] === 'go') || open[0] || live[0] || null;
      light.hidden = !pick && !productionCues.any();   // (a talk with production cues keeps the light's room, so a cue turning up moves nothing)
      light.classList.toggle('is-idle', !pick);
      presenterStates.lightRoom(presenter.panel);   // (the row is divided between the warnings and the light only while a cue needs an answer)
      if (!pick) return;
      const mode = answered(pick) ? 'acked' : this.states[pick.id];
      const text = ui(mode === 'go' ? 'operator.lightGo' : mode === 'standby' ? 'operator.lightStandby' : 'operator.lightAcked', { cue: productionCues.label(pick.cue) }) + (open.length > 1 ? ' (+' + (open.length - 1) + ')' : '');
      if (light.dataset.state !== mode) light.dataset.state = mode;
      const label = light.querySelector('span');
      if (label.textContent !== text) label.textContent = text;
    },
    /** More › Operator window…: opens it, or brings the open one forward. */

    /* ---- The operator window (view 'operator') ---- */
    /** Builds the screen and keeps it going. */
    setUp() {
      const saved = storage.read(this.KEY) || {};
      this.settings = { beep: saved.beep === true };
      const box = this.box = document.createElement('div');
      box.className = 'operator';
      markInterface(box);   // (the operator's window is English; slide titles in it say their own language)
      box.innerHTML =
        '<header class="op-top"><div class="op-where"><small data-ui="operator.slideLabel"></small><b class="op-slide">–</b></div>' +
          '<span class="op-flag op-flag-lost" role="status" hidden data-ui="operator.lost"></span>' + audienceFlag.html('op-flag') +
          '<label class="op-beep"><input type="checkbox" role="switch" class="op-beep-box"> <span data-ui="operator.beep"></span></label>' +
          '<div class="op-clock">--:--:--</div></header>' +
        '<main class="op-main"><section class="op-now"><h2 data-ui="operator.now"></h2><figure class="op-now-pic" hidden><div class="op-pic-frame still-slide"></div></figure><ul class="op-cards"></ul><p class="op-quiet"></p></section>' +
          '<section class="op-next"><h2 data-ui="operator.next"></h2><ol class="op-upcoming"></ol><p class="op-quiet-next" data-ui="operator.nothingNext" hidden></p></section></main>' +
        '<section class="op-pics" hidden><figure class="op-pic op-pic-now"><figcaption><span data-ui="operator.now"></span> <b></b></figcaption><div class="op-pic-frame still-slide"></div></figure>' +   // (a talk without cues: the slide on show and the next one, as pictures)
          '<figure class="op-pic op-pic-next"><figcaption><span data-ui="operator.next"></span> <b></b></figcaption><div class="op-pic-frame still-slide"></div></figure></section>' +
        '<section class="op-log"><div class="op-log-head"><h2 data-ui="operator.log"></h2><button type="button" class="op-copy" data-ui="operator.copyLog"></button></div>' +
          '<ol class="op-log-list"></ol><p class="op-log-empty" data-ui="operator.logEmpty"></p></section>';
      deck.appendChild(box);
      applyInterfaceTexts(box);
      const beep = box.querySelector('.op-beep-box');
      beep.checked = this.settings.beep;
      beep.addEventListener('change', () => { this.settings.beep = beep.checked; storage.write(this.KEY, this.settings); beep.blur(); if (beep.checked) playTone(660, .12, .15); });
      box.querySelector('.op-copy').addEventListener('click', event => { event.currentTarget.blur(); this.copyLog(); });
      box.addEventListener('click', event => {
        const button = event.target.closest('.op-ack');
        if (!button) return;
        button.disabled = true;
        sendToPeer('cue-ack', { id: button.dataset.id, phase: button.dataset.phase });
      });
      addEventListener('resize', () => this.scalePictures());
      setInterval(() => { this.askPresenter(); this.refresh(); }, 250);
      this.refresh();
    },
    /** Says "I am here" to the presenter when nothing came for 2 s (it answers with the state, also when its window is hidden). */
    askPresenter() {
      const now = performance.now();
      if (now - Math.max(this.receivedAt, this.askedAt) < 2000 || !peerWindow()) return;
      this.askedAt = now;
      sendToPeer('presence');
    },
    /** The presenter's state. */
    receive(payload) {
      if (payload.session !== this.session) { this.session = payload.session; this.primed = false; delete this.shown.log; }   // (a reloaded presenter numbers its log from 1 again)
      this.data = payload;
      this.receivedAt = performance.now();
      this.refresh();
    },
    /** Sets a part only when its words changed; true when it did. */
    put(name, value, apply) {
      if (this.shown[name] === value) return false;
      this.shown[name] = value;
      apply(value);
      return true;
    },
    /** The log as text, one line each: "14:03:21  GO  Sound: intro music". */
    logText() {
      const names = { standby: 'operator.eventStandby', go: 'operator.eventGo', 'ack-standby': 'operator.eventReady', 'ack-go': 'operator.eventDone', missed: 'operator.eventMissed' };
      return ((this.data && this.data.log) || []).map(line => formatClockTime(new Date(line.at), true) + '  ' + ui(names[line.event] || 'operator.eventGo') + '  ' + line.kind + (line.text ? ': ' + line.text : '')).join('\n');
    },
    /** Copies the operator's cue log to the clipboard. */
    copyLog() {
      const text = this.logText();
      const done = () => showToast(ui('operator.copied'));
      try { navigator.clipboard.writeText(text).then(done, () => showToast(ui('operator.copyFailed'))); } catch (e) { showToast(ui('operator.copyFailed')); }
    },
    /** Acknowledges the cue that needs it most (Space, Enter or A): a go first, else a stand by. */
    ackUrgent() {
      const cues = (this.data && this.data.cues) || [];
      const open = cues.filter(cue => (cue.state === 'go' && !cue.ackGo) || (cue.state === 'standby' && !cue.ackStandby));
      const cue = open.find(other => other.state === 'go') || open[0];
      if (!cue) return;
      sendToPeer('cue-ack', { id: cue.id, phase: cue.state === 'go' ? 'go' : 'standby' });
    },
    /** The operator window's keys; true when the key was used (no key moves a slide here). */
    onKey(event) {
      if (!this.box || event.ctrlKey || event.metaKey || event.altKey) return false;
      const onControl = !!event.target && !!event.target.closest && !!event.target.closest('button, input, select, textarea, a[href], summary, [role="button"]');   // (Space and Enter press the control that has the focus; only A answers then)
      if (((event.key === ' ' || event.key === 'Enter') && !onControl) || event.key === 'a' || event.key === 'A') { event.preventDefault(); this.ackUrgent(); return true; }
      return false;
    },
    /** Draws the operator window from the latest cue state: the cue that needs an answer, the list and the log. */
    refresh() {
      const box = this.box;
      if (!box) return;
      const data = this.data, nowMs = Date.now();
      this.put('clock', formatClockTime(new Date(nowMs), true), text => { box.querySelector('.op-clock').textContent = text; });
      box.classList.toggle('is-waiting', !data);   // (nothing from the presenter yet: only Now says what it waits for)
      box.classList.toggle('no-log', !data || !data.log.length);   // (the History stays folded until it has a line)
      const lost = !data ? false : (!peerWindow() || performance.now() - this.receivedAt > this.STALE_MS);
      this.put('lost', lost, value => { box.querySelector('.op-flag-lost').hidden = !value; box.classList.toggle('is-stale', value); });
      this.put('audience', audienceFlag.state(data && data.held), value => audienceFlag.render(box, value));
      if (!data) {
        this.put('none', 'waiting', () => { box.querySelector('.op-quiet').textContent = ui(peerWindow() ? 'operator.waiting' : 'operator.noPresenter'); box.querySelector('.op-quiet').hidden = false; });
        return;
      }
      this.put('slide', data.slide.number + '/' + data.slide.total + '|' + data.slide.title, () => { box.querySelector('.op-slide').replaceChildren((data.slide.words || ui('operator.slideOf', { number: data.slide.number, total: data.slide.total })) + ' · ', slideWordsSpan(data.slide.title)); });   // (the title in the slides' language)
      this.put('pictures', [data.cues.length ? 'cues' : 'pics', data.slide.index, data.slide.step, data.next ? data.next.index + ':' + data.next.step : '-'].join('|'), () => this.drawPictures(data));
      const active = data.cues.filter(cue => cue.state === 'go' || cue.state === 'standby').sort((a, b) => (a.state === 'go' ? 0 : 1) - (b.state === 'go' ? 0 : 1));
      const upcoming = data.cues.filter(cue => cue.state === 'wait').slice(0, 8);
      const signature = JSON.stringify([active.map(cue => [cue.id, cue.state, cue.ackStandby, cue.ackGo]), upcoming.map(cue => [cue.id, cue.away]), data.cues.length]);
      this.put('cues', signature, () => {
        const cards = box.querySelector('.op-cards');
        cards.replaceChildren(...active.map(cue => this.card(cue)));
        this.scalePictures();   // (a card changes the picture frame: fit the slide again)
        const quiet = box.querySelector('.op-quiet');
        quiet.hidden = active.length > 0;
        quiet.textContent = ui(data.cues.length ? 'operator.nothingNow' : 'operator.noCues');
        const list = box.querySelector('.op-upcoming');
        list.replaceChildren(...upcoming.map(cue => {
          const item = document.createElement('li');
          item.innerHTML = '<b></b> <span></span><small></small>';
          item.querySelector('b').textContent = cue.kind;
          item.querySelector('span').textContent = cue.text;
          item.querySelector('small').textContent = cue.slide + ' · ' + cue.when + (cue.away > 0 ? ' · ' + ui(cue.away === 1 ? 'operator.awayOne' : 'operator.awayMany', { n: cue.away }) : '');   // (how many clicks until it goes: the next cue counts down)
          return item;
        }));
        box.querySelector('.op-quiet-next').hidden = upcoming.length > 0 || !data.cues.length;
      });
      const lines = data.log;
      this.put('log', lines.length + ':' + (lines.length ? lines[lines.length - 1].n : 0), () => {
        const list = box.querySelector('.op-log-list');
        const names = { standby: 'operator.eventStandby', go: 'operator.eventGo', 'ack-standby': 'operator.eventReady', 'ack-go': 'operator.eventDone', missed: 'operator.eventMissed' };
        list.replaceChildren(...lines.slice().reverse().map(line => {
          const item = document.createElement('li');
          item.dataset.event = line.event;
          item.innerHTML = '<time></time><i></i><b></b><span></span>';
          item.querySelector('time').textContent = formatClockTime(new Date(line.at), true);
          item.querySelector('i').textContent = ui(names[line.event] || 'operator.eventGo');
          item.querySelector('b').textContent = line.kind;
          item.querySelector('span').textContent = line.text;
          return item;
        }));
        box.querySelector('.op-log-empty').hidden = lines.length > 0;
        const newest = lines.length ? lines[lines.length - 1] : null;
        if (!this.primed) { this.primed = true; this.heard = newest ? newest.n : 0; }   // (what was there when the window opened makes no sound)
        else if (newest && newest.n > this.heard) {   // (a new stand by or go: a sound when Beep is ticked)
          const fresh = lines.filter(line => line.n > this.heard);   // (one move logs several lines: a go among them counts first)
          const event = ['go', 'standby'].find(name => fresh.some(line => line.event === name));
          if (event) {
            if (this.settings.beep) { playTone(event === 'go' ? 880 : 520, .22, .15); if (event === 'go') setTimeout(() => playTone(880, .22, .15), 300); }
            if (isTouchScreen() && navigator.vibrate) navigator.vibrate(event === 'go' ? [220, 90, 220] : 220);   // (a phone used as the operator's desk buzzes too: only for a stand by or go, never for its own Ready or Done)
          }
          this.heard = newest.n;
        }
      });
    },
    /** A talk without production cues: the slide on show and what the next click shows, as pictures beside the clock (the window has the slides itself). */
    drawPictures(data) {
      const box = this.box, cueless = !data.cues.length;
      box.classList.toggle('is-cueless', cueless);
      box.querySelector('.op-pics').hidden = !cueless;
      box.querySelector('.op-now-pic').hidden = cueless;
      const draw = (figure, index, step, title) => {
        const frame = figure.querySelector('.op-pic-frame');
        const named = figure.querySelector('b');
        if (named) named.textContent = title || '';
        if (index === undefined || index < 0 || !scenes[index]) { frame.replaceChildren(); frame.dataset.empty = ui('presenter.endOfPresentation'); return; }
        delete frame.dataset.empty;
        const holder = document.createElement('div');
        holder.className = 'op-pic-stage';
        holder.appendChild(makeStillCopy(index, step));   // (Now: the step on show; Next: as it opens, as the presenter's Next picture)
        frame.replaceChildren(holder);
      };
      if (!cueless) draw(box.querySelector('.op-now-pic'), data.slide.index, data.slide.step, '');   // (a talk with cues: a small live picture of the slide on show above the Now cards)
      else draw(box.querySelector('.op-pic-now'), data.slide.index, data.slide.step, data.slide.title);
      if (cueless) draw(box.querySelector('.op-pic-next'), data.next ? data.next.index : -1, data.next ? data.next.step : 0, data.next ? data.next.title : '');
      this.scalePictures();
    },
    /** Fits the slide pictures to their frames. */
    scalePictures() {
      if (!this.box) return;
      this.box.querySelectorAll('.op-pic-frame').forEach(frame => { const stage = frame.firstChild; if (stage) stage.style.transform = 'scale(' + frame.clientWidth / CONFIG.stage.width + ')'; });
    },
    /** One card of the Now list: the big word, the cue, where it is, and the button. */
    card(cue) {
      const go = cue.state === 'go', ack = go ? cue.ackGo : cue.ackStandby;
      const item = document.createElement('li');
      item.className = 'op-card';
      item.dataset.state = cue.state;
      item.dataset.acked = ack ? 'true' : 'false';
      item.dataset.id = cue.id;
      item.innerHTML = '<div class="op-word"></div><div class="op-cue"><b></b> <span></span></div><div class="op-place"></div><div class="op-answer"></div>';
      item.querySelector('.op-word').textContent = ui(go ? 'operator.go' : 'operator.standBy');
      item.querySelector('.op-cue b').textContent = cue.kind;
      item.querySelector('.op-cue span').textContent = cue.text;
      item.querySelector('.op-place').textContent = cue.slide + ' · ' + cue.when;
      const answer = item.querySelector('.op-answer');
      if (go && cue.ackStandby) { const note = document.createElement('small'); note.textContent = ui('operator.readyAt', { time: formatClockTime(new Date(cue.ackStandby), true) }); answer.appendChild(note); }
      if (ack) { const done = document.createElement('span'); done.className = 'op-acked'; done.textContent = ui(go ? 'operator.doneAt' : 'operator.readyAt', { time: formatClockTime(new Date(ack), true) }); answer.appendChild(done); }
      else {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'op-ack';
        button.dataset.id = cue.id;
        button.dataset.phase = go ? 'go' : 'standby';
        button.textContent = ui(go ? 'operator.done' : 'operator.ready');
        answer.appendChild(button);
      }
      return item;
    },
  };

