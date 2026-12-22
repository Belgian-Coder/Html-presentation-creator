//@ Section 20b: editorMotion methods for the timeline of the Animations tab (ruler, rows, playhead).
//@ inside: const editorMotion = { ... } (from 20b-motion-mine)
//@ uses: editor, motion, escapeHtml, editorCanvas, showToast, editorTools, QUICK_ANIMATIONS, EASE_CHOICES (from 17-editor-core-editor, 05-sync, 03-helpers, 18-editor-canvas, 03c-interface, 19-tools-animations-2, 20b-editor-motion)
//@ where: editor-only
    /* ======== TIMELINE ======== */

    /** The ruler above "With the slide" (with the playhead) and the Record button. */
    rulerHtml(total) {
      const seconds = [];
      const every = total > 6000 ? 2000 : total > 3000 ? 1000 : 500;
      for (let ms = 0; ms <= total; ms += every) seconds.push('<span style="left:' + (100 * ms / total).toFixed(2) + '%"' + (ms > 0 && ms + every > total ? ' class="is-end"' : '') + '>' + (ms / 1000).toFixed(ms % 1000 ? 1 : 0) + ' s</span>');
      const head = this.playhead === null ? '' : '<span class="anim-playhead" style="left:' + clamp(100 * this.playhead / total, 0, 100).toFixed(2) + '%" data-time="' + (this.playhead / 1000).toFixed(2) + ' s"></span>';
      return '<div class="anim-ruler-row"><button class="anim-record' + (this.recording ? ' is-on' : '') + '" data-action="motion-record" data-ui-title="editor.recordTooltip" aria-pressed="' + this.recording + '">' + escapeHtml(ui('editor.record')) + '</button>' +
        '<div class="anim-ruler" data-total="' + Math.round(total) + '" data-ui-title="editor.rulerTooltip">' + seconds.join('') + head + '</div></div>';
    },
    /** The keyframes of an element's own animation as diamonds on its track, and the lines between them (easing). */
    keysHtml(element, timing, total) {
      const definition = editor.animations()[element.getAttribute('data-animation')];
      if (!definition || timing.length === Infinity && !(Number(definition.duration) > 0)) return '';
      const frames = sortedKeyframes(definition), duration = Math.max(1, Number(definition.duration) || 800);
      const position = frame => clamp(100 * (timing.start + frame.at / 100 * duration) / total, 0, 100);
      const path = editorCanvas.pathOf(element).join('/');
      let html = '';
      frames.forEach((frame, index) => {
        if (index < frames.length - 1) {
          const left = position(frame), right = position(frames[index + 1]);
          const ease = frame.ease || '';
          html += '<button class="anim-segment' + (ease === 'hold' ? ' is-hold' : ease ? ' is-eased' : '') + '" data-action="motion-ease" data-path="' + path + '" data-index="' + index + '" style="left:' + left.toFixed(2) + '%; width:' + Math.max(.5, right - left).toFixed(2) + '%"' +
            ' title="' + escapeHtml(ui('editor.segmentTooltip', { ease: this.easeLabel(ease) })) + '"></button>';
        }
        html += '<span class="anim-key' + (frame.ease === 'hold' ? ' is-hold' : '') + '" data-path="' + path + '" data-index="' + index + '" style="left:' + position(frame).toFixed(2) + '%"' +
          ' title="' + escapeHtml(ui('editor.keyTooltip', { at: frame.at, time: Math.round(timing.start + frame.at / 100 * duration) })) + '"></span>';
      });
      return html;
    },
    /** What an animation is for: 'in' (comes in), 'emphasis' (draws the eye) or 'out' (goes away). From the Animate lists; an own
        animation by its first and last opacity; a click effect by its name. The timeline colours its bars by this. */
    kindOf(element) {
      const name = element.getAttribute('data-animation');
      if (!name) {
        const effect = element.getAttribute('data-reveal-effect');
        return ['leave', 'fade-out'].includes(effect) ? 'out' : EMPHASIS_EFFECTS.includes(effect) || element.matches(':is(video, audio)[data-play-step]') ? 'emphasis' : 'in';
      }
      const group = QUICK_ANIMATIONS.findIndex(([, presets]) => presets.some(([preset]) => preset === name));
      if (group >= 0) return ['in', 'emphasis', 'out'][group];
      const definition = editor.animations()[name];
      if (!definition || definition.repeat === 'infinite') return 'emphasis';
      const frames = sortedKeyframes(definition), first = editorTimeline.valueOf(frames[0], 'opacity'), last = editorTimeline.valueOf(frames[frames.length - 1], 'opacity');
      return first < .5 && last >= .5 ? 'in' : first >= .5 && last < .5 ? 'out' : 'emphasis';
    },
    /** The name of an easing for a tooltip or menu. */
    easeLabel(value) {
      const choice = EASE_CHOICES.find(([key]) => key === value);
      if (choice) return ui(choice[1]);
      const start = String(value).match(/^(hold|steps-\d{1,2})-start$/);   // (⇄ Reverse: it jumps at the start)
      const base = start && EASE_CHOICES.find(([key]) => key === start[1] || (start[1].startsWith('steps-') && key.startsWith('steps-')));
      return base ? ui('editor.easeJumpStart', { name: ui(base[1]) }) : value;
    },

    /** Pointer on the Animations tab: the ruler (scrub) and the keyframe diamonds (drag to another moment). True when handled. */
    onPanelPointerDown(event) {
      this.suppressClick = false;
      // the line between two keyframes lies on the bar: a click opens the easing window, a drag moves the bar (section 19);
      // the first and last keyframe (they cannot move by themselves) move the bar too
      const onBar = event.target.closest('.anim-track.is-draggable .anim-segment, .anim-track.is-draggable .anim-key');
      const endKey = onBar && onBar.matches('.anim-key') && (onBar.dataset.index === '0' || !onBar.nextElementSibling || !onBar.nextElementSibling.matches('.anim-segment, .anim-key'));
      const segment = onBar && (onBar.matches('.anim-segment') || endKey) ? onBar : null;
      if (segment && event.button === 0) {
        const bar = segment.parentElement.querySelector('.anim-bar'), startX = event.clientX, pointerId = event.pointerId;
        const stop = () => { window.removeEventListener('pointermove', onMove, true); ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, stop, true)); };
        const onMove = moveEvent => {
          if (Math.abs(moveEvent.clientX - startX) < 4) return;
          stop();
          this.suppressClick = true;   // the click that ends this drag opens no easing window
          editorTools.startTimelineDrag({ target: bar, button: 0, clientX: startX, pointerId, preventDefault() {} });
        };
        window.addEventListener('pointermove', onMove, true);
        ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, stop, true));
        return true;
      }
      const ruler = event.target.closest('.anim-ruler');
      if (ruler && event.button === 0) { event.preventDefault(); this.startScrub(event, ruler); return true; }
      const key = event.target.closest('.anim-key');
      if (key && event.button === 0 && !endKey) { event.preventDefault(); this.startKeyDrag(event, key); return true; }
      return false;
    },
    /** Drags the playhead along the Animations tab's ruler; the slide shows that moment. */
    startScrub(event, ruler) {
      const total = Number(ruler.dataset.total) || 1000;
      const first = ruler.getBoundingClientRect();   // (the first scrub draws the panel again: the old ruler is gone then)
      const at = clientX => { const now = editor.element.querySelector('.anim-ruler'), box = now && now.isConnected ? now.getBoundingClientRect() : first; return clamp(Math.round((clientX - box.left) / box.width * total / 10) * 10, 0, total); };
      this.scrubTo(at(event.clientX));
      const onMove = moveEvent => this.scrubTo(at(moveEvent.clientX), true);
      const onUp = () => { window.removeEventListener('pointermove', onMove); ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, onUp)); editor.renderPanel(); };
      window.addEventListener('pointermove', onMove);
      ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, onUp));
    },
    /** The canvas shows the slide `ms` after it came on, paused there. */
    scrubTo(ms, quick) {
      if (editorCode.running) editorTools.stopPlaying();   // (as Record)
      this.playhead = ms;
      this.scrubbing = true;   // playSlide (section 19) keeps the playhead for this
      try { if (editorTools.playStep < 0) editorTools.playSlide(); } finally { this.scrubbing = false; }
      const scene = editorCanvas.scene;
      if (!scene) return;
      editorTools.clearCanvasZoom();   // (a click's zoom is no part of the slide's timeline)
      scene.getAnimations({ subtree: true }).forEach(animation => {
        if (animation.effect && animation.effect.target === scene && ['scale', 'translate'].includes(animation.transitionProperty)) { animation.cancel(); return; }   // its zoom glide: not paused part-way
        try { animation.pause(); animation.currentTime = ms; } catch (e) { /* an animation without a timeline */ }
      });
      const head = editor.element.querySelector('.anim-playhead');
      const ruler = editor.element.querySelector('.anim-ruler');
      if (quick && head && ruler) { head.style.left = clamp(100 * ms / (Number(ruler.dataset.total) || 1000), 0, 100) + '%'; head.dataset.time = (ms / 1000).toFixed(2) + ' s'; }
      else if (!quick) editor.renderPanel();
      editorCanvas.drawSelection();
    },
    /** Shows the canvas at the playhead again after a redraw (the redraw makes it still). */
    restoreScrub() {
      if (this.playhead === null) return;
      const ms = this.playhead;
      requestAnimationFrame(() => { if (this.playhead === ms && editorTools.playStep < 0) this.scrubTo(ms); });
    },
    /** Takes the playhead away (and stops Record). */
    stopScrub() {
      this.playhead = null;
      this.setRecording(false);
    },
    /** Drags a keyframe of the Animations tab's timeline to another time. */
    startKeyDrag(event, key) {
      const element = editorCanvas.elementAtPath(key.dataset.path.split('/').map(Number));
      const name = element && element.getAttribute('data-animation');
      const definitions = editor.animations();
      if (!name || !definitions[name]) return;
      const frames = sortedKeyframes(definitions[name]);
      const index = Number(key.dataset.index);
      if (index === 0 || index === frames.length - 1) { showToast(ui('editor.keyEnds')); return; }   // the first and last one: change the delay or the duration
      const track = key.parentElement, width = track.getBoundingClientRect().width || 1;
      const total = Number(track.dataset.ktotal) || 1000, duration = Math.max(1, Number(definitions[name].duration) || 800);
      const startX = event.clientX, startAt = frames[index].at, baseLeft = parseFloat(key.style.left) || 0;
      const low = frames[index - 1].at + .5, high = frames[index + 1].at - .5;   // between its neighbours
      let at = startAt;
      key.classList.add('is-dragging');
      const onMove = moveEvent => {
        at = clamp(Math.round((startAt + (moveEvent.clientX - startX) / width * total / duration * 100) * 2) / 2, low, high);
        key.style.left = (baseLeft + (at - startAt) * duration / total) + '%';
        key.dataset.at = at + ' %';
      };
      const onUp = upEvent => {
        window.removeEventListener('pointermove', onMove);
        ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, onUp));
        key.classList.remove('is-dragging');
        if (at !== startAt && upEvent.type === 'pointercancel') { editor.renderPanel(); return; }   // (taken over by the browser: the ◆ goes back)
        if (at === startAt) return;
        editor.nextLabel = ui('editor.historyKeyTime');
        editor.record();
        editor.nextLabel = null;
        frames[index].at = at;
        definitions[name].keyframes = frames;
        editor.saveAnimations(definitions);
        editor.changed(editor.selected);
        editor.renderAll();   // the canvas too (paused at the playhead again: restoreScrub)
      };
      window.addEventListener('pointermove', onMove);
      ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, onUp));
    },

