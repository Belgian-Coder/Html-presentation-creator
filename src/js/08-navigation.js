//@ Section 8: screen reader words, transitions and morph pairs, goToSlide, quieting hidden slides, warm-up, enterScene.
//@ uses: state, scenes, stage, deck, sync, sendToPeer, motion, ui, titleOf, slideSpokenName, stepsOf, cueAccess, slideMorph, chapterMorph, phoneSlideView, effects, slideComponents, talkRoutes, talkEnd, updatePresenterView, customCode, CONFIG, and from 08-navigation-2: cinematicOpening, showRevealSteps, leaveScene, selfRunning, updateUrlHash, uiParts (from 01-config, 02-state, 03-helpers, 04-texts, 05-sync, 06-behaviours, 07-components-agenda-morph, 07-effects-registry, 08-talk-end, 10-talk-routes, 10-presenter-bridges, 16b-custom-code, 04b-languages, 07-cover-title, 08-navigation-2, 08-chapter-morph, 16c-phone-slide-view)
//@ where: shared
  /* ===========================================================================
     8. NAVIGATION
     =========================================================================== */

  /** True when no words follow the inline part `inline` on its line inside `block` (up to a <br> or the block's end): only such a side note is said as a part of its own, "Press Enter (or tap) to start" stays one sentence (round 253). */
  function endsItsLine(inline, block) {
    for (let part = inline; part && part !== block; part = part.parentElement)
      for (let next = part.nextSibling; next; next = next.nextSibling) { if (next.nodeName === 'BR') return true; if (next.textContent.trim()) return false; }
    return true;
  }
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
      const parts = uiParts(backup ? 'sr.backupSlide' : 'sr.slide', { title: slideSpokenName(scene), number: backup ? index - mainSlideCount + 1 : slideNumberText(index), total: backup ? scenes.length - mainSlideCount : talkLength() }, ['title']);   // (the title in the slides' language, "Slide 4 of 16" in English)
      const steps = stepsOf(scene);
      if (steps > 0 && !state.step) parts.push([' ' + ui(steps === 1 ? 'sr.clicksOne' : 'sr.clicksMany', { count: steps }), true]);
      this.spoken = { scene, step: state.step };
      announce(parts);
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
      const parts = arriving.map(element => [this.wordsOf(element), false, this.langOf(element)]).filter(([text]) => text).map(([text, english, lang]) => [(/[.!?…:]$/.test(text) ? text : text + '.') + ' ', english, lang]);   // (no ".." after a full stop; round 251: each part in its own language, a line in Dutch on a French slide says so)
      const rest = [chartStepWords(scene, from, to), effectSpokenWords(scene, from, to)].join(' ').trim();   // (a story chart's new state, a callout that came; the effects' words in the slides' language: SLIDE TEXTS)
      if (parts.length || rest) announce(this.capParts(parts, 200, rest ? [rest, false] : null)); else announce(ui('sr.step', { step: to, total }), true);   // (an effect's click item has no words: the effect says what it shows; nothing at all: "Step 2 of 4", English)
    },
    /** The parts of a click's announcement cut to `limit` letters together; the chart and effect words (`rest`) keep their room first and the cut part ends at a word with "…": a click says what is new, never a whole group at length (round 298). */
    capParts(parts, limit, rest) {
      const tail = rest && rest[0] ? rest : null;
      const cutWords = (text, room) => { const chunk = text.slice(0, room), edge = /\s/.test(text.charAt(room)) || /\s$/.test(chunk); return (edge ? chunk : chunk.replace(/\s+\S*$/, '')).replace(/[\s.,;:]+$/, ''); };   // (a cut between two words keeps the last word whole)
      let room = tail ? Math.max(80, limit - tail[0].length) : limit;
      const kept = [];
      let dropped = false;
      for (const part of parts) {
        if (room <= 0) { dropped = true; break; }
        const text = part[0];
        if (text.length <= room) { kept.push(part); room -= text.length; continue; }
        const cut = cutWords(text, room);
        if (cut) kept.push([cut + '\u2026 '].concat(part.slice(1)));
        dropped = true;
        break;
      }
      const last = kept.length - 1;
      if (dropped && last >= 0 && !/\u2026 $/.test(kept[last][0])) kept[last] = [kept[last][0].replace(/[\s.]+$/, '') + '\u2026 '].concat(kept[last].slice(1));   // (later items were left out: say so)
      if (tail) kept.push(tail[0].length > limit ? [cutWords(tail[0], limit) + '\u2026 '].concat(tail.slice(1)) : tail);
      return kept;
    },
    /** The shown text of an element with one pause between its blocks (a heading and its line under it do not run together: "First point. A short explanation"); a side note in small print (a <small>, or smaller words inline) is a part of its own (round 253). */
    textOf(element) {
      const parts = [], walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let lastBlock = null;
      while (walker.nextNode()) {
        const node = walker.currentNode, parent = node.parentElement;
        if (!parent || !node.nodeValue.trim() || parent.closest('script, style, [hidden]') || cueAccess.hidden(parent)) continue;
        let block = parent, side = null;
        while (block !== element && /^(inline|contents)/.test(getComputedStyle(block).display)) block = block.parentElement;
        const size = parseFloat(getComputedStyle(block).fontSize);
        for (let inline = parent; inline !== block; inline = inline.parentElement) if ((inline.matches('small') || (!inline.matches('sup, sub, code, kbd') && parseFloat(getComputedStyle(inline).fontSize) < size * 0.9)) && endsItsLine(inline, block)) side = inline;   // (the outermost small part; a superscript or code in a line stays in it)
        const place = side || block;
        if (place === lastBlock && parts.length) parts[parts.length - 1] += node.nodeValue; else parts.push(node.nodeValue);
        lastBlock = place;
      }
      return parts.map(part => part.replace(/\s+/g, ' ').trim()).filter(Boolean).reduce((all, part) => all + (all && !/[.!?:;,…]$/.test(all) ? '. ' : all ? ' ' : '') + part, '');
    },
    /** The language of an element's words when it has one of its own (a lang on it or round it inside the slide), else ''. */
    langOf(element) { const own = element.closest('[lang]'); return own && own !== document.documentElement ? own.getAttribute('lang') || '' : ''; },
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
  /** True when slide `index` comes in with its header kept from the slide on screen (sharesHeader): a slide without a transition of its own, while Glide shared parts is on. */
  function keepsHeader(leaving, index) {
    return !!leaving && chapterMorph.isOn() && !scenes[index].dataset.transition && !picksTransition(index) && sharesHeader(eyebrowOf(leaving), eyebrowOf(scenes[index]), leaving.dataset.title || '', scenes[index].dataset.title || '');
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
        Object.assign(scene.style, { transform: (turned && shown.transform !== 'none' ? 'perspective(2600px) ' : '') + shown.transform, transformOrigin: turned ? '50% 50%' : '', backfaceVisibility: turned ? 'hidden' : '', clipPath: shown.clipPath, maskImage: shown.maskImage, transitionProperty: 'opacity, visibility', transitionDuration: 'var(--duration-fast), 0s', transitionTimingFunction: 'var(--ease-in), linear', transitionDelay: '0s, var(--duration-fast)' });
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
    if (state.currentIndex >= 0 && demoHoldsSlide()) return;
    picturePopout.close();   // (a picture shown full screen goes with its slide)
    agenda.followSlide(index);   // leaving a chapter opened from an agenda forgets the way back (section 7)
    sendToPeer('go', { slideIndex: index, showEndState: !!showEndState, agendaReturn: agenda.returnTo, restore: restore || null });
    pointerTools.endZoom();                                  // both windows do this themselves (no message)
    touchView.fit();                                         // (a slide pinched bigger on a phone)
    paceTracker.onSlideChange(state.currentIndex, index);   // book the time spent on the slide we leave
    presenterTimer.onSlideChange(index);
    logPresenterEvent('slide', index);   // (the presenter view's event log)
    clearSlideTimeouts();
    slideWarmUp.stop(scenes[index]);   // (a slide being warmed is put back first)
    slideComponents.settle(scenes[index], true);   // (its cover title fitted before the glide measures its parts; it comes on now: its loops are not paused first)
    const placeNow = talkPosition(state.currentIndex), placeNext = talkPosition(index);   // (in a route that plays slides out of the file's order, "forward" is along the route)
    stage.dataset.direction = (placeNext !== placeNow ? placeNext > placeNow : index > state.currentIndex) ? 'forward' : 'backward';
    if (isBackupSlide(index) && !isBackupSlide(state.currentIndex) && state.currentIndex >= 0) state.returnIndex = state.currentIndex;
    cinematicOpening.finish();   // (a title opening still running ends at its end state)
    runSafely('morph', () => slideMorph.stop());   // (a glide still running, e.g. Back during it: cancelled, no part left half faded or marked)
    const leaving = state.currentIndex >= 0 ? currentScene() : null;
    if (leaving && phoneSlideView.lifted === leaving) { phoneSlideView.putBack(); finishQuietly(leaving); }   // (a live slide lifted into the phone's full-screen view goes home before it is measured and left)
    const chapterPlan = runSafely('morph', () => (chapterMorph.applies(leaving, index) ? chapterMorph.plan(leaving, scenes[index]) : null), null);   // Next within a chapter: its shared parts glide (08-chapter-morph)
    const header = !chapterPlan && keepsHeader(leaving, index);   // (the same eyebrow and chapter: only the header glides, the body comes in)
    const morphPlan = chapterPlan || runSafely('morph', () => slideMorph.plan(leaving, scenes[index], scenes[index].dataset.transition === 'morph' || picksTransition(index) || header, header ? slideMorph.HEADER : ''), null);
    const opening = header || chapterPlan ? null : runSafely('morph', () => cardOpening.plan(morphPlan), null);   // an agenda card that opens into its chapter, or closes again (section 7)
    const transition = opening ? 'none' : pickTransition(index, morphPlan, header || !!chapterPlan);
    const morphPlaces = runSafely('morph', () => slideMorph.capture(morphPlan, transition === 'morph'), null);   // parts that glide (section 7): measured once
    stage.dataset.transition = transition;
    if (CLIP_TRANSITIONS.includes(transition)) void scenes[index].offsetWidth;   // (its clip first as it waits, so it can open gliding: css/04)
    stage.dataset.transitionSpeed = scenes[index].dataset.transitionSpeed || '';   // and its speed (fast, slow)
    if (state.currentIndex >= 0) leaveScene(currentScene());

    ink.end();   // (a line still being drawn stays on the slide it was drawn on)
    state.currentIndex = index;
    talkEnd.prepare();   // (the last slide of the talk: the closing grid's pictures are made ahead, in idle moments)
    state.step = 0;
    ink.render();   // the lines drawn on this slide earlier in the talk (section 9; its click shows them again: showRevealSteps)
    const scene = currentScene();
    activateScene(scene, GLIDING_TRANSITIONS.includes(transition) || (!!opening && !opening.opens), !!chapterPlan && transition === 'morph');   // (a quick Next fades instead: then nothing glided)
    stage.dataset.slide = scene.dataset.name;    // used by the CSS (logo size)
    deck.dataset.slide = scene.dataset.name;     // used by the CSS (glow colour)
    updateChapterBar();
    slideCounter.textContent = slideCounterText(index);
    slideCounter.title = talkRoutes.counterTitle();   // (round 298: names the talk version presented)
    updateUrlHash(scene);
    if (showEndState) state.step = stepsOf(scene);
    else if (restore) state.step = clamp(Math.round(Number(restore.step) || 0), 0, stepsOf(scene));
    if (restore) slideComponents.resumeMedia(scene, restore.media);   // (its videos go on from where they were, below)
    enterScene(scene, showEndState, !!restore);
    if (restore || showEndState) finishQuietly(scene, !restore);   // (Back, or back to a cue seen before: its entrances are done at once, nothing replays; Back keeps the slide's own glide in)
    selfRunning.schedule();   // a slide that moves on by itself (below)
    readAloud.onSlide();      // Read aloud of the slide stops on another slide (section 16c)
    viewerKeys.onSlide();     // a key hint that waited for a slide without its own key words (section 21b)
    narratedPlay.onSlide();   // Play narrated: this slide's sound and click times (section 16)
    narratedLesson.onSlide();   // a narrated copy: the quiz of this slide waits for its answer, the progress is kept
    runSafely('morph', () => slideMorph.play(scene, morphPlaces, stage, chapterPlan ? chapterMorph.timing() : null));
    if (opening) runSafely('morph', () => cardOpening.play(opening, leaving, scene));
    rehearsals.follow();   // a rehearsal books the time of the slide left (section 10)
    updatePresenterView();
    screenReader.slide(scene, index);   // (title and place, said once)
    slideWarmUp.after(index);   // the next slide is drawn ahead, unseen (below)
  }

  /** Puts a slide on as the active one, its state classes cleared so its entrance animations play again. whole: it glides in
      with its parts in place (a gliding transition, css/04; an agenda a chapter closes into is there at once). glided: its shared parts glide
      in from the slide before (the chapter morph): the rest of it comes in quicker (css/04 .is-glided). */
  function activateScene(scene, whole, glided = false) {
    slideComponents.build(scene);   // (its effects, the first time it comes on)
    cancelPendingReset(scene);
    wakeHiddenSlide(scene);   // (its endless animations go on)
    scene.classList.remove(...SCENE_STATE_CLASSES);
    scene.style.contentVisibility = 'visible';   // (a waiting slide skips its contents' styles: shown for the reflow, so the cleared state classes really end its animations)
    forceReflow(scene);                         // so its entrance animations play again
    scene.style.removeProperty('content-visibility');
    scene.classList.add('is-active', 'is-visible');
    markHideLogo(stage, scene);   // (css: no logo on this slide)
    scene.classList.toggle('is-whole', whole);
    scene.classList.toggle('is-glided', glided);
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
      const scene = scenes[index], warm = () => whenIdle(() => this.warm(scenes[next]), 2000);
      this.timer = setTimeout(() => { this.timer = setTimeout(warm, Math.max(0, this.delayFor(scene) - CONFIG.warmUpAfterMs)); }, CONFIG.warmUpAfterMs);   // (round 256: the slide's timings are read once it is on screen (delayFor is never less than warmUpAfterMs): read as it came on, they styled the page once more before its first frame)
    },
    /** How long after a slide came on its own entrance is over (the last rising part's delay and run, + a short margin), never less than warmUpAfterMs: the warm-up never lands a frame inside the entrance. */
    delayFor(scene) {
      if (!scene) return CONFIG.warmUpAfterMs;
      const stagger = cssTimeMs(scene, '--reveal-stagger') || 0, enter = cssTimeMs(scene, '--scene-enter-delay') || 0, run = cssTimeMs(scene, '--duration-slow') || 0;
      const last = Array.from(scene.querySelectorAll('.reveal')).reduce((most, part) => Math.max(most, parseFloat(part.style.getPropertyValue('--order')) || 0), 0);
      return Math.min(Math.max(CONFIG.warmUpAfterMs, enter + last * stagger + run + CONFIG.warmUpMarginMs), CONFIG.warmUpMaxMs);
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

  /** "4 / 16", "4 / 16 · 3 left out" with chapters left out for this run, or "Backup 1 / 2" on a backup slide. */
  function slideCounterText(index) {
    if (isBackupSlide(index)) return ui('counter.backup', { number: index - mainSlideCount + 1, total: scenes.length - mainSlideCount });
    if (talkRoutes.sequence) return slideNumberText(index) + ' / ' + talkLength();   // a route: its own numbers
    const place = (index + 1) + ' / ' + mainSlideCount;   // (round 256 final: the file's numbers, as the slide labels, Go to and "5 Enter" use them)
    const left = runSkips.size ? scenes.slice(0, mainSlideCount).filter(scene => runSkips.has(scene)).length : 0;
    return left ? ui('counter.leftOut', { place, count: left }) : place;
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

