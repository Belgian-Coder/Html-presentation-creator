//@ Section 20e: takeExport, the editor's Record a take window (size, file type, camera corner), takeWatch and takeHoldTalk (the talk waits while a take is paused or counts in), and the pure helpers of a take: takeJoinPlan, takeRetakeCut, takeIsWhole, takeDeckOf. The recording itself: takeRecorder in 20e-editor-take.
//@ uses: state, stage, deck, currentScene, goToSlide, goToStep, selfRunning, cinematicOpening, slideComponents, finishQuietly, forceReflow, playStepOf, resetVideo, MEDIA_PLAYED, clamp, CONFIG, outputScope, markInterface, uiIcon, escapeHtml, runSafely, editor, editorCanvas, videoMimeChoice, videoCanRecord, videoFormatFields, VIDEO_FORMAT_FIELDS, SHORTS, shortsRange, shortsChapters, shortsEncode, slidePictures, editorRoutes, formatMinutesSeconds, DECK_ID, showToast, ui (from 01-config, 08-navigation, 08-navigation-2, 07-components-media, 07-cover-title, 20e-editor-take-shorts, 17-editor-outline-pictures-2, 17-editor-routes, 20e-editor-output-scope, 17-editor-core-editor, 18-editor-canvas, 20e-editor-video-export, 02-state, 03-helpers, 04-texts)
//@ where: editor-only
  /** A sound mixer made after a wait may start asleep in some browsers, and the track would be silent: woken. */
  function wakeSound(context) { if (context.state === 'suspended') context.resume().catch(() => {}); }
  /** The saved card's New take and Close tab: only they let the take go (a cancelled download or a full disk loses nothing), then `then`. */
  async function takeLetGo(recorder, then) {
    if (recorder.phase !== 'idle') return;
    recorder.phase = 'saving';
    if (!await takeForget(recorder)) return;
    recorder.phase = 'idle';
    then();
  }
  /** Takes the whole take out of the store. False, saying why, while another tab records or once another one changed it: its retake still needs the parts. */
  async function takeForget(take) {
    const letGo = await takeHold(takeLockName(take.owner()));
    if (!letGo) { take.showList(); showToast(ui('take.recordingElsewhere')); return false; }
    try {
      if (await takeRetakenElsewhere(take)) return false;
      await take.forget(take.segments.map(segment => segment.id).concat(take.leftInStore.splice(0)));
      take.storeIsOld = false;
      take.segments = [];
      return true;
    } finally { letGo(); }
  }
  /** The deck id a take is kept under: the `deck=` of the take tab's address (the deck it was opened from), else `own`. */
  function takeDeckOf(hash, own) {
    const match = /[?&]deck=([\w-]+)/.exec(String(hash || ''));
    return match ? match[1] : own;
  }

  /** The joined take from its segments ([{ id, ms, cut, cues: [[slide name, click, ms]] }]; cut: where the segment ends in the take, null for its whole length):
      the pieces to play ({ id, to, start }, each from its own start), the slide visits ({ name, segment, at (ms into its segment), start, length }) and the total in ms. */
  function takeJoinPlan(segments) {
    const pieces = [], slides = [];
    let total = 0;
    segments.forEach((segment, index) => {
      const ms = Math.max(0, Number(segment.ms) || 0), end = segment.cut == null ? ms : Math.max(0, Math.min(ms, segment.cut));
      if (!end) return;
      pieces.push({ id: segment.id, to: end, start: total });
      (segment.cues || []).forEach((cue, at) => {
        const time = at ? Math.max(0, Number(cue[2]) || 0) : 0, last = slides[slides.length - 1];   // (the first cue of a segment holds its start)
        if (time >= end || (at && last && last.segment === index && last.name === cue[0])) return;   // (cut off, or another click of the same slide)
        slides.push({ name: cue[0], segment: index, at: time, start: total + time, length: 0 });
      });
      total += end;
    });
    slides.forEach((slide, at) => { slide.length = (at + 1 < slides.length ? slides[at + 1].start : total) - slide.start; });
    return { pieces, slides, total };
  }
  /** Retake from a visit of takeJoinPlan: the segments kept (the one that holds the visit now ends where the visit began; it goes when that is its start)
      and the ids of the segments that go. */
  function takeRetakeCut(segments, visit) {
    const keep = segments.slice(0, visit.segment).concat(visit.at > 0 ? [Object.assign({}, segments[visit.segment], { cut: visit.at })] : []);
    return { keep, drop: segments.slice(keep.length).map(segment => segment.id) };
  }
  /** True when the take is one segment kept whole: its own file is the video (nothing to join). */
  function takeIsWhole(segments) { return segments.length === 1 && (segments[0].cut == null || segments[0].cut >= segments[0].ms); }
  /** The lock on the take of deck `owner`: a recording tab holds it (alone for a retake); a delete, or finishing a retake that was left, holds it alone. */
  function takeLockName(owner) { return 'deck-take-' + owner; }
  /** Takes the lock `name` now or not at all: the function that lets it go (a closed tab lets go by itself), or null while another tab holds it. Browsers without locks always get it. */
  function takeHold(name, mode = 'exclusive') {
    const locks = typeof navigator !== 'undefined' && navigator.locks, none = () => {};
    if (!locks) return Promise.resolve(none);
    return new Promise(resolve => { locks.request(name, { mode, ifAvailable: true }, lock => lock ? new Promise(release => resolve(release)) : resolve(null)).catch(() => resolve(none)); });
  }
  /** True, saying so, when another tab retook `take` (takeRecorder) meanwhile: a second retake from this list would mix the two. Nothing in the store is touched: that tab may still record. */
  async function takeRetakenElsewhere(take) {
    const got = take.segments.length && await take.ask('readonly', store => store.getAll());
    if (!take.segments.length || (!take.stores && !got)) return false;   // (nothing kept, or no storage at all)
    const known = new Set(take.segments.map(segment => segment.id).concat(take.leftInStore || []));
    const notes = got && Array.isArray(got.value) ? got.value : null;
    let changed = !notes || notes.some(note => take.segments.some(segment => segment.id === note?.id && note.ms > segment.ms));   // (a failed read blocks; so does a part that another tab saw shorter)
    for (const note of (notes || []).filter(note => note && note.ms > 0 && note.session === take.segments[0].session && !known.has(note.id))) {
      const pieces = note.retakes && await take.ask('readonly', store => store.count(IDBKeyRange.bound([note.id, 0], [note.id, Number.MAX_SAFE_INTEGER])), 'chunks');
      if (!pieces || pieces.value) changed = true;   // (a retake left with no video changed nothing; a failed read blocks)
    }
    if (!changed) return false;
    take.showList();
    showToast(ui('take.changedElsewhere'));
    return true;
  }

  /** Joining the parts of a take waits while its tab is hidden (a hidden tab draws nothing: the picture would stand still) and goes on when it shows again. `job.hold()`
      looks now; gives back the function that ends it. */
  function holdJoinWhileHidden(job, video, recorder) {
    job.hold = () => {
      if (document.hidden) { video.pause(); if (recorder.state === 'recording') recorder.pause(); }
      else if (job.playing) { if (recorder.state === 'paused') recorder.resume(); if (video.paused) video.play().catch(() => {}); }
    };
    document.addEventListener('visibilitychange', job.hold);
    return () => document.removeEventListener('visibilitychange', job.hold);
  }

  /** Tracks selfRunning, cinematicOpening and requestAnimationFrame during a take so a pause or count holds them and preserves remaining time. */
  const takeWatch = {
    watched: false,
    dueAt: 0,
    openingDueAt: 0,
    holds: 0,
    nextRaf: 1,
    currentOffset: 0,
    pendingRaf: new Map(),   // id -> { fn, offset, pausedAt, realId }
    rawRaf: null,
    rawCancel: null,
    watch() {
      if (this.watched) return;
      this.watched = true;
      if (typeof selfRunning !== 'undefined' && selfRunning.schedule) {
        const schedule = selfRunning.schedule.bind(selfRunning);
        selfRunning.schedule = () => {
          schedule();
          const scene = currentScene(), seconds = scene ? Number(scene.getAttribute('data-advance')) : 0;
          this.dueAt = selfRunning.timer && seconds > 0 ? performance.now() + clamp(seconds, 1, CONFIG.selfRunningMaxSeconds) * 1000 : 0;
        };
      }
      if (typeof cinematicOpening !== 'undefined' && cinematicOpening.start) {
        const openSlide = cinematicOpening.start.bind(cinematicOpening);
        cinematicOpening.start = scene => {
          openSlide(scene);
          this.openingDueAt = cinematicOpening.scene ? performance.now() + cinematicOpening.durationMs : 0;
        };
      }
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        this.rawRaf = window.requestAnimationFrame.bind(window);
        this.rawCancel = typeof window.cancelAnimationFrame === 'function' ? window.cancelAnimationFrame.bind(window) : () => {};
        window.requestAnimationFrame = fn => {
          const id = this.nextRaf++, entry = { fn, offset: this.currentOffset, pausedAt: 0, realId: 0 };
          this.pendingRaf.set(id, entry);
          if (this.holds > 0) entry.pausedAt = performance.now();
          else this.scheduleRaf(id, entry);
          return id;
        };
        window.cancelAnimationFrame = id => {
          const entry = this.pendingRaf.get(id);
          if (!entry) return;
          this.pendingRaf.delete(id);
          if (entry.realId) this.rawCancel(entry.realId);
        };
      }
    },
    scheduleRaf(id, entry) {
      entry.realId = this.rawRaf(now => {
        if (!this.pendingRaf.delete(id)) return;
        const before = this.currentOffset;
        this.currentOffset = entry.offset;
        try { entry.fn(now - entry.offset); } finally { this.currentOffset = before; }
      });
    },
    pauseRaf() {
      if (!this.rawRaf) return;
      const now = performance.now();
      this.pendingRaf.forEach(entry => {
        if (entry.realId) { this.rawCancel(entry.realId); entry.realId = 0; }
        if (!entry.pausedAt) entry.pausedAt = now;
      });
    },
    resumeRaf() {
      if (!this.rawRaf) return;
      const now = performance.now();
      this.pendingRaf.forEach((entry, id) => {
        if (entry.pausedAt) { entry.offset += Math.max(0, now - entry.pausedAt); entry.pausedAt = 0; }
        if (!entry.realId) this.scheduleRaf(id, entry);
      });
    },
  };

  /** The talk waits: its videos, sounds, animations, opening timer and automatic advance stop. `back()` restores the slide, click and media without replaying transition or entrance (true when the talk had moved);
      `free(cancel)` lets the talk go on, or resets waiting media without playing when `cancel` is true. */
  function takeHoldTalk() {
    const { currentIndex: index, step } = state, paused = selfRunning.paused, waiting = new Set(), origin = currentScene();
    const media = origin && typeof slideComponents !== 'undefined' ? slideComponents.mediaPlaces(origin) : null;
    const remaining = selfRunning.timer && takeWatch.dueAt > 0 ? Math.max(0, takeWatch.dueAt - performance.now()) : null;
    const openingLeft = typeof cinematicOpening !== 'undefined' && cinematicOpening.scene && cinematicOpening.scene === origin && takeWatch.openingDueAt > 0
      ? Math.max(0, takeWatch.openingDueAt - performance.now()) : null;
    if (openingLeft != null) { clearTimeout(cinematicOpening.timer); cinematicOpening.timer = 0; }
    const hold = item => { if (!item.srcObject) { waiting.add(item); item.pause(); } };   // (never the camera)
    const onPlay = event => hold(event.target);
    stage.querySelectorAll('video, audio').forEach(item => { if (!item.paused) hold(item); });
    stage.addEventListener('play', onPlay, true);   // (one that starts late)
    const pausedAnimations = [];
    try {
      stage.getAnimations({ subtree: true }).forEach(animation => {
        try { if (animation.playState === 'running') { animation.pause(); pausedAnimations.push(animation); } } catch (error) { /* it plays on */ }
      });
    } catch (error) { /* no getAnimations */ }
    if (++takeWatch.holds === 1) { deck.classList.add('is-take-held'); takeWatch.pauseRaf(); }
    selfRunning.paused = true;
    selfRunning.schedule();
    let freed = false;
    return {
      back() {
        if (state.currentIndex === index && state.step === step) return false;
        if (state.currentIndex !== index) {
          const leaving = currentScene();
          stage.classList?.add('is-take-instant');
          goToSlide(index, false, { step, media });
          state.pushBusyUntil = 0;
          if (stage.dataset) stage.dataset.transition = 'none';
          const shown = currentScene();
          if (typeof finishQuietly === 'function') {
            if (leaving && leaving !== shown) finishQuietly(leaving);
            if (shown) finishQuietly(shown);
          }
          if (typeof forceReflow === 'function') forceReflow(stage);
          stage.classList?.remove('is-take-instant');
          if (shown && shown.querySelectorAll) shown.querySelectorAll('video, audio').forEach(item => { if (!item.paused) hold(item); });
        } else {
          const shown = currentScene();
          stage.classList?.add('is-take-instant');
          goToStep(step);
          if (typeof finishQuietly === 'function' && shown) finishQuietly(shown);
          if (typeof forceReflow === 'function') forceReflow(stage);
          stage.classList?.remove('is-take-instant');
          if (media && shown && shown.querySelectorAll) shown.querySelectorAll(MEDIA_PLAYED).forEach((item, at) => { if (media[at]) item.currentTime = media[at].time; });
          if (shown && shown.querySelectorAll) shown.querySelectorAll('video, audio').forEach(item => { if (!item.paused) hold(item); });
        }
        return true;
      },
      free(cancel) {
        if (freed) return null;
        freed = true;
        stage.removeEventListener('play', onPlay, true);
        pausedAnimations.forEach(animation => { try { if (animation.playState === 'paused') animation.play(); } catch (error) { /* it is gone */ } });
        if (takeWatch.holds > 0 && --takeWatch.holds === 0) { deck.classList.remove('is-take-held'); takeWatch.resumeRaf(); }
        const scene = currentScene();
        if (openingLeft != null && typeof cinematicOpening !== 'undefined' && cinematicOpening.scene === origin && scene === origin) {
          if (cancel) cinematicOpening.finish();
          else { cinematicOpening.timer = setTimeout(() => cinematicOpening.finish(), openingLeft); takeWatch.openingDueAt = performance.now() + openingLeft; }
        }
        selfRunning.paused = paused;
        if (!cancel && remaining != null && !paused && scene && scene.getAttribute && Number(scene.getAttribute('data-advance')) > 0) {
          selfRunning.schedule();
          if (selfRunning.timer) {
            clearTimeout(selfRunning.timer);
            selfRunning.timer = setTimeout(() => selfRunning.fire(), remaining);
            takeWatch.dueAt = performance.now() + remaining;
          }
        } else selfRunning.schedule();
        waiting.forEach(item => {
          if (cancel) { if (typeof resetVideo === 'function') resetVideo(item); else { item.pause(); item.playRequested = false; } }
          else if (scene && scene.contains(item) && (typeof playStepOf !== 'function' || playStepOf(item) <= state.step)) item.play().catch(() => {});
        });
        return null;
      },
    };
  }

  /** The status bar of a recording tab (takeRecorder.showBar), not yet on the page. */
  function takeBarElement(take) {
    const bar = document.createElement('div');
    bar.className = 'take-bar' + (take.options?.shape === 'shorts' ? ' is-tucked' : '');
    markInterface(bar);
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', ui('take.recording'));
    bar.innerHTML = '<span class="take-count"></span><i class="take-dot" aria-hidden="true"></i><span class="take-label"></span><span class="take-time">' + escapeHtml(ui('take.starting')) + '</span>' +
      '<button type="button" class="take-camera-toggle"></button><button type="button" class="take-camera-move"></button><button type="button" class="take-pause" disabled></button><button type="button" class="take-stop"></button>';
    bar.querySelector('.take-label').textContent = ui('take.recording');
    bar.querySelector('.take-camera-move').textContent = ui('take.moveCamera');
    bar.querySelector('.take-stop').innerHTML = uiIcon('stop') + '<span>' + escapeHtml(ui('take.stop')) + '</span>';
    bar.querySelector('.take-camera-toggle').addEventListener('click', () => runSafely('take', () => take.toggleCamera()));
    bar.querySelector('.take-camera-move').addEventListener('click', () => take.moveCamera());
    bar.querySelector('.take-pause').addEventListener('click', () => { if (take.current?.pausedAt == null) take.pause(); else { bar.classList.add('is-away'); take.resume(); } });
    ['pointerenter', 'pointerleave'].forEach(type => bar.addEventListener(type, () => bar.classList.remove('is-away')));   // (a tucked bar goes at Resume, also with the pointer still on it)
    bar.querySelector('.take-stop').addEventListener('click', () => { if (take.phase === 'counting') take.cancelCount(); else take.stop(); });
    bar.addEventListener('click', event => { if (event.detail && event.target.closest('button')) event.target.closest('button').blur(); });   // (a key press after it goes to the talk)
    return bar;
  }

  /* ---- The editor's side: the Record a take window ---- */
  const takeExport = {
    choice: { height: 1080, format: 'auto', camera: 'bottom-right', shorts: false },   // what was chosen last, while the editor is open

    /** The window: size, file type, the camera bubble's corner, and Open the recording tab. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('take.title'), { icon: 'video' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p><div class="picture-options">' + outputScope.fieldHtml() + VIDEO_FORMAT_FIELDS +   // (round 304: with talk versions, which slides)
        '<label class="editor-field"><span class="take-camera-label"></span><select class="take-camera"></select></label>' +
        '<label class="editor-field take-shorts"><span class="take-chapter-label"></span><select class="take-chapter"></select></label>' +
        '<label class="editor-field take-shorts"><span class="take-from-label"></span><select class="take-from"></select></label>' +
        '<label class="editor-field take-shorts"><span class="take-to-label"></span><select class="take-to"></select></label></div>' +
        '<p class="editor-note take-shorts take-planned" role="status"></p>' +
        '<p class="editor-note vid-limits"></p><div class="editor-buttons"><button type="button" class="is-primary vid-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), size = box.querySelector('.vid-size'), format = box.querySelector('.vid-format'), camera = box.querySelector('.take-camera'), go = box.querySelector('.vid-go');
      box.querySelector('.editor-note').textContent = ui('take.intro');
      box.querySelector('.take-camera-label').textContent = ui('take.camera');
      box.querySelector('.vid-limits').textContent = ui('take.limits');
      const can = videoFormatFields(box, this.choice);
      size.appendChild(new Option(ui('take.sizeShorts'), 'shorts'));
      if (this.choice.shorts) size.value = 'shorts';
      camera.appendChild(new Option(ui('take.cameraNone'), ''));
      [['bottom-right', 'fx.set.lsBottomRight'], ['bottom-left', 'fx.set.lsBottomLeft'], ['top-right', 'fx.set.lsTopRight'], ['top-left', 'fx.set.lsTopLeft']].forEach(([corner, key]) => camera.appendChild(new Option(ui(key), corner)));
      camera.value = this.choice.camera;
      go.textContent = ui('video.record');
      const chapter = box.querySelector('.take-chapter'), from = box.querySelector('.take-from'), to = box.querySelector('.take-to');
      box.querySelector('.take-chapter-label').textContent = ui('take.chapter');
      box.querySelector('.take-from-label').textContent = ui('take.from');
      box.querySelector('.take-to-label').textContent = ui('take.to');
      let chapters = [], scenes = [];
      const planned = () => {
        const picked = outputScope.fieldPicked(box), chosen = shortsRange(scenes, Number(from.value), Number(to.value));
        const seconds = chosen.reduce((sum, scene) => sum + editorRoutes.secondsOf(scene, picked.route || undefined), 0);
        const line = box.querySelector('.take-planned');
        line.textContent = ui(seconds * 1000 > SHORTS.maxMs ? 'take.plannedLong' : 'take.planned', { time: formatMinutesSeconds(seconds) });
      };
      const fill = () => {   // (the slides of the chosen version, and their chapters)
        const picked = outputScope.fieldPicked(box);
        scenes = picked.scenes.filter(scene => !scene.hasAttribute('data-skip'));
        const names = scenes.map((scene, at) => '<option value="' + at + '">' + escapeHtml((at + 1) + '. ' + (scene.getAttribute('data-title') || scene.getAttribute('data-name'))) + '</option>').join('');
        from.innerHTML = to.innerHTML = names;
        chapters = shortsChapters(scenes, scene => scene.getAttribute('data-title') || scene.getAttribute('data-name'));
        chapter.innerHTML = '<option value="">' + escapeHtml(ui('take.chapterAll')) + '</option>' + chapters.map((item, at) => '<option value="' + at + '">' + escapeHtml(item.title) + '</option>').join('');
        from.value = '0';
        to.value = String(scenes.length - 1);
        planned();
      };
      const shorts = () => { box.querySelectorAll('.take-shorts').forEach(item => { item.hidden = size.value !== 'shorts'; }); box.querySelector('.vid-limits').textContent = ui(size.value === 'shorts' ? 'take.shortsNote' : 'take.limits'); };
      fill();
      shorts();
      chapter.addEventListener('change', () => {
        const item = chapters[chapter.value === '' ? -1 : Number(chapter.value)];
        from.value = String(item ? item.from : 0);
        to.value = String(item ? item.to : scenes.length - 1);
        planned();
      });
      [from, to].forEach(field => field.addEventListener('change', () => { chapter.value = ''; planned(); }));
      const version = box.querySelector('.output-version');
      if (version) version.addEventListener('change', fill);
      [size, format, camera].forEach(field => field.addEventListener('change', () => { const vertical = size.value === 'shorts'; this.choice = { height: vertical ? 1080 : Number(size.value), format: format.value, camera: camera.value, shorts: vertical }; shorts(); }));
      if (!videoCanRecord() || !videoMimeChoice(can, 'auto', true)) { go.disabled = true; box.querySelector('.vid-limits').textContent = ui('video.unsupported'); }
      go.addEventListener('click', () => {
        let picked = outputScope.fieldPicked(box);
        if (this.choice.shorts && scenes.length) {   // (the preview copy holds only the chosen slides)
          const chosen = shortsRange(scenes, Number(from.value), Number(to.value));
          picked = Object.assign({}, picked, { scenes: chosen, names: chosen.map(scene => scene.getAttribute('data-name')), whole: false });
        }
        this.start(picked);
      });
      size.focus();
    },
    /** Opens the work as it is now (the slides `picked`, outputScope) in a new tab that records you presenting it; its file is named after the version. */
    start(picked) {
      const chosen = picked || outputScope.current();
      // (vertical: where each slide's words are, measured here: the recording tab has no editor)
      const shorts = this.choice.shorts ? '&shape=shorts&crops=' + shortsEncode(chosen.scenes.map(scene => [scene.getAttribute('data-name'), slidePictures.contentBounds(scene, { route: chosen.route })])) : '';
      editor.closeDialog();
      const opened = editor.openPreviewTab('#?take=' + this.choice.height + '&format=' + encodeURIComponent(this.choice.format) + '&camera=' + this.choice.camera + '&deck=' + encodeURIComponent(editor.ownDeckId()) + shorts, outputScope.previewOptions(chosen));   // (the take is kept under this deck's id: the preview copy has an id of its own each time)
      showToast(ui(opened ? 'take.opened' : 'toast.popupBlockedTab'));
    },
  };

