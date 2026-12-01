//@ Section 20: editorGallery, the one gallery pane (animations, slide transitions, text styles, themes): tiles with a small demo, the current one marked, a preview while the pointer is on a tile.
//@ uses: editorLayers, editorCanvas, ANIMATION_PRESETS, webAnimation, escapeHtml, ui, CONFIG, runSafely (from 20-extras-canvas-slides, 18-editor-canvas, 03-helpers, 04-texts, 01-config)
//@ where: editor-only
  /* ===========================================================================
     GALLERY: a picker with many choices shows its current value and one button; the button opens this pane under it.
     A tile is a demo over its name. The pointer (or the keyboard) on a tile previews it for real, and the preview
     ends when the pointer leaves, another tile is reached or the pane closes. The pane is editorLayers' pop-up list.
     =========================================================================== */

  const editorGallery = {
    hovered: null,       // the tile being previewed
    endPreview: null,    // what puts the preview back

    /** One tile. attrs: its own attributes (data-action, data-…, already escaped); preview: what a hover shows (the caller decides). */
    tile({ attrs, demo, name, current, disabled, preview }) {
      return '<button class="gallery-tile' + (current ? ' is-current' : '') + '" ' + attrs + ' title="' + escapeHtml(name) + '" aria-pressed="' + !!current + '"' +
        (preview ? ' data-preview="' + escapeHtml(preview) + '"' : '') + (disabled ? ' disabled' : '') + '>' + demo + '<span class="gallery-name">' + escapeHtml(name) + '</span></button>';
    },
    /** A headed group of tiles. */
    group(heading, tilesHtml) { return '<div class="gallery-group"><span>' + escapeHtml(heading) + '</span>' + tilesHtml + '</div>'; },
    /** The panel's line for a picker: its current value and the button that opens the pane (action: the one that calls open). */
    summary(valueHtml, action, labelKey, disabled) {
      return '<div class="gallery-choose"><span>' + valueHtml + '</span><button data-action="' + action + '"' + (disabled ? ' disabled' : '') + '>' + escapeHtml(ui(labelKey)) + '</button></div>';
    },

    /** Opens the pane under a button. start(tile) shows a tile for real and returns what puts things back (or nothing). */
    open(button, className, html, start) {
      editorLayers.openList(button, 'editor-gallery-menu ' + className, html);
      const list = editorLayers.historyList;
      if (!list) return;   // (a second click on the button closed it)
      this.playDemos(list);
      if (!start) return;
      // (after openList: the first tile has the focus without a preview; the keyboard moving on does preview)
      const over = event => {
        const tile = event.target.closest && event.target.closest('[data-preview]');
        if (tile === this.hovered) return;   // (still on the same one: it keeps going)
        this.stopHover();
        if (!tile || tile.disabled) return;
        this.hovered = tile;
        runSafely('gallery preview', () => { this.endPreview = start(tile) || null; });
      };
      list.addEventListener('pointerover', over);
      list.addEventListener('focusin', over);
      list.addEventListener('pointerleave', () => this.stopHover());
    },
    /** The preview ends and what it changed is as it was. */
    stopHover() {
      this.hovered = null;
      const end = this.endPreview;
      this.endPreview = null;
      if (end) runSafely('gallery preview end', end);
    },

    /** The animation tiles play their own animation on a small sample, again and again (not with reduced motion). */
    playDemos(list) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      list.querySelectorAll('[data-preset] .gallery-demo i').forEach(sample => {
        const definition = ANIMATION_PRESETS[sample.closest('[data-preset]').dataset.preset];
        if (!definition) return;
        const { keyframes, timing } = webAnimation(definition);
        sample.animate(keyframes, Object.assign(timing, { iterations: Infinity, endDelay: CONFIG.editor.previewLoopRestMs }));
      });
    },
  };
