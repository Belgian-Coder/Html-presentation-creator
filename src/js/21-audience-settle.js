//@ Section 21: slideSettle, the audience window's side of the ready light (round 256): when its slide or click has finished building it tells the presenting window, whose presenter view lights it (through presenterSlideBuilding)
//@ uses: sync, stage, state, currentScene, motion, CONFIG, sendToPeer, presenterSlideBuilding (from 05-sync, 02-state, 03-helpers, 01-config, 10-presenter-bridges)
//@ where: shared
  /* ---- Ready to advance (round 256): every slide or click change passes sendToPeer('go' / 'step') or followPeerStep, in both windows. The presenting
     window then shows "building" (amber); the audience window (the main one, not an extra window) waits until the animations and transitions it
     started have ended, at most CONFIG.presenter.readyMaxMs, and answers `settled { name, step }` (teal). Less motion: settled at once. ---- */
  const slideSettle = {
    token: 0,   // (the change being watched: a newer change makes an older answer stale)
    timer: 0,
    POLL_MS: 80,   // how often the running animations are asked again
    /** A slide or click changed in this window. */
    moved() {
      if (!sync.isAudience) { presenterSlideBuilding(); return; }
      if (!sync.view) this.watch();
    },
    /** The finite animations and transitions running on the stage now (the slide's entrance, its click, the transition between slides); a paused one (a part a glide holds) builds nothing. */
    running() {
      try { return stage.getAnimations({ subtree: true }).filter(animation => animation.playState === 'running' && Number.isFinite(animation.effect.getComputedTiming().endTime)); } catch (error) { return []; }
    },
    /** Watches the change: two frames later (its animations have started) it asks every POLL_MS until none runs, then says `settled`. */
    watch() {
      const token = ++this.token;
      clearTimeout(this.timer);
      const say = () => {
        if (token !== this.token) return;
        this.token++;   // (said once: a wait that ends later says nothing)
        clearTimeout(this.timer);
        const scene = currentScene();
        if (scene) sendToPeer('settled', { name: scene.dataset.name, step: state.step });
      };
      const wait = () => {
        if (token !== this.token) return;
        if (motion.reduced || !this.running().length) { say(); return; }
        setTimeout(wait, this.POLL_MS);   // (asked again, not awaited: an animation a glide pauses on the way never finishes; what starts when another ends is waited for too)
      };
      this.timer = setTimeout(say, CONFIG.presenter.readyMaxMs);   // (the cap: a long count or a slow chain never keeps the light amber)
      requestAnimationFrame(() => requestAnimationFrame(wait));
    },
  };
