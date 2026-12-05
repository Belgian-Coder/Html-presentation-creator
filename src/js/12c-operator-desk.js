//@ Section 12c: operatorDesk, the production cues at the desk and the operator window.
//@ uses: DECK_ID, deck, productionCues, talkRoutes, runSkips, isBackupSlide, isSkipped, scenes, stepsOf, sync (from 02-state, 10-speakers-cues, 10-talk-routes, 03-helpers, 05-sync, 12c-broadcast-overlay, 10-stills-print, 12c-extra-windows)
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

