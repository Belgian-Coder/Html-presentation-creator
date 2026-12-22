//@ Section 7: the cover title (.hero h1) and the giant gradient word (.fx-fill-word) shrink to fit their room; a box's heading shrinks until its longest word fits.
//@ uses: deck, runSafely, init, customAnimations, scenes, slideFooter, slideNumberText, progressLine, splitText, drawQrCode, drawChart, runEffects, backgroundVideo, agenda, chapterMorph, quietHiddenSlides, measureShapeDraw, numberLines, startBreakTimer, revealStepsBehaviour, MEDIA_PLAYED, playStepOf, updateVideos, effectInfo, resetVideo, quietHiddenSlide, stillBreakTimer, applyCueState (from 03-helpers, 23-startup, 07-components-motion, 02-state, 10-stills-print, 07-qr-code, 07-components-charts, 07-effects-registry, 07-components-media, 08-navigation, 06-behaviours, 07-components-agenda-morph, 08-chapter-morph)
//@ where: shared
  /* ---- The cover's big title (.hero h1): its size fits the room ----
     The CSS size (17rem) is the most it takes. A longer title gets smaller until it fits the room the slide leaves it
     (heroTitleRoom: the slide's height less its own top and bottom padding, a small margin and the height of what the
     cover holds besides the title, the eyebrow, tagline and byline, as they are now; at most 560 px), it takes two
     lines while they hold 128 px or more, else three lines at most (down to 72 px for that; balanced lines, css text-wrap),
     and no word runs wider than its column, so a longer French or Dutch title keeps nearly the size of the English one; a title too long for three lines takes more, down to 96 px (then to 44 px when even that does not fit; a word still too long breaks). The size is a run-time --title-fit on the title: the editor never saves it. */
  const HERO_TITLE_FLOOR = 96;
  const HERO_LONG_FLOOR = 44;   // (a title of several sentences: smaller still, so every word shows; Check my slides still flags one that does not fit even then)
  const HERO_LINES_FLOOR = 72;   // (to stay on three lines (HERO_MAX_LINES) a title may go this small; one that needs more lines anyway stops at HERO_TITLE_FLOOR)
  const HERO_MAX_LINES = 3;
  const HERO_TWO_LINES_GOOD = 128;   // (a title that fits two lines at this size or more stays on two lines; below it, three lines keep it bigger)
  /** The height (px) a cover title may take: the slide less its padding (64 + 84 px: the controls bar's room), 16 px and what else the cover holds (its own size does not change that). */
  function heroTitleRoom(title) {
    const scene = title.closest('.scene'), content = title.parentElement;
    if (!scene || !scene.clientHeight || !content) return 491;
    const look = getComputedStyle(scene), padding = (parseFloat(look.paddingTop) + parseFloat(look.paddingBottom)) || 148;
    return Math.max(200, Math.min(560, scene.clientHeight - padding - 16 - (Math.max(content.offsetHeight, content.scrollHeight) - title.offsetHeight)));   // (scrollHeight: a column held to the slide's height still counts what runs past it)
  }
  /** Whether a cover title, at its size now, fits its room (its lines' height; `lines` lines at most unless `anyLines`; no word wider than the column). */
  function heroTitleFits(title, room = heroTitleRoom(title), anyLines = false, lines = HERO_MAX_LINES) {
    const line = anyLines ? 0 : parseFloat(getComputedStyle(title).lineHeight) || 0;
    return title.offsetHeight <= room && (!line || title.offsetHeight <= line * (lines + .3)) && title.scrollWidth <= title.clientWidth + 1;
  }
  /** Fits a cover title to its room (a box's heading: fitWordHead); a slide that waits off screen is laid out just for the measuring. */
  function fitHeroTitle(title, shrinkOnly) {
    if (!title || !title.isConnected) return;
    const waiting = title.closest('.scene:not(.is-active):not(.is-leaving)');   // (a waiting slide is not laid out: it is shown while the title is measured)
    const fit = title.matches(WORD_HEADS) ? fitWordHead : fitHeroTitleNow;
    if (!waiting || waiting.style.contentVisibility) return fit(title, shrinkOnly);
    waiting.style.contentVisibility = 'visible';
    try { fit(title, shrinkOnly); } finally { waiting.style.removeProperty('content-visibility'); if (!waiting.getAttribute('style')) waiting.removeAttribute('style'); }
  }
  /** Whether a giant gradient word (.fx-fill-word) fits: no word wider than its column, and at most two lines. */
  function fillWordFits(word) {
    return word.scrollWidth <= word.parentElement.clientWidth + 1 && word.offsetHeight <= parseFloat(getComputedStyle(word).fontSize) * 2.1;
  }
  /** The words of a cover title as it lies now: their widths and the space between them, in the title's own pixels (a word in several tags is one word); null for a title with a line break, a picture or no words. */
  function heroTitleWords(title) {
    if (title.querySelector('br, img, svg')) return null;
    const box = title.getBoundingClientRect(), scale = title.offsetWidth ? box.width / title.offsetWidth : 0;
    if (!scale) return null;
    const range = document.createRange(), walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT), words = [], rects = [];
    let open = false;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      for (const part of node.data.matchAll(/\s+|\S+/g)) {
        if (/^\s/.test(part[0])) { open = false; continue; }
        range.setStart(node, part.index); range.setEnd(node, part.index + part[0].length);
        const rect = range.getBoundingClientRect(), width = rect.width / scale;
        if (open) { words[words.length - 1] += width; rects[rects.length - 1] = rect; } else { words.push(width); rects.push(rect); }
        open = true;
      }
    }
    if (!words.length) return null;
    const gaps = rects.slice(1).map((rect, at) => Math.abs(rect.top - rects[at].top) < 2 ? (rect.left - rects[at].right) / scale : 0).filter(gap => gap > 0);
    return { words, space: gaps.length ? Math.min(...gaps) : 0 };
  }
  /** The largest size (px) at which `words` (measured at size `size`) go on `lines` lines of `width` px and those lines stay within `room` px (`lineRatio`: line height per px of size): a guess the fit then checks; 0 when there is none. */
  function heroTitleGuess(measure, size, width, room, lineRatio, lines) {
    if (!measure || !size || !width || !lineRatio) return 0;
    const { words, space } = measure, lineWidth = (from, to) => words.slice(from, to + 1).reduce((sum, word) => sum + word, 0) + (to - from) * space;
    const linesAt = most => { let count = 1, line = -space; for (const word of words) { if (word > most) return Infinity; if (line + space + word > most) { count++; line = word; } else line += space + word; } return count; };
    const widths = [];
    for (let from = 0; from < words.length; from++) for (let to = from; to < words.length; to++) widths.push(lineWidth(from, to));
    const most = widths.sort((one, other) => one - other).find(candidate => linesAt(candidate + .01) <= lines);   // (the narrowest column the words fit in on `lines` lines)
    return most ? Math.min(size * width / most, room / (lines * lineRatio)) : 0;
  }
  const manyLines = new WeakSet();   // cover titles whose last fit went to more than three lines (typing then skips the three-line search)
  /** Fits a cover title (or a giant gradient word) now: the largest size that fits (halving the gap), down to the floor; a word too long even then may break.
      Round 250: each answer is remembered (a size that fits means every smaller one does), and the words measured once at the first size guess the answer,
      which two looks check first: the halving then finds the very same size with about half the layouts. */
  function fitHeroTitleNow(title, shrinkOnly) {
    const sofar = shrinkOnly ? parseFloat(title.style.getPropertyValue('--title-fit')) : NaN;   // (typing, the text no longer fits at this size: the answer is below it, and near it)
    if (!sofar) title.style.removeProperty('--title-fit');
    title.style.removeProperty('--title-wrap');
    const room = title.matches('.fx-fill-word') ? 0 : heroTitleRoom(title);
    const fits = room ? () => heroTitleFits(title, room) : () => fillWordFits(title);
    if (!title.clientWidth || (!sofar && fits())) { if (title.getAttribute('style') === '') title.removeAttribute('style'); return; }
    const look = getComputedStyle(title), now = parseFloat(look.fontSize);
    const top = sofar || now || 272;
    /** `test` at a size, remembered: a size at or under one that fitted fits, one at or over one that did not does not. */
    const atSize = test => {
      let pass = -Infinity, fail = Infinity;
      return size => {
        if (size <= pass) return true;
        if (size >= fail) return false;
        title.style.setProperty('--title-fit', size + 'px');
        const ok = test();
        if (ok) pass = size; else fail = size;
        return ok;
      };
    };
    /** The largest size from `floor` up that fits by `fitsAt` (halving the gap), set on the title and returned; `guess`: a likely answer, looked at first. */
    const largest = (floor, fitsAt, guess) => {
      let low = floor, high = top;
      if (guess > floor && guess < top - 1) { fitsAt(Math.floor(guess)); fitsAt(Math.floor(guess) + 1); }   // (a right guess: the halving needs a real look only between these two)
      else if (guess > 0 && guess <= floor) fitsAt(floor);   // (the guess says not even the floor fits: one look, and every size the halving tries above it is known)
      if (sofar && floor < sofar * .85 && fitsAt(sofar * .85)) low = sofar * .85;   // (one more letter takes a little off the size: one look just below it often shortens the search by half)
      for (let round = 0; round < 9 && high - low > 1; round++) {
        const middle = (low + high) / 2;
        if (fitsAt(middle)) low = middle; else high = middle;
      }
      title.style.setProperty('--title-fit', Math.floor(low) + 'px');
      return Math.floor(low);
    };
    const padding = parseFloat(look.paddingLeft) + parseFloat(look.paddingRight) || 0, lineRatio = (parseFloat(look.lineHeight) || 0) / now;
    const measure = room && now ? heroTitleWords(title) : null, guess = lines => heroTitleGuess(measure, now, title.clientWidth - padding, room, lineRatio, lines);
    const twoAt = atSize(() => heroTitleFits(title, room, false, 2)), fitsAt = atSize(fits);
    const tryTwo = room && !(sofar && (manyLines.has(title) || sofar < HERO_TWO_LINES_GOOD));   // (typing below 128 px: two lines that big are past already, no jump up and back per key)
    let size = top;
    if (tryTwo) size = largest(HERO_TWO_LINES_GOOD, twoAt, guess(2));   // (two lines first, while they stay big)
    if (!(room && sofar && manyLines.has(title)) && !(tryTwo && twoAt(size))) size = largest(room ? HERO_LINES_FLOOR : HERO_TITLE_FLOOR, fitsAt, guess(HERO_MAX_LINES));   // (typing, the last full fit already went to more lines: three lines will not do now either)
    if (room && !fitsAt(size)) {   // (too long for three lines even small: the usual floor, on more lines; then lower still)
      manyLines.add(title);
      const anyAt = atSize(() => heroTitleFits(title, room, true));
      size = largest(HERO_TITLE_FLOOR, anyAt);
      if (!anyAt(size)) largest(HERO_LONG_FLOOR, anyAt);
    } else manyLines.delete(title);
    if (title.scrollWidth > title.clientWidth + 1) title.style.setProperty('--title-wrap', 'anywhere');   // (a word too long even at the smallest size: it breaks)
  }
  /** True when a cover title (already fitted) is at the smallest size and still takes more room than the slide leaves it. */
  function heroTitleTooBig(title) {
    return title.isConnected && title.clientWidth > 0 && parseFloat(getComputedStyle(title).fontSize) <= HERO_TITLE_FLOOR + 1 && title.offsetHeight > heroTitleRoom(title);
  }
  /** At start-up: loads the theme's three fonts (they are in the file) while the slides wait unseen (data-fonts, css/base), so no word moves when they come. */
  function loadThemeFonts() {
    if (!document.fonts) return;
    const look = getComputedStyle(deck);
    root.dataset.fonts = 'loading';
    const loads = ['--font-display', '--font-body', '--font-mono'].map(name => document.fonts.load('1em ' + look.getPropertyValue(name)).catch(() => {}));
    const waited = new Promise(done => setTimeout(() => {
      fontWait.over = true;
      try {
        if (document.fonts.status === 'loading') {   // (waited long enough: measured with the fallback fonts there are; round 300: measured again whenever a late face comes)
          runSafely('fonts late', () => slideComponents.measureAgain(true));
          refitWhenFontsCome(document.fonts, () => runSafely('late fonts', () => slideComponents.measureAgain(true)));
        }
      } finally { done(); }   // (round 300: the slides show after the cap whatever happens: never a page held unseen)
    }, CONFIG.fontWaitMs));
    Promise.race([Promise.all(loads).then(() => document.fonts.ready), waited]).then(() => {   // (ready: also the weights and accents the slides use, which load only once the hidden slides are laid out)
      if (!fontsStillComing()) runSafely('first slide fonts', () => slideComponents.measureAgain(true));   // (the slide on screen is fitted in this same task, before it shows: fonts.ready answers a task later, and a frame between showed the title at its first size and moved it)
      root.removeAttribute('data-fonts');
      runSafely('start-up mark', () => performance.mark('deck-shown'));   // (round 250: the first slide shows, its cover title fitted: what a start-up measure times)
    });
  }
  /** Round 300: `wait` (a font load or fonts.ready), or `ms` at most: a font that never loads (a stalled request, a blocked or broken face) holds nothing up. */
  function fontsOrCap(wait, ms) {
    return Promise.race([Promise.resolve(wait).catch(() => {}), new Promise(done => setTimeout(done, ms))]);
  }
  /** Round 300: calls `measure` once for each batch of the faces still loading now that comes after all (one call for faces that arrive together; a face that fails or never comes calls nothing). */
  function refitWhenFontsCome(fonts, measure) {
    if (!fonts || typeof fonts.forEach !== 'function') return;
    let queued = false;
    const came = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; measure(); }, 0); };
    fonts.forEach(face => { if (face.status === 'loading' && face.loaded) face.loaded.then(came, () => {}); });
  }
  /** Round 247: how many font faces of the page are loaded, as a short text (a new face loaded changes it: the slides measure again). */
  function loadedFontFaces() {
    if (!document.fonts || typeof document.fonts.forEach !== 'function') return '';
    let count = 0;
    document.fonts.forEach(face => { if (face.status === 'loaded') count++; });
    return String(count);
  }
  const fontWait = { over: false };   // the start-up's wait for the fonts is over (CONFIG.fontWaitMs)
  /** True while the fonts of the start-up are still loading (at most CONFIG.fontWaitMs): a measure now is thrown away when they come, so it waits (start-up stays short). */
  function fontsStillComing() {
    return !fontWait.over && !!document.fonts && document.fonts.status === 'loading';
  }
  /* ---- A box's heading (a card, an agenda chapter, a step, a roadmap point): its longest word fits ----
     A long word ("Samenvatting", "Vorstellungsgespräch") in a narrow box gets the heading smaller (a run-time --word-fit
     zoom, css 7z, never saved), down to WORD_FIT_FLOOR; only a word too long even then breaks (with a hyphen where the
     browser knows the language). A card's text and an agenda chapter's line do the same, down to WORD_TEXT_FLOOR, and
     the texts of one row take one size ("Recommandations", "Opmerkingen" whole in a row of five cards). */
  const WORD_HEADS = ':is(.card, .agenda-item, .process-steps > li, .roadmap > li, .fx-cube-face) > b, .card > span, .agenda-item > small';
  const WORD_TEXTS = '.card > span, .agenda-item > small';
  const WORD_FIT_FLOOR = .6;
  const WORD_TEXT_FLOOR = .75;
  /** Fits a box's heading (or text) now: the zoom at which its longest word is as wide as the box at most. */
  function fitWordHead(head) { fitWordHeads([head]); }
  /** Fits many box headings and texts at once: all writes, then all reads, then all writes (two layouts in all, not two per heading). */
  function fitWordHeads(heads) {
    heads.forEach(head => {
      head.style.removeProperty('--word-fit');
      if (head.getAttribute('style') === '') head.removeAttribute('style');
      head.classList.add('is-word-measure');   // (no break inside a word for a moment: a long word runs out and shows how long it is)
    });
    const zooms = heads.map(head => { const room = head.clientWidth, wide = head.scrollWidth; return room && wide > room + 1 ? Math.floor(room / wide * 100) / 100 : 1; });
    const rowOf = head => head.parentElement.parentElement, rows = new Map();   // (the texts of one row: the smallest zoom any of them needs)
    heads.forEach((head, index) => { if (head.matches(WORD_TEXTS)) rows.set(rowOf(head), Math.min(rows.has(rowOf(head)) ? rows.get(rowOf(head)) : 1, zooms[index])); });
    heads.forEach((head, index) => {
      head.classList.remove('is-word-measure');
      if (!head.classList.length) head.removeAttribute('class');
      const text = head.matches(WORD_TEXTS), zoom = text ? rows.get(rowOf(head)) : zooms[index];
      if (zoom < 1) head.style.setProperty('--word-fit', Math.max(text ? WORD_TEXT_FLOOR : WORD_FIT_FLOOR, zoom));
    });
  }
  /** Rows of cards, figures, steps and compare columns whose longest item holds many words get `is-wordy` (the sizes before round 223, so long text keeps its room; short text keeps the bigger look). Counts words only: no layout is read. */
  const WORDY_ROWS = [['.cards:not(.quiz-answers)', ':scope > .card', 16], ['.stats', ':scope > .stat .stat-label', 7], ['.process-steps', ':scope > li', 14], ['.compare-columns', ':scope > .compare-column', 30], ['.fx-plans', ':scope .plan-card ul', 18]];   // (a plan with many points: the card takes less room around them)
  function markWordyRows(container) {
    WORDY_ROWS.forEach(([row, item, limit]) => container.querySelectorAll(row).forEach(list => {
      const longest = Math.max(0, ...Array.from(list.querySelectorAll(item)).map(part => (part.textContent.match(/\S+/g) || []).length));
      list.classList.toggle('is-wordy', longest >= limit);
    }));
  }
  /** Marks each slide column in `container` that holds a freely placed part with holds-free (css 4: its list stays close under the heading, by that part), also in a file saved before round 256 or written by hand. */
  function markFreeHolders(container) {
    if (container) container.querySelectorAll('section.scene > .content > .is-free').forEach(part => part.parentElement.classList.add('holds-free'));
  }
  const fittedLook = new WeakMap();   // slide -> what its titles were fitted for (round 296: the first frame of a slide change never measures a title again for nothing)
  /** Fits a slide's titles unless the room, the words and the fonts are what they were at the last fit. */
  function fitHeroTitlesIfChanged(scene) {
    const titles = scene.querySelectorAll('.hero h1, .fx-fill-word, ' + WORD_HEADS);
    if (!titles.length) return;
    const look = scene.clientWidth + 'x' + scene.clientHeight + '|' + document.documentElement.className + document.documentElement.dataset.theme + document.documentElement.getAttribute('style') + '|' + document.fonts.size + document.fonts.status + '|' + [...titles].map(title => title.textContent + '~' + title.className + '~' + (title.getAttribute('style') || '')).join('|');
    if (fittedLook.get(scene) === look) return;
    fitHeroTitles(scene);
    fittedLook.set(scene, look);
  }
  /** Every cover title, giant gradient word and box heading in `container` (a slide, the stage, a list of pictures) fitted again;
      each waiting slide among them is shown once for the measuring (not once per title). */
  function fitHeroTitles(container) {
    if (!container) return;
    markWordyRows(container);
    const titles = Array.from(container.querySelectorAll('.hero h1, .fx-fill-word')).filter(title => title.isConnected);
    const heads = Array.from(container.querySelectorAll(WORD_HEADS)).filter(head => head.isConnected);
    if (!titles.length && !heads.length) return;
    const shown = new Set();
    titles.concat(heads).forEach(element => {
      const waiting = element.closest('.scene:not(.is-active):not(.is-leaving)');
      if (waiting && !waiting.style.contentVisibility) { waiting.style.contentVisibility = 'visible'; shown.add(waiting); }
    });
    try {
      titles.forEach(title => runSafely('cover title', () => fitHeroTitleNow(title)));
      if (heads.length) runSafely('box heading', () => fitWordHeads(heads));
    } finally {
      shown.forEach(waiting => { waiting.style.removeProperty('content-visibility'); if (!waiting.getAttribute('style')) waiting.removeAttribute('style'); });
    }
  }

  const slideComponents = {
    /** At start-up: the animations, footers and click-making effects; QR codes, texts by word and charts wait for their slide (build, settle); listens for agenda clicks. */
    init() {
      runSafely('free parts', () => markFreeHolders(stage));   // (before the first slide is laid out)
      runSafely('animations', () => customAnimations.apply());
      runSafely('footer', () => scenes.forEach((scene, index) => slideFooter.apply(scene, slideNumberText(index), deck)));
      runSafely('progress line', () => progressLine.init());
      stage.querySelectorAll('[data-split], .qr-code').forEach(element => { if (!element.closest('.scene')) this.buildPart(element); });   // (a slide's own: in build, when it first comes or in a free moment)
      effectsIn(stage).forEach(([effect, element]) => { if (effect.buildMakesClicks) buildEffect(effect, element); });   // (the others in build: as each slide comes on, is copied, or in a free moment; a deck of 300 slides starts 0.7 s sooner)
      runSafely('background video', () => backgroundVideo.build(stage));   // (a slide's background clip: its run-time layer)
      this.measureAgain();   // (each slide fits its cover title when it comes, is copied or printed, or in a free moment: no pass over every slide at start-up)
      window.addEventListener('beforeprint', () => { if (this.fontsPending) this.fontsPending.forEach(scene => this.settle(scene)); });   // (printing shows every slide: all measured first)
      agenda.setUp();
      runSafely('chapter morph', () => chapterMorph.setUp());   // (Settings › Calm motion › Glide shared parts between slides)
      runSafely('quiet slides', () => quietHiddenSlides(scenes));   // (a slide not yet visited runs no endless loop; wakeHiddenSlide starts it on its first visit)
    },
    fontsPending: null,   // the slides still to measure again for the fonts or theme that came in (settle)
    measuredFaces: '',   // round 247: how many font faces were loaded at the last measureAgain (loadedFontFaces; '' while the start-up fonts were still coming)
    fontsHook: false,   // a measure again waits for the fonts (whenFontsCome)
    /** Measures again once the fonts loading now have come (one wait at a time). */
    whenFontsCome() {
      if (this.fontsHook || !document.fonts || !document.fonts.ready) return;
      this.fontsHook = true;
      document.fonts.ready.then(() => { this.fontsHook = false; this.measureAgain(true); });
    },
    /** Other fonts or a theme came in: the slide on screen fits its cover title and draws its charts again at once, the
        others in free moments, or when they come on or are copied first (start-up and a theme change stay short). */
    measureAgain(forFonts) {
      const faces = loadedFontFaces();
      if (forFonts && faces === this.measuredFaces) return;   // (round 247: the fonts came again with no new face loaded: the slides measured with these fonts stay; a slow device saves a second fit of the slide on screen)
      this.measuredFaces = fontsStillComing() ? '' : faces;
      this.fontsPending = new Set(scenes);
      this.resume();
    },
    /** Measures the slide on screen now and starts the free-moment work on the others; in the editor (the slides unseen)
        it waits for the editor to close, which calls it again. */
    resume() {
      if (!this.fontsPending || deck.classList.contains('is-editing')) return;
      this.settle(currentScene());
      if (this.draining) return;   // (free moments already at work: they take the new list)
      this.draining = true;
      const next = () => {
        const scene = this.fontsPending.values().next().value;
        if (!scene || deck.classList.contains('is-editing') || fontsStillComing()) { this.draining = false; return; }   // (fonts on their way: they start it again)
        this.settle(scene);
        whenIdle(next);
      };
      const ready = performance.getEntriesByName('deck-ready')[0], since = ready ? performance.now() - ready.startTime : 0;
      setTimeout(() => whenIdle(next), Math.max(0, CONFIG.startUpQuietMs - since));   // (round 247: the other slides wait until a few seconds after the first slide is up: a slow device answers the first keys at once)
    },
    built: new WeakSet(),   // live slides whose effects are built
    /** Builds a live slide's effects and long lists once, the first time it comes on, is copied or warmed, or in a free moment. stepsOf
        never waits for it: an effect whose build makes click items (buildMakesClicks) was built at start-up. A slide not on screen stays quiet, unless it is `coming` on now (round 256: its loops are not paused only to be played again: a forced style pass less per slide change). */
    build(scene, coming) {
      if (!scene || this.built.has(scene)) return;
      this.built.add(scene);
      scene.querySelectorAll('[data-split], .qr-code').forEach(element => this.buildPart(element));
      listColumns(scene);
      effectsIn(scene).forEach(([effect, element]) => { if (!effect.buildMakesClicks) buildEffect(effect, element); });
      if (!coming && !scene.classList.contains('is-active')) quietHiddenSlide(scene, true);   // (its endless loops wait for its visit)
    },
    /** Splits a text by word or letter (data-split) or draws a QR code, once. */
    buildPart(element) {
      if (element.matches('.qr-code')) runSafely('QR code', () => drawQrCode(element));
      else runSafely('text by word', () => splitText(element));
    },
    /** A slide measured again for the fonts (its cover title and charts), once; its effects built first. While the slides wait unseen
        for the fonts it waits too (whenFontsCome). True when it measured. `coming`: the slide comes on now (build). */
    settle(scene, coming) {
      this.build(scene, coming);
      if (scene && this.fontsPending && this.fontsPending.has(scene) && fontsStillComing()) { this.whenFontsCome(); return false; }
      if (!scene || !this.fontsPending || !this.fontsPending.delete(scene)) return false;
      fitHeroTitles(scene);
      scene.querySelectorAll('.chart').forEach(figure => runSafely('chart', () => drawChart(figure)));
      return true;
    },
    /** A slide comes on: measures it for the fonts, sets its progress line and starts its effects, drawings, break timers and agenda marks. */
    enter(scene, showEndState) {
      const measured = this.settle(scene);   // (the fonts' new widths, before it shows)
      runSafely('progress line', () => progressLine.show(scene));
      this.enterEffects(scene, showEndState);   // (normally already done by the first step)
      scene.querySelectorAll(':is(.shape, .icon-art)[data-draw]').forEach(shape => runSafely('shape draw', () => measureShapeDraw(shape)));
      scene.querySelectorAll('[data-split="line"]').forEach(element => runSafely('text by line', () => numberLines(element)));
      if (!measured && !fontsStillComing()) fitHeroTitlesIfChanged(scene);   // (a theme with other fonts, or texts changed meanwhile; not twice, and not for fonts still coming)
      scene.querySelectorAll('.break-timer').forEach(timer => runSafely('break timer', () => startBreakTimer(timer, scene, !!showEndState)));
      agenda.markVisited(scene);
      this.warmNext(scene);
      runSafely('picture pop-out', () => picturePopout.prepare(scene));   // (its pictures that open full screen take a click and Enter, section 8)
    },
    /** Round 296: the slide Next goes to is measured for the fonts in a free moment after this one has settled (not in the first frame of the slide change, where measuring it froze the press for 100 ms or more). */
    warmNext(scene) {
      if (!this.fontsPending || !this.fontsPending.size) return;
      const next = scenes[nextSlideIndex(scenes.indexOf(scene))];
      if (!next || !this.fontsPending.has(next)) return;
      setTimeout(() => whenIdle(() => {
        if (this.fontsPending && this.fontsPending.has(next) && next !== currentScene() && !fontsStillComing() && !deck.classList.contains('is-editing')) this.settle(next);
      }, 1200), 900);
    },
    /** A step (click) of the slide's videos; also called right after enter with its first step. */
    step(scene, step) {
      if (revealStepsBehaviour.showingEnd) scene.querySelectorAll(MEDIA_PLAYED).forEach(media => { if (playStepOf(media)) media.playRequested = true; });   // (Back onto the slide: its click media do not start again)
      runSafely('video', () => updateVideos(scene, step));   // (the effects' step is part of the cue state: applyCueState)
    },
    effectsEntered: new WeakSet(),   // slides whose effects had their enter (the first step comes before enter)
    /** The effects' enter, once per visit, before their first step. */
    enterEffects(scene, showEndState) {
      if (this.effectsEntered.has(scene)) return;
      this.effectsEntered.add(scene);
      runEffects(scene, 'enter', scene, effectInfo(showEndState));
    },
    /** Back to a cue left earlier: each video or sound of the slide goes on from its place ({ time, playing }, in order). */
    resumeMedia(scene, media) {
      if (!Array.isArray(media)) return;
      scene.querySelectorAll(MEDIA_PLAYED).forEach((video, index) => {
        const place = media[index];
        video.resumeAt = place && Number.isFinite(place.time) ? { time: Math.max(0, place.time), playing: !!place.playing } : null;
      });
    },
    /** Where each video or sound of the slide is now ({ time, playing }, in order), to come back to it. */
    mediaPlaces(scene) {
      return Array.from(scene.querySelectorAll(MEDIA_PLAYED)).map(video => ({ time: video.currentTime || 0, playing: !video.paused && !video.ended }));
    },
    /** The slide starts to fade out. */
    leave(scene) {
      scene.querySelectorAll(MEDIA_PLAYED).forEach(resetVideo);
      this.effectsEntered.delete(scene);
      runEffects(scene, 'leave', scene);
    },
    /** A text of these slides changed in the Texts drawer: draw the QR codes and charts again. */
    textChanged(sceneElements) {
      sceneElements.forEach(scene => {
        scene.querySelectorAll('.qr-code').forEach(element => runSafely('QR code', () => drawQrCode(element)));
        scene.querySelectorAll('.chart').forEach(figure => runSafely('chart', () => drawChart(figure)));
        const active = scene.classList.contains('is-active');
        if (active) runEffects(scene, 'leave', scene);   // (its timers stop before it is built again)
        runEffects(scene, 'build');
        this.built.add(scene);
        if (!active) quietHiddenSlide(scene, true);   // (built again while not shown: its endless loops wait for the next visit)
        if (active) {
          scene.querySelectorAll('.break-timer').forEach(timer => runSafely('break timer', () => startBreakTimer(timer, scene, true)));
          runEffects(scene, 'enter', scene, effectInfo(state.step > 0));
          runEffects(scene, 'step', state.step, scene, effectInfo(state.step > 0));
        }
      });
    },
    /** A still copy (preview, Slides drawer, print): no playing video, a timer at full length, the cue state of click `step` (none: the end). */
    prepareStill(copy, step) {
      copy.querySelectorAll('video').forEach(video => { video.removeAttribute('autoplay'); video.preload = 'auto'; video.muted = true; });
      copy.querySelectorAll('.break-timer').forEach(stillBreakTimer);
      whileLaidOut(copy, () => applyCueState(copy, step, { live: false }));
    },
  };
