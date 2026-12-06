//@ Section 7: break timer, video and sound (sync, narration mix, captions), agenda, morph between slides.
//@ uses: motion, wcagContrast, sync, sendToPeer, formatClockTime, formatDuration, slideTimeout, scenes, ui, presenter, peerWindow, showToast, stopWhenOffline, runSafely, currentScene, storage, CONFIG, assetUrl, logPresenterEvent, byId, cueAccess, goToSlide, talkPosition, nextSlideIndex, animateCountUps (from 05-sync, 03-helpers, 02-state, 04-texts, 10-timer, 03c-interface, 01-config, 10-presenter-bridges, 06-behaviours, 08-navigation, 10-talk-routes, 05c-count-ups)
//@ where: shared
  /* ---- Break timer: "Back at 14:30" and a countdown ----
     <div class="break-timer"> with <time class="break-time" data-minutes="10">; the minutes can be
     changed in the Texts drawer. The end time is set when the slide first comes on and kept while it
     lies ahead, so going back and forth does not restart the break; a break that is over stays over with Back
     (as the exercise timer), and starts again only when the slide comes on from its start. */
  function breakTimerParts(timer) {
    const time = timer.querySelector('.break-time');
    return { time, countdown: timer.querySelector('.break-countdown'), minutes: Math.max(0, parseFloat(time && time.getAttribute('data-minutes')) || 0) };
  }

  /** Starts (or goes on with) a break timer: keeps its end time (also one that is over, with `keepEnded`), tells the audience window, writes "Back at" and counts down each second.
      A show that plays by itself (playsByItself, section 16) shows it still: nobody is there to start the break. */
  function startBreakTimer(timer, scene, keepEnded) {
    const { time, countdown, minutes } = breakTimerParts(timer);
    if (!time || !countdown) return;
    clearTimeout(timer.breakTick);   // one countdown per timer, also when it is started again
    if (playsByItself()) { stillBreakTimer(timer); return; }
    if (!timer.breakEndsAt || (timer.breakEndsAt <= Date.now() && !keepEnded) || timer.breakMinutes !== minutes) {
      // whole seconds, so both windows (which start the slide together) count the same
      timer.breakEndsAt = Math.ceil((Date.now() + minutes * 60000) / 1000) * 1000;
      timer.breakMinutes = minutes;
    }
    // the window you present from decides: an audience window opened later gets the same end time
    if (!sync.isAudience) sendToPeer('break', { slideName: scene.dataset.name, endsAt: timer.breakEndsAt, minutes });
    // "Back at" rounds up to the next whole minute: never earlier than the end of the countdown
    time.textContent = formatClockTime(new Date(Math.ceil(timer.breakEndsAt / 60000) * 60000));
    const tick = () => {
      const leftMs = Math.max(0, timer.breakEndsAt - Date.now());
      countdown.textContent = formatDuration(Math.ceil(leftMs / 1000) * 1000);
      timer.classList.toggle('is-over', leftMs === 0);
      if (leftMs > 0 && scene.classList.contains('is-active')) timer.breakTick = slideTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
  }

  const breakTimers = {
    /** The end times of the break timers that still run, for a new audience window ({ slideName, endsAt }, in the snapshot). */
    endTimes() {
      const ends = [];
      scenes.forEach(scene => {
        const timer = Array.from(scene.querySelectorAll('.break-timer')).find(item => item.breakEndsAt > Date.now());
        if (timer) ends.push({ slideName: scene.dataset.name, endsAt: timer.breakEndsAt });
      });
      return ends;
    },
    /** The presenter window's end time for a break slide (message "break"). */
    apply(payload) {
      const scene = scenes.find(candidate => candidate.dataset.name === payload.slideName);
      if (!scene || !Number.isFinite(payload.endsAt)) return;
      scene.querySelectorAll('.break-timer').forEach(timer => {
        timer.breakEndsAt = payload.endsAt;
        timer.breakMinutes = breakTimerParts(timer).minutes;
        if (scene.classList.contains('is-active')) startBreakTimer(timer, scene, true);   // (the presenting window's end time, also one that is over)
      });
    },
    /** The presenter's live control (round 172): the break on `scene` ends `ms` later (negative: sooner; null: now), in every window. Not saved. */
    shift(scene, ms) {
      const now = Math.floor(Date.now() / 1000) * 1000;
      scene.querySelectorAll('.break-timer').forEach(timer => {
        if (!timer.breakEndsAt) return;
        timer.breakEndsAt = ms === null ? now : Math.max(now, Math.max(timer.breakEndsAt, now) + ms);
        startBreakTimer(timer, scene, true);   // (writes "Back at" again and tells the other windows)
      });
    },
  };

  /** In a still copy (preview, Slides drawer, print) the timer shows its full length. */
  function stillBreakTimer(timer) {
    const { time, countdown, minutes } = breakTimerParts(timer);
    if (time) time.textContent = ui('components.breakMinutes', { minutes });
    if (countdown) countdown.textContent = formatDuration(minutes * 60000);
  }

  /* ---- Video: plays when the slide comes on, or at its click (data-play-step="1") ----
     The presenter view plays it without sound: the sound comes from the audience window. */
  const MEDIA_PLAYED = 'video.slide-video, audio.slide-audio, video.slide-bg-video';   // (the last: a slide's background clip, backgroundVideo)
  function playStepOf(element) { return Math.max(0, parseInt(element.getAttribute('data-play-step'), 10) || 0); }

  /** Plays the videos and sounds of a slide whose click has come, stops the others, and follows the slide with the captions. */
  function updateVideos(scene, step) {
    scene.querySelectorAll(MEDIA_PLAYED).forEach(video => {   // (a sound the same way: the same calls)
      // the presenter view stays quiet while an audience window plays the sound
      video.muted = video.defaultMuted || !!(presenter.panel && peerWindow()) || sync.kind.follows;   // (an extra window is always quiet: the audience window plays the sound)
      const shouldPlay = scene.classList.contains('is-active') && step >= playStepOf(video) && (!video.classList.contains('slide-bg-video') || backgroundVideo.ready(video));   // (a background clip: not with less motion or a data saver)
      const resume = video.resumeAt;   // back to a cue left earlier (Q&A): where it was, playing or paused (slideComponents.resumeMedia)
      video.resumeAt = null;
      if (resume && shouldPlay) {
        try { video.currentTime = resume.time; } catch (e) { /* not loaded yet: from the start */ }
        video.playRequested = true;   // (started before: a pause made then stays, the next click does not start it again)
        if (!resume.playing) { video.pause(); return; }
        video.playRequested = false;
      }
      if (shouldPlay && video.paused && !video.ended && !video.playRequested) {
        video.playRequested = true;
        // a video plays also with "less motion": the presenter chose to show it, it is content, not decoration
        const playing = video.play();
        // a browser may refuse to play sound before anyone clicked in this window: play it without sound then
        if (playing && playing.catch) playing.catch(() => {
          if (video.muted) { video.playRequested = false; return; }
          // a sound without sound is nothing: say how to allow it (it tries again at the next click or on the slide again)
          if (video.tagName === 'AUDIO') { video.playRequested = false; showToast(ui('toast.soundBlocked')); return; }
          video.muted = true;
          video.play().catch(() => { video.playRequested = false; });
        });
      } else if (!shouldPlay && (!video.paused || video.playRequested)) {
        resetVideo(video);
      }
    });
    runSafely('captions', () => mediaCaptions.refresh(scene, step));   // (the CC button and the caption box follow the slide on screen, section 7)
  }

  /** Stops a video or sound and puts it back at its start. */
  function resetVideo(video) {
    video.pause();
    video.playRequested = false;
    try { video.currentTime = 0; } catch (e) { /* not loaded yet */ }
  }

  /* ---- Video and sound follow the presenter live ----
     A video or sound played, paused or moved in the presenter window (its own controls, a script) says so (message "media");
     the audience window then plays, pauses or moves its copy the same way. Only the presenter window speaks. */
  const mediaSync = {
    /** Listens for play, pause and seek of the slides' videos and sounds (media events do not bubble: listened for on the way down). */
    start() {
      ['play', 'pause', 'seeked'].forEach(type => stage.addEventListener(type, event => this.changed(event.target), true));
    },
    /** The presenter window: tells the audience where this video or sound is and whether it plays (one message after a quick series of events). */
    changed(video) {
      if (sync.isAudience || !(video instanceof HTMLMediaElement) || !video.matches(MEDIA_PLAYED)) return;
      const scene = video.closest('.scene');
      if (!scene || !scene.classList.contains('is-active') || scene.classList.contains('is-leaving')) return;   // (only the slide on screen)
      clearTimeout(video.mediaSyncTimer);
      video.mediaSyncTimer = setTimeout(() => {
        const index = Array.from(scene.querySelectorAll(MEDIA_PLAYED)).indexOf(video);
        if (index >= 0 && scene.classList.contains('is-active')) sendToPeer('media', { slideName: scene.dataset.name, index, playing: !video.paused && !video.ended, time: video.currentTime || 0 });
      }, 100);
    },
    /** The audience window: the same video or sound does what the presenter's did (a place off by under a second while it plays is left alone). */
    apply(payload) {
      const scene = currentScene();
      if (!scene || scene.dataset.name !== payload.slideName || !Number.isFinite(payload.time)) return;
      const video = scene.querySelectorAll(MEDIA_PLAYED)[payload.index];
      if (!video || (video.classList.contains('slide-bg-video') && !backgroundVideo.ready(video))) return;   // (this window shows the poster of a background clip: less motion, a data saver)
      const off = Math.abs((video.currentTime || 0) - payload.time);
      if (off > (payload.playing ? 0.75 : 0.1)) { try { video.currentTime = Math.max(0, payload.time); } catch (e) { /* not loaded yet */ } }
      video.playRequested = true;   // (a pause made in the presenter window stays: the next click does not start it again, updateVideos)
      if (payload.playing && video.paused) {
        const playing = video.play();
        if (playing && playing.catch) playing.catch(() => { video.playRequested = false; });
      } else if (!payload.playing && !video.paused) video.pause();
    },
  };

  /* ---- K: pauses or plays the video of the slide on screen (either window; the presenter's copy tells the audience's, mediaSync) ---- */
  const mediaKey = {
    videos() { const scene = currentScene(); return scene ? Array.from(scene.querySelectorAll('video.slide-video')) : []; },
    available() { return this.videos().some(video => video.currentSrc || video.getAttribute('src') || video.querySelector('source[src]')); },   // (an empty placeholder video does not count)
    /** One playing video pauses; else the first one plays (from its start when it has ended). */
    toggle() {
      const videos = this.videos(), playing = videos.filter(video => !video.paused);
      videos.forEach(video => { video.playRequested = true; });   // (a pause made here stays: the next click does not start it again, updateVideos)
      if (playing.length) { playing.forEach(video => video.pause()); return; }
      const video = videos[0], started = video.play();
      if (started && started.catch) started.catch(() => { video.playRequested = false; });
    },
  };

  /* ---- Background video loop (round 163): data-background-video="img/name.mp4" on a slide (the file in the ASSETS block) ----
     A muted clip loops behind the text. The slide's background picture (data-asset-background: the clip's first frame, made by the
     editor, or a picture of your own) is its poster: still copies, print, PDF, the picture export, less motion and a data saver show
     only that. The clip is a run-time layer (data-fx-runtime, never saved) under a veil of the theme's own background colour: --video-dim
     on the slide (Slide tab), never under --video-floor, the least veil that keeps the slide's text at 4.5:1 on any frame (worked out
     here from the theme's text colours; the style sheet's own floor, .65, holds for the built-in themes). It plays only on the live
     slide (updateVideos: it is one of MEDIA_PLAYED), in both windows (mediaSync); K leaves it alone (it is no slide-video). */
  const backgroundVideo = {
    /** Whether background clips may play in this window: not with less motion, not with a data saver. */
    allowed() { return !motion.reduced && !(navigator.connection && navigator.connection.saveData); },
    /** The clip layer of every slide in `container` that names a clip (built again: an old layer goes). Its file is put in at the first play. */
    build(container) {
      container.querySelectorAll('.scene[data-background-video]').forEach(scene => {
        scene.querySelectorAll(':scope > .scene-bg-video').forEach(old => old.remove());
        const name = scene.getAttribute('data-background-video');
        if (!name) return;
        const layer = document.createElement('div');
        layer.className = 'scene-bg-video';
        layer.setAttribute('data-fx-runtime', '');
        layer.setAttribute('aria-hidden', 'true');
        const video = document.createElement('video');
        video.className = 'slide-bg-video';
        video.defaultMuted = true;
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'none';
        video.tabIndex = -1;
        video.disablePictureInPicture = true;
        video.dataset.clip = name;
        video.addEventListener('playing', () => layer.classList.add('is-playing'));
        video.addEventListener('pause', () => layer.classList.remove('is-playing'));
        layer.appendChild(video);
        scene.prepend(layer);
      });
    },
    /** True when the clip may play now: its file is put in (once) and the veil's floor follows the theme of now. */
    ready(video) {
      if (!this.allowed()) return false;
      if (!video.getAttribute('src')) { video.preload = 'auto'; video.src = assetUrl(video.dataset.clip || ''); }
      const scene = video.closest('.scene');
      if (scene) runSafely('background video veil', () => this.setFloor(scene));
      return true;
    },
    /** The least veil (.5 to .9) of the background colour over which the slide's text keeps 4.5:1 on a black or a white frame (muted text takes the text colour on such a slide: css/05). */
    floorOf(background, texts) {
      for (let veil = 0.5; veil < 0.9; veil += 0.01) {
        const fine = texts.every(text => [0, 255].every(frame => wcagContrast(text, background.map(part => part * veil + frame * (1 - veil))) >= 4.5));
        if (fine) return Math.round(veil * 100) / 100;
      }
      return 0.9;
    },
    /** Writes --video-floor on the live slide from the colours it shows now (a theme changed meanwhile: the new one). */
    setFloor(scene) {
      const layer = scene.querySelector(':scope > .scene-bg-video'), rgb = value => { const parts = String(value).match(/[\d.]+/g); return parts && parts.length >= 3 ? parts.slice(0, 3).map(Number) : null; };
      if (!layer) return;
      const background = rgb(getComputedStyle(layer).color), text = rgb(getComputedStyle(scene).color);   // (the layer's colour is the theme's background: css/05)
      if (!background || !text) return;
      scene.style.setProperty('--video-floor', String(this.floorOf(background, [text])));
    },
  };

  /* ---- The voice of Play narrated and the clips of the audience window (round 31B) ----
     The presenter window plays the voice, the audience window (when open) plays the sound of the slide's own videos and sounds. So the
     "goes quiet while the voice speaks" policy is applied there too: the presenter says "narrationmix" with a volume (or none: back to normal). */
  const DUCK_HOLD_MS = 3000;   // a quieter clip goes back to its own volume when no new narration level came for this long
  const narrationMix = {
    ducked: new Map(),   // clip -> its volume before
    timer: 0,            // lets go by itself when the presenter stops saying it (its window closed, a stop that was lost)
    apply(payload) {
      if (!sync.isAudience || sync.kind.follows) return;   // (only the audience window plays clip sound; an extra window is always quiet)
      clearTimeout(this.timer);
      const scene = currentScene();
      if (Number.isFinite(payload.level) && scene && scene.dataset.name === payload.slideName) {
        scene.querySelectorAll(MEDIA_PLAYED).forEach(media => {
          if (!this.ducked.has(media)) this.ducked.set(media, media.volume);
          media.volume = Math.min(this.ducked.get(media), Math.max(0, Math.min(1, payload.level)));
        });
        this.timer = setTimeout(() => this.release(), DUCK_HOLD_MS);
      } else this.release();
    },
    /** The clips get their own volume back. */
    release() {
      clearTimeout(this.timer);
      this.ducked.forEach((volume, media) => { media.volume = volume; });
      this.ducked.clear();
    },
  };

  /* ---- Captions of a video or sound (round 19A) ----
     A video or sound can hold one <track kind="captions" data-asset="img/name.vtt"> (editor: Element tab › Captions…). The
     WebVTT file is kept in the ASSETS block like a picture, so it is saved, copied and exported with the slide and needs
     no network. The script reads the cues itself (parse) and shows them as plain text in a box of the stage, never the
     browser's own caption display, so a sound has them too. Both windows show them, each following its own copy of the
     video (the presenter's keeps the audience's in step, mediaSync). C, or the CC button of the controls bar, shows and
     hides them on a slide that has captions; the choice is kept in this browser (and follows the other window). */
  const CAPTION_TICK_MS = 120;   // how often the caption box looks at the time of the playing clips
  const mediaCaptions = {
    MAX_CUES: 20000,          // more cues than this in one file are left out
    MAX_CHARS: 600,           // the longest text of one cue
    MAX_BYTES: 2097152,       // the biggest caption file the editor takes (2 MB)
    on: false,                // shown on the slides that have captions
    scene: null,              // the slide on screen
    step: 0,                  // the click the slide on screen is at (updateVideos)
    timer: 0,                 // the interval that follows the video while the captions are shown
    shown: '',                // the words in the box now
    placedKey: '',            // what the box was last placed for (its place, words and the media's box)
    cache: new Map(),         // data: URL -> its cues (a file is read once)
    extra: '',                // the words of the narration (Play narrated): they share this one box with the words of the clips
    clipWords: '',            // the words of the clips in the box now

    /** At start-up: the choice of this browser. */
    start() { this.load(); },
    /** Reads the saved choice (also when the other window changed it). */
    load() {
      this.on = storage.read(CONFIG.storageKeys.mediaCaptions) === true;
      this.update();
    },

    /** "01:02:03.500", "02:03.5" or "00:00:02,500" in seconds; NaN for anything else. */
    seconds(text) {
      const found = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/.exec(String(text).trim());
      return found ? Number(found[1] || 0) * 3600 + Number(found[2]) * 60 + Number(found[3]) + Number(found[4].padEnd(3, '0')) / 1000 : NaN;
    },
    /** The words of a cue as plain text: tags (<b>, <v Name>, <00:01.000>, {\an8}) removed, the few entities read, lines kept. Never HTML. */
    plain(raw) {
      const entities = { amp: '&', lt: '<', gt: '>', nbsp: ' ', lrm: '', rlm: '', quot: '"', apos: "'" };
      return String(raw).replace(/\{\\[^}]*\}/g, '').replace(/<\/?[a-z0-9][^<>]*>/gi, '')
        .replace(/&(amp|lt|gt|nbsp|lrm|rlm|quot|apos);/g, (all, name) => entities[name])
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
        .split('\n').map(line => line.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, this.MAX_CHARS);
    },
    /** The text of a WebVTT or SubRip (.srt) file as [{ start, end, text }] in seconds, by start time. A block with no
        usable times, an end that is not after the start, or no words is left out; headers, NOTE, STYLE and REGION blocks too. */
    parse(source) {
      const time = '((?:\\d+:)?\\d{1,2}:\\d{2}[.,]\\d{1,3})';
      const arrow = new RegExp('^\\s*' + time + '\\s+-->\\s+' + time + '(?:\\s.*)?$');
      const cues = [];
      let block = [];
      const finish = cue => {
        if (!cue || cues.length >= this.MAX_CUES) return;
        const start = this.seconds(cue.start), end = this.seconds(cue.end), text = this.plain(cue.lines.join('\n'));
        if (Number.isFinite(start) && Number.isFinite(end) && end > start && text) cues.push({ start, end, text });
      };
      const flush = () => {
        if (block.length && !/^(NOTE|STYLE|REGION)(\s|$)/.test(block[0])) {
          let cue = null;
          block.forEach(line => {
            const found = arrow.exec(line);
            if (found) {
              if (cue && /^\d+$/.test((cue.lines[cue.lines.length - 1] || '').trim())) cue.lines.pop();   // (the number of the next SRT cue)
              finish(cue);
              cue = { start: found[1], end: found[2], lines: [] };
            } else if (cue) cue.lines.push(line);
          });
          finish(cue);
        }
        block = [];
      };
      String(source).replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n').forEach(line => { if (line.trim() === '') flush(); else block.push(line); });
      flush();
      return cues.sort((a, b) => a.start - b.start);
    },
    /** "00:01:02.500" for a time in seconds. */
    stamp(time) {
      const total = Math.round(time * 1000), two = number => String(number).padStart(2, '0');
      return two(Math.floor(total / 3600000)) + ':' + two(Math.floor(total / 60000) % 60) + ':' + two(Math.floor(total / 1000) % 60) + '.' + String(total % 1000).padStart(3, '0');
    },
    /** The cues as the text of a clean WebVTT file (plain words only: what is kept in the presentation). */
    toVtt(cues) {
      const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return 'WEBVTT\n\n' + cues.map(cue => this.stamp(cue.start) + ' --> ' + this.stamp(cue.end) + '\n' + escape(cue.text)).join('\n\n') + '\n';
    },
    /** A data: URL holding the text (UTF-8). */
    dataUrlOf(text) {
      const bytes = new TextEncoder().encode(text);
      let binary = '';
      for (let at = 0; at < bytes.length; at += 8192) binary += String.fromCharCode.apply(null, bytes.subarray(at, at + 8192));
      return 'data:text/vtt;charset=utf-8;base64,' + btoa(binary);
    },
    /** The text inside a data: URL ('' when it is none). */
    textOfUrl(url) {
      const text = String(url || '');
      const comma = text.indexOf(',');
      if (!/^data:/i.test(text) || comma < 0) return '';
      try {
        if (/;base64$/i.test(text.slice(0, comma))) return new TextDecoder('utf-8').decode(Uint8Array.from(atob(text.slice(comma + 1)), char => char.charCodeAt(0)));
        return decodeURIComponent(text.slice(comma + 1));
      } catch (error) { return ''; }
    },

    /** The cues of a <track data-asset="…"> (its file is in `assets`, or already its src). */
    cuesOfTrack(track, assets) {
      const own = track.getAttribute('src') || '';
      const url = /^data:/i.test(own) ? own : String(assetUrl(track.getAttribute('data-asset') || '', assets));
      if (!/^data:/i.test(url)) return [];
      if (!this.cache.has(url)) { if (this.cache.size > 40) this.cache.clear(); this.cache.set(url, this.parse(this.textOfUrl(url))); }
      return this.cache.get(url);
    },
    /** The cues of a video or sound element (none without a track). */
    cuesOf(media) {
      const track = media.querySelector(':scope > track[data-asset]');
      if (!track) return [];
      if (media.captionTrack !== track) { media.captionTrack = track; media.captionCues = this.cuesOfTrack(track); }   // (read once per element)
      return media.captionCues;
    },
    /** The videos and sounds of a slide that have captions. */
    captioned(scene) { return scene ? Array.from(scene.querySelectorAll(MEDIA_PLAYED)).filter(media => this.cuesOf(media).length) : []; },
    /** The captioned videos and sounds that are on screen now: not the ones that wait for a later click. Words and place both come from these. */
    eligible(scene) { return this.captioned(scene).filter(media => this.step >= playStepOf(media)); },
    /** True on a slide that has captions to show or hide. */
    available() { return !!this.scene && this.captioned(this.scene).length > 0; },

    toggle() { this.setOn(!this.on); },
    /** Shows or hides the captions and remembers it (fromPeer: the other window said so). */
    setOn(on, fromPeer) {
      if (this.on !== !!on) logPresenterEvent('captions', !!on);   // (the presenter view's log, round 23A)
      this.on = !!on;
      storage.write(CONFIG.storageKeys.mediaCaptions, this.on);
      if (!fromPeer) sendToPeer('mediacaptions', { on: this.on });
      this.update();
    },
    /** A slide came on or took a click: this is the slide the captions follow now. */
    refresh(scene, step) {
      if (Number.isFinite(step)) this.step = step;   // (the click the slide is at: a clip waiting for a later click shows no words yet)
      if (scene && scene.classList.contains('is-active') && !scene.classList.contains('is-leaving')) this.scene = scene;
      else if (scene === this.scene) this.scene = null;
      this.update();
    },
    /** The CC button, the box and the timer follow what the slide on screen has. */
    update() {
      const available = this.available(), button = byId('btnCaptions');
      if (button) { button.hidden = !available; button.setAttribute('aria-pressed', String(this.on)); }
      const run = this.on && available;
      if (run && !this.timer) this.timer = setInterval(() => this.tick(), CAPTION_TICK_MS);
      if (!run && this.timer) { clearInterval(this.timer); this.timer = 0; }
      if (run) this.tick(); else this.display('');
    },
    /** The words to show at the place the videos and sounds of the slide are now. */
    tick() {
      if (!this.scene || !this.scene.isConnected) { this.update(); return; }
      const words = [];
      this.eligible(this.scene).forEach(media => {   // (a clip that waits for a later click shows no words, as its picture does; a started clip that is paused keeps its words)
        const now = media.currentTime || 0;
        this.cuesOf(media).forEach(cue => { if (now >= cue.start && now < cue.end && !words.includes(cue.text)) words.push(cue.text); });
      });
      this.display(words.join('\n'));
    },
    /** Where the caption box goes, in the stage's own pixels (round 22B). `place` is the media's data-caption-place: "top" or "bottom"
        of the slide, or "below" the media; none: below the media when it fits there, else the top, else the bottom of the slide, so
        the words never cover the picture while there is room. `media` is the media's box { left, top, width, height } (null: no
        picture to keep clear), `area` the slide's { width, height }, `measure(width)` the box { width, height } when it may be that wide.
        Returns { mode, left (the middle), top, width (the widest it may be) }. */
    spot(place, media, area, measure) {
      const gap = 18, edge = 24, wide = Math.min(1400, area.width * .9), middle = area.width / 2;
      const atTop = () => ({ mode: 'top', left: middle, top: 48, width: wide });
      const atBottom = () => ({ mode: 'bottom', left: middle, top: Math.max(edge, area.height - 96 - measure(wide).height), width: wide });
      if (place === 'top') return atTop();
      if (place === 'bottom') return atBottom();
      if (media && media.width > 0 && media.height > 0) {
        const width = Math.min(wide, Math.max(media.width, 760)), size = measure(width), top = media.top + media.height + gap;
        if (top + size.height <= area.height - edge) {
          const half = Math.min(size.width, width) / 2;
          return { mode: 'below', left: Math.min(Math.max(media.left + media.width / 2, edge + half), area.width - edge - half), top, width };
        }
        if (48 + measure(wide).height + gap <= media.top) return atTop();   // (no room below: above the picture, when it starts low enough)
      }
      return atBottom();
    },
    /** Gives a caption box the place `spot` says (the CSS reads --cap-left, --cap-top and --cap-w). */
    setSpot(box, spot) {
      box.setAttribute('data-spot', spot.mode);
      box.style.setProperty('--cap-left', Math.round(spot.left) + 'px');
      box.style.setProperty('--cap-top', Math.round(spot.top) + 'px');
      box.style.setProperty('--cap-w', Math.round(spot.width) + 'px');
    },
    /** The video or sound whose words are in the box: the first one with a cue now (else the first one with captions). */
    anchor() {
      const list = this.eligible(this.scene);
      return list.find(media => { const now = media.currentTime || 0; return this.cuesOf(media).some(cue => now >= cue.start && now < cue.end); }) || list[0] || null;
    },
    /** Puts the box where its media's caption place says (below the media, or the top or bottom of the slide). */
    place() {
      const box = this.box;
      if (!box || !this.scene || !stage.offsetWidth) return;
      const media = this.clipWords ? this.anchor() : null, frame = media && (media.closest('.video-frame, .sound-badge') || media);   // (only the narration's words: no clip to keep clear)
      const outer = stage.getBoundingClientRect(), scale = outer.width / stage.offsetWidth || 1;
      let picture = null;
      if (frame && frame.getClientRects().length) {
        const rect = frame.getBoundingClientRect();
        picture = { left: (rect.left - outer.left) / scale, top: (rect.top - outer.top) / scale, width: rect.width / scale, height: rect.height / scale };
      }
      const place = media ? media.getAttribute('data-caption-place') || '' : '';
      const key = [place, box.getAttribute('data-long') || '', this.shown, picture ? [picture.left, picture.top, picture.width, picture.height].map(Math.round).join() : ''].join('|');
      if (key === this.placedKey) return;   // (nothing moved since the last look)
      this.placedKey = key;
      const measure = width => { box.style.setProperty('--cap-w', Math.round(width) + 'px'); return { width: box.offsetWidth, height: box.offsetHeight }; };
      this.setSpot(box, this.spot(place, picture, { width: stage.offsetWidth, height: stage.offsetHeight }, measure));
    },
    /** The narration's words for the shared box ('' none). */
    setExtra(text) {
      if (text === this.extra) return;
      this.extra = text;
      this.display(this.clipWords);
    },
    /** Puts the words of the clips (plain text, lines apart), with the narration's, in the one box of the stage. */
    display(clipText) {
      this.clipWords = clipText;
      const text = [this.extra, clipText].filter(Boolean).join('\n');
      if (!this.box && !text) return;
      if (!this.box) {
        this.box = document.createElement('div');
        this.box.className = 'media-captions';
        stage.appendChild(this.box);
      }
      if (text !== this.shown) {
        this.shown = text;
        this.box.replaceChildren(...text.split('\n').filter(Boolean).map(line => { const part = document.createElement('span'); part.textContent = line; return part; }));
        this.box.toggleAttribute('data-long', text.length > 180);   // (a long cue is set smaller)
        this.box.classList.toggle('is-shown', !!text);
      }
      if (text) runSafely('caption place', () => this.place());
    },
  };

  /* ---- Agenda: buttons that jump to a chapter; Next at its end comes back to the agenda ----
     <button class="agenda-item" data-goto="slide name" data-until="last slide of the chapter">.
     data-until is optional (default: the chapter is one slide). A visited chapter is marked.
     Any element with data-href="https://…" (or mailto:) opens that address in a new tab on a click.
     Any other element with data-goto="slide name" goes there on a click too (a link); with data-goto-back, Next on that
     slide comes back (like a chapter of the agenda). */
  const agenda = {
    returnTo: null,   // { agendaIndex, firstIndex, untilIndex } while a chapter opened from the agenda is shown

    setUp() {
      stage.addEventListener('click', event => {
        const link = event.target.closest('a[href]');
        if (link) { if (/^https?:/i.test(link.getAttribute('href')) && stopWhenOffline()) event.preventDefault(); return; }   // (a text link goes where it says; offline, a web link says why it cannot open)
        const item = event.target.closest('.agenda-item, [data-goto], [data-href]');
        if (!item || !stage.contains(item)) return;
        if (cueAccess.hidden(item)) return;   // (not while it waits for its click, nor once a click took it away: it is invisible there)
        event.stopPropagation();
        item.blur();
        if (!item.hasAttribute('data-goto') && !item.matches('.agenda-item')) {   // a web address: in a new tab (only web and mail)
          const href = (item.getAttribute('data-href') || '').trim();
          if (/^https?:/i.test(href) && stopWhenOffline()) return;   // (offline: a toast says why, no dead tab)
          if (/^(https?:|mailto:)/i.test(href)) window.open(href, '_blank', 'noopener');
          return;
        }
        if (item.matches('.agenda-item') || item.hasAttribute('data-goto-back')) { this.open(item); return; }
        const target = scenes.findIndex(scene => scene.dataset.name === item.getAttribute('data-goto'));
        if (target < 0) showToast(ui('components.agendaMissing', { name: item.getAttribute('data-goto') }));
        else if (target !== state.currentIndex) goToSlide(target);
      });
    },
    open(item) {
      const target = scenes.findIndex(scene => scene.dataset.name === item.getAttribute('data-goto'));
      if (target < 0) { showToast(ui('components.agendaMissing', { name: item.getAttribute('data-goto') })); return; }
      if (target === state.currentIndex) return;   // (already there: no way back to keep)
      const until = scenes.findIndex(scene => scene.dataset.name === item.getAttribute('data-until'));
      // the chapter runs from its first slide to its last in the talk being presented (a version's own order: talkPosition); an end before the start is a chapter of one slide
      // a way back inside another one (a link in a chapter): the outer one is kept, for after this one
      this.returnTo = { agendaIndex: state.currentIndex, firstIndex: target, untilIndex: until >= 0 && talkPosition(until) >= talkPosition(target) ? until : target, outer: this.returnTo };
      goToSlide(target);
    },
    /** A slide outside the chapter (Back, Home, the chapter list ...) forgets the way back. */
    followSlide(index) {
      if (this.returnTo && !this.inChapter(index)) this.returnTo = null;
    },
    /** Next on the last slide of a chapter opened from the agenda: back to the agenda (true when it did). */
    takeNext() {
      if (!this.atChapterEnd()) return false;
      const agendaIndex = this.returnTo.agendaIndex, outer = this.returnTo.outer || null;
      this.returnTo = null;
      goToSlide(agendaIndex, true);
      this.returnTo = outer;   // (after goToSlide: it would forget a way back that does not hold this slide)
      return true;
    },
    /** Back on the first slide of such a chapter: back to the agenda (true when it did). */
    takeBack() {
      if (!this.returnTo || state.currentIndex !== this.returnTo.firstIndex || state.step > 0) return false;
      const agendaIndex = this.returnTo.agendaIndex, outer = this.returnTo.outer || null;
      this.returnTo = null;
      goToSlide(agendaIndex, true);
      this.returnTo = outer;
      return true;
    },
    /** Where Next goes from the end of such a chapter (for the presenter view's preview), or -1. */
    nextIndex() {
      return this.atChapterEnd() ? this.returnTo.agendaIndex : -1;
    },
    /** Whether slide `index` lies in the chapter, from its first slide to its last in the order of the talk being presented (the chosen version's, else the file's). */
    inChapter(index) {
      const { firstIndex, untilIndex } = this.returnTo;
      return index === firstIndex || index === untilIndex || (talkPosition(index) >= talkPosition(firstIndex) && talkPosition(index) <= talkPosition(untilIndex));
    },
    /** On the last slide of such a chapter, or on the last one Next reaches in it (its later slides skipped). */
    atChapterEnd() {
      if (!this.returnTo) return false;
      const index = state.currentIndex, { untilIndex } = this.returnTo;
      if (index === untilIndex) return true;
      if (!this.inChapter(index)) return false;
      const next = nextSlideIndex(index);
      return next < 0 || !this.inChapter(next);
    },
    /** The presenter view's cue on the last slide of such a chapter. */
    cue() {
      return this.atChapterEnd() ? ui('cue.backToAgenda') : null;
    },
    /** Marks the agenda items whose chapter is on screen now (both windows do this themselves). */
    markVisited(scene) {
      stage.querySelectorAll('.agenda-item[data-goto="' + CSS.escape(scene.dataset.name) + '"]').forEach(item => item.classList.add('is-visited'));
    },
  };

  /* ---- Morph: parts of the old and the new slide that belong together glide from their old place to their new one ----
     Pairs (pairMorphItems, section 8): the same data-morph name always; with the Morph transition (data-transition="morph", or picked
     by the deck) also the same picture, the same text, the same heading level or role. The pairs are found from the markup, the old
     places measured once (offsetLeft/offsetTop: the layout without the slide's own animations, the same in every window and size);
     each pair glides (transform only, FLIP) while the two slides cross-fade, and the old part glides along as it fades. */
  const slideMorph = {
    durationMs: 700,
    /** What an automatic morph may pair: named parts, pictures, headings and lines of text. */
    PARTS: '[data-morph], img[data-asset], h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption, .eyebrow',
    /** The parts of a slide that may glide, and what pairMorphItems compares for each (auto: also pictures, texts and roles). */
    itemsOf(scene, auto, live) {
      const elements = [], items = [];
      for (const element of scene.querySelectorAll(auto ? this.PARTS : '[data-morph]')) {
        if (elements.length >= 80) break;
        if (element.closest('.speaker-notes, [data-fx-runtime], [hidden], svg, .scene-opening') || (auto && !element.hasAttribute('data-morph') && element.closest('[class*="fx-"]'))) continue;   // (an effect moves its own parts)
        if (live && element.closest('[data-reveal-step]:not(.is-revealed)')) continue;   // (the old slide: only what is on show)
        const text = auto && element.tagName !== 'IMG' ? element.textContent.replace(/\s+/g, ' ').trim() : '';
        const tag = element.tagName.toLowerCase();
        items.push({
          name: element.getAttribute('data-morph') || '',
          asset: auto ? element.getAttribute('data-asset') || '' : '',
          text: text.length > 1 && text.length <= 200 ? text : '',
          role: !auto ? '' : /^h[1-6]$/.test(tag) ? tag : element.classList.contains('eyebrow') ? 'eyebrow' : '',
          within: elements.reduce((list, other, index) => (other.contains(element) ? list.concat(index) : list), []),
        });
        elements.push(element);
      }
      return { elements, items };
    },
    /** The pairs of the slide we leave and the one that comes (no layout read). auto: pictures, texts and roles too. */
    plan(fromScene, toScene, auto) {
      if (!fromScene || !toScene || fromScene === toScene || motion.reduced) return null;
      const from = this.itemsOf(fromScene, auto, true), to = this.itemsOf(toScene, auto, false);
      return { from: from.elements, to: to.elements, pairs: pairMorphItems(from.items, to.items) };
    },
    /** Where the old part of every pair that will glide is, in stage pixels (named pairs always, the others only with the Morph transition). */
    capture(plan, morphing) {
      if (!plan) return [];
      return plan.pairs.filter(([, , rule]) => rule === 'name' || morphing)
        .map(([i, j]) => ({ source: plan.from[i], target: plan.to[j], box: stageBoxOf(plan.from[i]) }))
        .filter(pair => pair.box.width && pair.box.height);
    },
    /** After the new slide came on: its paired parts start at the old place and glide to their own; the old ones glide along.
        `on`: the stage that holds both slides (the editor's transition preview has its own). */
    play(scene, places, on = stage) {
      scene.querySelectorAll('.is-morphed').forEach(element => element.classList.remove('is-morphed'));   // from an earlier visit
      if (!places || !places.length) return;
      // (a target inside a part still waiting for its entrance, or a click item not shown yet: no glide into nothing)
      const pairs = places.filter(({ target }) => target.isConnected && !target.parentElement.closest('.reveal:not(.is-morphed)') && !target.closest('[data-reveal-step]:not(.is-revealed)'));
      if (!pairs.length) return;
      const boxes = pairs.map(({ target }) => stageBoxOf(target));   // (all reads first, then the writes)
      on.classList.add('is-morphing');
      const easing = 'cubic-bezier(.45,0,.2,1)';
      pairs.forEach(({ source, target, box: from }, index) => {
        const to = boxes[index];
        if (!to.width || !to.height) return;
        source.classList.add('is-morph-source');
        target.classList.add('is-morph-target');
        let scaleX = from.width / to.width, scaleY = from.height / to.height;
        // a box keeps its own shape change; text of another length scales evenly (by its height) so it is not squeezed
        if (Math.abs(scaleX - scaleY) > .25) scaleX = scaleY;
        const dx = from.left - to.left, dy = from.top - to.top;
        const animation = target.animate([
          { transformOrigin: '0 0', transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + scaleX + ',' + scaleY + ')' },
          { transformOrigin: '0 0', transform: 'none' },
        ], { duration: this.durationMs, easing });
        source.animate([   // the old part goes the same way while its slide fades: one part seems to move
          { transformOrigin: '0 0', transform: 'none' },
          { transformOrigin: '0 0', transform: 'translate(' + (-dx) + 'px,' + (-dy) + 'px) scale(' + (1 / scaleX) + ',' + (1 / scaleY) + ')' },
        ], { duration: this.durationMs, easing, fill: 'forwards' }).finished.then(animationDone => animationDone.cancel(), () => {});
        target.classList.add('is-morphed');   // stays until the next visit: its own entrance animation never plays afterwards
        runSafely('count-up', () => animateCountUps(target, true));   // its numbers glide as they were: their end, not counted again
        const done = () => {
          target.classList.remove('is-morph-target');
          source.classList.remove('is-morph-source');
          if (!on.querySelector('.is-morph-target')) on.classList.remove('is-morphing');
        };
        animation.onfinish = done;
        animation.oncancel = done;
      });
    },
  };

  /** The box of an element in stage pixels, from the layout (not the animations). */
  function stageBoxOf(element) {
    let left = 0, top = 0, current = element;
    while (current && current !== stage) {
      left += current.offsetLeft;
      top += current.offsetTop;
      current = current.offsetParent;
    }
    return { left, top, width: element.offsetWidth, height: element.offsetHeight };
  }

