//@ Section 18: editorCanvas methods for own animations (choose, change, set the trigger, preview).
//@ inside: const editorCanvas = { ... } (from 18-canvas-element-place)
//@ uses: editor, hasOwn, editorLayers, CONFIG, animationName, ANIMATION_PRESETS, EMPHASIS_EFFECTS, sortedKeyframes, originShift, state, webAnimation, SHOWN_BEFORE_CLICK, SHOWN_BY_LAYOUT (from 17-editor-core-editor, 03-helpers, 20-editor-extras, 01-config, 07-components-motion, 18-editor-canvas, 02-state)
//@ where: editor-only
    /** Gives the element animation `value` (none: taken away); one that others use with another trigger gets a copy of its own. */
    chooseAnimation(element, value, withSlide = false) {
      if (!value) {
        element.removeAttribute('data-animation');
        if (element.hasAttribute('data-editor-step-added')) ['data-reveal-step', 'data-reveal-effect', 'data-editor-step-added'].forEach(name => element.removeAttribute(name));   // (the click it got with the animation)
        return;
      }
      const keepsClick = element.hasAttribute('data-reveal-step') && !element.hasAttribute('data-editor-step-added');   // (as applyQuick: an item a person put on a click keeps it)
      const definitions = editor.animations();
      let name = value;
      if (value.startsWith('preset:')) {
        name = value.slice(7);
        const definition = JSON.parse(JSON.stringify(ANIMATION_PRESETS[name]));
        if (keepsClick && definition.trigger === 'slide') {   // (on a click: under a name of its own, so the next item that gets the preset does not wait for a click)
          definition.trigger = 'click';
          const preset = name, free = key => !hasOwn(definitions, key) || JSON.stringify(definitions[key]) === JSON.stringify(definition);
          for (let n = 2; name === preset || !free(name); n++) name = preset + '-' + n;
        }
        definitions[name] = definition;
      } else if (value === 'new') {
        name = animationName('animation');
        for (let n = 2; hasOwn(definitions, name); n++) name = 'animation-' + n;
        definitions[name] = JSON.parse(JSON.stringify(ANIMATION_PRESETS.rise));
      }
      editor.saveAnimations(definitions);
      editorLayers.setSpeed(element, '');   // its own duration counts (Speed would override it)
      editorLayers.setEase(element, '');
      element.setAttribute('data-animation', name);
      element.classList.remove('reveal');   // its own animation replaces the usual rise-in
      element.style.removeProperty('--order');
      if (definitions[name].trigger === 'click' && !element.hasAttribute('data-reveal-step')) { element.setAttribute('data-reveal-step', this.nextClickStep()); element.setAttribute('data-editor-step-added', ''); }
      else if (definitions[name].trigger !== 'click' && element.hasAttribute('data-editor-step-added')) { element.removeAttribute('data-reveal-step'); element.removeAttribute('data-editor-step-added'); }   // (the click an earlier click animation added goes)   // removed again with the animation (section 20b)
      element.removeAttribute('data-split'); element.removeAttribute('data-split-effect'); element.removeAttribute('data-split-order');   // its own animation decides how it appears (not word by word)
      element.style.removeProperty('--split-stagger');
      if (definitions[name].trigger === 'click') this.dropHidingEffect(element);
      else if (withSlide) this.dropHoldingClick(element);
      else if (keepsClick) this.setAnimationTrigger(element, 'click', value !== 'new');
      if (!element.getAttribute('style')) element.removeAttribute('style');
    },
    /** An animation on the element's click replaces a click effect that hides it (it would hide the animation). */
    dropHidingEffect(element) {
      if (this.clickAnimationOf(element) && ['leave', 'fade-out'].includes(element.getAttribute('data-reveal-effect'))) element.removeAttribute('data-reveal-effect');
      if (element.hasAttribute('data-animation') && EMPHASIS_EFFECTS.includes(element.getAttribute('data-reveal-effect'))) element.removeAttribute('data-reveal-effect');   // its shake, pulse or jump would stop its own animation
    },
    /** "With the slide": a click that only holds the element back goes (the animation would play unseen); one that changes a shown element stays. */
    dropHoldingClick(element) {
      if (!element.hasAttribute('data-reveal-step') || element.matches(SHOWN_BEFORE_CLICK + ', ' + SHOWN_BY_LAYOUT)) return;
      ['data-reveal-step', 'data-reveal-effect', 'data-editor-step-added'].forEach(attribute => element.removeAttribute(attribute));
    },
    /** True when the element has an animation that plays on its click. */
    clickAnimationOf(element) {
      const definition = editor.animations()[element.getAttribute('data-animation')];
      return !!definition && definition.trigger === 'click';
    },
    /** A field of the keyframe editor changed: the definition in the ANIMATIONS block changes. */
    changeAnimation(input) {
      const element = this.selected;
      if (!element) return;
      let name = element.getAttribute('data-animation');
      const definitions = editor.animations();
      if (!definitions[name]) return;
      const keyed = input.dataset.keyframe !== undefined;
      // refused before anything is recorded (no empty undo step, Redo stays): a row that is gone, a value that is no number
      if (keyed && (!sortedKeyframes(definitions[name])[Number(input.dataset.keyframe)] || (input.value === '' ? input.dataset.key === 'at' : !Number.isFinite(Number(input.value))))) { editor.renderPanel(); return; }
      if (this.recordedInput !== input) { editor.record(); this.recordedInput = input; }   // one undo step per field
      name = this.ownIfOthersLocked(definitions, element);
      const definition = definitions[name];
      if (keyed) {
        const frames = sortedKeyframes(definition);
        const frame = frames[Number(input.dataset.keyframe)];
        if (input.value === '' && input.dataset.key !== 'at') delete frame[input.dataset.key];
        else frame[input.dataset.key] = Number(input.value);
        definition.keyframes = frames;
      } else {
        const field = input.dataset.animField;
        if (field === 'alternate') definition.alternate = input.checked;
        else if (field === 'repeat') definition.repeat = /^inf/i.test(input.value.trim()) ? 'infinite' : Math.max(1, parseInt(input.value, 10) || 1);
        else if (field === 'duration' || field === 'delay') definition[field] = Math.max(0, parseInt(input.value, 10) || 0);
        else if (field === 'origin') { if (originShift(input.value)) definition.origin = input.value; else delete definition.origin; }   // (the middle: none)
        else definition[field] = input.value;
        if (field === 'trigger') { editor.saveAnimations(definitions); this.setTriggerForAll(name, input.value); }   // (saved first: the elements are judged by the new trigger)
      }
      editor.saveAnimations(definitions);
      editor.changed(editor.selected);
      if (input.dataset.keyframe === undefined || input.dataset.key === 'at') { this.recordedInput = null; editor.renderPanel(); }
    },
    /** The name of the element's animation to change: one that a locked element plays too is copied first (the locked one stays as it is). */
    ownIfOthersLocked(definitions, element) {
      const name = element.getAttribute('data-animation');
      const users = Array.from(editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]'));
      if (!users.some(user => editorLayers.isLocked(user))) return name;
      const own = editorMotion.ownDefinition(definitions, element, 'motion');
      editor.saveAnimations(definitions);
      this.writeBack();
      return Object.keys(definitions).find(key => definitions[key] === own);
    },
    /** "On its click" needs a click step on every element that plays this animation, "with the slide" none. */
    setTriggerForAll(name, trigger) {
      const users = scope => Array.from(scope.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]'));
      const fix = element => {
        if (trigger === 'click' && !element.hasAttribute('data-reveal-step')) { element.setAttribute('data-reveal-step', this.nextClickStep(element.closest('.scene') || this.scene)); element.setAttribute('data-editor-step-added', ''); }
        if (trigger === 'click') this.dropHidingEffect(element);
        if (trigger === 'slide') this.dropHoldingClick(element);
      };
      const closeGaps = scene => { if (trigger === 'slide' && scene) editorTools.closeClickGaps(scene); };
      users(this.scene).forEach(fix);
      closeGaps(this.scene);
      this.writeBack();
      users(editor.model).forEach(element => { fix(element); editor.changedNodes.add(element.closest('section.scene') || element); });
      new Set(users(editor.model).map(element => element.closest('section.scene'))).forEach(closeGaps);
    },
    /** Plays the selected element's animation (or `definition`, e.g. a preset under the pointer) on the still canvas.
        { loop: true }: again and again, with a short rest in its end state, until stopPreview (the pointer left it). */
    previewAnimation(definitionToShow, { loop = false } = {}) {
      const element = this.selected;
      if (!element) return;
      const definition = definitionToShow || editor.animations()[element.getAttribute('data-animation')];
      if (!definition) return;
      const { keyframes, timing } = webAnimation(definition, parseFloat(element.style.getPropertyValue('--element-opacity')) || 1);   // (times its own opacity, Style)
      this.stopPreview();   // one preview at a time
      const hiddenUntilClick = Array.from(this.scene.querySelectorAll('[data-reveal-step]:not(.is-revealed)'));
      hiddenUntilClick.forEach(item => item.classList.add('is-revealed'));   // keep click items visible meanwhile
      element.classList.add('is-previewing');   // the still rules skip .is-previewing, so the preview can move it
      // a few seconds at most: fewer rounds of a long animation (a single very long one plays faster)
      const duration = timing.duration, cap = CONFIG.editor.previewMaxMs;
      const rounds = Math.max(1, Math.min(definition.repeat === 'infinite' ? 3 : Math.max(1, Number(definition.repeat) || 1), Math.floor(cap / duration)));
      const animation = element.animate(keyframes, Object.assign(timing, {
        delay: Math.min(1000, Math.max(0, Number(definition.delay) || 0)),
        iterations: loop ? Infinity : rounds, endDelay: loop ? CONFIG.editor.previewLoopRestMs : 0,
      }));
      if (duration > cap) animation.playbackRate = duration / cap;
      const done = () => {
        if (this.previewRun && this.previewRun.animation !== animation) return;   // a newer preview owns the element now
        this.previewRun = null;
        element.classList.remove('is-previewing');
        hiddenUntilClick.forEach(item => item.classList.remove('is-revealed'));
      };
      this.previewRun = { animation, done, loop };
      animation.onfinish = done;
      animation.oncancel = done;
    },

    /** Ends a running preview (another preview, another element). */
    stopPreview() {
      const run = this.previewRun;
      if (!run) return;
      this.previewRun = null;
      try { run.animation.cancel(); } catch (e) { /* already gone */ }
      run.done();
    },

