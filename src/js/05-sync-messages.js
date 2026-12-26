//@ Section 5: window sync, receiving: messages from the other window (handlePeerMessage, applyPeerMessage), the snapshot and talkResume (a reload keeps the talk's place).
//@ uses: screenLink, demoMode, hasPresenterView, agenda, picturePopout, state, CONFIG, presenter, deck, currentScene, breakTimers, prompter, readAloud (from 02-state, 01-config, 10-timer, 03-helpers, 07-components-media, 12c-confidence-prompter, 13-settings-panel, 16c-read-aloud)
//@ where: shared
  /* ---- Messages from the other window: apply exactly what happened there ---- */
  function handlePeerMessage(event) {
    const message = event.data;
    if (!message || message.source !== MESSAGE_SOURCE || (SYNC_ORIGIN !== '*' && event.origin !== SYNC_ORIGIN)) return;
    if (message.type === 'present-from-preview') {   // the preview tab of Present from this slide asks this tab (the file's own) for the presenter view
      if (!sync.isAudience && hasPresenterView() && hasEditor() && event.source && event.source === editor.lastPreview) presentFromPreviewMessage(String(message.slide || ''), event.source);
      return;
    }
    if (message.type === 'present-from-preview-go') {   // (round 301: the file's own tab presents now: this preview tab closes)
      if (deck.hasAttribute('data-preview-copy') && event.source && event.source === window.opener) window.close();
      return;
    }
    if (message.type === 'share-rtc') { screenLink.signal(event.source, message.payload || {}); return; }   // (a shared picture's own connection, section 7; it checks who sent it)
    if (message.type === 'hello' && !sync.isAudience) screenLink.forget(event.source);
    if (extraWindowMessage(event, message)) return;   // (from an extra window of the presenter, or from the translation inside a side-by-side window: section 12c)
    let other = peerWindow();
    let relinked = false;
    if (!other && isGreeting(message.type) && !sync.isAudience && isOwnAudienceWindow(event.source)) {
      // this page was reloaded and forgot its audience window; the window it opened says hello (or that it is here): linked again
      sync.audienceWindow = other = event.source;
      relinked = true;
      adoptAudienceHold(message.payload);   // (held for longer than the kept place lasts: still held)
    }
    if (!other || event.source !== other) return;
    if (sync.isAudience) sync.lastFromPresenterAt = performance.now();   // (the presenter is there: no need to announce this window)
    if (sync.view === 'split') relayToFrames(message);   // (the translation inside the side-by-side window gets what this window gets)
    if (message.type === 'presence' && !relinked) return;   // (already linked: nothing to do)
    if (answerProtocolMessage(message)) return;
    if (ignoresPeerMessage(message.type, message.payload)) return;
    sync.applyingRemoteMessage = true;
    try {
      applyPeerMessage(message.type, message.payload || {});
      updatePresenterView();
      // a move made in the audience window also goes to the extra windows (sendToPeer is silent while a message is applied); what belongs to one window only stays out
      if (!sync.isAudience && event.source === sync.audienceWindow && isForwarded(message.type)) sendToExtraWindows(message);
    } finally {
      sync.applyingRemoteMessage = false;
    }
  }

  /** The link's own messages (hello, ping, pong, the side-by-side scale, the tech check): answers them; true when it was one. */
  function answerProtocolMessage(message) {
    if (isGreeting(message.type)) {
      if (!sync.isAudience) {
        sync.helloReceived = true;
        if (hasPresenterView()) audienceConnection.onHello();   // (the checks, section 12)
        sendSnapshot();              // the new window goes to this slide and click; this window's slide is not restarted
      }
      return true;
    }
    if (message.type === 'ping') {   // the audience window answers where it is
      if (sync.isAudience) {
        pingFrames();   // (a side-by-side window asks its translation too, and tells what it answered)
        sendToPeer('pong', { slideIndex: state.currentIndex, step: state.step, blank: isBlank(), held: audienceIsHeld(), waiting: !sync.snapshotApplied, isFullscreen: isFullscreenWindow(), seq: (message.payload || {}).seq, frame: frameAnswer(), prompter: sync.kind.answer ? sync.kind.answer() : null });
      }
      return true;
    }
    if (message.type === 'pong') {
      if (!sync.isAudience && hasPresenterView()) audienceConnection.onAnswer(message.payload || {});
      return true;
    }
    if (message.type === 'stage-scale') {   // the side-by-side window says which scale both panes use
      if (sync.view === 'frame') { sharedStageScale = Number((message.payload || {}).scale) || 0; fitStageToWindow(); }
      return true;
    }
    if (message.type === 'techcheck') {   // the Tech check's cue: the audience window shows a note and confirms, or plays the tone
      if (sync.isAudience) answerTechCheck(message.payload || {});
      return true;
    }
    if (message.type === 'techcheck-ack') {   // its confirmation, with the audience window's size
      if (!sync.isAudience) receiveTechCheckAck(message.payload || {});
      return true;
    }
    return false;
  }

  /** True when this window must not apply a message of this type now (waiting for the snapshot, held, or still loading). */
  function ignoresPeerMessage(type, payload) {
    // an audience window that waits for its snapshot takes nothing else: the snapshot has all of it (a message that came before
    // it would be applied to a slide that is about to be replaced, or twice)
    if (sync.isAudience && sync.waitingForSnapshot && !['snapshot', 'move', 'share', 'overlay'].includes(type)) return true;   // (the stream overlay's settings and lower thirds do not depend on the slide, and during a hold no snapshot comes)
    // the hold screen is up: the audience window takes no slide, click or video from the presenter until the hold ends (its snapshot then brings it to the slide)
    // (Set up OBS works during a hold too: its two words to the OBS window change no slide, and its corner marks must go)
    if (type === 'obs' && ['setup', 'marks', 'revert'].includes((payload || {}).cmd)) return !!(sync.isAudience && sync.waitingForSnapshot);
    if (audienceIsHeld() && !['demo', 'hold', 'snapshot', 'blank', 'move', 'share', 'mediacaptions', 'motion', 'calm', 'camera', 'image', 'laser', 'look', 'texts'].includes(type)) return true;
    // what the audience window does while it loads (going to its first slide) is not the presenter's: a Next pressed in
    // that moment would be undone. Its hello, which follows, puts both windows on the presenter's slide.
    if (!sync.isAudience && !sync.helloReceived) return true;
    return false;
  }

  /** Goes to the slide the other window went to (message `go`); the same slide again means "restart". */
  function followPeerSlide(scene, payload) {
    // an extra window only follows: the same slide and click again (a message that came twice) changes nothing, so a video goes on
    if (sync.kind.follows && payload.slideIndex === state.currentIndex && state.step === (payload.showEndState ? stepsOf(scene) : 0)) return;
    // the sender never sends its own slide twice, so the same slide means "restart"
    if (payload.slideIndex === state.currentIndex) {   // restart: a video starts from the beginning again
      runSafely('slide components', () => slideComponents.leave(currentScene()));
      state.currentIndex = -1;
    }
    agenda.returnTo = payload.agendaReturn || null;   // both windows know the way back to an agenda
    goToSlide(payload.slideIndex, payload.showEndState, payload.restore || undefined);
  }

  /** Shows the click step the other window showed (message `step`), when both are on the same slide. */
  function followPeerStep(scene, payload) {
    if (scene.dataset.name !== payload.slideName) return;
    const changed = state.step !== payload.step;
    state.step = payload.step;
    revealStepsBehaviour.quiet = !!payload.quiet;   // a Resync: the click is not played again (confetti, section 6)
    try { showRevealSteps(scene, payload.step); } finally { revealStepsBehaviour.quiet = false; }
    if (changed && !payload.quiet) readAloud.onStep();   // Listen to this slide stops: a click from the other window made its words old
    selfRunning.schedule();   // a click in the other window: the wait of a slide that moves on by itself starts again
    slideSettle.moved();   // (round 256: the audience window watches this click build)
  }

  /** Does in this window what a message from the other window says happened there (a slide, a click, a video, a setting). */
  /** Notes in this window's session that the talk has moved on (a reload of the audience window then shows no pill). */
  function markAudienceTalking() { if (!sync.isAudience) return; try { sessionStorage.setItem(SESSION_KEYS.audienceTalking, '1'); } catch (e) { /* no session storage */ } }
  function applyPeerMessage(type, payload) {
    const scene = currentScene();
    switch (type) {
      case 'go':
        markAudienceTalking();
        followPeerSlide(scene, payload);
        if (!sync.isAudience) rehearsals.follow();   // (a clicker in the audience window: a rehearsal books its time too)
        break;
      case 'step':
        markAudienceTalking();
        followPeerStep(scene, payload);
        if (!sync.isAudience) rehearsals.follow();
        break;
      case 'blank':
        if (!sync.isAudience && isBlank() !== !!payload.on) logPresenterEvent('blank', !!payload.on);   // (the presenter view's log)
        showBlank(payload.on, payload.white);
        break;
      case 'hold':   // the hold screen of the audience window
        if (sync.isAudience) applyAudienceHold(payload);
        break;
      case 'snapshot':
        if (sync.isAudience) applySnapshot(payload);
        break;
      case 'settled':   // the audience window's slide and click have finished building (round 256: the ready light)
        if (!sync.isAudience) presenterSlideSettled(payload);
        break;
      case 'fx-value':   // a number of an effect changed on the slide (section 7, adjustableValues)
        adjustableValues.receive(payload);
        break;
      case 'fx-message':   // an effect's own message (section 7, effectSend)
        receiveEffectMessage(payload);
        break;
      case 'motion':
        setForceMotion(!!payload.on);
        break;
      case 'calm':   // Settings › Calm motion was switched in the other window
        calmMotion.set(!!payload.on, true);
        break;
      case 'move':
        if (sync.isAudience) moveAudienceWindow(payload);
        break;
      case 'share':   // the window for screen sharing (Teams, Zoom)
        if (sync.isAudience && !sync.view) applyShareWindow(payload);
        break;
      case 'pointer':
        pointerTools.apply(payload);
        break;
      case 'laser':   // the laser dot of a Logitech Spotlight (section 12e)
        if (hasPresenterView()) devicePointer.apply(payload);
        break;
      case 'ink':   // lines drawn on a slide (section 9)
        ink.apply(payload);
        break;
      case 'image':
        imageSwaps.onPeerMessage(payload);
        break;
      case 'break':
        breakTimers.apply(payload);
        break;
      case 'media':   // a video or sound played, paused or moved in the presenter window
        mediaSync.apply(payload);
        break;
      case 'narrationmix':   // the voice of Play narrated speaks in the other window: the clips here go quiet
        narrationMix.apply(payload);
        break;
      case 'popout':   // a picture shown full screen, or closed, in the other window
        picturePopout.apply(payload);
        break;
      case 'mediacaptions':   // captions of a video or sound switched on or off in the other window
        mediaCaptions.setOn(!!payload.on, true);
        break;
      case 'route':   // a talk version chosen in the other window
        talkRoutes.choose(payload.id || payload.name || '', true);
        break;
      case 'talkend':   // the closing grid after the last slide opened or closed in the other window
        if (!sync.kind.audience) break;
        if (payload.on) { talkEnd.open(); curtainCall.show(payload); } else talkEnd.close();
        break;
      case 'runskips':   // slides left out for this run by the presenter's time recovery
        if (sync.isAudience) applyRunSkips(payload.names);
        break;
      case 'look':   // the theme and colours chosen in the other window
        colorSettings.take(payload);
        break;
      case 'texts':   // the slide texts changed in the other window
        slideTexts.take(payload.saved);
        break;
      case 'lang':   // the language of the slides chosen in the other window
        deckLanguages.choose(payload.code || '', true);
        break;
      case 'hint':   // (the projector shows no notes for the presenter: presenterHint)
        if (!sync.isAudience) showToast(String(payload.text || ''));
        break;
      case 'demo':   // Demo mode on or off (12c-demo)
        if (hasPresenterView()) demoMode.apply(payload);
        break;
      case 'demo-frame':
        if (hasPresenterView()) demoMode.frame(payload);
        break;
      case 'demo-key':   // O in the audience window: the presenting window holds the picture
        if (!sync.isAudience && hasPresenterView()) setTimeout(() => demoMode.key(payload && payload.action, payload && payload.value), 0);   // (after this message: what it tells the windows is not held back)
        break;
      case 'camera':   // the camera bubble on or off (the audience window holds the camera)
        liveCamera.fromPresenter(payload);
        break;
      case 'camera-state':   // the camera's state in the audience window
        liveCamera.fromAudience(payload);
        break;
      case 'caption':
        liveCaptions.display(payload);   // (lines: the translations, paired with the original by the presenting window)
        if (sync.kind.onCaption) sync.kind.onCaption(payload);   // (the broadcast overlay has its own caption line)
        break;
      default: {
        const take = sync.kind.receive && hasOwn(sync.kind.receive, type) && sync.kind.receive[type];   // what only some kinds of window take (their row in WINDOW_KINDS): the confidence monitor's timer, the teleprompter's command, the operator's cues, the overlay's lower third
        if (take) take(payload);
      }
    }
  }

  /** Presenter: tells the audience window (after its hello, or P while it is open, or Resync) where the talk is, in one message:
      slide, click, each video's place, black screen, the way back to an agenda, animations forced on, break timers, the changed
      numbers, the wheel seed and the talk version; the spotlight and the drawn lines follow it. Only the audience window moves. */
  function sendSnapshot(onlyWindow) {
    const scene = currentScene();
    if (!scene) return;
    const isAtEnd = state.step > 0 && state.step >= stepsOf(scene);
    const send = onlyWindow ? (type, payload) => postToWindow(onlyWindow, type, payload) : sendToPeer;   // (an extra window that just said hello gets its own snapshot)
    send('snapshot', { slideIndex: state.currentIndex, step: state.step, showEndState: isAtEnd || (scene.classList.contains('is-finished') && state.step >= stepsOf(scene)),
      blank: isBlank(), white: isWhite(), hold: holdForSnapshot(), agendaReturn: agenda.returnTo || null, motion: isMotionForced(), calm: isCalmMotion(), seed: runSeed.value, route: talkRoutes.activeId(), skips: Array.from(runSkips).map(scene => scene.dataset.name), lang: deckLanguages.code,
      media: slideComponents.mediaPlaces(scene),   // (videos and sounds of the slide: where they are, playing or paused)
      talkEnd: !!talkEnd.element,                  // (the closing grid is open: a window that joins later shows it too)
      popout: picturePopout.snapshot(),            // (a picture shown full screen)
      back: state.returnIndex,                     // (where Back on the first backup slide goes)
      breaks: breakTimers.endTimes(),              // (the countdowns go on, they do not start again)
      effects: effectRuns.list(),              // (a running exercise timer, the wheel's rounds)
      values: adjustableValues.changedList(),   // (numbers changed on the slides, section 7: the slides there start with them)
      demo: hasPresenterView() ? demoMode.snapshot() : null,   // (Demo mode, when a window or screen is chosen)
      camera: onlyWindow || !peerWindow() ? null : liveCamera.snapshot() });   // (the camera bubble: a camera running here moves to the audience window; with none it stays here)
    send('look', colorSettings.kept());   // (a window without shared storage starts with the presenter's theme and texts)
    send('texts', { saved: storage.read(CONFIG.storageKeys.slideTexts) });
    pointerTools.send();          // a spotlight that is on also shows in the new window
    ink.sendAll();                // and the lines drawn so far (section 9)
  }

  /** Audience window: the presenter's snapshot. Its slide and click show at once (no click is played again), and the
      black screen it started with stays only while the presenter's screen is black. */
  function applySnapshot(payload) {
    if (typeof payload.lang === 'string' && deckLanguages.choose(payload.lang, true)) return;   // (the presenter's language of the slides: this window reloads in it, then asks again)
    sync.snapshotApplied = true;
    sync.waitingForSnapshot = false;
    applyAudienceHold(payload.hold || { on: false }, true);   // (the hold screen: up or gone as the presenter's is; a release waits for the slide)
    if (typeof payload.seed === 'string' && payload.seed) runSeed.value = payload.seed;   // (the presenter's run: the same wheel winners)
    if (Array.isArray(payload.skips)) applyRunSkips(payload.skips);   // (slides the presenter left out for this run: before the route, so its order counts them)
    if (typeof payload.route === 'string' && payload.route !== talkRoutes.activeId()) talkRoutes.choose(payload.route, true);   // (the presenter's talk version)
    stage.classList.add('no-transitions');
    if (typeof payload.motion === 'boolean' && payload.motion !== isMotionForced()) setForceMotion(payload.motion);
    if (typeof payload.calm === 'boolean' && payload.calm !== isCalmMotion()) calmMotion.set(payload.calm, true);   // (Settings › Calm motion as the presenter has it, also when it changed under the hold screen)
    agenda.returnTo = payload.agendaReturn || null;
    if (Number.isInteger(payload.back)) state.returnIndex = payload.back;
    (Array.isArray(payload.values) ? payload.values : []).forEach(value => adjustableValues.receive(value));   // (before the slide: it starts with them)
    (Array.isArray(payload.breaks) ? payload.breaks : []).forEach(end => breakTimers.apply(end));   // (the countdown goes on from the presenter's end time)
    effectRuns.apply(payload.effects);
    if (payload.slideIndex === state.currentIndex) {   // the same slide: it starts again here
      runSafely('slide components', () => slideComponents.leave(currentScene()));
      state.currentIndex = -1;
    }
    // the slide comes as it is there (a click, the videos where they are): nothing is played again, and its animations are done
    // at once; the black screen goes only after that (and only when the presenter's screen is not black)
    goToSlide(payload.slideIndex, payload.showEndState, { step: payload.step, media: Array.isArray(payload.media) ? payload.media : null });
    if (Number.isInteger(payload.back)) state.returnIndex = payload.back;   // (again: going to a backup slide remembers this window's own last slide)
    showBlank(payload.blank, payload.white);
    ink.strokes.clear(); ink.render();   // (every line there is follows the snapshot, ink.sendAll: lines erased under the hold screen do not come back)
    if (payload.talkEnd === true && sync.kind.audience) talkEnd.open();
    if (payload.popout) picturePopout.apply(payload.popout);
    if (payload.camera) liveCamera.fromPresenter(payload.camera);
    showAudienceWaiting(false);
    keepHeldAudienceQuiet();   // (a video that started under the hold screen stops again)
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('no-transitions')));
    if (hasPresenterView()) { demoMode.apply(payload.demo); demoMode.frame(payload.demo && payload.demo.still); }
  }

  /** The way back to the agenda (agenda.returnTo, with the ones around it) by slide names, for the kept place. */
  function agendaNames(back) {
    const name = index => (scenes[index] ? scenes[index].dataset.name : '');
    return back ? { agenda: name(back.agendaIndex), first: name(back.firstIndex), until: name(back.untilIndex), outer: agendaNames(back.outer) } : null;
  }
  /** agendaNames read back; null for none, or when a slide it names is gone. */
  function agendaFromNames(kept) {
    if (!kept || typeof kept !== 'object') return null;
    const [agendaIndex, firstIndex, untilIndex] = [kept.agenda, kept.first, kept.until].map(name => scenes.findIndex(scene => scene.dataset.name === name));
    return agendaIndex < 0 || firstIndex < 0 || untilIndex < 0 ? null : { agendaIndex, firstIndex, untilIndex, outer: agendaFromNames(kept.outer) };
  }

  /* ---- A reload of the presenting window keeps the talk's place ----
     The window you present from, when it is reloaded (F5, a crash of the page): the slide's click, where each video is and
     whether it plays, the break timers' end times, whether the presenter view is open, the chapters left out for this run and whether the screen is black are
     kept in this tab's session storage when the page is left and every few seconds meanwhile (CONFIG.presenter.placeSaveMs:
     a crash gives no last word), and put back at start-up. So the videos and the break countdown go on (they do not start
     again), the presenter view is there again and the audience window, which is told by the snapshot (the black screen
     too), keeps its screen as it was. A place older than half an hour, or of another slide, is not used. */
  const talkResume = {
    /** The session storage key of the place in the talk. */
    key() { return SESSION_KEYS.talkPlace; },
    /** As the page goes: the slide, click, media places and running break timers. */
    save() {
      const scene = currentScene();
      if (sync.isAudience || !scene) return;
      if (editorIsOpen()) { try { sessionStorage.removeItem(this.key()); } catch (e) { /* no session storage */ } return; }   // (a reload while editing brings back no presenter view and no old clock)
      try {
        sessionStorage.setItem(this.key(), JSON.stringify({ slide: scene.dataset.name, step: state.step, media: slideComponents.mediaPlaces(scene), breaks: breakTimers.endTimes(), effects: effectRuns.list(), values: adjustableValues.changedList(), back: scenes[state.returnIndex] ? scenes[state.returnIndex].dataset.name : '', seed: runSeed.value, presenter: deck.classList.contains('is-presenter'), blank: isBlank(), white: isWhite(), hold: heldForResume(), agenda: agendaNames(agenda.returnTo), rehearsal: rehearsals.snapshot(), clock: presenterTimer.initialized ? presenterTimer.snapshot() : null, skips: Array.from(runSkips).map(left => left.dataset.name), savedAt: Date.now() }));
      } catch (e) { /* no session storage */ }
    },
    /** At start-up: the kept place when it fits the slide the address names and says something (a click, a video, a break,
        the presenter view open, a black screen): { step, media, presenter, blank }, else null. */
    take(index) {
      let place = null;
      try { place = parseJsonOr(sessionStorage.getItem(this.key()), null); sessionStorage.removeItem(this.key()); } catch (e) { return null; }
      const scene = scenes[index];
      if (sync.isAudience || !place || !scene || place.slide !== scene.dataset.name || !(Date.now() - place.savedAt < CONFIG.presenter.placeMaxAgeMs)) return null;
      (Array.isArray(place.breaks) ? place.breaks : []).forEach(end => breakTimers.apply(end));   // (the countdown goes on from its end time)
      if (typeof place.seed === 'string' && place.seed) runSeed.value = place.seed;   // (the same wheel winners after the reload)
      (Array.isArray(place.values) ? place.values : []).forEach(value => adjustableValues.receive(value));   // (numbers changed on the slides)
      effectRuns.apply(place.effects);
      const back = place.back ? scenes.findIndex(item => item.dataset.name === place.back) : -1;
      if (back >= 0) state.returnIndex = back;   // (Back on a backup slide still goes where you came from)
      agenda.returnTo = agendaFromNames(place.agenda);
      if (Array.isArray(place.skips) && place.skips.length) { applyRunSkips(place.skips); sendRunSkips(); }   // (round 256: the chapters left out for this run stay out; the audience window hears it, and its snapshot carries them)
      const gone = Math.max(0, (Date.now() - place.savedAt) / 1000);
      const media = (Array.isArray(place.media) ? place.media : []).map(item => ({ time: (Number(item.time) || 0) + (item.playing ? gone : 0), playing: !!item.playing }));   // (a playing video went on meanwhile)
      const step = Math.max(0, Math.round(Number(place.step) || 0));
      const running = scene.querySelector('.break-timer') && (place.breaks || []).some(end => end.slideName === place.slide);
      const presenter = place.presenter === true && hasPresenterView(), blank = place.blank === true || place.white === true, white = place.white === true;
      const hold = hasPresenterView() && place.hold && place.hold.on === true ? { on: true, message: typeof place.hold.message === 'string' ? place.hold.message : '' } : null;   // (the audience stays on hold across the reload)
      const kept = place.clock, clock = presenter && kept && Number.isFinite(kept.ms) ? { ms: Math.max(0, kept.ms), paused: kept.paused === true, waiting: kept.waiting === true, resume: kept.resume === true, goneMs: gone * 1000, pace: kept.pace && typeof kept.pace === 'object' ? kept.pace : null } : null;
      const rehearsal = presenter && place.rehearsal && typeof place.rehearsal === 'object' ? place.rehearsal : null;   // (round 276: a rehearsal that was running goes on)
      const effectKept = (Array.isArray(place.effects) ? place.effects : []).some(run => run && run.slideName === place.slide);   // (a slider or a scratch card at step 0)
      return step > 0 || media.some(item => item.time > 0 || item.playing) || running || effectKept || presenter || blank || hold || agenda.returnTo ? { step, media, presenter, blank, white, hold, clock, rehearsal } : null;
    },
  };

