//@ Section 20e: takeRecorder, continued: the 3-2-1 before a recording and its Cancel, and Pause and Resume (the paused time is in no video, length or cue).
//@ inside: const takeRecorder = { ... } (from 20e-editor-take)
//@ uses: countDown, takeHoldTalk, deck, runSafely, transcriptKeeper, liveCaptions (from 17-editor-narration, 20e-editor-take-window, 02-state, 03-helpers, 16-transcript-keeper, 16-live-captions)
//@ where: editor-only
    /* ---- The count-in, and Pause ---- */
    /** 3, 2, 1 in the bar while the talk waits at the slide; then the count goes and has left the shared picture before this ends. False when it was cancelled. */
    async countIn(current) {
      this.phase = 'counting';
      current.segment.countAt = Date.now();
      const held = current.held = takeHoldTalk(), goesOn = () => this.current === current;
      this.showBar();
      if (!await countDown(left => { this.count = left; this.renderBar(); }, goesOn)) return false;
      this.count = 0;
      if (this.bar && this.options?.shape === 'shorts') this.bar.classList.add('is-away');
      this.renderBar();
      if (held.back()) this.composer?.snap?.();
      await new Promise(done => setTimeout(done, this.SETTLE_MS));
      if (!goesOn()) return false;
      if (held.back()) this.composer?.snap?.();
      this.hearAfresh();
      current.held = held.free();
      return true;
    },
    /** Cancel (the button, Esc, the share or the tab ended) during the count: nothing was recorded, so the Start card comes back, or after a retake the list with the whole take. The share, the microphone and the camera go off: a next try asks again. */
    cancelCount() {
      if (this.phase !== 'counting') return;
      const current = this.current;
      this.current = null;
      this.count = 0;
      this.phase = 'idle';
      current.held = current.held?.free(true);
      this.composer = this.composer?.stop();
      deck.classList.remove('is-take-recording');
      this.removeBar();
      current.letGo();
      this.release();
      if (current.cut) this.showList(); else this.showStart();
    },
    /** How long `current` has recorded, in ms: the time it was paused does not count. */
    passed(current) { return Math.max(0, (current.pausedAt ?? performance.now()) - current.started); },
    /** Pause (once video records): the recorder and the clock stop, the talk waits, and Paused shows once the flushed chunk is stored (or failed). */
    pause() {
      const current = this.current;
      if (this.phase !== 'recording' || !current.begun || current.pausedAt != null) return;
      this.mark();
      try { current.recorder.pause(); } catch (error) { return; }   // (it has just stopped: finish follows)
      current.pausedAt = current.flushAsked = performance.now();
      current.flushedAt = Math.round(this.passed(current));
      const target = current.flushedAt;
      current.pausing = true;
      current.held = takeHoldTalk();
      this.holdSpeech();
      let timer = 0;
      const flushed = new Promise(resolve => {
        const finish = current.onFlush = () => { clearTimeout(timer); current.onFlush = null; resolve(); };
        timer = setTimeout(() => { if (current.onFlush === finish) finish(); }, 1000);
      });
      try { current.recorder.requestData(); } catch (error) { current.flushedAt = null; if (current.onFlush) current.onFlush(); }
      this.tick();
      this.renderBar();
      return flushed.then(() => current.writes).then(() => {
        if (this.current !== current || this.phase !== 'recording' || current.pausedAt == null || !current.pausing || current.resuming) return;   // (Resume by key came first: the bar follows in goOn)
        current.pausing = false;
        this.tick();
        this.renderBar();
        if (current.unkept || current.noteFailed || (current.keptMs || 0) < target - 100) this.warnRecovery(current);   // (a last piece made just before the pause leaves nothing worth a warning)
      });
    },
    /** Resume: the talk is at the slide and click where it paused, and the recorder goes on. A moment later when the picture must change first (the tucked bar goes, or the slide comes back). */
    resume() {
      const current = this.current;
      if (this.phase !== 'recording' || current.pausedAt == null || current.resuming) return;
      current.resuming = true;
      if (this.bar?.contains(document.activeElement)) document.activeElement.blur();   // (Space is the talk's again)
      if (this.bar && this.options?.shape === 'shorts') this.bar.classList.add('is-away');
      const moved = current.held.back();
      if (moved) this.composer?.snap?.();
      this.renderBar();
      if (moved || this.options?.shape === 'shorts') setTimeout(() => runSafely('take', () => this.goOn(current)), this.SETTLE_MS); else this.goOn(current);
    },
    /** True for a piece made (`made`: its event's time) before Pause asked for the last one: it waited in the queue, and the end is still to come. */
    beforeFlush(current, made) { return current.flushedAt != null && made < current.flushAsked; },
    /** Pause: the transcript's line ends, and nothing is listened to until Resume or the end of the take. */
    holdSpeech() {
      if (typeof liveCaptions === 'undefined') return;
      runSafely('take', () => { if (transcriptKeeper.session) transcriptKeeper.cut(); liveCaptions.holdListening(); });
    },
    /** After a pause: the captions that are on listen again. */
    freeSpeech() { if (typeof liveCaptions !== 'undefined') runSafely('take', () => liveCaptions.listenAgain()); },
    /** The transcript's line ends here and the recognition starts again, so no line holds words of the count-in. */
    hearAfresh() {
      if (typeof transcriptKeeper === 'undefined' || !transcriptKeeper.session) return;
      runSafely('take', () => { transcriptKeeper.cut(); if (liveCaptions.on && liveCaptions.listening()) liveCaptions.listen(); });
    },
    /** The recorder goes on after a pause; the pause is left out of the clock and noted for the subtitles. */
    goOn(current) {
      if (this.current !== current || this.phase !== 'recording') return;   // (stopped meanwhile)
      if (current.held.back()) this.composer?.snap?.();
      try { current.recorder.resume(); } catch (error) { return; }   // (it has just stopped: finish follows)
      this.freeSpeech();
      current.warned = false;
      const length = performance.now() - current.pausedAt;
      current.segment.pauses = [...(current.segment.pauses || []), [Math.round(this.passed(current)), Math.round(length)]];
      current.started += length;
      current.pausedAt = null;
      current.pausing = false;
      current.resuming = false;
      current.held = current.held.free();
      this.mark();
      this.tick();
      this.renderBar();
    },

