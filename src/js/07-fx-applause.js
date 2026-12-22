//@ Effects: applause meter (the room claps, the microphone level fills a gauge live with a peak mark, the next click stamps "Loudest: 87")
//@ uses: effects, effectSend, fxRuntimeVars, chartPart, listenToLevel, microphone, sync, scenes, currentScene, motion, isCalmMotion, revealStepOf, clamp, setPlainText, slideText, markSlideText (from 07-effects-registry, 07-chart-helpers, 03-helpers, 16-microphone, 05-sync, 02-state, 04b-languages, 03-helpers-data)
//@ where: shared
  /* ---- fx-applause: "Clap if you agree" ----
     As written (editor, thumbnails, print, still copies) the gauge stands at the sample in .applause-value (87) and the stamp shows it.
     Live, the presenting window asks for the microphone when the slide comes (never before, never on another slide), and the room's loudness
     (listenToLevel, Web Audio on this computer: nothing is recorded or sent anywhere) fills the gauge with a mark at the loudest moment. The
     click of the stamp (its data-reveal-step) freezes the loudest moment and shows it as a stamp; the microphone is let go then. Back to before
     that click starts a new round. The audience window gets the level by effectSend (about 14 times a second) and the final number. With calm
     or reduced motion the gauge only grows with the loudest moment (no jumping) and the stamp comes without its bounce. */
  const APPLAUSE = { sendEveryMs: 70, fall: 0.9, curve: 1.4 };

  /** A microphone level (0 to 1) as the gauge's part (0 to 1): a gentle curve, so a quiet room stays low and loud applause is near the top. */
  function applausePart(level) { return Math.pow(clamp(Number(level) || 0, 0, 1), APPLAUSE.curve); }
  /** A gauge part (0 to 1) as the number on the stamp (0 to 100). */
  function applauseScore(part) { return Math.round(clamp(Number(part) || 0, 0, 1) * 100); }
  /** The sample number written in the element (0 to 100; 87 when there is none). */
  function applauseSample(el) {
    const node = el.querySelector('.applause-value'), number = parseInt(node ? node.textContent : '', 10);
    return Number.isFinite(number) ? clamp(number, 0, 100) : 87;
  }

  const applauseMeter = {
    /** True for an element of a live slide (a still copy shows the sample). */
    isLive(el) { return scenes.includes(el.closest('section.scene')); },
    /** The click that stamps the result (the stamp's data-reveal-step; 1 when it has none). */
    stampStep(el) { const stamp = el.querySelector('.applause-stamp'); return stamp ? revealStepOf(stamp) || 1 : 1; },
    /** True while the gauge must not jump (calm or reduced motion). */
    calm() { return motion.reduced || isCalmMotion(); },
    /** Live: the moving fill, the peak mark, the live number on the stamp and the status line. A still copy: the sample's gauge. */
    build(el) {
      fxRuntimeVars(el, { '--applause-sample': String(applauseSample(el) / 100) });
      if (!this.isLive(el)) { el.classList.remove('is-measured', 'is-silent', 'is-listening', 'is-needs-mic', 'is-stamped'); return; }   // (a copy of a live slide shows the sample again)
      el.classList.add('is-measured');
      const meter = el.querySelector('.applause-meter') || el;
      meter.appendChild(chartPart('span', 'applause-fill'));
      meter.appendChild(chartPart('span', 'applause-peak'));
      const value = el.querySelector('.applause-value');
      const result = chartPart('b', 'applause-result');
      if (value) value.after(result); else (el.querySelector('.applause-stamp') || el).appendChild(result);
      if (!sync.isAudience) {
        const status = chartPart('p', 'applause-msg');
        status.removeAttribute('aria-hidden');
        status.setAttribute('role', 'status');
        el.appendChild(status);
      }
      const kept = el._ap || {};
      el._ap = { shown: 0, peak: 0, final: kept.final === undefined ? null : kept.final, stop: null, mic: null, sentAt: 0, token: 0 };
      this.draw(el);
    },
    /** The slide comes: a new round (the microphone is asked here, in the presenting window); with Back the last result stays. */
    enter(el, scene, info) {
      const ap = el._ap;
      if (!ap) return;
      const kept = el._apKept;
      el._apKept = null;
      if (!(info && info.showEndState)) { ap.shown = 0; ap.peak = 0; ap.final = null; }
      else if (kept) { ap.final = kept.score; ap.peak = ap.shown = kept.peak; }
      this.draw(el);
    },
    /** A stamped result, for a window that joins later and a reload (effectRuns). */
    kept(el) { const ap = el._ap; return ap && ap.final !== null ? { score: ap.final, peak: ap.peak } : null; },
    /** Takes a kept result back, at the next enter. */
    keep(el, data) { if (Number.isFinite(data.score) && Number.isFinite(data.peak)) el._apKept = { score: data.score, peak: data.peak }; },
    /** A click: at the stamp's click the loudest moment is frozen and the microphone let go; before it the gauge listens. */
    step(el, step) {
      const ap = el._ap;
      if (!ap) return;
      if (step >= this.stampStep(el)) {
        this.stopListening(el);
        if (ap.final === null) ap.final = applauseScore(ap.peak);
        ap.shown = ap.peak;
        if (!sync.isAudience) effectSend(el, { kind: 'result', score: ap.final, peak: ap.peak });
      } else {
        if (ap.final !== null) { ap.final = null; ap.peak = 0; ap.shown = 0; }   // (Back before the stamp: a new round)
        if (!sync.isAudience && el.closest('section.scene') === currentScene()) this.listen(el);
      }
      el.classList.toggle('is-stamped', ap.final !== null);
      this.draw(el);
    },
    /** The slide goes: the microphone is let go. */
    leave(el) { this.stopListening(el); },
    /** Asks for the microphone (once a round) and follows its level. */
    async listen(el) {
      const ap = el._ap;
      if (!ap || ap.stop || ap.mic || ap.asking) return;
      const token = ++ap.token;
      ap.asking = true;
      this.say(el, slideText('applause.asking'));
      const stream = await microphone.open();
      if (token !== ap.token) { if (stream) microphone.close(stream); return; }   // (stopped meanwhile: a newer request may be asking)
      ap.asking = false;
      if (el.closest('section.scene') !== currentScene() || ap.final !== null) { if (stream) microphone.close(stream); this.say(el, ''); return; }   // (the slide or the click went while the browser asked)
      if (!stream) { this.say(el, slideText('applause.noMic')); this.retryButton(el); return; }
      ap.mic = stream;
      el.classList.add('is-listening');
      this.say(el, '');
      ap.stop = listenToLevel(stream, level => this.hear(el, level));
    },
    /** Without a microphone: an Allow microphone button (Try again after a refusal) in the status line, which sits inside the empty gauge, asks once more (the next say() removes it). */
    retryButton(el) {
      const status = el.querySelector('.applause-msg'), ap = el._ap;
      if (!status || !ap) return;
      const again = document.createElement('button'), icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      again.type = 'button';
      again.className = 'applause-retry';
      again.setAttribute('data-fx-runtime', '');
      icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
      again.append(icon, slideText(ap.refused ? 'applause.retry' : 'applause.allow'));
      markSlideText(again);   // (words on the slide: in the slides' language, round 302)
      ap.refused = true;
      again.addEventListener('click', () => this.listen(el));
      status.append(again);
      el.classList.add('is-needs-mic');
    },
    /** Stops following the microphone and lets it go. */
    stopListening(el) {
      const ap = el._ap;
      if (!ap) return;
      ap.token++;
      if (ap.asking) { ap.asking = false; this.say(el, ''); }
      if (ap.stop) ap.stop();
      if (ap.mic) microphone.close(ap.mic);
      ap.stop = ap.mic = null;
      el.classList.remove('is-listening');
    },
    /** One level of the microphone: the gauge (falling back slowly), the loudest moment, and now and then the audience window. */
    hear(el, level) {
      const ap = el._ap, part = applausePart(level);
      ap.peak = Math.max(ap.peak, part);
      ap.shown = this.calm() ? ap.peak : Math.max(part, ap.shown * APPLAUSE.fall);
      this.draw(el);
      const now = performance.now();
      if (now - ap.sentAt >= APPLAUSE.sendEveryMs) { ap.sentAt = now; effectSend(el, { kind: 'level', shown: ap.shown, peak: ap.peak }); }
    },
    /** The presenting window's level or result, in the audience window. */
    message(el, data) {
      const ap = el._ap;
      if (!ap || !data || !sync.isAudience) return;
      if (data.kind === 'level' && ap.final === null) { ap.peak = clamp(Number(data.peak) || 0, 0, 1); ap.shown = this.calm() ? ap.peak : clamp(Number(data.shown) || 0, 0, 1); }
      if (data.kind === 'result') { ap.peak = clamp(Number(data.peak) || 0, 0, 1); ap.shown = ap.peak; ap.final = clamp(Math.round(Number(data.score) || 0), 0, 100); el.classList.add('is-stamped'); }
      this.draw(el);
    },
    /** Draws the fill, the peak mark and the number. */
    draw(el) {
      const ap = el._ap;
      if (!ap) return;
      const fill = el.querySelector('.applause-fill'), peak = el.querySelector('.applause-peak'), result = el.querySelector('.applause-result');
      if (fill) fill.style.setProperty('--applause-level', ap.shown.toFixed(3));
      if (peak) { peak.style.setProperty('--applause-peak', ap.peak.toFixed(3)); peak.hidden = !(ap.peak > 0); }
      if (result) setPlainText(result, String(ap.final === null ? applauseScore(ap.peak) : ap.final));
      el.classList.toggle('is-silent', ap.final === 0);   // (a round with no sound: the stamp stays away)
    },
    /** The status line of the presenting window (asking, no microphone). */
    say(el, text) { const status = el.querySelector('.applause-msg'); if (status) markSlideText(status).textContent = text; el.classList.remove('is-needs-mic'); },
  };

  effects.push({
    name: 'applause',
    selector: '.fx-applause',
    canvasDrawing: true,
    build: el => applauseMeter.build(el),
    enter: (el, scene, info) => applauseMeter.enter(el, scene, info),
    step: (el, step) => applauseMeter.step(el, step),
    leave: el => applauseMeter.leave(el),
    message: (el, data) => applauseMeter.message(el, data),
    kept: el => applauseMeter.kept(el),
    keep: (el, data) => applauseMeter.keep(el, data),
    settled: () => true,
  });
