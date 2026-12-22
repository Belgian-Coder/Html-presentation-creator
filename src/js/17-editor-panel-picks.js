//@ Section 17: editor methods for the slides picked in the slide list (pickedSlides, slideTargets, everySlideLabel), split off 17-editor-panel-2.
//@ inside: const editor = { ... } (from 17-editor-panel-3)
//@ uses: editor, ui (from 17-editor-core-editor, 03c-interface)
//@ where: editor-only
    /** The slides picked with Ctrl/Shift+click in the slide list (two or more, with the open one), or null. */
    pickedSlides() {
      if (!this.slidePicks || this.slidePicks.size < 2) return null;
      const picked = this.modelScenes().filter(scene => this.slidePicks.has(scene.getAttribute('data-name')));
      return picked.length > 1 ? picked : null;
    },
    /** The slides a setting of the Slide tab changes: the picked slides when `scene` is one of them (one undo step), else `scene`. */
    slideTargets(scene) {
      const picked = this.pickedSlides();
      return picked && picked.includes(scene) ? picked : [scene];
    },
    /** The label of a button that copies a setting to other slides: the picked slides, else every slide. */
    everySlideLabel(everyKey) {   // (everyKey: what it copies, "Same transition on every slide"; else "Use on every slide")
      const picked = this.pickedSlides();
      return picked ? ui('editor.useOnPicked', { count: picked.length }) : ui(everyKey || 'editor.useOnEverySlide');
    },
