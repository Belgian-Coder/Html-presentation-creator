//@ Section 5: reduced and calm motion, window sync (the sync object, sending to the other window) and WINDOW_KINDS, the one table of window kinds.
//@ uses: state, CONFIG, presenter, root, deck, prompter, settingsPanel (from 02-state, 01-config, 10-timer, 03-helpers, 07-components-media, 12c-confidence-prompter, 13-settings-panel, 16c-read-aloud)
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
       demo                   { on, ready, direct }  presenter -> audience: Demo mode (12c-demo): the chosen window or screen over the slide
       demo-frame             { buffer }  presenter -> audience: a picture of it, while no connection is up
       demo-key               {}  audience -> presenter: O was pressed there
       share-rtc              { id, need | offer | answer | ice }  both ways: the WebRTC connection of a shared picture (07-screen-link)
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
  /** Who may read this page's messages: on a web site only pages of that site (a window that went to another address gets nothing); a file has no address of its own ('*'). */
  const SYNC_ORIGIN = /^https?:/.test(window.origin) ? window.origin : '*';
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
    obs: { audience: true, capture: true, follows: true, single: true, title: 'obs.windowTitle' },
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
    if (sync.isAudience && (isGreeting(type) || isReply(type))) payload = Object.assign({ view: sync.view, code: EXTRA_CODE }, isGreeting(type) ? heldForGreeting() : null, payload);   // (the presenter tells the audience window from the extra windows)
    const message = { source: MESSAGE_SOURCE, type, payload };
    const other = type === 'demo-frame' ? answeringPeer() : peerWindow();   // (frames of the shared screen only to a window that answers)
    if (other) { try { other.postMessage(message, SYNC_ORIGIN); } catch (e) { /* window just closed */ } }
    if (!sync.isAudience) sendToExtraWindows(message);   // (the second language window, the side-by-side window and the confidence monitor get the same, section 12c)
  }

  /** One message to one window (an extra window that just said hello, the translation inside a side-by-side window). */
  function postToWindow(target, type, payload) {
    try { target.postMessage({ source: MESSAGE_SOURCE, type, payload }, SYNC_ORIGIN); } catch (e) { /* window just closed */ }
  }

  // the scale both panes of a side-by-side window use (0: each window fits its own room); the host works it out from the panes' real inner sizes and tells the translation
  let sharedStageScale = 0;
  // messages from the audience window that the presenter does not pass on to the extra windows: the protocol's own, and what the window kinds receive or reply (window-specific)
  const OWN_MESSAGES = ['hello', 'presence', 'ping', 'pong', 'techcheck', 'techcheck-ack', 'snapshot', 'move', 'share', 'hold', 'lang', 'camera', 'camera-state', 'settled'];
  const isForwarded = type => !OWN_MESSAGES.includes(type) && !kindMessages('receive').includes(type) && !kindMessages('reply').includes(type);

