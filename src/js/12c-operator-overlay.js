//@ Section 12c: operatorDesk (production cues), broadcastOverlay (lower thirds), per-kind window rows. Closes the PRESENTER-ONLY block.
//@ uses: state, presenter, scenes, prompter, extraWindows, titleOf, storage, sendToPeer (from 02-state, 10-timer-rehearsals, 12c-confidence-prompter, 12c-extra-windows, 03-helpers, 05-sync)
//@ where: presenter-only
  /* ---- Production cues at the desk (round 34B; `productionCues` in section 10 says what the file means) ----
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
    STALE_MS: 5000,

    /** True when a slide of the talk has cues (looked up each time: the slides can change while the talk is open). */
    enabled() { return productionCues.any(); },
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
      if (sync.isAudience || !this.enabled()) return;
      const key = state.currentIndex + ':' + state.step + '|' + this.routeKey();
      if (key === this.spot) return;
      this.spot = key;
      runSafely('production cues', () => this.evaluate());
    },
    /** Works out every cue's state, notes what changed and tells the operator window and the light. */
    evaluate() {
      const plan = this.plan(), index = state.currentIndex, step = state.step;
      this.items = plan.items;
      let pos = plan.stops.findIndex(stop => stop.index === index && stop.step === step);
      if (pos < 0) pos = this.pos;   // (a backup slide: the talk's place stays where it was)
      this.pos = pos;
      plan.items.forEach(item => {
        const was = this.states[item.id] || 'wait', now = this.stateOf(item, pos, index, step);
        if (now === was) return;
        this.states[item.id] = now;
        this.moved(item, was, now);
      });
      this.broadcast();
    },
    /** A cue changed state: what to note, and what an acknowledgement is worth now. */
    moved(item, was, now) {
      if (item.cue.overlay) { if (now === 'go') broadcastOverlay.fromCue(item); return; }
      const acks = this.acks[item.id] || (this.acks[item.id] = {});
      if (now === 'wait' || (now === 'standby' && was === 'done')) { delete this.acks[item.id]; if (now === 'wait') return; }
      if (now === 'standby') { delete acks.go; this.note(item, 'standby'); }
      else if (now === 'go') this.note(item, 'go');
      else if (now === 'done' && was === 'go' && !acks.go) this.note(item, 'missed');
    },
    /** One line of the log. */
    note(item, event) {
      this.log.push({ n: ++this.seq, at: Date.now(), event, id: item.id, kind: item.cue.kind, text: item.cue.text, where: titleOf(scenes[item.index]) });
      if (this.log.length > 300) this.log.splice(0, this.log.length - 300);
    },
    /** The operator's acknowledgement: phase 'standby' (Ready) or 'go' (Done), once for each. */
    onAck(payload) {
      const id = String(payload.id || ''), phase = payload.phase === 'go' ? 'go' : 'standby', item = this.items.find(other => other.id === id), now = this.states[id];
      if (!item || item.cue.overlay) return;
      const allowed = phase === 'go' ? now === 'go' || now === 'done' : now === 'standby' || now === 'go';
      const acks = this.acks[id] || (this.acks[id] = {});
      if (!allowed || acks[phase]) return;
      acks[phase] = Date.now();
      this.note(item, phase === 'go' ? 'ack-go' : 'ack-standby');
      this.broadcast();
    },
    /** What the operator window shows. */
    payload() {
      const index = state.currentIndex;
      return {
        now: Date.now(),
        slide: { number: slideNumberText(index), total: mainSlideCount, title: scenes[index] ? titleOf(scenes[index]) : '' },
        cues: this.items.filter(item => !item.cue.overlay).map(item => ({
          id: item.id, kind: item.cue.kind, text: item.cue.text, slide: titleOf(scenes[item.index]), number: slideNumberText(item.index), when: productionCues.timing(item.cue),
          state: this.states[item.id] || 'wait', ackStandby: (this.acks[item.id] || {}).standby || 0, ackGo: (this.acks[item.id] || {}).go || 0,
        })),
        log: this.log.slice(-80),
      };
    },
    /** Tells every open operator window and the light. */
    broadcast() {
      this.renderLight();
      const targets = extraWindows.of('operator');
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
      const live = this.items.filter(item => !item.cue.overlay && (this.states[item.id] === 'go' || this.states[item.id] === 'standby'));
      const answered = item => { const acks = this.acks[item.id] || {}; return this.states[item.id] === 'go' ? !!acks.go : !!acks.standby; };
      const open = live.filter(item => !answered(item));
      const pick = open.find(item => this.states[item.id] === 'go') || open[0] || live[0] || null;
      light.hidden = !pick;
      if (!pick) return;
      const mode = answered(pick) ? 'acked' : this.states[pick.id];
      const text = ui(mode === 'go' ? 'operator.lightGo' : mode === 'standby' ? 'operator.lightStandby' : 'operator.lightAcked', { cue: productionCues.label(pick.cue) }) + (open.length > 1 ? ' (+' + (open.length - 1) + ')' : '');
      if (light.dataset.state !== mode) light.dataset.state = mode;
      const label = light.querySelector('span');
      if (label.textContent !== text) label.textContent = text;
    },
    /** The mark on the More item while an operator window is open. */
    renderRow() {
      const panel = presenter.panel;
      const button = panel && panel.querySelector('.presenter-operator');
      if (!button) return;
      const open = extraWindows.of('operator').length > 0;
      if (button.classList.contains('is-on') !== open) { button.classList.toggle('is-on', open); presenterMore.markBusy(); }
    },
    /** More › Operator window…: opens it, or brings the open one forward. */

    /* ---- The operator window (view 'operator') ---- */
    /** "14:03:21" of a time in milliseconds (the computer's clock, 24 hours). */
    clockText(ms) {
      const date = new Date(ms), pad = number => String(number).padStart(2, '0');
      return pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds());
    },
    /** Builds the screen and keeps it going. */
    setUp() {
      const saved = storage.read(this.KEY) || {};
      this.settings = { beep: saved.beep === true };
      const box = this.box = document.createElement('div');
      box.className = 'operator';
      box.innerHTML =
        '<header class="op-top"><div class="op-where"><small data-ui="operator.slideLabel"></small><b class="op-slide">–</b></div>' +
          '<span class="op-flag op-flag-lost" role="status" hidden data-ui="operator.lost"></span>' +
          '<label class="op-beep"><input type="checkbox" class="op-beep-box"> <span data-ui="operator.beep"></span></label>' +
          '<div class="op-clock">--:--:--</div></header>' +
        '<main class="op-main"><section class="op-now"><h2 data-ui="operator.now"></h2><ul class="op-cards"></ul><p class="op-quiet"></p></section>' +
          '<section class="op-next"><h2 data-ui="operator.next"></h2><ol class="op-upcoming"></ol><p class="op-quiet-next" data-ui="operator.nothingNext" hidden></p></section></main>' +
        '<section class="op-log"><div class="op-log-head"><h2 data-ui="operator.log"></h2><button type="button" class="op-copy" data-ui="operator.copyLog"></button></div>' +
          '<ol class="op-log-list"></ol><p class="op-log-empty" data-ui="operator.logEmpty"></p></section>';
      deck.appendChild(box);
      applyInterfaceTexts(box);
      const beep = box.querySelector('.op-beep-box');
      beep.checked = this.settings.beep;
      beep.addEventListener('change', () => { this.settings.beep = beep.checked; storage.write(this.KEY, this.settings); beep.blur(); if (beep.checked) this.tone(660, .12); });
      box.querySelector('.op-copy').addEventListener('click', event => { event.currentTarget.blur(); this.copyLog(); });
      box.addEventListener('click', event => {
        const button = event.target.closest('.op-ack');
        if (!button) return;
        button.disabled = true;
        sendToPeer('cue-ack', { id: button.dataset.id, phase: button.dataset.phase });
      });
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
    /** A short sound (the operator ticked Beep): stand by, go. */
    tone(frequency, seconds) {
      try {
        const context = this.audio || (this.audio = new (window.AudioContext || window.webkitAudioContext)());
        const oscillator = context.createOscillator(), gain = context.createGain();
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(.15, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + seconds);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + seconds + .02);
      } catch (e) { /* no sound here */ }
    },
    /** The log as text, one line each: "14:03:21  GO  Sound: intro music". */
    logText() {
      const names = { standby: 'operator.eventStandby', go: 'operator.eventGo', 'ack-standby': 'operator.eventReady', 'ack-go': 'operator.eventDone', missed: 'operator.eventMissed' };
      return ((this.data && this.data.log) || []).map(line => this.clockText(line.at) + '  ' + ui(names[line.event] || 'operator.eventGo') + '  ' + line.kind + (line.text ? ': ' + line.text : '')).join('\n');
    },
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
    refresh() {
      const box = this.box;
      if (!box) return;
      const data = this.data, nowMs = Date.now();
      this.put('clock', this.clockText(nowMs), text => { box.querySelector('.op-clock').textContent = text; });
      const lost = !data ? false : (!peerWindow() || performance.now() - this.receivedAt > this.STALE_MS);
      this.put('lost', lost, value => { box.querySelector('.op-flag-lost').hidden = !value; box.classList.toggle('is-stale', value); });
      if (!data) {
        this.put('none', 'waiting', () => { box.querySelector('.op-quiet').textContent = ui(peerWindow() ? 'operator.waiting' : 'operator.noPresenter'); box.querySelector('.op-quiet').hidden = false; });
        return;
      }
      this.put('slide', data.slide.number + '/' + data.slide.total + '|' + data.slide.title, () => { box.querySelector('.op-slide').textContent = ui('operator.slideOf', { number: data.slide.number, total: data.slide.total }) + ' · ' + data.slide.title; });
      const active = data.cues.filter(cue => cue.state === 'go' || cue.state === 'standby').sort((a, b) => (a.state === 'go' ? 0 : 1) - (b.state === 'go' ? 0 : 1));
      const upcoming = data.cues.filter(cue => cue.state === 'wait').slice(0, 8);
      const signature = JSON.stringify([active.map(cue => [cue.id, cue.state, cue.ackStandby, cue.ackGo]), upcoming.map(cue => cue.id), data.cues.length]);
      this.put('cues', signature, () => {
        const cards = box.querySelector('.op-cards');
        cards.replaceChildren(...active.map(cue => this.card(cue)));
        const quiet = box.querySelector('.op-quiet');
        quiet.hidden = active.length > 0;
        quiet.textContent = ui(data.cues.length ? 'operator.nothingNow' : 'operator.noCues');
        const list = box.querySelector('.op-upcoming');
        list.replaceChildren(...upcoming.map(cue => {
          const item = document.createElement('li');
          item.innerHTML = '<b></b> <span></span><small></small>';
          item.querySelector('b').textContent = cue.kind;
          item.querySelector('span').textContent = cue.text;
          item.querySelector('small').textContent = cue.slide + ' · ' + cue.when;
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
          item.querySelector('time').textContent = this.clockText(line.at);
          item.querySelector('i').textContent = ui(names[line.event] || 'operator.eventGo');
          item.querySelector('b').textContent = line.kind;
          item.querySelector('span').textContent = line.text;
          return item;
        }));
        box.querySelector('.op-log-empty').hidden = lines.length > 0;
        const newest = lines.length ? lines[lines.length - 1] : null;
        if (!this.primed) { this.primed = true; this.heard = newest ? newest.n : 0; }   // (what was there when the window opened makes no sound)
        else if (newest && newest.n > this.heard) {   // (a new stand by or go: a sound when Beep is ticked)
          if (this.settings.beep && (newest.event === 'standby' || newest.event === 'go')) { this.tone(newest.event === 'go' ? 880 : 520, .22); if (newest.event === 'go') setTimeout(() => this.tone(880, .22), 300); }
          this.heard = newest.n;
        }
      });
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
      if (go && cue.ackStandby) { const note = document.createElement('small'); note.textContent = ui('operator.readyAt', { time: this.clockText(cue.ackStandby) }); answer.appendChild(note); }
      if (ack) { const done = document.createElement('span'); done.className = 'op-acked'; done.textContent = ui(go ? 'operator.doneAt' : 'operator.readyAt', { time: this.clockText(ack) }); answer.appendChild(done); }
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

  /* ---- The broadcast overlay (round 34B; js 12c broadcastOverlay) ----
     More › Broadcast overlay… (?view=overlay): a window made to be captured (OBS and others: window or browser capture) that shows
     only lower thirds: the speaker's name and role (data-speaker; data-speaker-roles on #deck gives the role), the chapter's
     label and, when the presenter wants them, the live captions. The presenting window decides: at a chapter's first slide (or at
     every slide, or only when asked, as the presenter chose), by a production cue of kind Lower third, or by the presenter's Show
     button; the overlay window animates it in and hides it again after the presenter's seconds (message overlay; the window
     answers overlay-ack with whether a lower third is up). Its background is transparent or a key colour (green, blue, magenta):
     B changes it, G shows the safe areas, A the side; they are kept in this browser (?bg=green overrides). Nothing is saved in the file. */
  const broadcastOverlay = {
    options: { auto: 'chapter', seconds: 8, captions: false },   // the presenting window's: kept in this browser
    OPTIONS_KEY: DECK_ID + '-deck.overlayOptions',
    optionsLoaded: false,
    lastIndex: -1,
    cueFor: -1,      // the slide whose production cue showed a lower third in this move
    shown: false,    // presenting window: whether the overlay window says a lower third is up
    // the overlay window
    box: null,
    third: null,
    hideTimer: 0,
    captionTimer: 0,
    visible: false,
    wantCaptions: false,
    settings: { bg: 'transparent', guides: false, align: 'left' },
    KEY: DECK_ID + '-deck.overlay',
    BACKGROUNDS: { transparent: 'transparent', green: '#00b140', blue: '#0047bb', magenta: '#ff00ff' },
    ALIGNS: ['left', 'center', 'right'],

    /* ---- the presenting window ---- */
    loadOptions() {
      if (this.optionsLoaded) return;
      this.optionsLoaded = true;
      const saved = storage.read(this.OPTIONS_KEY) || {};
      this.options = { auto: ['chapter', 'slide', 'off'].includes(saved.auto) ? saved.auto : 'chapter', seconds: [0, 4, 6, 8, 12, 20].includes(saved.seconds) ? saved.seconds : 8, captions: saved.captions === true };
    },
    saveOptions() { storage.write(this.OPTIONS_KEY, this.options); },
    windows() { return extraWindows.of('overlay'); },
    /** The lines of a lower third for slide `index`: the speaker with the role and the chapter's label, or the chapter alone; `custom` ("Name / Role") from a cue replaces the speaker's lines. */
    linesFor(index, custom) {
      const name = speakers.of(index), chapter = titleOf(scenes[index]);
      let first = name || chapter, second = name ? productionCues.roleOf(name) : '';
      if (custom) { const parts = custom.split(/\s+\/\s+/); first = parts[0]; second = parts.slice(1).join(' / '); }
      return { name: first, role: second, chapter: name || custom ? chapter : '', seconds: this.options.seconds };
    },
    send(payload) { this.windows().forEach(item => postToWindow(item.win, 'overlay', payload)); },
    show(lines) { this.loadOptions(); this.send(Object.assign({ cmd: 'show' }, lines)); },
    hide() { this.send({ cmd: 'hide' }); },
    /** The presenter's button: shows the lower third of the slide now, or hides it. */
    toggle() {
      this.loadOptions();
      if (this.shown) this.hide(); else this.show(this.linesFor(state.currentIndex, ''));
    },
    /** Presenting window: after a slide changed (presenterView.update): a lower third at a chapter's first slide, or at every slide, as chosen. */
    check() {
      if (sync.isAudience) return;
      const index = state.currentIndex, before = this.lastIndex;
      if (index === before) return;
      this.lastIndex = index;
      this.loadOptions();
      const cued = this.cueFor === index;   // (a production cue of this slide just showed its own lines: the automatic ones would replace them)
      this.cueFor = -1;
      if (cued || before < 0 || this.options.auto === 'off' || isBackupSlide(index) || !this.windows().length || talkPosition(index) <= talkPosition(before)) return;
      if (this.options.auto === 'chapter') {   // (a chapter starts where the title or the speaker changes)
        const previous = previousSlideIndex(index);
        if (previous >= 0 && titleOf(scenes[previous]) === titleOf(scenes[index]) && speakers.of(previous) === speakers.of(index)) return;
      }
      this.show(this.linesFor(index, ''));
    },
    /** A production cue of kind Lower third went: its text ("Name / Role") or the chapter's speaker. */
    fromCue(item) { if (this.windows().length) { this.cueFor = item.index; this.show(this.linesFor(item.index, item.cue.text)); } },
    /** The overlay window's answer: whether a lower third is up (the button follows). */
    onAck(payload) {
      this.shown = !!payload.shown;
      this.renderRow();
    },
    sendConfig(item) { postToWindow(item.win, 'overlay', { cmd: 'config', captions: this.options.captions }); },
    /** More › Broadcast overlay…: opens it, or brings the open one forward. */
    open() {
      this.loadOptions();
      extraWindows.openSingle('overlay');
    },
    /** The row under the tools (Show or Hide, when to show, for how long, captions, Close) and the mark on the More item. */
    renderRow() {
      const panel = presenter.panel;
      if (!panel) return;
      const open = this.windows().length > 0;
      const row = panel.querySelector('.presenter-overlay-row'), button = panel.querySelector('.presenter-overlay');
      if (!row || !button) return;
      row.hidden = !open;
      if (button.classList.contains('is-on') !== open) { button.classList.toggle('is-on', open); presenterMore.markBusy(); }
      if (!open) { this.shown = false; return; }
      const label = ui(this.shown ? 'overlay.hide' : 'overlay.show'), show = panel.querySelector('.presenter-overlay-show');
      if (show.textContent !== label) show.textContent = label;
    },
    setUpPanel(panel) {
      this.loadOptions();
      const auto = panel.querySelector('.presenter-overlay-auto'), seconds = panel.querySelector('.presenter-overlay-seconds'), captions = panel.querySelector('.presenter-overlay-captions');
      auto.value = this.options.auto;
      seconds.value = String(this.options.seconds);
      captions.checked = this.options.captions;
      auto.addEventListener('change', () => { this.options.auto = auto.value; this.saveOptions(); auto.blur(); });
      seconds.addEventListener('change', () => { this.options.seconds = Number(seconds.value); this.saveOptions(); seconds.blur(); });
      captions.addEventListener('change', () => {
        this.options.captions = captions.checked;
        this.saveOptions();
        captions.blur();
        this.windows().forEach(item => this.sendConfig(item));
        if (captions.checked && !liveCaptions.on) liveCaptions.start();   // (the captions need the microphone: they start here)
      });
      panel.querySelector('.presenter-overlay-show').addEventListener('click', event => { event.currentTarget.blur(); this.toggle(); });
      panel.querySelector('.presenter-overlay-close').addEventListener('click', event => {
        event.currentTarget.blur();
        this.windows().forEach(item => extraWindows.closeWindow(item));
      });
      this.renderRow();
    },

    /* ---- the overlay window (view 'overlay') ---- */
    setUp() {
      const saved = storage.read(this.KEY) || {};
      const asked = new URLSearchParams(location.search).get('bg') || '';
      this.settings = { bg: hasOwn(this.BACKGROUNDS, asked) ? asked : hasOwn(this.BACKGROUNDS, saved.bg) ? saved.bg : 'transparent', guides: saved.guides === true, align: this.ALIGNS.includes(saved.align) ? saved.align : 'left' };
      root.classList.add('is-overlay-window');
      const box = this.box = document.createElement('div');
      box.className = 'overlay';
      box.innerHTML =
        '<div class="ov-guides" hidden aria-hidden="true"></div>' +
        '<div class="ov-third" aria-live="polite"><span class="ov-chapter"></span><div class="ov-plate"><b class="ov-name"></b><span class="ov-role"></span></div></div>' +
        '<div class="ov-caption" hidden></div>' +
        '<div class="ov-help" hidden data-ui="overlay.help"></div>';
      deck.appendChild(box);
      applyInterfaceTexts(box);
      this.third = box.querySelector('.ov-third');
      this.applyLook();
    },
    /** The background, the safe-area guides and the side, as set. */
    applyLook() {
      const settings = this.settings, box = this.box;
      root.style.setProperty('--ov-page', this.BACKGROUNDS[settings.bg]);
      box.dataset.bg = settings.bg;
      box.dataset.align = settings.align;
      box.querySelector('.ov-guides').hidden = !settings.guides;
      box.classList.toggle('has-captions', this.wantCaptions);
    },
    /** The presenter's message: show, hide or config. */
    receive(payload) {
      if (!this.box) return;
      if (payload.cmd === 'config') { this.wantCaptions = !!payload.captions; if (!this.wantCaptions) this.caption(''); this.applyLook(); }
      else if (payload.cmd === 'hide') this.hideThird();
      else if (payload.cmd === 'show') this.showThird(payload);
    },
    /** Brings a lower third in (one already up goes out first); it goes out again by itself after `seconds` (0: stays). */
    showThird(lines) {
      clearTimeout(this.hideTimer);
      if (this.visible) {
        this.hideThird();
        this.hideTimer = setTimeout(() => this.showThird(lines), 650);
        return;
      }
      const third = this.third;
      third.querySelector('.ov-chapter').textContent = lines.chapter || '';
      third.querySelector('.ov-chapter').hidden = !lines.chapter;
      third.querySelector('.ov-name').textContent = lines.name || '';
      third.querySelector('.ov-role').textContent = lines.role || '';
      third.querySelector('.ov-role').hidden = !lines.role;
      forceReflow(third);
      third.classList.add('is-in');
      this.visible = true;
      setTimeout(() => sendToPeer('overlay-ack', { shown: true }), 0);   // (after the message that asked has been handled)
      if (lines.seconds > 0) this.hideTimer = setTimeout(() => this.hideThird(), lines.seconds * 1000);
    },
    hideThird() {
      clearTimeout(this.hideTimer);
      if (!this.visible) { setTimeout(() => sendToPeer('overlay-ack', { shown: false }), 0); return; }   // (nothing was up: the presenter's button still hears so, e.g. after this window was reloaded)
      this.third.classList.remove('is-in');
      this.visible = false;
      setTimeout(() => sendToPeer('overlay-ack', { shown: false }), 0);
    },
    /** A line of live captions (an empty text clears it); it goes by itself after a silence. */
    caption(text) {
      if (!this.box) return;
      const bar = this.box.querySelector('.ov-caption');
      bar.textContent = this.wantCaptions ? String(text || '') : '';
      bar.hidden = !bar.textContent;
      clearTimeout(this.captionTimer);
      if (!bar.hidden) this.captionTimer = setTimeout(() => { bar.hidden = true; }, CONFIG.captions.hideAfterMs);
    },
    /** B background, G guides, A side, ? help; true when the key was used (no key moves a slide here). */
    onKey(event) {
      if (!this.box || event.ctrlKey || event.metaKey || event.altKey) return false;
      const key = event.key.toLowerCase(), settings = this.settings;
      if (key === 'b') { const names = Object.keys(this.BACKGROUNDS); settings.bg = names[(names.indexOf(settings.bg) + 1) % names.length]; }
      else if (key === 'g') settings.guides = !settings.guides;
      else if (key === 'a') settings.align = this.ALIGNS[(this.ALIGNS.indexOf(settings.align) + 1) % this.ALIGNS.length];
      else if (key === '?' || key === 'h') { const help = this.box.querySelector('.ov-help'); help.hidden = !help.hidden; return true; }
      else return false;
      event.preventDefault();
      storage.write(this.KEY, settings);
      this.applyLook();
      return true;
    },
  };

  /* ---- What each window kind does (round 38A): the rest of its row in WINDOW_KINDS (section 5), set here because the parts are only in a copy with the presenter view ----
       receive / reply  the messages the window takes, and what the presenter does with its replies (see the table)
       state            the presenter sends it its state: when it says hello, when it shows a sign of life, at a Resync
       greet            more for a window that says hello (it has just loaded)
       setUp, key, answer, onCaption   in the window itself: its page, its keys (true when one was used), what its pong adds, its caption line */
  const sendConfidence = item => postToWindow(item.win, 'confidence', extraWindows.payload());
  Object.assign(WINDOW_KINDS.split, { setUp: () => splitHost.setUp() });
  Object.assign(WINDOW_KINDS.confidence, { receive: { confidence: payload => confidenceMonitor.receive(payload) }, state: sendConfidence, setUp: () => confidenceMonitor.setUp() });
  Object.assign(WINDOW_KINDS.prompter, {
    receive: { confidence: payload => prompter.receive(payload), prompter: payload => prompter.command(payload) },
    reply: { 'prompter-ack': (item, payload) => { item.prompterPaused = !!payload.paused; extraWindows.renderPrompterRow(); } },   // (the teleprompter paused or resumed: round 32)
    state: sendConfidence, setUp: () => prompter.setUp(), key: event => prompter.onKey(event), answer: () => prompter.answer(),
  });
  Object.assign(WINDOW_KINDS.operator, {
    receive: { cues: payload => operatorDesk.receive(payload) }, reply: { 'cue-ack': (item, payload) => operatorDesk.onAck(payload) },   // (the operator answered a stand by or a go, round 34B)
    state: item => operatorDesk.sendTo(item), setUp: () => operatorDesk.setUp(), key: event => operatorDesk.onKey(event),
  });
  Object.assign(WINDOW_KINDS.overlay, {
    receive: { overlay: payload => broadcastOverlay.receive(payload) }, reply: { 'overlay-ack': (item, payload) => broadcastOverlay.onAck(payload) },   // (a lower third came up or went, round 34B)
    greet: item => { broadcastOverlay.sendConfig(item); broadcastOverlay.onAck({ shown: false }); },   // (a window that says hello has just loaded: no lower third is up in it)
    setUp: () => broadcastOverlay.setUp(), key: event => broadcastOverlay.onKey(event), onCaption: text => broadcastOverlay.caption(text),
  });
/* PRESENTER-ONLY-END */
