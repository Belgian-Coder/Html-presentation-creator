//@ Section 8 (continued): the cinematic title opening, click steps, leaving a slide, goNext / goBack, self-running slides, the URL hash.
//@ uses: state, scenes, stage, deck, sync, sendToPeer, motion, stepsOf, revealStepsBehaviour, slideComponents, talkEnd, nextSlideIndex, previousSlideIndex, narratedLesson, narratedPlay, customCode, goToSlide, screenReader, CUBE_FACING (from 02-state, 03-helpers, 05-sync, 06-behaviours, 08-talk-end, 10-talk-routes, 16-lesson-paths, 16b-custom-code, 08-navigation, 07-cover-title)
//@ where: shared
  /* ---- Cinematic title opening (data-opening="cinematic" on a slide): a dark hold, the title's letters rise from a mask, a light
     sweeps across and the background settles in, 2.4 s in all (css/04). Only when the slide comes on forward: Back, a return to a cue,
     reduced motion, the editor and still copies show the end state. The letters and the veil are made at run time (data-fx-runtime)
     and taken away at the end, or at once when the slide changes. ---- */
  const cinematicOpening = {
    durationMs: 2400, scene: null, title: null, timer: 0,
    /** Starts the opening on a slide that asks for it. */
    start(scene) {
      if (scene.getAttribute('data-opening') !== 'cinematic' || motion.reduced || editorIsOpen()) return;
      this.finish();
      const title = Array.from(scene.querySelectorAll('h1, h2')).find(element => !element.closest('.speaker-notes, [data-fx-runtime], [data-reveal-step]')) || null;
      const veil = document.createElement('div');
      veil.className = 'scene-opening';
      veil.setAttribute('data-fx-runtime', '');
      veil.setAttribute('aria-hidden', 'true');
      veil.innerHTML = '<i class="opening-push"></i><i class="opening-dark"></i><i class="opening-sweep"></i>';
      scene.appendChild(veil);
      const backdrop = [scene, stage, deck].map(element => getComputedStyle(element)).find(look => look.backgroundImage !== 'none' || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(look.backgroundColor));
      if (backdrop) ['backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat'].forEach(name => { veil.firstChild.style[name] = backdrop[name]; });   // (the background that settles in)
      scene.querySelectorAll('.opening-title').forEach(element => element.classList.remove('opening-title'));   // (from an earlier visit)
      if (title) {
        title.classList.add('opening-title');
        if (!title.querySelector('.split-part, .count-up') && !/--text-gradient/.test(title.getAttribute('style') || '')) runSafely('opening letters', () => this.splitLetters(title));
      }
      scene.classList.add('is-opening');
      this.scene = scene;
      this.title = title;
      this.timer = setTimeout(() => this.finish(), this.durationMs);
    },
    /** Each letter of the title in a span of its own (--i), each word one unbreakable piece that masks its letters. */
    splitLetters(title) {
      const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT), nodes = [];
      while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) nodes.push(walker.currentNode);
      const letters = typeof Intl !== 'undefined' && Intl.Segmenter ? (word => Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word), piece => piece.segment)) : (word => Array.from(word));
      const count = nodes.reduce((sum, node) => sum + node.nodeValue.replace(/\s+/g, '').length, 0);
      title.style.setProperty('--opening-stagger', Math.round(Math.min(45, 900 / Math.max(count, 1))) + 'ms');
      if (!title.hasAttribute('aria-label')) { title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim()); title.openingLabel = true; }
      let index = 0;
      title.openingParts = [];   // per text node: the node itself (put back at the end) and its pieces
      nodes.forEach(node => {
        const parts = node.nodeValue.split(/(\s+)/).filter(Boolean).map(piece => {
          if (/^\s+$/.test(piece)) return document.createTextNode(piece);
          const word = document.createElement('span');
          word.className = 'opening-word';
          word.setAttribute('aria-hidden', 'true');
          letters(piece).forEach(letter => {
            const span = document.createElement('span');
            span.className = 'opening-letter';
            span.textContent = letter;
            span.style.setProperty('--i', index++);
            word.appendChild(span);
          });
          return word;
        });
        node.replaceWith(...parts);
        title.openingParts.push({ node, parts });
      });
    },
    /** Ends the opening at its end state: the title's own text again, the veil gone. */
    finish() {
      clearTimeout(this.timer);
      const { scene, title } = this;
      this.scene = this.title = null;
      if (!scene) return;
      scene.classList.remove('is-opening');
      scene.querySelectorAll(':scope > .scene-opening').forEach(veil => veil.remove());
      if (!title) return;
      (title.openingParts || []).forEach(({ node, parts }) => { if (parts[0] && parts[0].parentNode) { parts[0].before(node); parts.forEach(piece => piece.remove()); } });
      title.openingParts = null;
      title.style.removeProperty('--opening-stagger');
      if (!title.getAttribute('style')) title.removeAttribute('style');
      if (title.openingLabel) { title.removeAttribute('aria-label'); title.openingLabel = false; }   // (opening-title stays until the next visit: its own entrance must not play again now)
    },
  };

  /** Shows step `step` of a slide: its data-reveal-step elements, and the components that follow steps (videos). */
  function showRevealSteps(scene, step) {
    revealStepsBehaviour.showStep(scene, step);
    ink.render();   // the lines drawn up to this click (section 9)
    slideComponents.step(scene, step);
    customCode.step(scene, step);
  }

  /** The slide fades out; once that is done it is reset for its next visit. */
  function leaveScene(scene) {
    if (stage.hasAttribute('data-step-zoomed')) {   // zoomed in on a click: it leaves as it is, not back to full size first (section 6)
      const shown = getComputedStyle(scene);
      Object.assign(scene.style, { scale: shown.scale, translate: shown.translate, transformOrigin: '50% 50%' });
    }
    const covered = ['cover', 'wipe'].includes(stage.dataset.transition), holed = ['circle', 'split'].includes(stage.dataset.transition);
    if (covered) { scene.style.clipPath = 'inset(0 0 0 0)'; void scene.offsetWidth; }   // Cover, Wipe: the old slide's clip starts whole, so it can give way gliding (css/04)
    if (holed) { scene.style.setProperty('--scene-hole', '0%'); void scene.offsetWidth; }   // Circle, Split: its hole starts closed
    const cubed = stage.dataset.transition === 'cube';   // Cube: it starts from the same three steps it turns with (from none it would drift off the cube's edge)
    if (cubed) { Object.assign(scene.style, { transition: 'none', transform: CUBE_FACING }); void scene.offsetWidth; }
    scene.classList.remove('is-active');
    scene.classList.add('is-leaving');
    if (covered) scene.style.removeProperty('clip-path');
    if (holed) scene.style.removeProperty('--scene-hole');
    if (cubed) { scene.style.removeProperty('transform'); scene.style.removeProperty('transition'); }
    runSafely('slide components', () => slideComponents.leave(scene));   // a video stops at once
    customCode.leave();   // its timers, listeners and added elements end (section 16b)
    state.resetTimers.set(scene, setTimeout(() => {
      scene.classList.remove(...SCENE_STATE_CLASSES);
      clearFocus(scene);   // Dim the rest on this click: nothing dimmed on the next visit (section 6)
      dropKeptZoom(scene);
      state.resetTimers.delete(scene);
      const quiet = () => { if (!scene.classList.contains('is-active') && !scene.classList.contains('is-leaving')) quietHiddenSlide(scene); };   // (not when it came back meanwhile)
      if (window.requestIdleCallback) requestIdleCallback(quiet, { timeout: 1500 }); else quiet();   // (nothing keeps animating in the hidden slide; looked for when the browser is idle, as it styles the whole page)
    }, CONFIG.sceneResetAfterLeaveMs * (stage.dataset.transitionSpeed === 'slow' ? CONFIG.slowTransitionFactor : 1)));   // (a slow transition: once its slower fade-out is done)
  }

  /** The zoom a slide kept while it left zoomed in on a click (leaveScene): gone once it is reset, or back on screen. */
  function dropKeptZoom(scene) {
    ['scale', 'translate', 'transform-origin', 'transform', 'clip-path', 'mask-image', 'backface-visibility', 'transition'].forEach(name => scene.style.removeProperty(name));   // (and the place a quick Next froze it at)
    if (!scene.getAttribute('style')) scene.removeAttribute('style');
  }
  /** Stops a slide's pending reset after it left (it came back before the reset ran) and drops its kept zoom. */
  function cancelPendingReset(scene) {
    dropKeptZoom(scene);   // (back before its reset: the stage's zoom decides again)
    if (!state.resetTimers.has(scene)) return;
    clearTimeout(state.resetTimers.get(scene));
    state.resetTimers.delete(scene);
  }

  /** True while a demo hides the slide: Next, Back and slide numbers wait, so the same slide and click come back. What the other window says is still done. */
  function demoHoldsSlide() {
    if (sync.applyingRemoteMessage || !hasPresenterView() || !demoMode.holds()) return false;
    if (!sync.isAudience) showToast(ui('demo.blocked'));
    return true;
  }

  /** Next: first the slide's own clicks and steps, then the next slide.
      The last slide of the talk and the last backup slide stay where they are. */
  function goNext(automatic) {
    if (scenes.length && state.currentIndex < 0) return;   // (the phone remote's page shows no slide: a swipe or a tap moves nothing)
    if (!scenes.length) { emptyDeck.say(); return; }   // (a file without slides: nothing to go to)
    if (demoHoldsSlide()) return;
    if (nextWaitsForSlide(automatic)) return;   // (round 256: a bouncing clicker's second press while the audience screen still builds the slide)
    if (picturePopout.layer && !playsByItself()) { picturePopout.close(); if (automatic === true) selfRunning.schedule(); return; }   // a picture shown full screen: Next closes it first (a show that plays by itself closes it and goes on)
    picturePopout.close();
    // a quiz of a narrated copy waits for its answer; a second Next within 4 s, booth mode and data-advance pass it as "skipped"
    const held = narratedLesson.blocksNext(automatic === true);
    if (held === true) return;
    rehearsals.beforeNext();   // a rehearsal notes a Next pressed while the slide still moves (section 10)
    const index = state.currentIndex;
    const next = narratedLesson.routeNext(index, nextSlideIndex(index));   // (-1: the end; skipped slides passed over; a branching lesson's extra help decides here)
    // a chapter opened from an agenda slide goes back to the agenda at its end (section 7)
    const lessonEnd = skipped => { if (narratedLesson.on && (skipped || !narratedPlay.on || narratedPlay.paused) && !narratedLesson.summary && automatic !== true) { narratedPlay.stop(); narratedLesson.showSummary(); } };   // (the end of a lesson, on its last slide or the last extra help: how it went; while it plays, narratedPlay says so, but a quiz skipped by hand ends it at once)
    if (held === 'skipped') { if (next >= 0) goToSlide(next); else lessonEnd(true); }
    else if (!advanceWithinScene(currentScene()) && !agenda.takeNext() && !talkEnd.takeNext(automatic === true)) {
      if (next >= 0) goToSlide(next);   // (the last slide of the talk: the closing grid, 08-talk-end)
      else lessonEnd();
    }
    rehearsals.follow();
    updatePresenterView();
  }

  /** Back: first the slide's steps, then the previous slide in its end state.
      On the first backup slide Back returns to the slide you came from. */
  function goBack() {
    if (scenes.length && state.currentIndex < 0) return;   // (the phone remote's page shows no slide: a swipe or a tap moves nothing)
    if (!scenes.length) { emptyDeck.say(); return; }
    if (demoHoldsSlide()) return;
    if (picturePopout.close()) return;   // a picture shown full screen: Back closes it first
    if (talkEnd.close()) { updatePresenterView(); return; }   // the closing grid: back to the last slide
    // Back on the first slide of a chapter opened from an agenda goes back to the agenda (section 7)
    if (!stepBackWithinScene(currentScene()) && !agenda.takeBack()) {
      const index = state.currentIndex;
      const plainPrevious = index === mainSlideCount ? (state.returnIndex >= 0 ? state.returnIndex : lastSlideOfTalk()) : index > mainSlideCount ? index - 1 : previousSlideIndex(index);   // (skipped slides passed over)
      const previous = narratedLesson.routePrevious(index, plainPrevious);   // (extra help of a branching lesson)
      if (previous >= 0) goToSlide(previous, true);
    }
    rehearsals.follow();
    updatePresenterView();
  }

  /** Returns true when the current slide used the Next click itself. */
  function advanceWithinScene(scene) {
    if (state.step >= stepsOf(scene)) return false;
    state.step++;
    showCurrentStep(scene);
    return true;
  }

  /** Returns true when the current slide took the Back click itself (one step back). */
  function stepBackWithinScene(scene) {
    if (state.step <= 0) return false;
    state.step--;
    showCurrentStep(scene);
    return true;
  }

  /** Jumps to a step of the current slide (a quiz answer, a transcript line). */
  function goToStep(step) {
    state.step = step;
    showCurrentStep(currentScene());
    rehearsals.follow();
    updatePresenterView();
  }

  /** Shows the current click step of a slide and tells the other window, the screen reader and the timers. */
  function showCurrentStep(scene) {
    showRevealSteps(scene, state.step);
    screenReader.step(scene);   // (what the click brings in, said once)
    sendToPeer('step', { slideName: scene.dataset.name, step: state.step });
    selfRunning.schedule();
    narratedPlay.afterStep();   // Play narrated: Back inside a slide starts its narration again (section 16)
    readAloud.onStep();   // Listen to this slide stops: its words are the old click's (section 16c)
  }

  /* ---- Moves on by itself: a slide with data-advance="8" takes its next click (or goes to the next slide) by itself
     8 seconds after it came on, and again 8 seconds after every click; a click of yours in between starts the wait again.
     data-loop on #deck: after the last slide the talk starts again from the first (a self-running screen, e.g. at a stand).
     Only the window that leads does this (not the audience window, which follows it); it waits while the editor is open
     or the screen is black (B). ---- */
  const selfRunning = {
    timer: null,
    paused: false,   // the viewer paused the automatic advance (WCAG 2.2.2): kept for this page only
    /** The Pause / Play button in the controls bar for a slide that moves on by itself (made once; hidden on a slide that does not; a kiosk has its own). */
    renderButton(seconds) {
      let button = byId('btnAutoplay');
      if (!button && !(seconds > 0)) return;
      if (!button) {
        button = document.createElement('button');
        button.id = 'btnAutoplay';
        button.type = 'button';
        button.innerHTML = uiIcon('pause', 'ic-pause') + uiIcon('play', 'ic-play');
        button.addEventListener('click', () => { this.paused = !this.paused; this.schedule(); });
        byId('btnNarrated').after(button);
      }
      const label = ui(this.paused ? 'autoplay.play' : 'autoplay.pause');
      let own = false;   // (a kiosk, Play narrated and a narrated copy have a Play / Pause of their own; they are made after this part, so a start-up call asks safely)
      try { own = boothMode.kiosk || narratedPlay.on || deck.hasAttribute('data-narrated'); } catch (error) { own = false; }
      button.hidden = !(seconds > 0) || own;
      button.setAttribute('aria-label', label);
      button.title = label;
      button.setAttribute('aria-pressed', String(this.paused));
      button.classList.toggle('is-paused', this.paused);
    },
    /** Starts the wait of the current slide's data-advance again (none when it has none, or in the audience window). */
    schedule() {
      clearTimeout(this.timer);
      this.timer = null;
      const scene = currentScene();
      const seconds = scene ? Number(scene.getAttribute('data-advance')) : 0;
      if (!sync.isAudience) this.renderButton(seconds);
      if (sync.isAudience || !(seconds > 0) || this.paused) return;
      this.timer = setTimeout(() => this.fire(), clamp(seconds, 1, CONFIG.selfRunningMaxSeconds) * 1000);
    },
    /** The wait is over: the next click or slide, a loop back to the start, or a new wait while the editor or a black screen holds it. */
    fire() {
      this.timer = null;
      if (editorIsOpen() || deck.classList.contains('is-blank') || (hasPresenterView() && demoMode.holds())) { this.schedule(); return; }   // (it waits, then tries again)
      if (typeof boothMode !== 'undefined' && boothMode.on) { this.schedule(); return; }   // booth mode (section 16) leads with its own times; after it the slide's own wait starts again
      if (narratedPlay.on || narratedPlay.startBox) { this.schedule(); return; }   // Play narrated leads with the recorded times; a narrated copy waits for its Start
      const scene = currentScene();
      const atTheEnd = state.currentIndex < mainSlideCount && nextSlideIndex(state.currentIndex) < 0 && state.step >= stepsOf(scene);
      if (atTheEnd && deck.hasAttribute('data-loop')) { startOver(); updatePresenterView(); return; }
      goNext(true);   // (at the end without a loop it stays: nothing changes, so nothing is scheduled again)
    },
  };

  /** Plays the current slide again from the start (both windows do this together). */
  function restartCurrentSlide() {
    const index = state.currentIndex;
    if (currentScene()) runSafely('slide components', () => slideComponents.leave(currentScene()));   // a video starts from the beginning again
    state.currentIndex = -1;
    goToSlide(index);
  }

  /** Back to the first slide of the talk; a talk of one slide plays it again. */
  function startOver() {
    const first = firstSlideOfTalk();
    if (first === state.currentIndex) restartCurrentSlide(); else goToSlide(first);
  }

  let urlHashSet = false;   // (the first slide only replaces the address)
  /** The URL shows the slide name (#numbers), so a reload stays on the same slide. */
  function updateUrlHash(scene) {
    const hash = '#' + scene.dataset.name;
    if (location.hash === hash || hashName() === scene.dataset.name) { urlHashSet = true; return; }   // (a load with the hash: the next change pushes)
    const push = urlHashSet && deck.classList.contains('is-phone-view');   // (a phone's Back goes to the slide before: each slide is a history entry; a hashchange then shows that slide)
    urlHashSet = true;
    try { if (push) history.pushState(null, '', hash); else history.replaceState(null, '', hash); } catch (e) { location.hash = hash; }
  }

  /** The slide name in the URL (#name), percent-decoded: a name may hold the letters of any alphabet. */
  function hashName() {
    const raw = location.hash.slice(1).split(/[?&]/)[0];
    try { return decodeURIComponent(raw); } catch (e) { return raw; }
  }

  /** The slide the URL names (#name), else the first slide of the talk (peek: only asks, start-up's own call still applies a version's start from the hash, round 310). */
  function slideIndexFromHash(peek = false) {
    const name = hashName();
    const index = scenes.findIndex(scene => scene.dataset.name === name);
    return talkRoutes.startIndex(index < 0 ? firstSlideOfTalk() : index, peek);
  }
  /** A link to a slide name the file does not have (renamed or deleted): a toast says so, instead of a silent first slide (not for #print-…, nor in another window, whose address carries its own words). */
  function sayUnknownSlide() {
    const name = hashName();
    if (!name || /^print-/.test(name) || !scenes.length || sync.view || sync.isAudience || scenes.some(scene => scene.dataset.name === name)) return '';
    const message = ui('toast.noSlideNamed', { name: name.slice(0, 60) });
    showToast(message);
    return message;
  }

