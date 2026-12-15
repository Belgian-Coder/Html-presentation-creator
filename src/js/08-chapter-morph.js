//@ Section 8: the automatic morph within a chapter: Next to the following slide of the same chapter glides the parts both slides share.
//@ uses: root, scenes, state, stage, motion, storage, CONFIG, nextSlideIndex, picksTransition, slideMorph, byId, runSafely (from 01-config, 02-state, 03-helpers, 05-sync, 07-components-agenda-morph, 08-navigation, 10-talk-routes)
//@ where: shared
  /* ---- Automatic morph within a chapter (round 253) ----
     Next from a slide to the following one of the same chapter (the same data-title): the eyebrow and the heading with the same words,
     and the cards or steps with the same title words (else at the same place of a row as long on both), glide from where they were to where they are (450 ms, --ease-out) and skip
     their own entrance (no rise-in, no shine of the highlight); the rest of the new slide comes in as usual. Only the live slide (both windows):
     still copies, picture export and applyCueState never morph. Off: Settings › Calm motion › Glide shared parts between slides
     (CONFIG.storageKeys.glideParts), reduced motion (Calm motion keeps it: a short glide is no endless loop), data-morph="off" on either slide, a slide with its own transition, a deck
     that picks transitions, or named data-morph parts (the author's own morph wins). */
  const chapterMorph = {
    durationMs: 450,
    /** The rows whose items pair: by their title words first (any row), then by their place when both slides have as many in that row. */
    ROWS: ['.cards > .card', '.process-steps > li', '.stats > .stat', '.roadmap > li', '.compare-columns > .compare-column'],

    /** True unless the person turned it off (on by default). */
    isOn() { return storage.read(CONFIG.storageKeys.glideParts) !== false; },
    /** Puts the glide back on, as the file has it (Reset Look, Reset everything kept in this browser: round 253), and the switch with it. */
    reset() { storage.write(CONFIG.storageKeys.glideParts, null); const box = byId('glideParts'); if (box) box.checked = !motion.reduced; },
    /** True when slide `index` comes in with the chapter morph from `leaving` (chapterMorphApplies on this deck). */
    applies(leaving, index) {
      if (!leaving || index < 0 || !scenes[index]) return false;
      const entering = scenes[index], named = scene => !!scene.querySelector('[data-morph]:not([data-morph="off"])');
      return chapterMorphApplies({
        on: this.isOn(), reduced: motion.reduced, forward: nextSlideIndex(state.currentIndex) === index,
        fromTitle: leaving.dataset.title || '', toTitle: entering.dataset.title || '', ownTransition: !!entering.dataset.transition || picksTransition(index),
        optOut: leaving.getAttribute('data-morph') === 'off' || entering.getAttribute('data-morph') === 'off', named: named(leaving) || named(entering),
        zoomed: stage.hasAttribute('data-step-zoomed'),
      });
    },
    /** The title of a row item: the words of its first b, strong, h3, h4 or .stat-label (what chapterMorphPairs matches first). */
    TITLE: ':is(b, strong, h3, h4, .stat-label)',
    /** The parts of a slide that may pair: its eyebrow, its heading and the items of its rows, with what chapterMorphPairs compares. live: only what is on show (the slide we leave). */
    itemsOf(scene, live) {
      const elements = [], items = [], content = scene.querySelector(':scope > .content');
      if (!content) return { elements, items };
      const usable = element => !!element && !element.closest('[data-morph="off"], [data-fx-runtime], [hidden], .speaker-notes') && !element.closest('[class*="fx-"]')
        && !(live ? element.closest('[data-reveal-step]:not(.is-revealed)') : element.closest('[data-reveal-step]'))   // (a part that waits for a click: never glides in before it)
        && (live || !element.parentElement.closest('.reveal'));   // (a part inside a block that rises in with the slide, such as .cards.reveal: it comes with its block, as slideMorph.play would drop it)
      const words = element => (element ? element.textContent.replace(/\s+/g, ' ').trim() : '');
      const add = (element, kind, index) => {
        if (!usable(element)) return;
        elements.push(element);
        items.push({ kind, index, text: words(element), title: /^row/.test(kind) ? words(element.querySelector(this.TITLE)) : '' });
      };
      add(content.querySelector(':scope > .eyebrow:first-child'), 'eyebrow', 0);
      add(content.querySelector(':scope > :is(h1, h2)'), 'heading', 0);
      this.ROWS.forEach((selector, row) => Array.from(content.querySelectorAll(selector)).slice(0, 12).forEach((element, index) => add(element, 'row' + row, index)));
      return { elements, items };
    },
    /** The pairs of the slide we leave and the one that comes, in slideMorph's form ({ from, to, pairs }), or null when nothing pairs. */
    plan(leaving, entering) {
      const from = this.itemsOf(leaving, true), to = this.itemsOf(entering, false);
      const pairs = chapterMorphPairs(from.items, to.items);
      return pairs.length ? { from: from.elements, to: to.elements, pairs } : null;
    },
    /** The glide's length and easing: 450 ms on the theme's --ease-out. */
    timing() { return { duration: this.durationMs, easing: getComputedStyle(root).getPropertyValue('--ease-out').trim() || 'cubic-bezier(.16, 1, .3, 1)' }; },
    /** Settings › Calm motion › Glide shared parts between slides: the switch shows the choice (off and locked when the system asks for less motion) and keeps it. */
    setUp() {
      const box = byId('glideParts');
      if (!box) return;
      const show = () => { box.checked = this.isOn() && !motion.reduced; box.disabled = motion.reduced; };
      show();
      box.addEventListener('change', () => { storage.write(CONFIG.storageKeys.glideParts, box.checked ? null : false); });
      new MutationObserver(show).observe(root, { attributes: true, attributeFilter: ['class'] });   // (Animations on or off: the switch follows)
    },
  };

  /** True when a slide change gets the chapter morph (pure): the option on, no reduced motion, Next to the following slide of the same
      chapter (a chapter title both have), the slide without a transition of its own, nobody's data-morph="off", no named morph parts, no zoomed click. */
  function chapterMorphApplies({ on, reduced, forward, fromTitle, toTitle, ownTransition, optOut, named, zoomed }) {
    return !!on && !reduced && !!forward && !!fromTitle && fromTitle === toTitle && !ownTransition && !optOut && !named && !zoomed;
  }
  /** Pairs the parts of two slides of one chapter (pure). Items: { kind ('eyebrow', 'heading', 'row0' …), index (its place in its row), text, title (a row item's title words) }.
      The eyebrow and the heading pair when their words are the same. A row item pairs first with the item of the same title words, whatever its place
      or row (a card that moves, or grows into a focus card); then the rest by place, only when both slides have as many items in that row.
      What pairs with nothing comes in as usual. Returns [[from, to, 'chapter'], ...]. */
  function chapterMorphPairs(from, to) {
    const pairs = [], taken = new Set(), used = new Set();
    const pair = (i, j) => { pairs.push([i, j, 'chapter']); used.add(i); taken.add(j); };
    from.forEach((item, i) => {
      if (/^row/.test(item.kind)) return;
      const j = to.findIndex((other, at) => !taken.has(at) && other.kind === item.kind && !!item.text && other.text === item.text);
      if (j >= 0) pair(i, j);
    });
    from.forEach((item, i) => {
      if (!/^row/.test(item.kind) || !item.title) return;
      const j = to.findIndex((other, at) => !taken.has(at) && /^row/.test(other.kind) && other.title === item.title);
      if (j >= 0) pair(i, j);
    });
    const count = (list, kind) => list.filter(item => item.kind === kind).length;
    from.forEach((item, i) => {
      if (used.has(i) || !/^row/.test(item.kind) || count(from, item.kind) !== count(to, item.kind)) return;
      const j = to.findIndex((other, at) => !taken.has(at) && other.kind === item.kind && other.index === item.index);
      if (j >= 0) pair(i, j);
    });
    return pairs;
  }
