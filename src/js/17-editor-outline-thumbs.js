//@ Section 17: slide pictures in the notes window's preview (round 257): every proposed slide drawn small as the layout will make it, its planned time, chapters set apart; a press on a picture opens that slide's layout menu.
//@ uses: editor, editorCanvas, outlineSlides, outlineSpread, fitHeroTitles, scaleThumbnails, formatMinutesSeconds, runSafely, ui (from 17-editor-core-editor, 18-editor-canvas, 17-editor-outline-pictures, 17-editor-outline-notes, 07-cover-title, 17-editor-layouts, 03-helpers, 03c-interface, 04-texts)
//@ where: editor-only
  /* ---- Slide pictures in the notes window (round 257) ----
     Each slide the notes make is drawn small in its layout (outlineSlides.build, then a still copy), a few a frame, with its planned time. */

  /** What decides how a proposed slide looks (round 257): the same key means the same picture, so a word typed in another slide draws nothing again. */
  function outlineThumbKey(slide) {
    return JSON.stringify([slide.kind, slide.title, slide.subtitle, slide.chapter, slide.quote, slide.points, slide.numbers, !!slide.table && slide.table.header]);
  }

  const outlineThumbs = {
    cache: new Map(),   // key -> the finished picture (a copy of the slide); kept for the next keystroke
    pending: [],        // rows still to draw: [{ item, stage, slide, key, run }]
    frame: 0,
    run: 0,             // counts the windows drawn, so a row of an older drawing is skipped
    LIMIT: 80,
    /** Adds a picture (and, for a new talk, the planned time) to each row of the preview list; the pictures are drawn a few at a frame, never all in one go. */
    draw(list, slides, start) {
      if (!list || !editor.templateScenes) return;
      this.run++;
      this.pending = [];
      const seconds = start ? outlineSpread(slides, outlineSlides.SECONDS, start.minutes) : null;
      list.classList.add('has-thumbs');
      Array.from(list.children).forEach((item, at) => {
        const slide = slides[at];
        if (!slide) return;
        const wrap = document.createElement('span');
        wrap.className = 'outline-thumb-wrap';
        wrap.innerHTML = '<span class="outline-thumb editor-thumb still-slide" aria-hidden="true"><span class="editor-thumb-stage"></span></span>' + (seconds ? '<span class="outline-time"><span></span> <span class="sr-only"></span></span>' : '');
        if (seconds) { const parts = wrap.querySelectorAll('.outline-time > span'); parts[0].textContent = formatMinutesSeconds(seconds[at]); parts[1].textContent = ui('outlineThumbs.planned'); }
        wrap.addEventListener('click', event => { event.stopPropagation(); this.openMenu(item); });   // (the row's own click finds the lines in the text; a picture opens the layout menu)
        item.appendChild(wrap);
        const stage = wrap.querySelector('.editor-thumb-stage'), key = outlineThumbKey(slide), known = this.cache.get(key);
        if (known) stage.appendChild(known.cloneNode(true)); else this.pending.push({ stage, slide, key, run: this.run });
      });
      scaleThumbnails(list);
      this.next();
    },
    /** Opens the layout menu of a row (its picture was pressed); a row without a menu (a chapter, the title) only shows its picture. */
    openMenu(item) {
      const pick = item.querySelector('select.outline-kind');
      if (!pick) return;
      pick.focus({ preventScroll: true });
      if (typeof pick.showPicker === 'function') runSafely('layout menu', () => pick.showPicker());
    },
    /** Draws the next rows in the following frame: two a frame, so twenty slides never hold the page. */
    next() {
      if (this.frame || !this.pending.length) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        for (let count = 0; count < 2 && this.pending.length; count++) {
          const job = this.pending.shift();
          if (job.run !== this.run || !job.stage.isConnected) continue;
          runSafely('outline picture', () => {
            const copy = editorCanvas.stillCopyOf(outlineSlides.build(JSON.parse(JSON.stringify(job.slide))), editor.modelAssets());
            job.stage.appendChild(copy);
            fitHeroTitles(job.stage);
            if (this.cache.size >= this.LIMIT) this.cache.delete(this.cache.keys().next().value);
            this.cache.set(job.key, copy.cloneNode(true));
          });
        }
        this.next();
      });
    },
  };
