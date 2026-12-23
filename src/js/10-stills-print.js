//@ Section 10: slide numbers, still copies (makeStillCopy), cue parity, printSlides.
//@ uses: VIEW_BOX_WORKS, cropStill, viewBoxPending, slideFiles, printOnWhite, talkRoutes, isBackupSlide, ui, mainSlideCount, deck, scenes, runSafely, fitHeroTitles, slideComponents, effects, stepsOf, ink, inkSvgHtml, pictureCreditsOf, creditHtml, slideFooter (from 02-state, 13-themes, 10-talk-routes, 02-state, 04-texts, 03-helpers, 07-cover-title, 07-cover-title, 07-effects-registry, 03-helpers, 09-controls-ink)
//@ where: shared
  /** "5" for slide 5, "B2" for the second backup slide. */
  function slideNumberText(index, fileOrder) {
    if (!fileOrder && talkRoutes.sequence && !isBackupSlide(index)) return talkRoutes.positions.has(index) ? String(talkRoutes.positions.get(index) + 1) : ui('route.leftOutNumber');   // (numbered along the route)
    return isBackupSlide(index) ? ui('slides.backupNumber', { number: index - mainSlideCount + 1 }) : String(index + 1);
  }

  /** "5. Key numbers": a slide's number and its chapter title, the way lists and notes name a slide. */
  function slideLabel(index) { return slideNumberText(index) + '. ' + titleOf(scenes[index]); }

  /** An empty 1600 x 900 deck box with the faint grid and the glows behind a slide: the picture export, print and the cue sheet put the slide in it. */
  function stillDeckBox(name) {
    const box = document.createElement('div');
    box.className = 'deck';
    box.dataset.slide = name;
    box.style.cssText = 'width:1600px;height:900px;';
    deck.querySelectorAll(':scope > .glow').forEach(glow => box.appendChild(glow.cloneNode(true)));
    return box;
  }
  /** Marks a stage that shows `scene` with data-hide-logo when the slide has no logo (css: .stage, .print-stage and .editor-stage hide their .logo): every stage builder calls it. */
  function markHideLogo(stageElement, scene) { stageElement.toggleAttribute('data-hide-logo', scene.hasAttribute('data-hide-logo')); }
  /** A still, inert copy of slide `index` (next-slide preview, handout and PDF) at click `step` (none: its end state). Put it inside a .still-slide box. */
  function makeStillCopy(index, step) {
    slideFiles.put(scenes[index]);   // (its pictures in place first: a slide not shown yet has none)
    slideComponents.settle(scenes[index]);   // (measured for the fonts first)
    const copy = scenes[index].cloneNode(true);
    if (!VIEW_BOX_WORKS) { const originals = scenes[index].querySelectorAll('img'); copy.querySelectorAll('img').forEach((image, at) => cropStill(image, originals[at])); }
    copy.querySelectorAll(':scope > .scene-opening').forEach(element => element.remove());   // (a cinematic opening still running: its veil is black without its animation)
    copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));   // ids must stay unique
    copy.querySelectorAll('.speaker-notes').forEach(element => element.remove());
    copy.querySelectorAll(':scope > .scene-bg-video').forEach(element => element.remove());   // a background clip: its poster (the slide's background picture) under the veil
    copy.querySelectorAll('.is-text-target').forEach(element => element.classList.remove('is-text-target'));   // the Texts drawer's outline
    copy.classList.remove('is-leaving', 'is-playing', 'is-finished', 'is-fast-forward', 'is-returning', 'is-warming', 'is-warm-show', 'is-step-zoomed', 'is-opening');
    copy.classList.add('is-active');
    copy.inert = true;
    copy.setAttribute('aria-hidden', 'true');
    runSafely('still copy', () => slideComponents.prepareStill(copy, step));   // (the cue state of that click: click items, numbers, dimming, effects)
    return copy;
  }

  /* ---- Cue parity: what the checking tool cue_parity.mjs reads; nothing here changes the page ----
     window.__deckCue.live() describes the slide on screen, window.__deckCue.still(name, step) a still copy of a slide as
     thumbnails, print and the preview make it (the picture export: window.__deckCuePicture, editor open). */
  /** A box out of sight, 1600 x 900, in which a copy is laid out (the picture export, the cue check). */
  function offscreenBox() {
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:1600px;height:900px;overflow:hidden;pointer-events:none';
    document.body.appendChild(host);
    return host;
  }
  const cueParity = {
    /** The cue state of a slide (live, or a still copy laid out on the page) as plain data: click items, effects, focus, readable words. */
    snapshot(scene) {
      const shown = element => { for (let node = element; node && node !== scene; node = node.parentElement) { const style = getComputedStyle(node); if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) < 0.15) return false; } return true; };
      const classesOf = element => Array.from(element.classList).filter(name => !/^(fx-(live|first|still|static|paused|frozen|instant|open)|[a-z]+-instant|is-.*)$/.test(name)).sort().join('.');   // (the run-state marks of an effect are not compared)
      const mark = (element, name) => element.classList.contains(name) ? name : '-';
      const words = [], walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT), fxSelector = effects.map(effect => effect.selector).join(', ');
      while (walker.nextNode()) {   // (an effect draws its own words: they are in its parts)
        const parent = walker.currentNode.parentElement;
        if (parent && !parent.closest('script, style, template, .speaker-notes, [data-verdict], ' + fxSelector) && shown(parent)) words.push(walker.currentNode.data.trim());
      }
      return {
        steps: stepsOf(scene), focus: scene.classList.contains('has-focus'), text: words.join(' ').replace(/\s+/g, ' ').trim(),
        items: Array.from(scene.querySelectorAll('[data-reveal-step]')).map(element => [element.tagName.toLowerCase(), element.getAttribute('data-reveal-step'), mark(element, 'is-revealed'), mark(element, 'is-dimmed'), shown(element) ? 'shown' : 'hidden'].join(' ')).concat(Array.from(scene.querySelectorAll('.chart-drawing [data-series-step]')).map(element => ['series', element.getAttribute('data-series-step'), mark(element, 'is-revealed'), mark(element, 'is-here'), shown(element) ? 'shown' : 'hidden'].join(' ')).concat(Array.from(scene.querySelectorAll('.chart[data-story]')).map(element => 'story ' + element.getAttribute('data-story-at')))),   // (and the series of a chart that shows one per click)
        fx: effectsIn(scene).map(([effect, element]) => effect.name + ' ' + classesOf(element)),   // (the click items an effect makes are in `items`)
      };
    },
    /** The live slide's state now: its name, click step and what shows (to compare with a still copy). */
    live() {
      const scene = currentScene();
      return scene ? Object.assign({ name: scene.dataset.name, step: state.step }, this.snapshot(scene)) : null;
    },
    /** A still copy of slide `name` at click `step`, laid out in a deck with a still stage like the picture export's, described. */
    still(name, step) {
      const index = scenes.findIndex(scene => scene.dataset.name === name), host = offscreenBox();
      host.innerHTML = '<div class="deck" style="width:1600px;height:900px"><div class="stage no-transitions still-slide" style="left:0;top:0;transform:none"></div></div>';
      try { const copy = makeStillCopy(index, step); host.querySelector('.stage').appendChild(copy); return this.snapshot(copy); } finally { host.remove(); }
    },
  };
  window.__deckCue = cueParity;

  /** The notes of a slide as HTML ('' when it has none); a starter's example tip (data-sample, never edited) is left out unless `withTips`; `forReaders` (true: the cue sheet for the crew) also leaves out the bridge lines (→), the presenter's private cues;
      `forReaders` 'handout' (a printed handout) leaves out the lines that are nothing but a stage direction too (isStageDirection: "Press →", "Swipe left"); the crew keeps those, they need them. */
  function notesOf(scene, withTips, forReaders) {
    const notes = scene.querySelector('.speaker-notes');
    if (!notes) return '';
    if (withTips || (!forReaders && !notes.querySelector('[data-sample]'))) return notes.innerHTML.trim();
    const own = notes.cloneNode(true);
    own.querySelectorAll('[data-sample]').forEach(tip => tip.remove());
    if (forReaders) dropBridgeLines(own, forReaders === 'handout' ? isPresenterOnlyLine : isBridgeLine);   // (round 310: a printed handout also leaves out the stage directions: "Press →", "Swipe left", "Click three times")
    return own.textContent.trim() ? own.innerHTML.trim() : '';
  }
  /* ---- Print: every slide as a still copy in its end state, optionally with its notes ----
     The browser's print window can also save as PDF ("Save as PDF" as the printer). onWhite: light colours on a white page
     (Settings › Print on white; left out: the choice kept in this browser, by default on for the handout and off for slides).
     withInk: each slide with the lines drawn on it in this talk (More › Save drawings as a PDF).
     withNotes 'lines': the handout for the audience (students): the slides on A4 with empty writing lines, never the notes.
     Returns false, or a promise of whether the print window was asked for (round 310: the print copy puts its title back when it was not). */
  function printSlides(withNotes, onWhite, withInk) {
    if (window.top !== window) {   // inside a web page (e.g. the published artifact) printing is usually blocked
      showToast(ui('toast.printNeedsFile'));
      return false;
    }
    const cleanUp = buildPrintPages(withNotes, onWhite, withInk);
    settingsPanel.close();
    const decoded = () => Promise.all(Array.from(document.querySelectorAll('.print-pages img[src]')).map(picture => picture.decode ? picture.decode().catch(() => {}) : null));   // (a slide's pictures were put in place just now: printed once they are ready)
    const ready = Promise.race([Promise.all(Array.from(viewBoxPending)).then(decoded), new Promise(done => setTimeout(done, CONFIG.print.pictureWaitMs))]);
    return ready.then(() => new Promise(done => setTimeout(() => {   // a moment for the copies to lay out
      try {
        window.print();
        done(true);
      } catch (e) {
        cleanUp();
        showToast(ui('toast.printNotAllowed'));
        done(false);
      }
    }, 150)));
  }
  /** The handout's last page: the picture credits of the printed slides (`order`: their indexes), with the slide numbers; empty when there are none. */
  function printCreditsPage(order) {
    const page = document.createElement('section'), credits = pictureCreditsOf(order.map(index => scenes[index]));
    if (!credits.length) return page;
    page.className = 'print-page print-credits';
    page.innerHTML = '<p class="print-heading"><b>' + escapeHtml(ui('print.credits')) + '</b></p><ul>' +
      credits.map(credit => '<li>' + creditHtml(credit.text) + ' (' + credit.slides.map(at => escapeHtml(slideNumberText(order[at], talkRoutes.printAll))).join(', ') + ')</li>').join('') + '</ul>';
    return page;
  }
  /** Fits the cover titles and box headings of the print pages (hidden on screen) by showing them off-screen for the measuring, as on the slide. */
  function fitPrintTitles(pages) {
    const look = ['display', 'position', 'left', 'top', 'visibility', 'pointer-events'];
    const saved = look.map(name => pages.style.getPropertyValue(name));
    Object.entries({ display: 'block', position: 'fixed', left: '-99999px', top: '0', visibility: 'hidden', 'pointer-events': 'none' }).forEach(([name, value]) => pages.style.setProperty(name, value));
    try { runSafely('print titles', () => fitHeroTitles(pages)); } finally { look.forEach((name, at) => saved[at] ? pages.style.setProperty(name, saved[at]) : pages.style.removeProperty(name)); }
  }
  /** Words on a printed page outside the stage: marked with the language of `marked` (a translated element) when it has one. */
  function printWords(text, marked) { const code = marked && marked.getAttribute('lang'); return code ? '<span lang="' + escapeHtml(code) + '">' + escapeHtml(text) + '</span>' : escapeHtml(text); }

  /** Builds the print pages (every slide as a still copy, with notes for the handout or writing lines for 'lines', with its drawn lines for withInk) and the page size; returns the clean-up, also run after printing. */
  function buildPrintPages(withNotes, onWhite, withInk) {
    const withLines = withNotes === 'lines';
    document.querySelectorAll('.print-pages, .print-page-size').forEach(old => old.remove());   // left over from an earlier print
    const widthMm = withLines ? CONFIG.print.linesWidthMm : withNotes ? CONFIG.print.portraitWidthMm : CONFIG.print.slidePageWidthMm;   // (slides: a 16:9 page of the slide's own shape; notes and handout: A4)
    const pixelsPerMm = 96 / 25.4;
    const pages = document.createElement('div');
    pages.className = 'print-pages' + (withNotes ? ' is-handout' : '') + (withLines ? ' is-lines' : '');
    pages.style.setProperty('--print-width', widthMm + 'mm');
    const paper = (typeof onWhite === 'boolean' ? onWhite : printOnWhite.isOn(withNotes ? 'handout' : 'slides')) ? printOnWhite.tokens() : null;
    if (paper) {   // (a dark theme on white: the light colours on the pages, so every slide, chart and colour fill inherits them)
      pages.classList.add('is-on-white');
      Object.entries(paper).forEach(([token, value]) => pages.style.setProperty(token, value));
    }
    pages.style.setProperty('--print-scale', (widthMm * pixelsPerMm + (withNotes ? 0 : 1)) / CONFIG.stage.width);   // (a slide page: 1 px wider, so rounding never leaves a strip of page at the right; the slide clips it)
    const logo = stage.querySelector('.logo');
    talkRoutes.printOrder(talkRoutes.printAll).forEach(index => {   // (a route: its slides in its order, then the backup slides)
      const scene = scenes[index];
      const page = document.createElement('section');
      page.className = 'print-page';
      if (withNotes) { const heading = slideHeadingOf(scene), chapter = titleOf(scene), own = headingElementOf(scene), titled = deckLanguages.code && deckLanguages.translationOf(scene, deckLanguages.code) ? root : null; page.innerHTML = '<p class="print-heading"><b>' + escapeHtml(slideNumberText(index, talkRoutes.printAll)) + '</b>' + printWords(heading, own && own.textContent.trim() ? own : titled) + (chapter && chapter !== heading ? '<small>' + printWords(chapter, titled) + '</small>' : '') + '</p>'; }   // (the slide's own heading; its chapter as a small tag)
      const slide = document.createElement('div');
      slide.className = 'print-slide still-slide';
      const printStage = document.createElement('div');
      printStage.className = 'print-stage';
      printStage.dataset.slide = scene.dataset.name;   // the logo is large on the first and last slide
      markHideLogo(printStage, scene);
      const backdrop = stillDeckBox(scene.dataset.name);
      printStage.appendChild(backdrop);
      if (logo) backdrop.appendChild(logo.cloneNode(true));
      const copy = makeStillCopy(index);
      if (scene.hasAttribute('data-end-state')) copy.classList.add('is-finished');
      if (talkRoutes.printAll && talkRoutes.sequence) slideFooter.apply(copy, slideNumberText(index, true), deck);   // (All slides: the file's numbers)
      if (withInk && ink.slideLines(index).length) copy.insertAdjacentHTML('beforeend', inkSvgHtml(ink.slideLines(index), 'class="ink-kept"'));   // (all its lines: the end state)
      backdrop.appendChild(copy);
      slide.appendChild(printStage);
      page.appendChild(slide);
      if (withLines) {   // (room to write: lines, never the speaker's notes)
        const lines = document.createElement('div');
        lines.className = 'print-lines';
        lines.setAttribute('aria-hidden', 'true');
        lines.innerHTML = '<i></i>'.repeat(6);   // (six real lines: a border prints sharp, a background pattern turned into one grey bar)
        page.appendChild(lines);
      } else if (withNotes && notesOf(scene, false, 'handout')) {   // (a slide without notes: no "No notes." line; round 246: a handout is for readers, so no bridge lines)
        const notes = document.createElement('div');
        notes.className = 'print-notes';
        notes.innerHTML = notesOf(scene, false, 'handout');
        const aside = scene.querySelector('.speaker-notes');
        if (aside && aside.getAttribute('lang')) notes.lang = aside.getAttribute('lang');   // (translated notes say their language)
        page.appendChild(notes);
      }
      pages.appendChild(page);
    });
    if (withNotes) pages.appendChild(printCreditsPage(talkRoutes.printOrder(talkRoutes.printAll)));
    const pageStyle = document.createElement('style');
    pageStyle.className = 'print-page-size';
    pageStyle.textContent = withNotes ? '@page { size: A4 portrait; margin: 10mm; background: #fff; }' : '@page { size: ' + widthMm + 'mm ' + (widthMm * 9 / 16 + .2).toFixed(2) + 'mm; margin: 0; background: #fff; }';   // (a slide fills its page; A4 keeps white margins, also with Background graphics on)
    pages.style.setProperty('--print-page-height', (widthMm * 9 / 16 + .1).toFixed(2) + 'mm');
    document.head.appendChild(pageStyle);
    if (stage.getAttribute('lang')) pages.lang = stage.getAttribute('lang');   // (outside the stage: without it English words break by the French or Dutch rules)
    document.body.appendChild(pages);
    fitPrintTitles(pages);
    root.classList.add('is-printing');
    const cleanUp = () => { pages.remove(); pageStyle.remove(); root.classList.remove('is-printing'); };
    window.addEventListener('afterprint', cleanUp, { once: true });   // the print window was closed
    return cleanUp;
  }
  // the browser's own Print (its menu, or Ctrl+P where the key handler of section 9 does not see it): the slides as 16:9 pages, never the page with its controls (the reading view prints itself)
  window.addEventListener('beforeprint', () => { if (!root.classList.contains('is-printing') && !deck.classList.contains('is-reading-view')) buildPrintPages(false); });

