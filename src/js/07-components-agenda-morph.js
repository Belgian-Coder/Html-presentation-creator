//@ Section 7: agenda buttons and links (data-goto, data-href), morph between slides.
//@ uses: stage, scenes, state, runSafely, showToast, stopWhenOffline, ui, motion, animateCountUps, cueAccess, pairMorphItems, goToSlide, talkPosition, nextSlideIndex (from 02-state, 03-helpers, 03c-interface, 04-texts, 05-sync, 05c-count-ups, 06-behaviours, 08-navigation, 10-talk-routes)
//@ where: shared
  /* ---- Agenda: buttons that jump to a chapter; Next at its end comes back to the agenda ----
     <button class="agenda-item" data-goto="slide name" data-until="last slide of the chapter">.
     data-until is optional (default: the chapter is one slide). A visited chapter is marked.
     Any element with data-href="https://…" (or mailto:) opens that address in a new tab on a click.
     Any other element with data-goto="slide name" goes there on a click too (a link); with data-goto-back, Next on that
     slide comes back (like a chapter of the agenda). */
  const agenda = {
    returnTo: null,   // { agendaIndex, firstIndex, untilIndex } while a chapter opened from the agenda is shown

    /** Listens for clicks on agenda items, data-goto and data-href elements, and text links. */
    setUp() {
      stage.addEventListener('click', event => {
        const link = event.target.closest('a[href]');
        if (link) { if (/^https?:/i.test(link.getAttribute('href')) && stopWhenOffline()) event.preventDefault(); return; }   // (a text link goes where it says; offline, a web link says why it cannot open)
        const item = event.target.closest('.agenda-item, [data-goto], [data-href]');
        if (!item || !stage.contains(item)) return;
        if (cueAccess.hidden(item)) return;   // (not while it waits for its click, nor once a click took it away: it is invisible there)
        event.stopPropagation();
        item.blur();
        if (!item.hasAttribute('data-goto') && !item.matches('.agenda-item')) {   // a web address: in a new tab (only web and mail)
          const href = (item.getAttribute('data-href') || '').trim();
          if (/^https?:/i.test(href) && stopWhenOffline()) return;   // (offline: a toast says why, no dead tab)
          if (/^(https?:|mailto:)/i.test(href)) window.open(href, '_blank', 'noopener');
          return;
        }
        if (item.matches('.agenda-item') || item.hasAttribute('data-goto-back')) { this.open(item); return; }
        const target = scenes.findIndex(scene => scene.dataset.name === item.getAttribute('data-goto'));
        if (target < 0) showToast(ui('components.agendaMissing', { name: item.getAttribute('data-goto') }));
        else if (target !== state.currentIndex) goToSlide(target);
      });
    },
    /** Goes to the slide an item names and remembers the way back to the agenda. */
    open(item) {
      if (demoHoldsSlide()) return;   // (the slide stays during a demo: no way back to keep either)
      const target = scenes.findIndex(scene => scene.dataset.name === item.getAttribute('data-goto'));
      if (target < 0) { showToast(ui('components.agendaMissing', { name: item.getAttribute('data-goto') })); return; }
      if (target === state.currentIndex) return;   // (already there: no way back to keep)
      const until = scenes.findIndex(scene => scene.dataset.name === item.getAttribute('data-until'));
      // the chapter runs from its first slide to its last in the talk being presented (a version's own order: talkPosition); an end before the start is a chapter of one slide
      // a way back inside another one (a link in a chapter): the outer one is kept, for after this one
      this.returnTo = { agendaIndex: state.currentIndex, firstIndex: target, untilIndex: until >= 0 && talkPosition(until) >= talkPosition(target) ? until : target, outer: this.returnTo };
      goToSlide(target);
    },
    /** A slide outside the chapter (Back, Home, the chapter list ...) forgets the way back. */
    followSlide(index) {
      if (this.returnTo && !this.inChapter(index)) this.returnTo = null;
    },
    /** Next on the last slide of a chapter opened from the agenda: back to the agenda (true when it did). */
    takeNext() {
      if (!this.atChapterEnd()) return false;
      const agendaIndex = this.returnTo.agendaIndex, outer = this.returnTo.outer || null;
      this.returnTo = outer;   // (before goToSlide: the audience window hears the way back with the slide)
      goToSlide(agendaIndex, true);
      this.returnTo = outer;   // (after goToSlide: it would forget a way back that does not hold this slide)
      return true;
    },
    /** Back on the first slide of such a chapter: back to the agenda (true when it did). */
    takeBack() {
      if (!this.returnTo || state.currentIndex !== this.returnTo.firstIndex || state.step > 0) return false;
      const agendaIndex = this.returnTo.agendaIndex, outer = this.returnTo.outer || null;
      this.returnTo = outer;   // (before goToSlide: the audience window hears the way back with the slide)
      goToSlide(agendaIndex, true);
      this.returnTo = outer;
      return true;
    },
    /** Where Next goes from the end of such a chapter (for the presenter view's preview), or -1. */
    nextIndex() {
      return this.atChapterEnd() ? this.returnTo.agendaIndex : -1;
    },
    /** Whether slide `index` lies in the chapter, from its first slide to its last in the order of the talk being presented (the chosen version's, else the file's). */
    inChapter(index) {
      const { firstIndex, untilIndex } = this.returnTo;
      return index === firstIndex || index === untilIndex || (talkPosition(index) >= talkPosition(firstIndex) && talkPosition(index) <= talkPosition(untilIndex));
    },
    /** On the last slide of such a chapter, or on the last one Next reaches in it (its later slides skipped). */
    atChapterEnd() {
      if (!this.returnTo) return false;
      const index = state.currentIndex, { untilIndex } = this.returnTo;
      if (index === untilIndex) return true;
      if (!this.inChapter(index)) return false;
      const next = nextSlideIndex(index);
      return next < 0 || !this.inChapter(next);
    },
    /** The presenter view's cue on the last slide of such a chapter. */
    cue() {
      return this.atChapterEnd() ? ui('cue.backToAgenda') : null;
    },
    /** Marks the agenda items whose chapter is on screen now (both windows do this themselves). */
    markVisited(scene) {
      stage.querySelectorAll('.agenda-item[data-goto="' + CSS.escape(scene.dataset.name) + '"]').forEach(item => item.classList.add('is-visited'));
    },
  };

  /* ---- Morph: parts of the old and the new slide that belong together glide from their old place to their new one ----
     Pairs (pairMorphItems, section 8): the same data-morph name always; with the Morph transition (data-transition="morph", or picked
     by the deck) also the same picture, the same text, the same heading level or role. The pairs are found from the markup, the old
     places measured once (offsetLeft/offsetTop: the layout without the slide's own animations, the same in every window and size);
     each pair glides (transform only, FLIP) while the two slides cross-fade, and the old part glides along as it fades. */
  const slideMorph = {
    durationMs: 700,
    /** The animations of the glide on the stage now (stop cancels them). */
    running: [],
    /** What an automatic morph may pair: named parts, pictures, headings and lines of text. */
    PARTS: '[data-morph], img[data-asset], h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption, .eyebrow',
    /** The header of a slide's column (eyebrow and heading): all that glides between two slides that share it (keepsHeader, section 8). */
    HEADER: ':scope > .content > .eyebrow:first-child, :scope > .content > .eyebrow:first-child + h2',
    /** The parts of a slide that may glide, and what pairMorphItems compares for each (auto: also pictures, texts and roles; only: a selector instead of PARTS). */
    itemsOf(scene, auto, live, only) {
      const elements = [], items = [];
      for (const element of scene.querySelectorAll(only || (auto ? this.PARTS : '[data-morph]'))) {
        if (elements.length >= 80) break;
        if (element.closest('.speaker-notes, [data-fx-runtime], [hidden], svg, .scene-opening, [data-morph="off"]') || (auto && !element.hasAttribute('data-morph') && element.closest('[class*="fx-"]'))) continue;   // (an effect moves its own parts)
        if (live && element.closest('[data-reveal-step]:not(.is-revealed)')) continue;   // (the old slide: only what is on show)
        const text = auto && element.tagName !== 'IMG' ? element.textContent.replace(/\s+/g, ' ').trim() : '';
        const tag = element.tagName.toLowerCase();
        items.push({
          name: element.getAttribute('data-morph') || '',
          asset: auto ? element.getAttribute('data-asset') || '' : '',
          text: text.length > 1 && text.length <= 200 ? text : '',
          role: !auto ? '' : /^h[1-6]$/.test(tag) ? tag : element.classList.contains('eyebrow') ? 'eyebrow' : '',
          within: elements.reduce((list, other, index) => (other.contains(element) ? list.concat(index) : list), []),
        });
        elements.push(element);
      }
      return { elements, items };
    },
    /** The pairs of the slide we leave and the one that comes (no layout read). auto: pictures, texts and roles too; only: just these parts. */
    plan(fromScene, toScene, auto, only) {
      if (!fromScene || !toScene || fromScene === toScene || motion.reduced) return null;
      const from = this.itemsOf(fromScene, auto, true, only), to = this.itemsOf(toScene, auto, false, only);
      return { from: from.elements, to: to.elements, pairs: pairMorphItems(from.items, to.items) };
    },
    /** Where the old part of every pair that will glide is, in stage pixels (named pairs always, the others only with the Morph transition). */
    capture(plan, morphing) {
      if (!plan) return [];
      return plan.pairs.filter(([, , rule]) => rule === 'name' || morphing)
        .map(([i, j, rule]) => ({ source: plan.from[i], target: plan.to[j], box: stageBoxOf(plan.from[i]), rule }))
        .filter(pair => pair.box.width && pair.box.height);
    },
    /** Ends a glide still running on the stage at once (a slide change during it, such as Back): its animations cancelled, no part left marked or half faded. */
    stop() {
      const running = this.running;
      this.running = [];
      running.forEach(animation => { try { animation.cancel(); } catch (error) { /* it ended */ } });
      stage.querySelectorAll('.is-morph-source, .is-morph-target, .is-morph-fade').forEach(element => element.classList.remove('is-morph-source', 'is-morph-target', 'is-morph-fade'));
      stage.classList.remove('is-morphing');
    },
    /** After the new slide came on: its paired parts start at the old place and glide to their own; the old ones glide along.
        `on`: the stage that holds both slides (the editor's transition preview has its own); `timing`: { duration, easing } of another glide (the chapter morph). */
    play(scene, places, on = stage, timing = null) {
      scene.querySelectorAll('.is-morphed').forEach(element => element.classList.remove('is-morphed'));   // from an earlier visit
      if (!places || !places.length) return;
      // (a target inside a part still waiting for its entrance, or a click item not shown yet: no glide into nothing)
      const pairs = places.filter(({ target }) => target.isConnected && !target.parentElement.closest('.reveal:not(.is-morphed)') && !target.closest('[data-reveal-step]:not(.is-revealed)'));
      if (!pairs.length) return;
      const boxes = pairs.map(({ target }) => stageBoxOf(target));   // (all reads first, then the writes)
      const same = pairs.map(({ source, target }) => target.tagName === 'IMG' || morphWordsOf(source) === morphWordsOf(target));
      // other words (a heading that changes): they cross-fade in place of a stretch, scaled only as their letters' size changes;
      // a card of the chapter morph (rule 'chapter') stays whole as its box glides: only its parts with other words or pictures cross-fade
      const sizes = pairs.map(({ source, target, rule }, index) => (!same[index] && rule !== 'chapter' ? parseFloat(getComputedStyle(source).fontSize) / parseFloat(getComputedStyle(target).fontSize) || 1 : 0));
      const childFades = pairs.map(({ source, target, rule }, index) => (!same[index] && rule === 'chapter' ? morphChildFades(Array.from(source.children, morphKeyOf), Array.from(target.children, morphKeyOf)) : null));
      const keep = animation => { if (on === stage) this.running.push(animation); return animation; };
      on.classList.add('is-morphing');
      const easing = timing ? timing.easing : 'cubic-bezier(.45,0,.2,1)', duration = timing ? timing.duration : this.durationMs;
      pairs.forEach(({ source, target, box: from, rule }, index) => {
        const to = boxes[index];
        if (!to.width || !to.height) return;
        source.classList.add('is-morph-source');
        target.classList.add('is-morph-target');
        let scaleX = from.width / to.width, scaleY = from.height / to.height, backX = 1 / scaleX, backY = 1 / scaleY;
        // a box keeps its own shape change; text of another length scales evenly (by its height) so it is not squeezed; a card of the chapter
        // morph that changes its shape (a row card that grows into a focus card) scales evenly too, never past the other card's box: no card covers its neighbours
        if (Math.abs(scaleX - scaleY) > .25 && rule === 'chapter') { scaleX = scaleY = Math.min(scaleX, scaleY); backX = backY = Math.min(backX, backY); }
        else if (Math.abs(scaleX - scaleY) > .25) { scaleX = scaleY; backX = 1 / scaleX; backY = 1 / scaleY; }
        const fadeOut = element => keep(element.animate([{ opacity: 1 }, { opacity: 0, offset: .3 }, { opacity: 0 }], { duration, fill: 'forwards' })).finished.then(fadeDone => fadeDone.cancel(), () => {});
        const fadeIn = element => keep(element.animate([{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1, offset: .65 }, { opacity: 1 }], duration));
        if (sizes[index]) {   // other words: the old fade out in the first 30% of the glide, the new in from 30% to 65% (never both at once)
          scaleX = scaleY = sizes[index];
          backX = backY = 1 / scaleX;
          target.classList.add('is-morph-fade');
          fadeIn(target);
          fadeOut(source);
        }
        if (childFades[index]) childFades[index].forEach((fades, at) => {   // (the card's frame and its unchanged parts stay; the changed ones cross-fade)
          if (!fades) return;
          fadeIn(target.children[at]);
          if (source.children[at]) fadeOut(source.children[at]);
        });
        const dx = from.left - to.left, dy = from.top - to.top;
        const animation = keep(target.animate([
          { transformOrigin: '0 0', transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + scaleX + ',' + scaleY + ')' },
          { transformOrigin: '0 0', transform: 'none' },
        ], { duration, easing }));
        keep(source.animate([   // the old part goes the same way while its slide fades: one part seems to move
          { transformOrigin: '0 0', transform: 'none' },
          { transformOrigin: '0 0', transform: 'translate(' + (-dx) + 'px,' + (-dy) + 'px) scale(' + backX + ',' + backY + ')' },
        ], { duration, easing, fill: 'forwards' })).finished.then(animationDone => animationDone.cancel(), () => {});
        target.classList.add('is-morphed');   // stays until the next visit: its own entrance animation never plays afterwards
        if (same[index]) runSafely('count-up', () => animateCountUps(target, true));   // the same numbers glide as they were (their end, not counted again); new numbers count up as usual
        const done = () => {
          target.classList.remove('is-morph-target', 'is-morph-fade');
          source.classList.remove('is-morph-source');
          if (!on.querySelector('.is-morph-target')) { on.classList.remove('is-morphing'); if (on === stage) this.running = []; }
        };
        animation.onfinish = done;
        animation.oncancel = done;
      });
    },
  };

  /* ---- An agenda card opens into its chapter ----
     A slide change with a named morph pair whose old part sits in an agenda card (.agenda-item): the new slide grows out of that card's
     frame to the whole stage, over the old one, while the pair glides and the chapter title rises in as usual. Back to the agenda
     closes the slide into its card. Calm or reduced motion: the slide's own transition. */
  const cardOpening = {
    durationMs: 600,
    easing: 'cubic-bezier(.65,0,.35,1)',
    /** The card a slide change opens from or closes into, from the morph pairs (slideMorph.plan): { card, opens }, or null. */
    plan(morphPlan) {
      if (!morphPlan || isCalmMotion()) return null;   // (reduced motion makes no plan)
      for (const [i, j, rule] of morphPlan.pairs) {
        const from = morphPlan.from[i].closest('.agenda-item'), to = morphPlan.to[j].closest('.agenda-item');
        if (rule === 'name' && !from !== !to) return { card: from || to, opens: !!from };
      }
      return null;
    },
    /** Grows slide `scene` out of the card over `leaving` (opens), or shrinks `leaving` into the card over `scene`. */
    play({ card, opens }, leaving, scene) {
      if (!leaving) return;
      const box = stageBoxOf(card), cardStyle = getComputedStyle(card);
      const frame = 'inset(' + box.top + 'px ' + (CONFIG.stage.width - box.left - box.width) + 'px ' + (CONFIG.stage.height - box.top - box.height) + 'px ' + box.left + 'px round ' + cardStyle.borderTopLeftRadius + ')';
      const small = { clipPath: frame, backgroundColor: cardStyle.backgroundColor };
      const big = { clipPath: 'inset(0px 0px 0px 0px round 0px)', backgroundColor: getComputedStyle(scene).getPropertyValue('--color-background').trim() || cardStyle.backgroundColor };
      const shown = { opacity: 1, visibility: 'visible', zIndex: 2 };
      const timing = { duration: this.durationMs, easing: this.easing };
      if (opens) {   // (the old slide stays under it until the frame fills the stage; then the frame gives way to the page's own background in 150 ms)
        const grown = this.durationMs / (this.durationMs + 150);
        scene.animate([{ ...shown, ...small, easing: this.easing }, { ...shown, ...big, offset: grown }, { ...shown, ...big, backgroundColor: 'transparent' }], { duration: this.durationMs + 150 });
        leaving.animate([{ opacity: 1, visibility: 'visible' }, { opacity: 1, visibility: 'visible' }], { duration: this.durationMs });
      } else {
        leaving.animate([{ ...shown, ...big }, { ...shown, offset: .7 }, { ...shown, ...small, opacity: 0 }], timing);
      }
    },
  };

  /** The words of a part as they end: a number that counts up is read as its end number (data-to), whatever it shows now. */
  function morphWordsOf(element) {
    let part = element;
    if (element.querySelector('.count-up')) {
      part = element.cloneNode(true);
      part.querySelectorAll('.count-up').forEach(number => { number.textContent = number.getAttribute('data-to') || number.textContent; });
    }
    return part.textContent.replace(/\s+/g, ' ').trim();
  }
  /** What a part of a card is, to tell whether it changed between two slides: its tag and its words, or its markup when it has none (an icon). */
  function morphKeyOf(element) {
    const text = morphWordsOf(element);
    return element.tagName + ':' + (text || element.innerHTML);
  }
  /** Which parts of a gliding card cross-fade (pure): for each key of the new card's parts, true when the old card has no part with that key at that place. */
  function morphChildFades(fromKeys, toKeys) {
    return toKeys.map((key, at) => fromKeys[at] !== key);
  }

  /** The box of an element in stage pixels, from the layout (not the animations). */
  function stageBoxOf(element) {
    let left = 0, top = 0, current = element;
    while (current && current !== stage) {
      left += current.offsetLeft;
      top += current.offsetTop;
      current = current.offsetParent;
    }
    return { left, top, width: element.offsetWidth, height: element.offsetHeight };
  }

