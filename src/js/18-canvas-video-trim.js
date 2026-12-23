//@ Section 18: videoTrim, the Element tab's Trim of a video: Start at and End at fields and a strip of frames with two handles (mouse, touch and keys) and a live preview.
//@ uses: editor, editorCanvas, ui, escapeHtml, clamp, mediaTrim, trimTimeText, trimTimeParse, showToast (from 17-editor-core-editor, 18-editor-canvas, 04-texts, 03-helpers, 07-media-trim, 03c-interface)
//@ where: editor-only
  /* ---- Trim a video (Element tab of a video) ----
     Start at and End at are data-trim-start and data-trim-end on the <video> (seconds, a tenth at most; mediaTrim, section 7,
     plays only that part everywhere). The file stays as it is. The strip shows a few frames of the clip; its two handles move
     with the mouse, a finger or the arrow keys (Shift: a second, Page Up and Down: 5 seconds, Home and End), and the small
     preview shows the frame under the handle that moves. A drag is one undo step; keys are one step per pause. */
  const videoTrim = {
    FRAMES: 8,
    frames: new Map(),   // the clip's address -> its frames as small JPEG pictures (made once per clip)
    state: null,         // the strip on the panel now: { video, strip, preview, duration, start, end }
    commitTimer: 0,
    /** The Trim part of a video's section: the two fields, the strip and the preview. */
    sectionHtml(video) {
      const { start, end } = mediaTrim.range(video);
      const input = (name, value, placeholder) => '<input data-element-field="' + name + '" inputmode="decimal" autocomplete="off" value="' + escapeHtml(value) + '" placeholder="' + escapeHtml(placeholder) + '">';
      const handle = name => '<div class="trim-handle is-' + name + '" data-trim-handle="' + name + '" role="slider" tabindex="0" aria-orientation="horizontal" aria-label="' + escapeHtml(ui(name === 'start' ? 'editor.trimStart' : 'editor.trimEnd')) + '"></div>';
      return '<div class="video-trim" data-video-trim>' +
        '<div class="editor-row">' + editor.field('editor.trimStart', input('trimStart', video.hasAttribute('data-trim-start') ? trimTimeText(start) : '', '0:00')) +
        editor.field('editor.trimEnd', input('trimEnd', Number.isFinite(end) ? trimTimeText(end) : '', ui('editor.trimToEnd'))) + '</div>' +
        '<div class="trim-strip" role="group" aria-label="' + escapeHtml(ui('editor.trimStrip')) + '"><div class="trim-frames" aria-hidden="true"></div>' +
        '<div class="trim-shade is-before"></div><div class="trim-shade is-after"></div>' + handle('start') + handle('end') + '</div>' +
        '<video class="trim-preview" muted playsinline preload="auto" aria-hidden="true" tabindex="-1"></video>' +
        (mediaTrim.isTrimmed(video) ? '<div class="editor-buttons"><button type="button" data-trim-reset>' + escapeHtml(ui('editor.trimReset')) + '</button></div>' : '') +
        '<p class="editor-note">' + escapeHtml(ui('editor.trimNote')) + '</p></div>';
    },
    /** The panel was drawn: the strip gets its clip, frames and handles (nothing when no video is selected). */
    mount(body) {
      if (this.commitTimer && this.state && this.state.video.isConnected) this.commit(this.state);   // (a trim set with the keys is written before the strip is made again)
      clearTimeout(this.commitTimer);
      this.commitTimer = 0;
      this.state = null;
      const box = body.querySelector('[data-video-trim]'), selected = editorCanvas.selected;
      const video = selected && (selected.matches('video') ? selected : selected.querySelector('video'));
      if (!box || !video) return;
      const source = video.currentSrc || video.getAttribute('src') || '';
      const strip = box.querySelector('.trim-strip'), preview = box.querySelector('.trim-preview');
      if (!source) { strip.hidden = true; preview.hidden = true; return; }
      const state = this.state = { video, box, strip, preview, duration: 0, start: 0, end: 0 };
      preview.addEventListener('loadedmetadata', () => {
        if (this.state !== state || !Number.isFinite(preview.duration)) return;
        const { start, end } = mediaTrim.range(video);
        state.duration = preview.duration;
        state.start = Math.min(start, state.duration);
        state.end = Math.min(end, state.duration);
        this.place(state);
        this.show(state, state.start);
        this.drawFrames(state, source);
      }, { once: true });
      preview.src = source;
      strip.addEventListener('pointerdown', event => this.drag(event, state));
      strip.querySelectorAll('[data-trim-handle]').forEach(handle => {
        handle.addEventListener('keydown', event => this.onKey(event, state, handle.dataset.trimHandle));
        handle.addEventListener('blur', () => { if (this.commitTimer) { clearTimeout(this.commitTimer); this.commit(state); } });
      });
      const reset = box.querySelector('[data-trim-reset]');
      if (reset) reset.addEventListener('click', () => { state.start = 0; state.end = state.duration || Infinity; this.commit(state); });
    },
    /** The handles, the shades and the slider values follow the times. */
    place(state) {
      const share = time => (state.duration ? clamp(time / state.duration, 0, 1) * 100 : 0) + '%';
      const set = (name, time) => {
        const handle = state.strip.querySelector('[data-trim-handle="' + name + '"]');
        handle.style.left = share(time);
        handle.setAttribute('aria-valuemin', '0');
        handle.setAttribute('aria-valuemax', String(Math.round(state.duration * 10) / 10));
        handle.setAttribute('aria-valuenow', String(Math.round(time * 10) / 10));
        handle.setAttribute('aria-valuetext', ui('editor.trimHandleValue', { time: trimTimeText(time), length: trimTimeText(state.duration) }));
      };
      set('start', state.start);
      set('end', state.end);
      state.strip.querySelector('.trim-shade.is-before').style.width = share(state.start);
      state.strip.querySelector('.trim-shade.is-after').style.left = share(state.end);
      const field = name => state.box.querySelector('[data-element-field="' + name + '"]');
      field('trimStart').value = state.start > 0.05 ? trimTimeText(state.start) : '';
      field('trimEnd').value = state.end < state.duration - 0.05 ? trimTimeText(state.end) : '';
    },
    /** The preview shows the frame at `time`. */
    show(state, time) { mediaTrim.seek(state.preview, clamp(time, 0, Math.max(0, state.duration - 0.05))); },
    /** Moves one handle to `time` (the two stay a tenth of a second apart). */
    move(state, name, time) {
      const gap = Math.min(0.1, state.duration / 2);
      if (name === 'start') state.start = clamp(Math.round(time * 10) / 10, 0, state.end - gap);
      else state.end = clamp(Math.round(time * 10) / 10, state.start + gap, state.duration);
      this.place(state);
      this.show(state, name === 'start' ? state.start : state.end);
    },
    /** A press on the strip: the nearer handle follows the pointer until it lets go (one undo step). */
    drag(event, state) {
      if (!state.duration || event.button > 0) return;
      event.preventDefault();
      const box = state.strip.getBoundingClientRect(), timeAt = x => clamp((x - box.left) / box.width, 0, 1) * state.duration;
      const own = event.target.closest('[data-trim-handle]'), at = timeAt(event.clientX);
      const name = own ? own.dataset.trimHandle : Math.abs(at - state.start) <= Math.abs(at - state.end) ? 'start' : 'end';
      state.strip.querySelector('[data-trim-handle="' + name + '"]').focus({ preventScroll: true });
      state.strip.setPointerCapture(event.pointerId);
      state.strip.classList.add('is-dragging');
      const was = { start: state.start, end: state.end };
      if (!own) this.move(state, name, at);
      const onMove = moveEvent => this.move(state, name, timeAt(moveEvent.clientX));
      const onEnd = endEvent => {
        state.strip.removeEventListener('pointermove', onMove);
        state.strip.removeEventListener('pointerup', onEnd);
        state.strip.removeEventListener('pointercancel', onEnd);
        state.strip.classList.remove('is-dragging');
        if (endEvent.type === 'pointercancel') { Object.assign(state, was); this.place(state); this.show(state, state[name]); return; }   // (taken over by the browser: the times go back)
        this.commit(state);
      };
      state.strip.addEventListener('pointermove', onMove);
      state.strip.addEventListener('pointerup', onEnd);
      state.strip.addEventListener('pointercancel', onEnd);
    },
    /** Keys on a handle: arrows a tenth (Shift: a second), Page Up and Down 5 seconds, Home and End the far ends; written after a short pause. */
    onKey(event, state, name) {
      if (!state.duration) return;
      const now = name === 'start' ? state.start : state.end, small = event.shiftKey ? 1 : 0.1;
      const steps = { ArrowLeft: -small, ArrowDown: -small, ArrowRight: small, ArrowUp: small, PageDown: -5, PageUp: 5 };
      let time = null;
      if (event.key in steps) time = now + steps[event.key];
      else if (event.key === 'Home') time = 0;
      else if (event.key === 'End') time = state.duration;
      if (time === null) return;
      event.preventDefault();
      event.stopPropagation();   // (the arrows do not move the selected element on the slide)
      this.move(state, name, time);
      clearTimeout(this.commitTimer);
      this.commitTimer = setTimeout(() => this.commit(state), 600);
    },
    /** Writes the times on the video of the slide (one undo step); a handle at a far end writes nothing. */
    commit(state) {
      clearTimeout(this.commitTimer);
      this.commitTimer = 0;
      if (this.state !== state) return;
      const video = state.video, start = state.start > 0.05 ? state.start : 0, end = state.duration && state.end < state.duration - 0.05 ? state.end : Infinity;
      const range = mediaTrim.range(video);
      if (Math.abs(range.start - start) < 0.01 && (range.end === end || Math.abs(range.end - end) < 0.01)) return;
      if (editorLayers.refuses([video])) return;
      editor.nextLabel = ui('editor.trimHistory');
      try { editorCanvas.change(() => this.write(video, start, end)); } finally { editor.nextLabel = null; }
    },
    /** Puts Start at and End at on a video (0 and Infinity: none) and shows its first frame. */
    write(video, start, end) {
      if (start > 0) video.setAttribute('data-trim-start', String(Math.round(start * 10) / 10)); else video.removeAttribute('data-trim-start');
      if (Number.isFinite(end)) video.setAttribute('data-trim-end', String(Math.round(end * 10) / 10)); else video.removeAttribute('data-trim-end');
      video.pause();
      mediaTrim.seek(video, start);
    },
    /** A time typed in Start at or End at (an empty field: none); false when it is no time. */
    typed(video, name, value) {
      const time = String(value).trim() === '' ? (name === 'trimStart' ? 0 : Infinity) : trimTimeParse(value);
      if (time === null) { showToast(ui('editor.trimBadTime')); editor.renderPanel(); return false; }
      const range = mediaTrim.range(video), length = Number.isFinite(video.duration) ? video.duration : Infinity;
      if (name === 'trimStart') this.write(video, clamp(time, 0, Math.min(range.end, length) - 0.1), range.end);
      else this.write(video, range.start, time >= length - 0.05 ? Infinity : Math.max(time, range.start + 0.1));
      return true;
    },
    /** The strip's frames: made once per clip from a hidden copy (a seek and a picture for each), then shown from the cache. */
    drawFrames(state, source) {
      const show = pictures => {
        if (this.state !== state) return;
        state.strip.querySelector('.trim-frames').innerHTML = pictures.map(url => '<img alt="" src="' + escapeHtml(url) + '">').join('');
      };
      if (this.frames.has(source)) { show(this.frames.get(source)); return; }
      const clip = document.createElement('video'), pictures = [], duration = state.duration;
      clip.muted = true;
      clip.playsInline = true;
      clip.preload = 'auto';
      const next = () => {
        if (pictures.length >= this.FRAMES) { this.frames.set(source, pictures); clip.removeAttribute('src'); clip.load(); show(pictures); return; }
        mediaTrim.seek(clip, (pictures.length + 0.5) * duration / this.FRAMES);
      };
      clip.addEventListener('seeked', () => {
        const canvas = document.createElement('canvas'), ratio = (clip.videoHeight || 9) / (clip.videoWidth || 16);
        canvas.width = 96;
        canvas.height = Math.max(1, Math.round(96 * ratio));
        try { canvas.getContext('2d').drawImage(clip, 0, 0, canvas.width, canvas.height); pictures.push(canvas.toDataURL('image/jpeg', 0.6)); } catch (e) { pictures.push(''); }
        next();
      });
      clip.addEventListener('loadeddata', next, { once: true });
      clip.src = source;
    },
  };
