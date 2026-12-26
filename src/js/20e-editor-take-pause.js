//@ Section 20e: takeRecorder, continued: the 3-2-1 before a recording and its Cancel, and Pause and Resume (the paused time is in no video, length or cue).
//@ inside: const takeRecorder = { ... } (from 20e-editor-take)
//@ uses: countDown, takeHoldTalk, deck, runSafely (from 17-editor-narration, 20e-editor-take-window, 02-state, 03-helpers)
//@ where: editor-only
    /* ---- The count-in, and Pause ---- */
    /** 3, 2, 1 in the bar while the talk waits at the slide; then the count goes and has left the shared picture before this ends. False when it was cancelled. */
    async countIn(current) {
      this.phase = 'counting';
      const held = current.held = takeHoldTalk(), goesOn = () => this.current === current;
      this.showBar();
      if (!await countDown(left => { this.count = left; this.renderBar(); }, goesOn)) return false;
      this.count = 0;
      this.renderBar();
      held.back();
      await new Promise(done => setTimeout(done, this.SETTLE_MS));
      if (!goesOn()) return false;
      current.held = held.free();
      return true;
    },
    /** Cancel (the button, Esc, the share or the tab ended) during the count: nothing was recorded, so the Start card comes back, or after a retake the list with the whole take. */
    cancelCount() {
      if (this.phase !== 'counting') return;
      const current = this.current;
      this.current = null;
      this.count = 0;
      this.phase = 'idle';
      current.held = current.held.free();
      this.composer = this.composer?.stop();
      deck.classList.remove('is-take-recording');
      this.removeBar();
      current.letGo();
      if (current.cut) { this.showList(); return; }
      this.release();
      this.showStart();
    },
    /** How long `current` has recorded, in ms: the time it was paused does not count. */
    passed(current) { return Math.max(0, (current.pausedAt ?? performance.now()) - current.started); },
    /** Pause (once video records): the recorder and the clock stop, the talk waits, and what is recorded goes to the store at once. */
    pause() {
      const current = this.current;
      if (this.phase !== 'recording' || !current.begun || current.pausedAt != null) return;
      this.mark();
      try { current.recorder.pause(); } catch (error) { return; }   // (it has just stopped: finish follows)
      current.pausedAt = performance.now();
      current.held = takeHoldTalk();
      try { current.recorder.requestData(); } catch (error) { /* it comes with the next piece */ }   // (a tab closed while paused loses nothing)
      this.tick();
      this.renderBar();
    },
    /** Resume: the talk is at the slide and click where it paused, and the recorder goes on. A moment later when the picture must change first (the tucked bar goes, or the slide comes back). */
    resume() {
      const current = this.current;
      if (this.phase !== 'recording' || current.pausedAt == null || current.resuming) return;
      current.resuming = true;
      if (this.bar?.contains(document.activeElement)) document.activeElement.blur();   // (Space is the talk's again)
      const moved = current.held.back();
      this.renderBar();
      if (moved || this.options?.shape === 'shorts') setTimeout(() => runSafely('take', () => this.goOn(current)), this.SETTLE_MS); else this.goOn(current);
    },
    /** The recorder goes on after a pause; the pause is left out of the clock and noted for the subtitles. */
    goOn(current) {
      if (this.current !== current || this.phase !== 'recording') return;   // (stopped meanwhile)
      try { current.recorder.resume(); } catch (error) { return; }   // (it has just stopped: finish follows)
      const length = performance.now() - current.pausedAt;
      current.segment.pauses = [...(current.segment.pauses || []), [Math.round(this.passed(current)), Math.round(length)]];
      current.started += length;
      current.pausedAt = null;
      current.resuming = false;
      current.held = current.held.free();
      this.mark();
      this.tick();
      this.renderBar();
    },

