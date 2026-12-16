//@ Section 8: curtainCall, the audience window's short thank-you summary (minutes presented, slides shown) when the talk ends; run-time only.
//@ uses: talkEnd, sync, stage, motion, paceTracker, timePlan, scenes, mainSlideCount, isBackupSlide, ui, escapeHtml
//@ where: shared
  /* ---- Curtain call ----
     When the grid of the end opens in the audience window, a small card says how long the talk took and how many slides were
     shown, stays about 2 s (1.2 s with reduced motion), and fades into the grid under it. Made at run time, never saved; it is
     over the stage's own layer, so nothing else moves. The numbers come with the `talkend` message from the presenting window. */
  const curtainCall = {
    element: null,
    timer: 0,
    playedMs: -1,   // the talk time of the card shown last: the same talk's grid reopening shows no second card
    SHOW_MS: 2000,      // how long the card stays
    SHOW_REDUCED_MS: 1200,   // the same with reduced motion (no fade)

    /** How many slides of the talk were on show for a moment (the presenting window counts them). */
    slidesShown() {
      let shown = 0;
      for (let index = 0; index < mainSlideCount; index++) if (!isBackupSlide(index) && paceTracker.spentOn(index) > 0) shown++;
      return shown;
    },
    /** The chapter that finished furthest ahead of its plan, { title, aheadMs }, or null when none finished clearly early (at least 15 s and 10 percent). */
    bestChapter() {
      const runs = [];
      for (let index = 0; index < mainSlideCount; index++) {
        if (isBackupSlide(index)) continue;
        const title = scenes[index].getAttribute('data-title') || scenes[index].dataset.name, last = runs[runs.length - 1];
        if (last && last.title === title) last.indexes.push(index); else runs.push({ title, indexes: [index] });
      }
      let best = null;
      runs.forEach(run => {
        const planned = run.indexes.reduce((sum, at) => sum + timePlan.durationMs(at), 0), used = run.indexes.reduce((sum, at) => sum + paceTracker.spentOn(at), 0), ahead = planned - used;
        if (used > 0 && planned > 0 && ahead >= 15000 && ahead >= planned * 0.1 && (!best || ahead > best.aheadMs)) best = { title: run.title, aheadMs: ahead };
      });
      return best;
    },
    /** Shows the card for a `talkend` message { ms, shown, best } in the audience window; nothing when there is nothing to say. */
    show(payload) {
      this.clear();
      if (!sync.isAudience || sync.view || !payload) return;
      const shown = Math.floor(Number(payload.shown)) || 0, minutes = Math.round((Number(payload.ms) || 0) / 60000);
      if (!shown || this.playedMs === payload.ms) return;
      this.playedMs = payload.ms;
      const card = document.createElement('div');
      card.className = 'curtain-call' + (motion.reduced ? ' is-still' : '');
      card.setAttribute('aria-hidden', 'true');   // (the grid's own name is what a screen reader hears)
      card.innerHTML = '<div class="curtain-call-card">' + (minutes ? '<span><b>' + minutes + '</b> ' + escapeHtml(ui(minutes === 1 ? 'curtain.minutesOne' : 'curtain.minutes')) + '</span>' : '') +
        '<span><b>' + shown + '</b> ' + escapeHtml(ui(shown === 1 ? 'curtain.slidesOne' : 'curtain.slides')) + '</span>' +
        (payload.best && payload.best.title ? '<span class="curtain-call-best">' + escapeHtml(ui('curtain.best', { title: String(payload.best.title).slice(0, 60), minutes: Math.max(1, Math.round((Number(payload.best.aheadMs) || 0) / 60000)) })) + '</span>' : '') + '</div>';
      stage.appendChild(card);
      this.element = card;
      void card.offsetWidth;
      card.classList.add('is-on');
      this.timer = setTimeout(() => { if (this.element === card) this.fade(card); }, motion.reduced ? this.SHOW_REDUCED_MS : this.SHOW_MS);
    },
    /** Fades the card out (at once with reduced motion), then takes it away. */
    fade(card) {
      if (motion.reduced) { this.clear(); return; }
      card.classList.remove('is-on');
      this.timer = setTimeout(() => { if (this.element === card) this.clear(); }, 700);
    },
    /** Takes the card away now. */
    clear() {
      clearTimeout(this.timer);
      if (this.element) this.element.remove();
      this.element = null;
    },
  };

