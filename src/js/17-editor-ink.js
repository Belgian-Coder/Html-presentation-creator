//@ Section 17: editorInk, Keep drawings in the file: the lines drawn in the talk become an SVG layer in their slides (data-ink).
//@ uses: editor, editorCanvas, ink, inkSvgHtml, inkPathsHtml, showToast, ui (from 17-editor-core, 18-editor-canvas, 09-controls-bar, 03c-interface, 04-texts)
//@ where: editor-only
  /* ---- Keep drawings in the file (round 177) ----
     The pen and highlighter lines of the talk (ink, section 9: memory and this browser's store) are written into each slide as
     `<svg class="ink-kept" data-ink>`: ONE undo step. A slide that kept lines before gets the new ones added. The talk's lines
     are then cleared (they are in the file now: shown twice they would look darker). COPY_POLICY drops the layer from a copy
     for review, unless the copy is made With drawings. */
  const editorInk = {
    /** True when a slide of the file holds kept drawings. */
    hasKept() { return editor.modelScenes().some(scene => scene.querySelector(':scope > svg[data-ink]')); },
    /** File › Keep drawings in the file. */
    keep() {
      editorCanvas.finishTyping();
      const byName = ink.byName(), slides = editor.modelScenes().filter(scene => byName.has(scene.dataset.name));
      if (!slides.length) { showToast(ui('editor.inkNone')); return; }
      editor.nextLabel = ui('cmd.keepInk');
      try {
        editor.edit(() => slides.forEach(scene => {
          const lines = byName.get(scene.dataset.name), kept = scene.querySelector(':scope > svg[data-ink]');
          if (kept) kept.insertAdjacentHTML('beforeend', inkPathsHtml(lines));
          else scene.insertAdjacentHTML('beforeend', inkSvgHtml(lines, 'class="ink-kept" data-ink'));
          editor.changedNodes.add(scene);
        }));
      } finally { editor.nextLabel = null; }
      ink.forget();
      showToast(ui('editor.inkKept', { count: slides.length }));
    },
    /** File › Remove kept drawings: the layers leave every slide (ONE undo step). */
    remove() {
      const layers = editor.modelScenes().flatMap(scene => Array.from(scene.querySelectorAll(':scope > svg[data-ink]')));
      if (!layers.length) { showToast(ui('editor.inkNoneKept')); return; }
      editor.nextLabel = ui('cmd.removeKeptInk');
      try {
        editor.edit(() => layers.forEach(layer => { editor.changedNodes.add(layer.parentNode); layer.remove(); }));
      } finally { editor.nextLabel = null; }
      showToast(ui('editor.inkRemoved', { count: layers.length }));
    },
  };
