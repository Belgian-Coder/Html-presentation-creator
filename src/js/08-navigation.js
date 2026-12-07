//@ Section 8: slide list, goNext / goBack, steps, transitions, routes through the talk.
//@ uses: slideFiles, editorIsOpen, sync, deck, isBackupSlide, ui, titleOf, mainSlideCount, slideNumberText, scenes, talkLength, CONFIG (from 02-state, 03-helpers, 05-sync, 02-state, 04-texts, 10-stills-print, 10-talk-routes, 01-config)
//@ where: shared
  /* ===========================================================================
     8. NAVIGATION
     =========================================================================== */

  /* ---- Screen reader: a new slide says its title and place once; a click step says the words it brings in ----
     Both go through announce() (a polite live region), never move the focus, and do not depend on motion: with reduced
     motion the slide jumps to its end state and the same words are said. */
  const screenReader = {
    spoken: { scene: null, step: 0 },   // the slide and click step said last
    /** True where nothing is said: the editor is open, or this is the audience window or an extra one (sync.isAudience covers second language, side by side, confidence monitor), whose slide follows the presenter's (a narrated copy says its own). */
    silent() { return editorIsOpen() || (sync.isAudience && !deck.hasAttribute('data-narrated')); },
    /** A new slide: "Title. Slide 4 of 16." and how many clicks it has. Not while the editor is open. */
    slide(scene, index) {
      if (this.silent()) return;
      const backup = isBackupSlide(index);
      let text = ui(backup ? 'sr.backupSlide' : 'sr.slide', { title: titleOf(scene), number: backup ? index - mainSlideCount + 1 : slideNumberText(index), total: backup ? scenes.length - mainSlideCount : talkLength() });
      const steps = stepsOf(scene);
      if (steps > 0 && !state.step) text += ' ' + ui(steps === 1 ? 'sr.clicksOne' : 'sr.clicksMany', { count: steps });
      this.spoken = { scene, step: state.step };
      announce(text);
    },
    /** A click step on the current slide: the words of what appears (not the whole slide), "Step 2 of 4." when it has none, "Back to step 1 of 4." going back. */
    step(scene) {
      if (this.silent()) return;
      const from = this.spoken.scene === scene ? this.spoken.step : 0, to = state.step;
      this.spoken = { scene, step: to };
      if (to === from) return;
      const total = stepsOf(scene);
      if (to < from) { announce(to > 0 ? ui('sr.stepBack', { step: to, total }) : ui('sr.stepStart'), true); return; }
      const arriving = [];
      scene.querySelectorAll('[data-reveal-step]').forEach(element => {
        const at = revealStepOf(element);
        if (at > from && at <= to && !cueAccess.hidden(element) && !arriving.some(parent => parent.contains(element))) arriving.push(element);   // (an item inside another new one is read with it)
      });
      const words = arriving.map(element => this.wordsOf(element)).filter(Boolean).map(text => /[.!?…:]$/.test(text) ? text : text + '.').join(' ');   // (no ".." after a full stop)
      const charts = chartStepWords(scene, from, to);   // (a story chart's new state, a callout that came)
      announce([words, charts, effectSpokenWords(scene, from, to)].join(' ').trim() || ui('sr.step', { step: to, total }));   // (an effect's click item has no words: the effect says what it shows)
    },
    /** The shown text of an element with one pause between its blocks (a heading and its line under it do not run together: "First point. A short explanation"). */
    textOf(element) {
      const parts = [], walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let lastBlock = null;
      while (walker.nextNode()) {
        const node = walker.currentNode, parent = node.parentElement;
        if (!parent || !node.nodeValue.trim() || parent.closest('script, style, [hidden]') || cueAccess.hidden(parent)) continue;
        let block = parent;
        while (block !== element && /^(inline|contents)/.test(getComputedStyle(block).display)) block = block.parentElement;
        if (block === lastBlock && parts.length) parts[parts.length - 1] += node.nodeValue; else parts.push(node.nodeValue);
        lastBlock = block;
      }
      return parts.map(part => part.replace(/\s+/g, ' ').trim()).filter(Boolean).reduce((all, part) => all + (all && !/[.!?:;,…]$/.test(all) ? '. ' : all ? ' ' : '') + part, '');
    },
    /** The words of an element (its label, its text, else the description of its picture), short enough to listen to. */
    wordsOf(element) {
      let text = (element.getAttribute('aria-label') || this.textOf(element) || element.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) { const picture = element.matches('img[alt]') ? element : element.querySelector('img[alt]'); text = picture ? (picture.getAttribute('alt') || '').trim() : ''; }
      return text.length > 300 ? text.slice(0, 299) + '…' : text;
    },
  };

  /** Transitions where both slides stay whole and move or open (css/04): one at a time; a quick Next fades instead. */
  const GLIDING_TRANSITIONS = ['push', 'cover', 'uncover', 'wipe', 'circle', 'split', 'cube'];
  /** A slide facing you on the cube (css/04 .stage[data-transition="cube"] .scene.is-active): where a leaving cube slide starts. */
  const CUBE_FACING = 'translateZ(-800px) rotateY(0deg) translateZ(800px)';

  /** Transitions that open the new slide with a clip (css/04): its clip is laid out first, so it opens gliding. */
  const CLIP_TRANSITIONS = ['uncover', 'wipe', 'circle', 'split'];
  /** Pairs the parts of two slides for a morph (pure). Items: { name, asset, text, role, within } (within: indexes of the items of the
      same slide that hold it). First the same data-morph name, then the same picture, the same text, the same heading level or role;
      each item once, never one inside (or around) an item already paired. Returns [[from, to, rule], ...]. */
  function pairMorphItems(from, to) {
    const pairs = [], usedFrom = new Set(), usedTo = new Set();
    const free = (items, used, index) => !used.has(index) && !items[index].within.some(other => used.has(other)) && !Array.from(used).some(other => items[other].within.includes(index));
    ['name', 'asset', 'text', 'role'].forEach(rule => {
      from.forEach((item, i) => {
        if (!item[rule] || !free(from, usedFrom, i)) return;
        const j = to.findIndex((other, k) => other[rule] === item[rule] && free(to, usedTo, k));
        if (j < 0) return;
        usedFrom.add(i);
        usedTo.add(j);
        pairs.push([i, j, rule]);
      });
    });
    return pairs;
  }
  /** The transition a slide without its own gets when the deck picks them (pure): morph when the two slides share a part (a name,
      a picture or a text; a heading level alone is not enough), a push into a chapter of several slides (`nextTitle`: the title of the
      slide after the entering one, so a deck of one-slide chapters does not push on every slide), else the usual one (''). */
  function smartTransitionOf(pairs, fromTitle, toTitle, nextTitle) {
    if (pairs.some(pair => pair[2] !== 'role')) return 'morph';
    return toTitle && fromTitle !== toTitle && nextTitle === toTitle ? 'push' : '';
  }
  /** The transition a slide gets with reduced motion or Calm motion (pure): reduced, every one fades (only opacity changes);
      calm, the cube, the flip and the push become the usual short one (''). */
  function calmTransitionOf(transition, reduced, calm) {
    if (reduced) return transition === 'none' ? 'none' : 'fade';
    return calm && ['cube', 'flip', 'push'].includes(transition) ? '' : transition;
  }
  /** True when two slides in a row share their eyebrow and chapter (pure): the eyebrow stays where it is, the heading cross-fades in place. */
  function sharesHeader(fromEyebrow, toEyebrow, fromTitle, toTitle) {
    return !!fromEyebrow && fromEyebrow === toEyebrow && fromTitle === toTitle;
  }
  /** The eyebrow words of a slide's column ('' without one). */
  function eyebrowOf(scene) {
    const eyebrow = scene && scene.querySelector(':scope > .content > .eyebrow:first-child');
    return eyebrow ? eyebrow.textContent.replace(/\s+/g, ' ').trim() : '';
  }
  /** True when slide `index` comes in with its header kept from the slide on screen (sharesHeader): a slide without a transition of its own. */
  function keepsHeader(leaving, index) {
    return !!leaving && !scenes[index].dataset.transition && !picksTransition(index) && sharesHeader(eyebrowOf(leaving), eyebrowOf(scenes[index]), leaving.dataset.title || '', scenes[index].dataset.title || '');
  }
  /** True when the deck picks the transition of slide `index` (data-smart-transitions on #deck, the slide has none of its own). */
  function picksTransition(index) { return deck.hasAttribute('data-smart-transitions') && !scenes[index].dataset.transition; }

  /** The transition slide `index` comes in with (CSS section 4), chosen before it starts: a push over a slide zoomed in on a click,
      or while the last push still runs (quick Next), fades instead (two pushes at once would leave a gap or overlap).
      morphPlan (slideMorph.plan): the parts the two slides share, for a smart default. header: the slide keeps the header on screen (keepsHeader): a morph of it. */
  function pickTransition(index, morphPlan, header) {
    let transition = header ? 'morph' : scenes[index].dataset.transition || '';
    if (picksTransition(index) && state.currentIndex >= 0) transition = smartTransitionOf(morphPlan ? morphPlan.pairs : [], currentScene().dataset.title || '', scenes[index].dataset.title || '', (scenes[index + 1] && scenes[index + 1].dataset.title) || '');
    transition = calmTransitionOf(transition, motion.reduced, isCalmMotion());
    const interrupted = performance.now() < (state.pushBusyUntil || 0);   // a push or cover still moving: whatever comes next fades, and what moves stays where it is
    if (interrupted) {
      stage.querySelectorAll(':scope > .scene:is(.is-active, .is-leaving)').forEach(scene => {
        const shown = getComputedStyle(scene);
        const turned = stage.dataset.transition === 'cube';   // (a cube's slides keep the stage's depth once it fades: css/04)
        Object.assign(scene.style, { transform: (turned && shown.transform !== 'none' ? 'perspective(2600px) ' : '') + shown.transform, transformOrigin: turned ? '50% 50%' : '', backfaceVisibility: turned ? 'hidden' : '', clipPath: shown.clipPath, maskImage: shown.maskImage, transition: 'opacity var(--duration-fast) var(--ease-in), visibility 0s linear var(--duration-fast)' });
      });
      state.pushBusyUntil = 0;
      transition = 'fade';
    }
    if (GLIDING_TRANSITIONS.includes(transition) && stage.hasAttribute('data-step-zoomed')) transition = 'fade';
    if (GLIDING_TRANSITIONS.includes(transition)) state.pushBusyUntil = performance.now() + CONFIG.pushMs * (CONFIG.pushSpeedFactor[scenes[index].dataset.transitionSpeed] || 1);
    return transition;
  }

  /** Shows slide `index`. showEndState: the slide was reached with Back, show its end. restore: { step, media } comes
      back to a cue left earlier (Q&A's Back to where I was): that click and the media's places, nothing played again. */
  function goToSlide(index, showEndState, restore) {
    index = clamp(index, 0, scenes.length - 1);
    slideFiles.near(index);   // (the pictures of this slide and the ones around it: the others get theirs when they come near)
    talkEnd.close(true);   // (a slide chosen from the closing grid's moment: the grid goes at once)
    if (index === state.currentIndex) return;
    agenda.followSlide(index);   // leaving a chapter opened from an agenda forgets the way back (section 7)
    sendToPeer('go', { slideIndex: index, showEndState: !!showEndState, agendaReturn: agenda.returnTo, restore: restore || null });
    pointerTools.endZoom();                                  // both windows do this themselves (no message)
    touchView.fit();                                         // (a slide pinched bigger on a phone)
    paceTracker.onSlideChange(state.currentIndex, index);   // book the time spent on the slide we leave
    presenterTimer.onSlideChange(index);
    logPresenterEvent('slide', index);   // (the presenter view's event log)
    clearSlideTimeouts();
    slideWarmUp.stop(scenes[index]);   // (a slide being warmed is put back first)
    const placeNow = talkPosition(state.currentIndex), placeNext = talkPosition(index);   // (in a route that plays slides out of the file's order, "forward" is along the route)
    stage.dataset.direction = (placeNext !== placeNow ? placeNext > placeNow : index > state.currentIndex) ? 'forward' : 'backward';
    if (isBackupSlide(index) && !isBackupSlide(state.currentIndex) && state.currentIndex >= 0) state.returnIndex = state.currentIndex;
    cinematicOpening.finish();   // (a title opening still running ends at its end state)
    const leaving = state.currentIndex >= 0 ? currentScene() : null;
    const header = keepsHeader(leaving, index);   // (the same eyebrow and chapter: only the header glides, the body comes in)
    const morphPlan = runSafely('morph', () => slideMorph.plan(leaving, scenes[index], scenes[index].dataset.transition === 'morph' || picksTransition(index) || header, header ? slideMorph.HEADER : ''), null);
    const opening = header ? null : runSafely('morph', () => cardOpening.plan(morphPlan), null);   // an agenda card that opens into its chapter, or closes again (section 7)
    const transition = opening ? 'none' : pickTransition(index, morphPlan, header);
    const morphPlaces = runSafely('morph', () => slideMorph.capture(morphPlan, transition === 'morph'), null);   // parts that glide (section 7): measured once
    stage.dataset.transition = transition;
    if (CLIP_TRANSITIONS.includes(transition)) void scenes[index].offsetWidth;   // (its clip first as it waits, so it can open gliding: css/04)
    stage.dataset.transitionSpeed = scenes[index].dataset.transitionSpeed || '';   // and its speed (fast, slow)
    if (state.currentIndex >= 0) leaveScene(currentScene());

    state.currentIndex = index;
    talkEnd.prepare();   // (the last slide of the talk: the closing grid's pictures are made ahead, in idle moments)
    state.step = 0;
    ink.render();   // the lines drawn on this slide earlier in the talk (section 9; its click shows them again: showRevealSteps)
    const scene = currentScene();
    cancelPendingReset(scene);
    wakeHiddenSlide(scene);   // (its endless animations go on)
    scene.classList.remove(...SCENE_STATE_CLASSES);
    scene.style.contentVisibility = 'visible';   // (a waiting slide skips its contents' styles: shown for the reflow, so the cleared state classes really end its animations)
    forceReflow(scene);                         // so its entrance animations play again
    scene.style.removeProperty('content-visibility');
    scene.classList.add('is-active', 'is-visible');
    scene.classList.toggle('is-whole', GLIDING_TRANSITIONS.includes(transition) || (!!opening && !opening.opens));   // (it glides in with its parts in place, css/04; an agenda a chapter closes into is there at once)
    stage.dataset.slide = scene.dataset.name;    // used by the CSS (logo size)
    deck.dataset.slide = scene.dataset.name;     // used by the CSS (glow colour)
    updateChapterBar();
    slideCounter.textContent = slideCounterText(index);
    updateUrlHash(scene);
    if (showEndState) state.step = stepsOf(scene);
    else if (restore) state.step = clamp(Math.round(Number(restore.step) || 0), 0, stepsOf(scene));
    if (restore) slideComponents.resumeMedia(scene, restore.media);   // (its videos go on from where they were, below)
    enterScene(scene, showEndState, !!restore);
    if (restore || showEndState) finishQuietly(scene, !restore);   // (Back, or back to a cue seen before: its entrances are done at once, nothing replays; Back keeps the slide's own glide in)
    selfRunning.schedule();   // a slide that moves on by itself (below)
    readAloud.onSlide();      // Read aloud of the slide stops on another slide (section 16c)
    narratedPlay.onSlide();   // Play narrated: this slide's sound and click times (section 16)
    narratedLesson.onSlide();   // a narrated copy: the quiz of this slide waits for its answer, the progress is kept
    runSafely('morph', () => slideMorph.play(scene, morphPlaces));
    if (opening) runSafely('morph', () => cardOpening.play(opening, leaving, scene));
    rehearsals.follow();   // a rehearsal books the time of the slide left (section 10)
    updatePresenterView();
    screenReader.slide(scene, index);   // (title and place, said once)
    slideWarmUp.after(index);   // the next slide is drawn ahead, unseen (below)
  }

  /** What each hidden slide paused when it was reset (see quietHiddenSlide). */
  const pausedInHiddenSlides = new WeakMap();
  /** A slide that has left and been reset: every animation still running in it (a slow scroll, an endless loop) is paused, so a slide
      nobody sees keeps no animation going (box shadows and widths would repaint the page for nothing). */
  function quietHiddenSlide(scene, endlessOnly) {
    const paused = pausedInHiddenSlides.get(scene) || [];   // (what it paused before stays paused too)
    try {
      scene.getAnimations({ subtree: true }).forEach(animation => {
        try { if (animation.playState === 'running' && (!endlessOnly || animation.effect.getComputedTiming().endTime === Infinity)) { animation.pause(); paused.push(animation); } } catch (error) { /* it plays on */ }
      });
    } catch (error) { /* no getAnimations */ }
    pausedInHiddenSlides.set(scene, paused);
  }
  /** quietHiddenSlide (endless animations only) for many slides at start-up, with ONE look at the page's animations: asking each slide
      made the browser style the whole page again for every slide. */
  function quietHiddenSlides(sceneList) {
    const paused = new Map(sceneList.map(scene => [scene, pausedInHiddenSlides.get(scene) || []]));
    try {
      document.getAnimations().forEach(animation => {
        const target = animation.effect && animation.effect.target, scene = target && target.closest ? target.closest('.scene') : null;
        if (!scene || !paused.has(scene)) return;
        try { if (animation.playState === 'running' && animation.effect.getComputedTiming().endTime === Infinity) { animation.pause(); paused.get(scene).push(animation); } } catch (error) { /* it plays on */ }
      });
    } catch (error) { /* no getAnimations */ }
    paused.forEach((list, scene) => pausedInHiddenSlides.set(scene, list));
  }
  /** The slide comes back: what it paused when it left goes on (an animation its new visit replaced is gone anyway). */
  function wakeHiddenSlide(scene) {
    const paused = pausedInHiddenSlides.get(scene);
    if (!paused) return;
    pausedInHiddenSlides.delete(scene);
    paused.forEach(animation => { try { if (animation.playState === 'paused') animation.play(); } catch (error) { /* it is gone */ } });
  }

  /** The next slide is drawn once, unseen, while the current one rests: its pictures decoded, its text and
      click items painted under the live slide at 0.4% for two frames (css/04 .is-warming), so its first entrance and first
      click do not freeze on work the browser can do ahead. Once per slide; never in the editor or a hidden window. */
  const slideWarmUp = {
    timer: 0, warmed: new WeakSet(), scene: null,
    /** After slide `index` has come on: the slide Next goes to is warmed once the page is idle. */
    after(index) {
      clearTimeout(this.timer);
      const next = nextSlideIndex(index);
      if (next < 0 || this.warmed.has(scenes[next])) return;
      this.timer = setTimeout(() => whenIdle(() => this.warm(scenes[next]), 2000), CONFIG.warmUpAfterMs);
    },
    /** Decodes the slide's pictures and paints it once, unseen. */
    warm(scene) {
      if (!scene || this.scene || this.warmed.has(scene) || scene.matches('.is-active, .is-leaving') || deck.classList.contains('is-editing') || document.hidden || !stage.getClientRects().length) return;
      this.warmed.add(scene);
      slideComponents.settle(scene);   // (measured for the fonts first)
      scene.querySelectorAll('img[src]').forEach(picture => { if (picture.decode) picture.decode().catch(() => {}); });
      this.scene = scene;
      scene.classList.add('is-warming', 'is-warm-show');
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => this.stop(scene), 50)));
    },
    /** Puts a warmed slide back as it was: its click items hide without a transition (css/04), then it waits unseen again. */
    stop(scene) {
      if (!scene || this.scene !== scene) return;
      this.scene = null;
      scene.classList.remove('is-warm-show');
      forceReflow(scene);
      scene.classList.remove('is-warming');
    },
  };

  /** Puts every finite CSS animation and transition of a slide at its end at once (keepOwn: not the slide's own transition): a quiet arrival. */
  function finishQuietly(scene, keepOwn) {
    try {
      scene.getAnimations({ subtree: true }).forEach(animation => {
        if (keepOwn && animation.effect.target === scene) return;
        try { if (Number.isFinite(animation.effect.getComputedTiming().endTime)) animation.finish(); } catch (error) { /* it cannot be finished: it plays */ }
      });
    } catch (error) { /* no getAnimations: the animations play */ }
  }

  /** Puts the stage in another place of the page (the presenter view opens or closes, a split window): a moved slide would play
      its entrances again (the browser starts CSS animations anew), so what the slide on screen already showed is finished at once. */
  function moveStage(parent, before) {
    parent.insertBefore(stage, before || null);
    if (state.currentIndex >= 0) finishQuietly(currentScene());
  }

  /** "4 / 16", or "Backup 1 / 2" on a backup slide. */
  function slideCounterText(index) {
    if (isBackupSlide(index)) return ui('counter.backup', { number: index - mainSlideCount + 1, total: scenes.length - mainSlideCount });
    if (talkRoutes.sequence) return slideNumberText(index) + ' / ' + talkLength();   // a route: its own numbers
    return (index + 1) + ' / ' + mainSlideCount;
  }

  /** The slide comes on. restoring: back to a cue seen before (Q&A): its click shows as it was, without confetti, counting
      or sounds again; the slide's own hooks get one enter and one step (as after Back). */
  function enterScene(scene, showEndState, restoring) {
    const seenBefore = !!showEndState || !!restoring;
    slideDecoration.newVisit();   // (what an earlier visit planned beside the slide no longer counts for __deckSettled)
    animateCountUps(scene, seenBefore);
    runSafely('confetti', () => celebrateWithSlide(scene, seenBefore));   // 🎉 for what comes in with the slide (section 6)
    revealStepsBehaviour.showingEnd = !!showEndState;   // (its click items' numbers show their end too, section 6)
    revealStepsBehaviour.restoring = !!restoring;
    if (showEndState && scene.hasAttribute('data-end-state')) scene.classList.add('is-finished', 'is-returning');
    if (!seenBefore) cinematicOpening.start(scene);   // data-opening="cinematic": the title opening (below)
    showRevealSteps(scene, state.step);   // step 0, or the last step after Back
    revealStepsBehaviour.showingEnd = false;
    revealStepsBehaviour.restoring = false;
    runSafely('slide components', () => slideComponents.enter(scene, showEndState));   // break timers, agenda marks, effects (section 7)
    customCode.enter(scene, undefined, !!restoring);   // your own scripts (section 16b; they catch their own errors; `restored` tells them it is a quiet return)
    if (state.step > 0 && currentScene() === scene) customCode.step(scene, state.step, !!restoring);   // reached with Back: at its last click
  }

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

  /** Next: first the slide's own clicks and steps, then the next slide.
      The last slide of the talk and the last backup slide stay where they are. */
  function goNext(automatic) {
    // a quiz of a narrated copy waits for its answer; a second Next within 4 s, booth mode and data-advance pass it as "skipped"
    const held = narratedLesson.blocksNext(automatic === true);
    if (held === true) return;
    rehearsals.beforeNext();   // a rehearsal notes a Next pressed while the slide still moves (section 10)
    const index = state.currentIndex;
    const next = narratedLesson.routeNext(index, nextSlideIndex(index));   // (-1: the end; skipped slides passed over; a branching lesson's extra help decides here)
    // a chapter opened from an agenda slide goes back to the agenda at its end (section 7)
    if (held === 'skipped') { if (next >= 0) goToSlide(next); }
    else if (!advanceWithinScene(currentScene()) && !agenda.takeNext() && !talkEnd.takeNext(automatic === true) && next >= 0) goToSlide(next);   // (the last slide of the talk: the closing grid, 08-talk-end)
    rehearsals.follow();
    updatePresenterView();
  }

  /** Back: first the slide's steps, then the previous slide in its end state.
      On the first backup slide Back returns to the slide you came from. */
  function goBack() {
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
  }

  /* ---- Moves on by itself: a slide with data-advance="8" takes its next click (or goes to the next slide) by itself
     8 seconds after it came on, and again 8 seconds after every click; a click of yours in between starts the wait again.
     data-loop on #deck: after the last slide the talk starts again from the first (a self-running screen, e.g. at a stand).
     Only the window that leads does this (not the audience window, which follows it); it waits while the editor is open
     or the screen is black (B). ---- */
  const selfRunning = {
    timer: null,
    /** Starts the wait of the current slide's data-advance again (none when it has none, or in the audience window). */
    schedule() {
      clearTimeout(this.timer);
      this.timer = null;
      const scene = currentScene();
      const seconds = scene ? Number(scene.getAttribute('data-advance')) : 0;
      if (sync.isAudience || !(seconds > 0)) return;
      this.timer = setTimeout(() => this.fire(), clamp(seconds, 1, CONFIG.selfRunningMaxSeconds) * 1000);
    },
    /** The wait is over: the next click or slide, a loop back to the start, or a new wait while the editor or a black screen holds it. */
    fire() {
      this.timer = null;
      if (editorIsOpen() || deck.classList.contains('is-blank')) { this.schedule(); return; }   // (it waits, then tries again)
      if (typeof boothMode !== 'undefined' && boothMode.on) return;   // booth mode (section 16) leads with its own times: one of them only
      if (narratedPlay.on) return;   // Play narrated leads with the recorded times
      const scene = currentScene();
      const atTheEnd = state.currentIndex < mainSlideCount && nextSlideIndex(state.currentIndex) < 0 && state.step >= stepsOf(scene);
      if (atTheEnd && deck.hasAttribute('data-loop')) { goToSlide(firstSlideOfTalk()); updatePresenterView(); return; }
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

  /** The URL shows the slide name (#numbers), so a reload stays on the same slide. */
  function updateUrlHash(scene) {
    const hash = '#' + scene.dataset.name;
    if (location.hash === hash || hashName() === scene.dataset.name) return;
    try { history.replaceState(null, '', hash); } catch (e) { location.hash = hash; }
  }

  /** The slide name in the URL (#name), percent-decoded: a name may hold the letters of any alphabet. */
  function hashName() {
    const raw = location.hash.slice(1).split(/[?&]/)[0];
    try { return decodeURIComponent(raw); } catch (e) { return raw; }
  }

  /** The slide the URL names (#name), else the first slide of the talk. */
  function slideIndexFromHash() {
    const name = hashName();
    const index = scenes.findIndex(scene => scene.dataset.name === name);
    return index < 0 ? firstSlideOfTalk() : index;
  }

