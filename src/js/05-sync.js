//@ Section 5: window sync (messages between presenting, audience and extra windows) and WINDOW_KINDS, the one table of window kinds.
//@ uses: state, CONFIG, presenter, root, deck, currentScene, breakTimers, prompter, settingsPanel, readAloud (from 02-state, 01-config, 10-timer, 03-helpers, 07-components-media, 12c-confidence-prompter, 13-settings-panel, 16c-read-aloud)
//@ where: shared
  /* ===========================================================================
     5. ANIMATIONS AND WINDOW SYNC
     =========================================================================== */

  /* ---- Reduced motion -------------------------------------------------------
     Windows "Animation effects" off makes the browser ask for reduced motion.
     ?motion=1 in the URL or the M key brings the animations back. */
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motion = {
    osPrefersReduced: reducedMotionQuery.matches,
    reduced: false,          // true: skip animations, show end states
  };
  if (/[?&]motion=1/.test(location.search)) root.classList.add('force-motion');
  motion.reduced = motion.osPrefersReduced && !isMotionForced();
  // the system's choice changed mid-talk: the script follows at once, and the settings panel's Calm motion switch too
  reducedMotionQuery.addEventListener('change', () => {
    motion.osPrefersReduced = reducedMotionQuery.matches;
    setForceMotion(isMotionForced());
    if (settingsPanel.isOpen()) settingsPanel.renderBoothAndCaptions();
  });

  /** True while the animations are forced on (?motion=1 or the M key). */
  function isMotionForced() { return root.classList.contains('force-motion'); }
  /** True while Settings › Calm motion is on (the decorative loops made by the script stay still). */
  function isCalmMotion() { return root.classList.contains('calm-motion'); }

  /** Forces the animations on or off, whatever the system asks. */
  function setForceMotion(on) {
    root.classList.toggle('force-motion', on);
    motion.reduced = motion.osPrefersReduced && !on;
  }

  /* ---- Calm motion (Settings) ----
     Decorative endless movement (floating, drifting, glowing, flowing colours, twinkling) stops: the class "calm-motion" on <html>
     (CSS section 11). Reveals and the signals that mean something go on. Saved in this browser; the other window follows. */
  const calmMotion = {
    /** True when Calm motion is chosen in this browser. */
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
       blank                  { on, white }  black (or white) screen on/off
       fx-value               { slideName, index, value }  a number of an effect changed on the slide (section 7)
       fx-message             { slideName, index, data }  an effect tells its copy in the other window (section 7)
       motion                 { on }  animations forced on/off
       move                   { left, top, width, height, fullscreen }  presenter -> audience or an extra window: move to that screen (full screen when the
                              presenter's click came with it, section 12c screenPlacement)
       share                  { left, top, width, height }  presenter -> audience: be the window for screen sharing in that region (section 21)
       pointer                { spotlight, followVisible, zoom, x, y, spotlightRadius, dimPercent, zoomLevel, version }  spotlight
                              and zoom (version counts its changes: an older state than the window's own is ignored)
       presence               audience -> presenter, every 2 seconds while nothing came from the presenter for 2 seconds: "I am here"
                              (a presenter that was reloaded and forgot its audience window links it again and sends the snapshot)
       ping                   presenter -> audience, every second: "are you there?"
       pong                   { slideIndex, step, isFullscreen }  audience -> presenter: the answer (check row)
       image                  { key, dataUrl? }  an image was swapped (section 15): read it from the browser
                              database, or use dataUrl when the browser could not save it
       caption                { text }  live captions (section 16)
       camera                 { on, look }  presenter -> audience: the camera bubble on or off, its look (section 7, liveCamera)
       camera-state           { on, live, asking, error, blur }  audience -> presenter: the camera's state there
       hint                   { text }  audience -> presenter: a note about a key pressed in the audience window (pen on, a slide number typed; presenterHint)
       break                  { slideName, endsAt }  presenter -> audience: the end time of a break timer (section 7)
       media                  { slideName, index, playing, time }  presenter -> audience: a video or sound was played, paused or moved (section 7)
       popout                 { slideName, index, open }  a picture of the slide was shown full screen (index: its place among the slide's <img>) or closed (section 8)
       mediacaptions          { on }  the captions of videos and sounds were switched on or off (section 7)
       hold                   { on, message }  presenter -> audience: the hold screen (deck title and the message) is up or gone
       talkend                { on }  the closing grid after the last slide of the talk opened or closed (section 8, talkEnd)
       lang                   { code }  the language of the slides was chosen in the other window: this one shows it too (section 4b)
       techcheck              { token, phase }  presenter -> audience: the Tech check's cue (phase cue: show a note and answer) or tone (play it)
       techcheck-ack          { token, width, height, screenWidth, screenHeight, fullscreen }  audience -> presenter: the cue arrived
       confidence             { elapsed, leftMs, hasPlan, paused, speaker, message, showNotes, held, ... }  presenter -> confidence monitor, every second
     Extra windows (section 12c): a second audience window in another language (?view=second), a side-by-side window with
     the original and the translation (?view=split; its translation is an iframe, ?view=frame, that gets what the window gets) and the
     confidence monitor (?view=confidence) are audience windows of the same presenter. The presenter sends them every message the
     audience window gets (also the hold screen; not the Tech check or move); hello, presence and pong carry { view } so the
     presenter tells them from the audience window. They only follow: they send nothing about their own slide.
     A window that applies a message does not send it back (applyingRemoteMessage). */
  const MESSAGE_SOURCE = 'presentation-deck';
  /* The kinds of window: ONE row each ('' is the audience window or the presenter); everything that treats windows differently reads its row.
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
  const PAGE_PARAMS = new URLSearchParams(location.search);   // (the page's address parameters, read once)
  const EXTRA_VIEW = Object.keys(WINDOW_KINDS).find(view => view && view === PAGE_PARAMS.get('view')) || '';
  // what this extra window was opened for (the second window's language, the side-by-side window's pair); its hello carries it so a presenter that was reloaded finds the entry's name again
  const EXTRA_CODE = WINDOW_KINDS[EXTRA_VIEW].code ? PAGE_PARAMS.get(WINDOW_KINDS[EXTRA_VIEW].code) || '' : '';
  const sync = {
    view: EXTRA_VIEW,
    kind: WINDOW_KINDS[EXTRA_VIEW],
    isAudience: PAGE_PARAMS.has('audience') || !!EXTRA_VIEW,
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
  /** A window's greeting: hello (it just loaded) or presence (it is still here). */
  const isGreeting = type => type === 'hello' || type === 'presence';
  /** Sends a message to the other window (and the extra windows), unless this window must keep quiet now. */
  function sendToPeer(type, payload) {
    if (type === 'go' || type === 'step') slideSettle.moved();   // (round 256: every slide or click change of this window passes here, also one that follows the other window: the ready light)
    if (sync.applyingRemoteMessage) return;
    // the audience window, while it loads (its first slide), says nothing until its hello: a Next pressed in the
    // presenter meanwhile would be undone (the hello puts both windows on the presenter's slide)
    if (sync.isAudience && !sync.helloSent) { if (type !== 'hello') return; sync.helloSent = true; }
    if (sync.kind.follows && !isGreeting(type) && !isReply(type)) return;   // (an extra window only follows the presenter: it says nothing about its own slide)
    if (audienceIsHeld() && !isGreeting(type) && type !== 'techcheck-ack' && !isReply(type)) return;   // (the hold screen is up: this window says nothing about its own slide)
    if (sync.isAudience && (isGreeting(type) || isReply(type))) payload = Object.assign({ view: sync.view, code: EXTRA_CODE }, payload);   // (the presenter tells the audience window from the extra windows)
    const message = { source: MESSAGE_SOURCE, type, payload };
    const other = peerWindow();
    if (other) { try { other.postMessage(message, '*'); } catch (e) { /* window just closed */ } }
    if (!sync.isAudience) sendToExtraWindows(message);   // (the second language window, the side-by-side window and the confidence monitor get the same, section 12c)
  }

  /** One message to one window (an extra window that just said hello, the translation inside a side-by-side window). */
  function postToWindow(target, type, payload) {
    try { target.postMessage({ source: MESSAGE_SOURCE, type, payload }, '*'); } catch (e) { /* window just closed */ }
  }

  // the scale both panes of a side-by-side window use (0: each window fits its own room); the host works it out from the panes' real inner sizes and tells the translation
  let sharedStageScale = 0;
  // messages from the audience window that the presenter does not pass on to the extra windows: the protocol's own, and what the window kinds receive or reply (window-specific)
  const OWN_MESSAGES = ['hello', 'presence', 'ping', 'pong', 'techcheck', 'techcheck-ack', 'snapshot', 'move', 'share', 'hold', 'lang', 'camera', 'camera-state', 'settled'];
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
    if (!other && isGreeting(message.type) && !sync.isAudience && isOwnAudienceWindow(event.source)) {
      // this page was reloaded and forgot its audience window; the window it opened says hello (or that it is here): linked again
      sync.audienceWindow = other = event.source;
      relinked = true;
    }
    if (!other || event.source !== other) return;
    if (sync.isAudience) sync.lastFromPresenterAt = performance.now();   // (the presenter is there: no need to announce this window)
    if (sync.view === 'split') relayToFrames(message);   // (the translation inside the side-by-side window gets what this window gets)
    if (message.type === 'presence' && !relinked) return;   // (already linked: nothing to do)
    if (answerProtocolMessage(message)) return;
    if (ignoresPeerMessage(message.type)) return;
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
  function ignoresPeerMessage(type) {
    // an audience window that waits for its snapshot takes nothing else: the snapshot has all of it (a message that came before
    // it would be applied to a slide that is about to be replaced, or twice)
    if (sync.isAudience && sync.waitingForSnapshot && !['snapshot', 'move', 'share'].includes(type)) return true;
    // the hold screen is up: the audience window takes no slide, click or video from the presenter until the hold ends (its snapshot then brings it to the slide)
    if (audienceIsHeld() && !['hold', 'snapshot', 'blank', 'move', 'share', 'mediacaptions', 'motion', 'calm', 'camera'].includes(type)) return true;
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
  function applyPeerMessage(type, payload) {
    const scene = currentScene();
    switch (type) {
      case 'go':
        followPeerSlide(scene, payload);
        break;
      case 'step':
        followPeerStep(scene, payload);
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
      case 'lang':   // the language of the slides chosen in the other window
        deckLanguages.choose(payload.code || '', true);
        break;
      case 'hint':   // (the projector shows no notes for the presenter: presenterHint)
        if (!sync.isAudience) showToast(String(payload.text || ''));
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
        const take = sync.kind.receive && sync.kind.receive[type];   // what only some kinds of window take (their row in WINDOW_KINDS): the confidence monitor's timer, the teleprompter's command, the operator's cues, the overlay's lower third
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
    send('snapshot', { slideIndex: state.currentIndex, step: state.step, showEndState: isAtEnd || scene.classList.contains('is-finished'),
      blank: isBlank(), white: isWhite(), hold: holdForSnapshot(), agendaReturn: agenda.returnTo || null, motion: isMotionForced(), calm: isCalmMotion(), seed: runSeed.value, route: talkRoutes.activeId(), skips: Array.from(runSkips).map(scene => scene.dataset.name), lang: deckLanguages.code,
      media: slideComponents.mediaPlaces(scene),   // (videos and sounds of the slide: where they are, playing or paused)
      talkEnd: !!talkEnd.element,                  // (the closing grid is open: a window that joins later shows it too)
      breaks: breakTimers.endTimes(),              // (the countdowns go on, they do not start again)
      values: adjustableValues.changedList(),   // (numbers changed on the slides, section 7: the slides there start with them)
      camera: onlyWindow ? null : liveCamera.snapshot() });   // (the camera bubble: a camera running here moves to the audience window)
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
    (Array.isArray(payload.values) ? payload.values : []).forEach(value => adjustableValues.receive(value));   // (before the slide: it starts with them)
    (Array.isArray(payload.breaks) ? payload.breaks : []).forEach(end => breakTimers.apply(end));   // (the countdown goes on from the presenter's end time)
    if (payload.slideIndex === state.currentIndex) {   // the same slide: it starts again here
      runSafely('slide components', () => slideComponents.leave(currentScene()));
      state.currentIndex = -1;
    }
    // the slide comes as it is there (a click, the videos where they are): nothing is played again, and its animations are done
    // at once; the black screen goes only after that (and only when the presenter's screen is not black)
    goToSlide(payload.slideIndex, payload.showEndState, { step: payload.step, media: Array.isArray(payload.media) ? payload.media : null });
    showBlank(payload.blank, payload.white);
    if (payload.talkEnd === true && sync.kind.audience) talkEnd.open();
    if (payload.camera) liveCamera.fromPresenter(payload.camera);
    showAudienceWaiting(false);
    keepHeldAudienceQuiet();   // (a video that started under the hold screen stops again)
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('no-transitions')));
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
      if (sync.isAudience || !scene || editorIsOpen()) return;
      try {
        sessionStorage.setItem(this.key(), JSON.stringify({ slide: scene.dataset.name, step: state.step, media: slideComponents.mediaPlaces(scene), breaks: breakTimers.endTimes(), presenter: deck.classList.contains('is-presenter'), blank: isBlank(), white: isWhite(), hold: heldForResume(), rehearsal: rehearsals.snapshot(), clock: presenterTimer.initialized ? presenterTimer.snapshot() : null, skips: Array.from(runSkips).map(left => left.dataset.name), savedAt: Date.now() }));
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
      if (Array.isArray(place.skips) && place.skips.length) { applyRunSkips(place.skips); sendRunSkips(); }   // (round 256: the chapters left out for this run stay out; the audience window hears it, and its snapshot carries them)
      const gone = Math.max(0, (Date.now() - place.savedAt) / 1000);
      const media = (Array.isArray(place.media) ? place.media : []).map(item => ({ time: (Number(item.time) || 0) + (item.playing ? gone : 0), playing: !!item.playing }));   // (a playing video went on meanwhile)
      const step = Math.max(0, Math.round(Number(place.step) || 0));
      const running = scene.querySelector('.break-timer') && (place.breaks || []).some(end => end.slideName === place.slide);
      const presenter = place.presenter === true && hasPresenterView(), blank = place.blank === true || place.white === true, white = place.white === true;
      const hold = presenter && place.hold && place.hold.on === true ? { on: true, message: typeof place.hold.message === 'string' ? place.hold.message : '' } : null;   // (the audience stays on hold across the reload)
      const kept = place.clock, clock = presenter && kept && Number.isFinite(kept.ms) ? { ms: Math.max(0, kept.ms), paused: kept.paused === true, waiting: kept.waiting === true, goneMs: gone * 1000, pace: kept.pace && typeof kept.pace === 'object' ? kept.pace : null } : null;
      const rehearsal = presenter && place.rehearsal && typeof place.rehearsal === 'object' ? place.rehearsal : null;   // (round 276: a rehearsal that was running goes on)
      return step > 0 || media.some(item => item.time > 0 || item.playing) || running || presenter || blank ? { step, media, presenter, blank, white, hold, clock, rehearsal } : null;
    },
  };

