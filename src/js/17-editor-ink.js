//@ Section 17: editorInk, Keep drawings in the file: the lines drawn in the talk become an SVG layer in their slides (data-ink).
//@ uses: editor, editorCanvas, ink, inkSvgHtml, inkPathsHtml, showToast, ui (from 17-editor-core-editor, 18-editor-canvas, 03c-interface, 04-texts, 09-controls-ink)
//@ where: editor-only
  /* ---- Keep drawings in the file ----
     The pen and highlighter lines of the talk (ink, section 9: memory and this browser's store) are written into each slide as
     `<svg class="ink-kept" data-ink>`: ONE undo step. A line drawn at click N goes in a `<g data-reveal-step="N">`, so it appears at
     that click again (applyCueState shows it, as any click item). A slide that kept lines before gets the new ones added. The talk's
     lines are then cleared (they are in the file now: shown twice they would look darker); Undo brings them back (the undo step
     carries them: inkTaken), Redo clears those lines again (never one drawn since). COPY_POLICY drops the layer from a copy for review, unless the copy is made With drawings. */
  const editorInk = {
    /** True when a slide of the file holds kept drawings. */
    hasKept() { return editor.modelScenes().some(scene => scene.querySelector(':scope > svg[data-ink]')); },
    /** Kept lines as SVG: the lines of the slide's start as paths, those of a later click in a group that appears at that click (added to `layer`'s groups when given). */
    stepsHtml(lines, layer) {
      const bySteps = new Map();
      lines.forEach(line => { const step = Math.max(0, Math.round(Number(line.step)) || 0); if (!bySteps.has(step)) bySteps.set(step, []); bySteps.get(step).push(line); });
      let html = '';
      Array.from(bySteps.keys()).sort((a, b) => a - b).forEach(step => {
        const paths = inkPathsHtml(bySteps.get(step));
        const group = step > 0 && layer && layer.querySelector(':scope > g[data-reveal-step="' + step + '"]');
        if (group) group.insertAdjacentHTML('beforeend', paths);
        else html += step > 0 ? '<g data-reveal-step="' + step + '">' + paths + '</g>' : paths;
      });
      return html;
    },
    /** Slide › Drawings from the talk › Keep drawings in the file. */
    keep() {
      editorCanvas.finishTyping();
      const byName = ink.byName(), slides = editor.modelScenes().filter(scene => byName.has(scene.dataset.name));
      if (!slides.length) { showToast(ui('editor.inkNone')); return; }
      editor.nextLabel = ui('cmd.keepInk');
      try {
        editor.edit(() => slides.forEach(scene => {
          const lines = byName.get(scene.dataset.name), kept = scene.querySelector(':scope > svg[data-ink]');
          if (kept) kept.insertAdjacentHTML('beforeend', this.stepsHtml(lines, kept));
          else scene.insertAdjacentHTML('beforeend', inkSvgHtml([], 'class="ink-kept" data-ink').replace('</svg>', this.stepsHtml(lines) + '</svg>'));
          editor.changedNodes.add(scene);
        }));
      } finally { editor.nextLabel = null; }
      const step = editor.history[editor.history.length - 1], taken = ink.taken(slides.map(scene => scene.dataset.name));
      if (step) step.inkTaken = taken;   // (Undo gives the talk these lines back)
      ink.forgetSlideLines(taken);   // (only the lines written: a board's lines and a slide not kept stay with the talk)
      showToast(ui('editor.inkKept', { count: slides.length }));
    },
    /** Undo or Redo of Keep drawings: `snapshot.inkTaken` (Undo) gives the talk its lines back, `snapshot.inkAgain` (Redo) clears them again. */
    afterRestore(snapshot) {
      if (snapshot.inkTaken) ink.bringBack(snapshot.inkTaken);
      if (snapshot.inkAgain) ink.forgetSlideLines(snapshot.inkAgain);
    },
    /** Slide › Drawings from the talk › Remove kept drawings: the layers leave every slide, or only the selected slide (`thisSlide`); ONE undo step. */
    remove(thisSlide) {
      const scenes = thisSlide ? (editor.selected ? [editor.selected] : []) : editor.modelScenes();
      const layers = scenes.flatMap(scene => Array.from(scene.querySelectorAll(':scope > svg[data-ink]')));
      if (!layers.length) { showToast(ui(thisSlide ? 'editor.inkNoneKeptSlide' : 'editor.inkNoneKept')); return; }
      editor.nextLabel = ui(thisSlide ? 'cmd.removeKeptInkSlide' : 'cmd.removeKeptInk');
      try {
        editor.edit(() => layers.forEach(layer => { editor.changedNodes.add(layer.parentNode); layer.remove(); }));
      } finally { editor.nextLabel = null; }
      showToast(ui('editor.inkRemoved', { count: layers.length }));
    },
  };
