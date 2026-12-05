//@ Section 5: window sync (messages between presenting, audience and extra windows) and WINDOW_KINDS, the one table of window kinds.
//@ uses: state, CONFIG, presenter, root, deck, currentScene, breakTimers, prompter (from 02-state, 01-config, 10-timer-rehearsals, 03-helpers, 07-components-media, 12c-confidence-prompter)
//@ where: shared
  /* ===========================================================================
     5. ANIMATIONS AND WINDOW SYNC
     =========================================================================== */

  /* ---- Reduced motion -------------------------------------------------------
     Windows "Animation effects" off makes the browser ask for reduced motion.
     ?motion=1 in the URL or the M key brings the animations back. */
  const motion = {
    osPrefersReduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    reduced: false,          // true: skip animations, show end states
  };
  if (/[?&]motion=1/.test(location.search)) root.classList.add('force-motion');
  motion.reduced = motion.osPrefersReduced && !isMotionForced();

  function isMotionForced() { return root.classList.contains('force-motion'); }
  /** True while Settings › Calm motion is on (the decorative loops made by the script stay still, round 26B). */
  function isCalmMotion() { return root.classList.contains('calm-motion'); }

  function setForceMotion(on) {
    root.classList.toggle('force-motion', on);
    motion.reduced = motion.osPrefersReduced && !on;
  }

  /* ---- Calm motion (Settings, round 26B) ----
     Decorative endless movement (floating, drifting, glowing, flowing colours, twinkling) stops: the class "calm-motion" on <html>
     (CSS section 11). Reveals and the signals that mean something go on. Saved in this browser; the other window follows. */
  const calmMotion = {
    isOn() { return storage.read(CONFIG.storageKeys.calmMotion) === true; },
    /** At start-up: the saved choice. */
    init() { root.classList.toggle('calm-motion', this.isOn()); },
    /** Switches it on or off (fromPeer: the other window did it). */
    set(on, fromPeer) {
      storage.write(CONFIG.storageKeys.calmMotion, on ? true : null);
      root.classList.toggle('calm-motion', !!on);
      if (!fromPeer) sendToPeer('calm', { on: !!on });
    },
  };

  /* ---- Window sync ----------------------------------------------------------
     In presenter mode two windows show the deck: this one (presenter) and the
     audience window it opened. Whatever happens in one is sent to the other
     with postMessage, as one of these message types:
       hello                  audience -> presenter: "I just loaded" (the presenter answers with a snapshot)
       snapshot               { slideIndex, step, showEndState, blank, agendaReturn, motion, seed, route, media, breaks, values }  presenter -> audience:
                              where the talk is, in one message (first connect, a reload, Resync): slide, click, each video's place and
                              play or pause, the break timers' end times, the numbers changed on slides, the wheel seed and the talk
                              version. The audience window (black until then, and deaf to other messages) shows it quietly; the
                              presenter's slide goes on
       go                     { slideIndex, showEndState }  go to a slide
       step                   { slideName, step }      show a step of a slide with data-steps
       blank                  { on }  black screen on/off
       fx-value               { slideName, index, value }  a number of an effect changed on the slide (section 7)
       fx-message             { slideName, index, data }  an effect tells its copy in the other window (section 7)
       motion                 { on }  animations forced on/off
       move                   { left, top, width, height }  presenter -> audience: move to the projector
       pointer                { spotlight, followVisible, zoom, x, y, spotlightRadius, dimPercent, zoomLevel, version }  spotlight
                              and zoom (version counts its changes: an older state than the window's own is ignored)
       presence               audience -> presenter, every 2 seconds while nothing came from the presenter for 2 seconds: "I am here"
                              (a presenter that was reloaded and forgot its audience window links it again and sends the snapshot)
       ping                   presenter -> audience, every second: "are you there?"
       pong                   { slideIndex, step, isFullscreen }  audience -> presenter: the answer (check row)
       image                  { key, dataUrl? }  an image was swapped (section 15): read it from the browser
                              database, or use dataUrl when the browser could not save it
       caption                { text }  live captions (section 16)
       break                  { slideName, endsAt }  presenter -> audience: the end time of a break timer (section 7)
       media                  { slideName, index, playing, time }  presenter -> audience: a video or sound was played, paused or moved (section 7)
       mediacaptions          { on }  the captions of videos and sounds were switched on or off (section 7)
       hold                   { on, message }  presenter -> audience: the hold screen (deck title and the message) is up or gone (round 23A)
       lang                   { code }  the language of the slides was chosen in the other window: this one shows it too (section 4b; round 25A)
       techcheck              { token, phase }  presenter -> audience: the Tech check's cue (phase cue: show a note and answer) or tone (play it) (round 27B)
       techcheck-ack          { token, width, height, screenWidth, screenHeight, fullscreen }  audience -> presenter: the cue arrived (round 27B)
       confidence             { elapsed, leftMs, hasPlan, paused, speaker, message, showNotes, held, ... }  presenter -> confidence monitor, every second (round 28A)
     Extra windows (round 28A, section 12c): a second audience window in another language (?view=second), a side-by-side window with
     the original and the translation (?view=split; its translation is an iframe, ?view=frame, that gets what the window gets) and the
     confidence monitor (?view=confidence) are audience windows of the same presenter. The presenter sends them every message the
     audience window gets (also the hold screen; not the Tech check or move); hello, presence and pong carry { view } so the
     presenter tells them from the audience window. They only follow: they send nothing about their own slide.
     A window that applies a message does not send it back (applyingRemoteMessage). */
  const MESSAGE_SOURCE = 'presentation-deck';
  /* The kinds of window (round 38A): ONE row each ('' is the audience window or the presenter); everything that treats windows differently reads its row.
     audience: an output the audience sees, so it goes on hold · follows: only follows the presenter (no keys but full screen, no swipes, always quiet) ·
     keepsLanguage · single: one window of the kind at a time · code: the address parameter of what it was opened for · title: the interface text of its name ·
     key: its own keys · receive { type: fn(payload) } / reply { type: fn(item, payload) }: the messages only it takes, and what it sends back besides hello,
     presence and pong. Section 12c adds the parts only the presenter view has (receive, reply, state, greet, setUp, key, answer, onCaption). */
  const WINDOW_KINDS = {
    '': { audience: true },
    second: { audience: true, follows: true, keepsLanguage: true, code: 'lang', title: 'second.windowTitle' },
    split: { audience: true, follows: true, code: 'pair', title: 'second.windowTitle' },
    frame: { audience: true, follows: true, keepsLanguage: true, title: 'second.windowTitle' },
    confidence: { follows: true, single: true, title: 'conf.windowTitle' },
    prompter: { follows: true, single: true, title: 'prompter.windowTitle' },
    reading: { follows: true, single: true, title: 'readview.windowTitle', key: event => readingView.onKey(event) },
    operator: { follows: true, single: true, title: 'operator.windowTitle' },
    overlay: { follows: true, single: true, title: 'overlay.windowTitle' },
  };
  const EXTRA_VIEW = Object.keys(WINDOW_KINDS).find(view => view && view === new URLSearchParams(location.search).get('view')) || '';
  // what this extra window was opened for (the second window's language, the side-by-side window's pair); its hello carries it so a presenter that was reloaded finds the entry's name again
  const EXTRA_CODE = WINDOW_KINDS[EXTRA_VIEW].code ? new URLSearchParams(location.search).get(WINDOW_KINDS[EXTRA_VIEW].code) || '' : '';
  const sync = {
    view: EXTRA_VIEW,
    kind: WINDOW_KINDS[EXTRA_VIEW],
    isAudience: new URLSearchParams(location.search).has('audience') || !!EXTRA_VIEW,
    audienceWindow: null,        // set in the presenter window
    applyingRemoteMessage: false,
    helloReceived: false,
    helloSent: false,            // audience window: nothing goes to the presenter before its hello (also after a reload)
    snapshotApplied: false,      // audience window: the presenter's snapshot came (until then the screen stays black)
    waitingForSnapshot: false,   // audience window: black and waiting for it; other messages of the presenter are ignored meanwhile
    lastFromPresenterAt: 0,      // audience window: when the last message of the presenter came (performance.now())
  };

  /** The other window, or null when it is closed. */
  function peerWindow() {
    const other = sync.isAudience ? (window.opener || (sync.view === 'frame' ? window.parent : null)) : sync.audienceWindow;   // (the translation inside a side-by-side window has its window as the peer)
    try { return other && !other.closed ? other : null; } catch (e) { return null; }
  }

  /** True when `source` is a window this page opened (its opener is this window): an audience window that survived a reload here. */
  function isOwnAudienceWindow(source) {
    try { return !!source && source !== window && source.opener === window && !source.closed; } catch (e) { return false; }
  }

  /** The message types of one field of the window kinds (receive, reply). */
  const kindMessages = field => Object.values(WINDOW_KINDS).flatMap(kind => Object.keys(kind[field] || {}));
  /** What an extra window may say to the presenter besides hello and presence: the answer to a ping and the replies of the kinds (the teleprompter's, the operator's, the overlay's). */
  const isReply = type => type === 'pong' || kindMessages('reply').includes(type);
  function sendToPeer(type, payload) {
    if (sync.applyingRemoteMessage) return;
    // the audience window, while it loads (its first slide), says nothing until its hello: a Next pressed in the
    // presenter meanwhile would be undone (the hello puts both windows on the presenter's slide)
    if (sync.isAudience && !sync.helloSent) { if (type !== 'hello') return; sync.helloSent = true; }
    if (sync.kind.follows && type !== 'hello' && type !== 'presence' && !isReply(type)) return;   // (an extra window only follows the presenter: it says nothing about its own slide)
    if (audienceIsHeld() && type !== 'hello' && type !== 'presence' && type !== 'techcheck-ack' && !isReply(type)) return;   // (the hold screen is up: this window says nothing about its own slide)
    if (sync.isAudience && (type === 'hello' || type === 'presence' || isReply(type))) payload = Object.assign({ view: sync.view, code: EXTRA_CODE }, payload);   // (the presenter tells the audience window from the extra windows)
    const message = { source: MESSAGE_SOURCE, type, payload };
    const other = peerWindow();
    if (other) { try { other.postMessage(message, '*'); } catch (e) { /* window just closed */ } }
    if (!sync.isAudience) sendToExtraWindows(message);   // (the second language window, the side-by-side window and the confidence monitor get the same, section 12c)
  }

  /** One message to one window (an extra window that just said hello, the translation inside a side-by-side window). */
  function postToWindow(target, type, payload) {
    try { target.postMessage({ source: MESSAGE_SOURCE, type, payload }, '*'); } catch (e) { /* window just closed */ }
  }

  // the scale both panes of a side-by-side window use (0: each window fits its own room); the host works it out from the panes' real inner sizes and tells the translation (round 32A)
  let sharedStageScale = 0;
  // messages from the audience window that the presenter does not pass on to the extra windows: the protocol's own, and what the window kinds receive or reply (window-specific)
  const OWN_MESSAGES = ['hello', 'presence', 'ping', 'pong', 'techcheck', 'techcheck-ack', 'snapshot', 'move', 'hold', 'lang'];
  const isForwarded = type => !OWN_MESSAGES.includes(type) && !kindMessages('receive').includes(type) && !kindMessages('reply').includes(type);

  /* ---- Messages from the other window: apply exactly what happened there ---- */
  function handlePeerMessage(event) {
    const message = event.data;
    if (!message || message.source !== MESSAGE_SOURCE) return;
    if (message.type === 'present-from-preview') {   // the preview tab of Present from this slide asks this tab (the file's own) for the presenter view
      if (!sync.isAudience && hasPresenterView() && hasEditor() && event.source && event.source === editor.lastPreview) presentFromPreviewMessage(String(message.slide || ''));
      return;
    }
    if (extraWindowMessage(event, message)) return;   // (from an extra window of the presenter, or from the translation inside a side-by-side window: section 12c)
    let other = peerWindow();
    let relinked = false;
    if (!other && (message.type === 'hello' || message.type === 'presence') && !sync.isAudience && isOwnAudienceWindow(event.source)) {
      // this page was reloaded and forgot its audience window; the window it opened says hello (or that it is here): linked again
      sync.audienceWindow = other = event.source;
      relinked = true;
    }
    if (!other || event.source !== other) return;
    if (sync.isAudience) sync.lastFromPresenterAt = performance.now();   // (the presenter is there: no need to announce this window)
    if (sync.view === 'split') relayToFrames(message);   // (the translation inside the side-by-side window gets what this window gets)
    if (message.type === 'presence' && !relinked) return;   // (already linked: nothing to do)
    if (message.type === 'hello' || message.type === 'presence') {
      if (!sync.isAudience) {
        sync.helloReceived = true;
        if (hasPresenterView()) audienceConnection.onHello();   // (the checks, section 12)
        sendSnapshot();              // the new window goes to this slide and click; this window's slide is not restarted
      }
      return;
    }
    if (message.type === 'ping') {   // the audience window answers where it is
      if (sync.isAudience) {
        pingFrames();   // (a side-by-side window asks its translation too, and tells what it answered)
        sendToPeer('pong', { slideIndex: state.currentIndex, step: state.step, blank: isBlank(), held: audienceIsHeld(), waiting: !sync.snapshotApplied, isFullscreen: isFullscreenWindow(), seq: (message.payload || {}).seq, frame: frameAnswer(), prompter: sync.kind.answer ? sync.kind.answer() : null });
      }
      return;
    }
    if (message.type === 'pong') {
      if (!sync.isAudience && hasPresenterView()) audienceConnection.onAnswer(message.payload || {});
      return;
    }
    if (message.type === 'stage-scale') {   // the side-by-side window says which scale both panes use (round 32A)
      if (sync.view === 'frame') { sharedStageScale = Number((message.payload || {}).scale) || 0; fitStageToWindow(); }
      return;
    }
    if (message.type === 'techcheck') {   // the Tech check's cue (round 27B): the audience window shows a note and confirms, or plays the tone
      if (sync.isAudience) answerTechCheck(message.payload || {});
      return;
    }
    if (message.type === 'techcheck-ack') {   // its confirmation, with the audience window's size
      if (!sync.isAudience) receiveTechCheckAck(message.payload || {});
      return;
    }
    // an audience window that waits for its snapshot takes nothing else: the snapshot has all of it (a message that came before
    // it would be applied to a slide that is about to be replaced, or twice)
    if (sync.isAudience && sync.waitingForSnapshot && message.type !== 'snapshot' && message.type !== 'move') return;
    // the hold screen is up: the audience window takes no slide, click or video from the presenter until the hold ends (its snapshot then brings it to the slide)
    if (audienceIsHeld() && !['hold', 'snapshot', 'blank', 'move', 'mediacaptions', 'motion', 'calm'].includes(message.type)) return;
    // what the audience window does while it loads (going to its first slide) is not the presenter's: a Next pressed in
    // that moment would be undone. Its hello, which follows, puts both windows on the presenter's slide.
    if (!sync.isAudience && !sync.helloReceived) return;
    const payload = message.payload || {};
    sync.applyingRemoteMessage = true;
    try {
      const scene = currentScene();
      switch (message.type) {
        case 'go':
          // an extra window only follows: the same slide and click again (a message that came twice) changes nothing, so a video goes on
          if (sync.kind.follows && payload.slideIndex === state.currentIndex && state.step === (payload.showEndState ? stepsOf(scene) : 0)) break;
          // the sender never sends its own slide twice, so the same slide means "restart"
          if (payload.slideIndex === state.currentIndex) {   // restart: a video starts from the beginning again
            runSafely('slide components', () => slideComponents.leave(currentScene()));
            state.currentIndex = -1;
          }
          agenda.returnTo = payload.agendaReturn || null;   // both windows know the way back to an agenda
          goToSlide(payload.slideIndex, payload.showEndState, payload.restore || undefined);
          break;
        case 'step':
          if (scene.dataset.name === payload.slideName) {
            state.step = payload.step;
            revealStepsBehaviour.quiet = !!payload.quiet;   // a Resync: the click is not played again (confetti, section 6)
            try { showRevealSteps(scene, payload.step); } finally { revealStepsBehaviour.quiet = false; }
            selfRunning.schedule();   // a click in the other window: the wait of a slide that moves on by itself starts again
          }
          break;
        case 'blank':
          if (!sync.isAudience && isBlank() !== !!payload.on) logPresenterEvent('blank', !!payload.on);   // (the presenter view's log)
          deck.classList.toggle('is-blank', !!payload.on);
          break;
        case 'hold':   // the hold screen of the audience window (round 23A)
          if (sync.isAudience) applyAudienceHold(payload);
          break;
        case 'snapshot':
          if (sync.isAudience) applySnapshot(payload);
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
        case 'calm':   // Settings › Calm motion was switched in the other window (round 26B)
          calmMotion.set(!!payload.on, true);
          break;
        case 'move':
          if (sync.isAudience) moveAudienceWindow(payload);
          break;
        case 'pointer':
          pointerTools.apply(payload);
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
        case 'narrationmix':   // the voice of Play narrated speaks in the other window: the clips here go quiet (round 31B)
          narrationMix.apply(payload);
          break;
        case 'mediacaptions':   // captions of a video or sound switched on or off in the other window
          mediaCaptions.setOn(!!payload.on, true);
          break;
        case 'route':   // a talk version chosen in the other window
          talkRoutes.choose(payload.id || payload.name || '', true);
          break;
        case 'runskips':   // slides left out for this run by the presenter's time recovery
          if (sync.isAudience) applyRunSkips(payload.names);
          break;
        case 'lang':   // the language of the slides chosen in the other window (round 25A)
          deckLanguages.choose(payload.code || '', true);
          break;
        case 'caption':
          liveCaptions.display(payload.text, payload.hold);
          if (sync.kind.onCaption) sync.kind.onCaption(payload.text);   // (the broadcast overlay has its own caption line, round 34B)
          break;
        default: {
          const take = sync.kind.receive && sync.kind.receive[message.type];   // what only some kinds of window take (their row in WINDOW_KINDS): the confidence monitor's timer, the teleprompter's command, the operator's cues, the overlay's lower third
          if (take) take(payload);
        }
      }
      updatePresenterView();
      // a move made in the audience window also goes to the extra windows (sendToPeer is silent while a message is applied); what belongs to one window only stays out
      if (!sync.isAudience && event.source === sync.audienceWindow && isForwarded(message.type)) sendToExtraWindows(message);
    } finally {
      sync.applyingRemoteMessage = false;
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
    send('snapshot', { slideIndex: state.currentIndex, step: state.step, showEndState: isAtEnd || scene.classList.contains('is-finished'),
      blank: isBlank(), hold: holdForSnapshot(), agendaReturn: agenda.returnTo || null, motion: isMotionForced(), calm: isCalmMotion(), seed: runSeed.value, route: talkRoutes.activeId(), skips: Array.from(runSkips).map(scene => scene.dataset.name), lang: deckLanguages.code,
      media: slideComponents.mediaPlaces(scene),   // (videos and sounds of the slide: where they are, playing or paused)
      breaks: breakTimers.endTimes(),              // (the countdowns go on, they do not start again)
      values: adjustableValues.changedList() });   // (numbers changed on the slides, section 7: the slides there start with them)
    pointerTools.send();          // a spotlight that is on also shows in the new window
    ink.sendAll();                // and the lines drawn so far (section 9)
  }

  /** Audience window: the presenter's snapshot. Its slide and click show at once (no click is played again), and the
      black screen it started with stays only while the presenter's screen is black. */
  function applySnapshot(payload) {
    if (typeof payload.lang === 'string' && deckLanguages.choose(payload.lang, true)) return;   // (the presenter's language of the slides: this window reloads in it, then asks again; round 25A)
    sync.snapshotApplied = true;
    sync.waitingForSnapshot = false;
    applyAudienceHold(payload.hold || { on: false }, true);   // (the hold screen, round 23A: up or gone as the presenter's is; a release waits for the slide)
    if (typeof payload.seed === 'string' && payload.seed) runSeed.value = payload.seed;   // (the presenter's run: the same wheel winners)
    if (Array.isArray(payload.skips)) applyRunSkips(payload.skips);   // (slides the presenter left out for this run: before the route, so its order counts them)
    if (typeof payload.route === 'string' && payload.route !== talkRoutes.activeId()) talkRoutes.choose(payload.route, true);   // (the presenter's talk version)
    stage.classList.add('no-transitions');
    if (typeof payload.motion === 'boolean' && payload.motion !== isMotionForced()) setForceMotion(payload.motion);
    if (typeof payload.calm === 'boolean' && payload.calm !== isCalmMotion()) calmMotion.set(payload.calm, true);   // (Settings › Calm motion as the presenter has it, also when it changed under the hold screen)
    agenda.returnTo = payload.agendaReturn || null;
    (Array.isArray(payload.values) ? payload.values : []).forEach(value => adjustableValues.receive(value));   // (before the slide: it starts with them)
    (Array.isArray(payload.breaks) ? payload.breaks : []).forEach(end => breakTimers.apply(end));   // (the countdown goes on from the presenter's end time)
    if (payload.slideIndex === state.currentIndex) {   // the same slide: it starts again here
      runSafely('slide components', () => slideComponents.leave(currentScene()));
      state.currentIndex = -1;
    }
    // the slide comes as it is there (a click, the videos where they are): nothing is played again, and its animations are done
    // at once; the black screen goes only after that (and only when the presenter's screen is not black)
    goToSlide(payload.slideIndex, payload.showEndState, { step: payload.step, media: Array.isArray(payload.media) ? payload.media : null });
    deck.classList.toggle('is-blank', !!payload.blank);
    showAudienceWaiting(false);
    keepHeldAudienceQuiet();   // (a video that started under the hold screen stops again)
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('no-transitions')));
  }

  /* ---- A reload of the presenting window keeps the talk's place ----
     The window you present from, when it is reloaded (F5, a crash of the page): the slide's click, where each video is and
     whether it plays, the break timers' end times, whether the presenter view is open and whether the screen is black are
     kept in this tab's session storage when the page is left and every few seconds meanwhile (CONFIG.presenter.placeSaveMs:
     a crash gives no last word), and put back at start-up. So the videos and the break countdown go on (they do not start
     again), the presenter view is there again and the audience window, which is told by the snapshot (the black screen
     too), keeps its screen as it was. A place older than half an hour, or of another slide, is not used. */
  const talkResume = {
    key() { return DECK_ID + '-deck.talkPlace'; },
    /** As the page goes: the slide, click, media places and running break timers. */
    save() {
      const scene = currentScene();
      if (sync.isAudience || !scene || editorIsOpen()) return;
      try {
        sessionStorage.setItem(this.key(), JSON.stringify({ slide: scene.dataset.name, step: state.step, media: slideComponents.mediaPlaces(scene), breaks: breakTimers.endTimes(), presenter: deck.classList.contains('is-presenter'), blank: isBlank(), hold: heldForResume(), clock: presenterTimer.initialized ? presenterTimer.snapshot() : null, savedAt: Date.now() }));
      } catch (e) { /* no session storage */ }
    },
    /** At start-up: the kept place when it fits the slide the address names and says something (a click, a video, a break,
        the presenter view open, a black screen): { step, media, presenter, blank }, else null. */
    take(index) {
      let place = null;
      try { place = parseJsonOr(sessionStorage.getItem(this.key()), null); sessionStorage.removeItem(this.key()); } catch (e) { return null; }
      const scene = scenes[index];
      if (sync.isAudience || !place || !scene || place.slide !== scene.dataset.name || !(Date.now() - place.savedAt < 1800000)) return null;
      (Array.isArray(place.breaks) ? place.breaks : []).forEach(end => breakTimers.apply(end));   // (the countdown goes on from its end time)
      const gone = Math.max(0, (Date.now() - place.savedAt) / 1000);
      const media = (Array.isArray(place.media) ? place.media : []).map(item => ({ time: (Number(item.time) || 0) + (item.playing ? gone : 0), playing: !!item.playing }));   // (a playing video went on meanwhile)
      const step = Math.max(0, Math.round(Number(place.step) || 0));
      const running = scene.querySelector('.break-timer') && (place.breaks || []).some(end => end.slideName === place.slide);
      const presenter = place.presenter === true && hasPresenterView(), blank = place.blank === true;
      const hold = presenter && place.hold && place.hold.on === true ? { on: true, message: typeof place.hold.message === 'string' ? place.hold.message : '' } : null;   // (the audience stays on hold across the reload)
      const c = place.clock, clock = presenter && c && Number.isFinite(c.ms) ? { ms: Math.max(0, c.ms), paused: c.paused === true, waiting: c.waiting === true, goneMs: gone * 1000 } : null;
      return step > 0 || media.some(item => item.time > 0 || item.playing) || running || presenter || blank ? { step, media, presenter, blank, hold, clock } : null;
    },
  };

  /* ---- Numbers as people write them (the effects read their numbers from the slide's text) ----
     "12.5" and "12,5" (a decimal comma), "12,500" and "1.250.000" and "12 500" (thousands), "-5" and "−5", "€ 1,200",
     "45 %", ".5". The first number in the text counts. The rule for one point or one comma:
       - with both, the last one is the decimal sign (1.250,75 and 1,250.75); one sign written twice is thousands (1.250.000);
       - the decimal sign of the presentation's language (documentDecimalMark: a point in English) is always decimals;
       - the other sign is thousands only before exactly three digits with 1 to 3 digits before it, else decimals.
       So in English 12,500 is twelve thousand and 1.500 is one and a half; in German (<html lang="de">) the reverse.
     A minus counts only right before the number and not after a letter or digit ("COVID-19" is 19, "2020-2024" 2020). */
  function documentDecimalMark() {
    // the presentation's decimal sign: #deck data-decimal="," or ".", else the language of <html lang> (none: English)
    const deckElement = document.getElementById('deck');
    const own = deckElement && deckElement.getAttribute('data-decimal');
    if (own === ',' || own === '.') return own;
    const lang = document.documentElement.lang || 'en';
    if (documentDecimalMark.lang !== lang) {
      let mark = '.';
      try { mark = new Intl.NumberFormat(lang).format(1.5).includes(',') ? ',' : '.'; } catch (error) { /* an unknown language: English */ }
      documentDecimalMark.lang = lang;
      documentDecimalMark.mark = mark;
    }
    return documentDecimalMark.mark;
  }
  /** The decimal sign of a written number `body` (digits with points and commas, a minus allowed): '.', ',' or '' (none), by the rules above.
      Charts read their cells with it too, so "1.200" is 1200 in a Dutch deck and 1.2 in an English one, wherever it is written. */
  function writtenDecimalSign(body, deckMark = documentDecimalMark()) {
    const digits = String(body).replace(/^[-\u2212]/, ''), lastPoint = digits.lastIndexOf('.'), lastComma = digits.lastIndexOf(',');
    if (lastPoint >= 0 && lastComma >= 0) return lastPoint > lastComma ? '.' : ',';
    if (lastPoint < 0 && lastComma < 0) return '';
    const sign = lastPoint >= 0 ? '.' : ',';
    if (digits.indexOf(sign) !== digits.lastIndexOf(sign)) return '';   // (written twice, 1.250.000: thousands)
    const thousandsLike = (sign === '.' ? /^[1-9]\d{0,2}\.\d{3}$/ : /^[1-9]\d{0,2},\d{3}$/).test(digits);   // 12,500 / 1.500
    return sign === deckMark || !thousandsLike ? sign : '';
  }
  /** The short code of the language the slides are shown in ("nl" for nl-BE; none: "en"). */
  function numberLanguage() {
    const lang = typeof document !== 'undefined' && document.documentElement ? document.documentElement.lang : '';
    return (lang || 'en').toLowerCase().split('-')[0];
  }
  /** A number's text with a percent sign, the way the language writes it: "25%" in English and Dutch, "25 %" (a narrow space that never breaks) in French or German. */
  function percentText(number) {
    const lang = numberLanguage();
    if (percentText.lang !== lang) {
      let gap = '';
      try { gap = /\d[\s\u00a0\u202f]%/.test(new Intl.NumberFormat(lang, { style: 'percent' }).format(.25)) ? '\u202f' : ''; } catch (error) { /* an unknown language: no space */ }
      percentText.lang = lang;
      percentText.gap = gap;
    }
    return number + percentText.gap + '%';
  }
  /** The first number written in `text`: its value, decimals, decimal sign and thousands sign (rules above). A minus is - or any of
      the dashes people type for it (hyphens, figure dash, en dash U+2013, minus sign U+2212, small and full-width minus; not the em dash, a separator). */
  function parseWrittenNumber(text) {
    const found = /(?:(?<![\p{L}\p{N}])([-\u2010-\u2013\u2212\uFE63\uFF0D])\s?)?(?:(?<![\p{L}\p{N}])([.,])(?=\d))?(\d[\d.,'\s\u00a0\u202f]*)/u.exec(String(text || ''));
    if (!found) return { value: 0, decimals: 0, mark: '.', group: '', negative: false, ok: false };
    if (found[2]) {   // a leading decimal sign: ".5" is 0.5
      const digits = /^\d+/.exec(found[3])[0];
      const size = Number('0.' + digits);
      const minus = !!found[1] && size !== 0;
      return { value: minus ? -size : size, decimals: digits.length, mark: found[2], group: '', negative: minus, ok: true };
    }
    // a space or ' is a thousands sign only before exactly three digits ("12 500"), else the number ends there ("Q1 2024")
    const pieces = found[3].split(/([\s\u00a0\u202f']+)/);
    let body = pieces[0], group = '';
    for (let i = 1; i + 1 < pieces.length; i += 2) {
      if (!/^\d{3}(?![\d])/.test(pieces[i + 1]) || /[.,]/.test(body)) break;
      group = group || (pieces[i].includes("'") ? "'" : '\u202f');   // (written back as a narrow space, which never breaks)
      body += pieces[i + 1];
    }
    body = body.replace(/[.,]+$/, '');
    const mark = writtenDecimalSign(body);
    const cut = mark ? body.lastIndexOf(mark) : body.length;
    const whole = body.slice(0, cut), fraction = mark ? body.slice(cut + 1) : '';
    const thousands = whole.replace(/\d/g, '').charAt(0);
    if (thousands) group = thousands;
    const magnitude = Number(whole.replace(/[.,]/g, '') + (fraction ? '.' + fraction : '')) || 0;
    const negative = !!found[1] && magnitude !== 0;
    return { value: negative ? -magnitude : magnitude, decimals: fraction.length, mark: mark || (group === '.' ? ',' : '.'), group, negative, ok: true };
  }
  /** A number written like `like` (a parseWrittenNumber result): its decimals, decimal sign and thousands sign. */
  function formatWrittenNumber(value, like) {
    const decimals = like ? like.decimals : 0;
    const text = Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: !!(like && like.group) });
    const swapped = text.replace(/[.,]/g, sign => (sign === '.' ? '\u0000' : '\u0001')).replace(/\u0000/g, like ? like.mark : '.').replace(/\u0001/g, like && like.group ? like.group : ',');
    return (value < 0 && Number(Math.abs(value).toFixed(decimals)) !== 0 ? '\u2212' : '') + swapped;
  }

  /* ---- Count-ups --------------------------------------------------------------
     <span class="count-up" data-to="92.2" data-decimals="1"> counts from 0 to
     data-to once its card has risen in. Optional: data-from (where it starts), data-duration (ms),
     data-separator="," / " " / "." (thousands: 12,500 · 12 500 · 12.500 with a decimal comma),
     data-count-style="roll" (the digits roll up like an odometer instead of counting: rollCountUp).
     In a click item it counts on its click (onClick: called by the click, section 6). */
  function countUpText(element, value) {
    const decimals = parseInt(element.dataset.decimals || '0', 10);
    const separator = element.dataset.separator || '';
    const fixed = (Number(Number(value).toFixed(decimals)) === 0 ? 0 : Number(value)).toFixed(decimals);   // (never "-0")
    const mark = element.dataset.decimal || (separator === '.' ? ',' : '.');   // data-decimal="," : a decimal comma
    const [whole, fraction] = fixed.split('.');
    const grouped = separator ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, separator === ' ' ? '\u202f' : separator) : whole;   // (a narrow space never breaks the number)
    return fraction === undefined ? grouped : grouped + mark + fraction;
  }
  function animateCountUps(scene, showEndState, onClick) {
    const items = scene.matches && scene.matches('.count-up') ? [scene] : Array.from(scene.querySelectorAll('.count-up'));   // (a click item that is a number itself too)
    // the pace its cards rise in with: the slide's own (or the presentation's) time between items and wait before the first;
    // read once, before any number is written (a read after each write makes the browser work out the styles again: a stutter)
    const cssMs = name => { const value = items.length ? getComputedStyle(items[0]).getPropertyValue(name).trim() : ''; return /ms$/.test(value) ? parseFloat(value) : /s$/.test(value) ? parseFloat(value) * 1000 : NaN; };
    const counting = items.length && !motion.reduced && !showEndState;
    const stagger = counting ? cssMs('--reveal-stagger') : NaN, enter = counting ? cssMs('--scene-enter-delay') : NaN;
    items.forEach(element => {
      const target = parseFloat(element.dataset.to);
      const from = Number.isFinite(parseFloat(element.dataset.from)) ? parseFloat(element.dataset.from) : 0;
      const waiting = !showEndState && !onClick && cueAccess.hidden(element);   // it counts on its click (not an item on screen before it)
      if (motion.reduced || showEndState || target === from) {
        element.countUpRun = (element.countUpRun || 0) + 1;    // stops a count that may still run
        element.textContent = countUpText(element, target);
        return;
      }
      element.textContent = countUpText(element, from);
      if (waiting) { element.countUpRun = (element.countUpRun || 0) + 1; return; }
      const run = element.countUpRun = (element.countUpRun || 0) + 1;
      const duration = parseFloat(element.dataset.duration) > 0 ? parseFloat(element.dataset.duration) : CONFIG.countUp.durationMs;
      const delay = onClick ? CONFIG.countUp.riseMs : revealOrderOf(element) * (Number.isFinite(stagger) ? stagger : CONFIG.countUp.staggerMs) + (Number.isFinite(enter) ? enter + CONFIG.countUp.riseMs : CONFIG.countUp.startDelayMs);
      // an odometer (data-count-style="roll"), not in a gradient text (its rolling digits would lose the gradient)
      if (element.dataset.countStyle === 'roll' && !clipsTextBackground(element)) { rollCountUp(element, from, target, delay, duration, run); return; }
      let startTime = null;

      function tick(now) {
        if (startTime === null) startTime = now;
        const progress = clamp((now - startTime - delay) / duration, 0, 1);
        const easedProgress = 1 - Math.pow(1 - progress, 3);   // ease out: fast first, slow at the end
        if (run !== element.countUpRun) return;                // a newer visit (or a changed number) owns this number
        setPlainText(element, countUpText(element, from + (target - from) * easedProgress));
        if (progress < 1 && (element.closest('.scene') || scene).classList.contains('is-visible')) requestAnimationFrame(tick);
        else {
          element.textContent = countUpText(element, target);
          if (progress >= 1) flashKeyFigure(element);
        }
      }
      requestAnimationFrame(tick);
    });
  }

  /** True when the element or a parent (up to its slide) paints its text with its background (a gradient text):
      text in strips laid over it would not be painted. */
  function clipsTextBackground(element) {
    for (let node = element; node && node.nodeType === 1 && !node.classList.contains('scene'); node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/text/.test(style.backgroundClip || '') || /text/.test(style.webkitBackgroundClip || '')) return true;
    }
    return false;
  }
  /** data-count-style="roll": every digit of the end number is a window over a strip of digits 0–9 that rolls up to
      it, like an odometer; the digits further right turn more often (up to 3 extra turns). The separators and the
      decimal mark stay still. When all strips have stopped, the plain number is back (the element holds text only). */
  function rollCountUp(element, from, target, delay, duration, run) {
    const endText = countUpText(element, target);
    const endDigits = endText.replace(/\D/g, '');
    const startDigits = countUpText(element, from).replace(/\D/g, '').padStart(endDigits.length, '0').slice(-endDigits.length);
    element.textContent = '';
    const rolls = [];
    let index = 0;
    Array.from(endText).forEach(character => {
      if (!/\d/.test(character)) { element.appendChild(document.createTextNode(character)); return; }
      const first = Number(startDigits[index]) || 0, turns = Math.min(index, 3);
      let last = turns * 10 + Number(character);
      if (last < first) last += 10;   // it always rolls forward
      // the window: the end digit itself (hidden) keeps the number's width and baseline; the strip rolls over it
      const column = document.createElement('span');
      column.className = 'count-roll';
      const space = document.createElement('span');
      space.className = 'count-roll-space';
      space.textContent = character;
      const strip = document.createElement('span');
      strip.className = 'count-roll-strip';
      for (let digit = 0; digit <= last; digit += 1) {
        const cell = document.createElement('span');
        cell.textContent = String(digit % 10);
        strip.appendChild(cell);
      }
      column.append(space, strip);
      element.appendChild(column);
      rolls.push({ strip, first, last, cells: last + 1, index });
      index += 1;
    });
    const count = Math.max(1, rolls.length - 1);
    const animations = rolls.map(({ strip, first, last, cells, index: position }) => strip.animate(
      [{ transform: 'translateY(' + (-first / cells * 100) + '%)' }, { transform: 'translateY(' + (-last / cells * 100) + '%)' }],
      { duration: duration * (.7 + .3 * position / count), delay, easing: 'cubic-bezier(.22, .8, .3, 1)', fill: 'both' }));
    Promise.all(animations.map(animation => animation.finished)).then(() => {
      if (run !== element.countUpRun) return;   // a newer visit (or a changed number) owns this number
      element.textContent = endText;
      flashKeyFigure(element);
    }).catch(() => {});   // (cancelled: the element was rewritten)
  }

  /** The --order of the nearest revealed parent (0 when there is none). */
  function revealOrderOf(element) {
    const host = element.closest('[style*="--order"]');
    return host ? parseFloat(getComputedStyle(host).getPropertyValue('--order')) || 0 : 0;
  }

  /** A short amber flash on a key-figure card when its number is done. */
  function flashKeyFigure(element) {
    const card = element.closest('.stat.key-figure');
    if (!card || motion.reduced) return;
    const amber = alpha => colorWithAlpha('--color-accent', alpha);
    card.animate([
      { transform: 'none', boxShadow: `0 0 0 0 ${amber(0)}` },
      { transform: 'scale(1.045)', boxShadow: `0 0 0 3px ${amber(.65)}`, offset: .35 },
      { transform: 'none', boxShadow: `0 0 0 0 ${amber(0)}` },
    ], { duration: 650, easing: 'ease-out' });
  }

