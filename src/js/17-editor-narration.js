//@ Section 17: editorNarration, editorLesson (narration and branching lessons).
//@ uses: editor, showToast, lessonPaths, state, escapeHtml, editorCanvas, mediaCaptions, microphone, listenToLevel, soundPeaks, uiIcon, titleOf, releaseMicrophone, speech, speechScript, narrationFromNotes, narratedPlay, deckLanguages, editorLanguages, onDeviceAI, aiFailedText, setInternetBadge (from 17-editor-core, 03c-interface, 16-lesson-paths, 02-state, 03-helpers, 18-editor-canvas, 07-components-media, 03b-icons, 16-microphone, 16-booth-captions, 04b-languages, 17-editor-languages, 17-editor-ai, 17-editor-ai-writing)
//@ where: editor-only
  /* ---- Narration (round 24B; the player is narratedPlay, section 16) ----
     Slide › Narration…: a window to record your voice for the slide on screen (the microphone is asked for only when you press
     Record), play it, delete it, or use an audio file instead. The sound is kept in the ASSETS block like a sound on a slide; the
     slide names it in data-narration and its length in data-narration-length. While you record, Next click (or the Right arrow key)
     marks the moment a click step appears: data-narration-steps="1.2,4.8". Captions: a WebVTT or SubRip file (Add captions file…),
     kept as data-narration-captions. Each change is ONE undo step. File › Save a narrated copy… writes the self-running copy.
     Spoken by the computer (round 66): words for the browser's voice (data-narration-tts, "@2 " lines from the notes' click steps) and a
     voice name (data-narration-voice); a browser cannot record its own voice to a file, so the words are said live when the copy plays.
     Languages (round 171): when the deck has languages, a switch at the top picks the language the window works on; every change then
     goes to that language's attributes (deckLanguages.narrationName: data-narration-tts-nl, ...). Translate the script fills the words
     box with the original's words translated on this computer (the browser's Translator); Keep these words keeps them. */
  const editorNarration = {
    ALLOWED: { 'audio/webm': 'audio/webm', 'audio/ogg': 'audio/ogg', 'audio/mp4': 'audio/mp4', 'audio/mpeg': 'audio/mpeg', 'audio/mp3': 'audio/mpeg', 'audio/wav': 'audio/wav', 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/x-m4a': 'audio/x-m4a', 'audio/aac': 'audio/aac' },
    state: 'idle',        // 'idle', 'counting' (the 3-2-1 before the recording) or 'recording'
    box: null,            // the window's content while it is open
    name: '',             // the data-name of the slide the window is about (its element is found again each time: Undo replaces the model)
    recorder: null,
    stream: null,
    chunks: [],
    steps: [],            // the click moments marked while recording (seconds)
    startedAt: 0,
    stoppedAt: 0,
    timer: 0,
    keyHandler: null,
    watcher: null,        // watches the window being closed
    player: null,         // the preview sound
    note: '',             // the last click marked, shown under the status
    countIn: true,        // the 3-2-1 before recording starts
    count: 0,             // the number of the count-in on screen
    stopMeter: null,      // stops the level meter
    history: [],          // the live waveform while recording: one loudness per 0.1 s
    peak: 0,              // the loudest moment since the last history entry
    peaks: {},            // the waveform of each narration sound by file name (read once)
    ttsFor: '',           // the slide whose spoken words the text box holds (typed words stay while the window draws again)
    ttsTest: 0,           // the speech token of Test while it speaks
    translating: false,   // Translate the script is at work
    lang: '',             // the language the window works on ('' = the original)

    /** The narration attribute `name` in the language the window works on. */
    at(name) { return deckLanguages.narrationName(name, this.lang); },
    /** "12.4 s". */
    secondsText(seconds) { return ui('editor.narrationSeconds', { seconds: (Math.round(seconds * 10) / 10).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }); },
    /** The times written in data-narration-steps as numbers. */
    markedTimes(scene) { return String(scene.getAttribute(this.at('data-narration-steps')) || '').split(',').map(text => parseFloat(text)).filter(time => Number.isFinite(time) && time >= 0); },
    /** The number of captions lines of the slide's narration. */
    captionCount(scene) {
      const name = scene.getAttribute(this.at('data-narration-captions'));
      return name ? mediaCaptions.parse(mediaCaptions.textOfUrl(editor.modelAssets()[name])).length : 0;
    },

    /** The slide of the model the window is about (null when it is gone). */
    sceneNow() { return editor.modelScenes().find(scene => scene.getAttribute('data-name') === this.name) || null; },

    /** Slide › Narration…: the window for the slide on screen. */
    open() {
      editorCanvas.finishTyping();
      if (!editor.selected) return;
      this.name = editor.selected.getAttribute('data-name');
      this.note = '';
      this.peaks = {};
      const languages = editorLanguages.list();
      this.lang = languages.some(entry => entry.code === editorLanguages.code()) ? editorLanguages.code() : '';
      const dialog = editor.openDialog(ui('editor.narrationTitle'), { done: true, icon: 'mic' });
      const grid = dialog.querySelector('.editor-template-grid');
      const text = key => escapeHtml(ui(key));
      const button = (name, key, icon, extra) => '<button type="button" data-narr="' + name + '"' + (extra || '') + '>' + (icon ? uiIcon(icon) : '') + '<span>' + text(key) + '</span></button>';
      grid.innerHTML = '<div class="narr"><div class="narr-nav"><button type="button" data-narr="prev-slide" aria-label="' + text('editor.narrationPrevSlide') + '">' + uiIcon('back') + '</button><p class="narr-slide" aria-live="polite"><b></b><span></span></p><button type="button" data-narr="next-slide" aria-label="' + text('editor.narrationNextSlide') + '">' + uiIcon('chevron') + '</button></div>' +
        (languages.length ? '<label class="narr-lang"><span>' + text('editor.narrationLanguage') + '</span> <select data-narr-lang>' + [{ code: '', name: editorLanguages.originalName() }].concat(languages).map(entry => '<option value="' + escapeHtml(entry.code) + '"' + (entry.code === this.lang ? ' selected' : '') + '>' + escapeHtml(entry.name) + '</option>').join('') + '</select></label>' : '') +
        '<p class="editor-note narr-intro">' + text('editor.narrationIntro') + '</p>' +
        '<div class="narr-studio"><div class="narr-rec-wrap"><button type="button" class="narr-rec" data-narr="record"></button><span class="narr-rec-label"></span>' +
        '<label class="narr-countin"><input type="checkbox" data-narr-countin checked><span>' + text('editor.narrationCountIn') + '</span></label><span class="narr-mic"></span></div>' +
        '<div class="narr-live"><p class="narr-time" aria-hidden="true"></p><div class="narr-meter" aria-hidden="true"><i></i></div>' +
        '<p class="narr-status" role="status" aria-live="polite"></p><p class="narr-steps"></p>' + button('next-click', 'editor.narrationNextClick', 'next') + '</div></div>' +
        '<div class="narr-take"><button type="button" class="narr-play" data-narr="play"></button><canvas class="narr-wave" aria-hidden="true"></canvas><span class="narr-length"></span></div>' +
        '<div class="editor-buttons narr-buttons">' + button('delete', 'editor.narrationDelete', 'trash') + button('import', 'editor.narrationImport', 'upload') + '</div>' +
        '<h4>' + text('editor.narrationCaptions') + '</h4><p class="narr-captions"></p>' +
        '<div class="editor-buttons narr-buttons">' + button('captions-add', 'editor.narrationCaptionsAdd') + button('captions-remove', 'editor.narrationCaptionsRemove') + '</div>' +
        '<div class="narr-media-box"><h4>' + text('editor.narrationMedia') + '</h4>' +
        '<select class="narr-media" data-narr-media aria-label="' + text('editor.narrationMedia') + '"><option value="duck">' + text('editor.narrationMediaDuck') + '</option><option value="pause">' + text('editor.narrationMediaPause') + '</option><option value="both">' + text('editor.narrationMediaBoth') + '</option></select></div>' +
        '<div class="narr-tts"><h4>' + text('editor.ttsHeading') + '</h4><p class="editor-note">' + text('editor.ttsIntro') + '</p>' +
        '<textarea class="text-field narr-tts-text" rows="4" spellcheck="true" aria-label="' + text('editor.ttsHeading') + '"></textarea>' +
        '<label class="narr-tts-voice"><span>' + text('editor.ttsVoice') + '</span> <select data-narr-voice></select></label>' +
        '<p class="editor-note narr-tts-state" role="status"></p>' +
        '<div class="editor-buttons narr-buttons">' + button('tts-test', 'editor.ttsTest', 'play') + button('tts-translate', 'editor.ttsTranslate', 'globe') + button('tts-save', 'editor.ttsSave', 'check') + button('tts-notes', 'editor.ttsFromNotes') + button('tts-all', 'editor.ttsAll') + button('tts-remove', 'editor.ttsRemove', 'trash') + '</div></div></div>';
      this.box = grid.querySelector('.narr');
      this.box.querySelector('.narr-mic').replaceWith(microphone.picker(true));   // the microphone to record with (shared with the captions)
      this.box.addEventListener('click', event => {
        const target = event.target.closest('[data-narr]');
        if (target) this.onClick(target.dataset.narr);
        else if (event.target.closest('.narr-wave')) this.seek(event);
      });
      this.box.addEventListener('change', event => {
        if (event.target.matches('[data-narr-media]')) this.setMediaPolicy(event.target.value);
        else if (event.target.matches('[data-narr-countin]')) this.countIn = event.target.checked;
        else if (event.target.matches('[data-narr-lang]')) this.setLanguage(event.target.value);
      });
      this.ttsFor = '';
      speech.ready().then(() => { this.ttsFor = ''; this.draw(); });   // (the voices come a moment later)
      this.watcher = new MutationObserver(() => { if (dialog.hidden) this.finish(false); });
      this.watcher.observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
      this.draw();
      this.box.querySelector('.narr-rec').focus();   // (the record button first, not the slide switcher)
    },
    /** "1:05.3" */
    clock(seconds) { return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0') + '.' + Math.floor(seconds * 10) % 10; },
    /** The window's lines and buttons from what the slide has now. */
    draw() {
      const box = this.box, scene = this.sceneNow();
      if (!box || !box.isConnected || !scene) return;
      const has = scene.hasAttribute(this.at('data-narration')), recording = this.state === 'recording', counting = this.state === 'counting', busy = recording || counting, total = stepsOf(scene);
      const length = parseFloat(scene.getAttribute(this.at('data-narration-length'))) || 0;
      const marked = recording ? this.steps : this.markedTimes(scene);
      const set = (selector, text) => { box.querySelector(selector).textContent = text; };
      box.querySelector('.narr-studio').dataset.state = this.state;
      const slides = editor.modelScenes(), at = slides.indexOf(scene);   // (the slide switcher: "Slide 7 of 38" and its title)
      set('.narr-slide b', ui('editor.narrationSlide', { number: at + 1, total: slides.length }));
      set('.narr-slide span', titleOf(scene));
      box.querySelector('[data-narr="prev-slide"]').disabled = busy || at <= 0;
      box.querySelector('[data-narr="next-slide"]').disabled = busy || at >= slides.length - 1;
      const record = box.querySelector('.narr-rec'), shown = counting ? 'count' + this.count : recording ? 'stop' : 'mic';
      const label = ui(counting ? 'editor.narrationCancel' : recording ? 'editor.narrationStop' : has ? 'editor.narrationRerecord' : 'editor.narrationRecord');
      record.setAttribute('aria-label', label);
      if (record.dataset.shown !== shown) { record.dataset.shown = shown; record.innerHTML = counting ? '<b class="narr-count">' + this.count + '</b>' : uiIcon(recording ? 'stop' : 'mic'); }
      set('.narr-rec-label', label);
      box.querySelector('[data-narr-countin]').disabled = busy;
      box.querySelector('.mic-select').disabled = busy;
      if (!recording) set('.narr-time', this.clock(counting ? 0 : length));
      set('.narr-status', counting ? ui('editor.narrationCountingIn') : recording ? ui('editor.narrationRecording') : has ? ui('editor.narrationInfo', { length: length ? this.secondsText(length) : '?' }) : ui('editor.narrationNone'));
      set('.narr-steps', this.note || (!total ? ui('editor.narrationNoSteps') : has || recording ? ui('editor.narrationStepsInfo', { done: Math.min(marked.length, total), total, times: marked.length ? marked.map(time => this.secondsText(time)).join(', ') : '–' }) : ''));
      const setButton = (name, text, disabled) => { const item = box.querySelector('[data-narr="' + name + '"]'); if (text) item.querySelector('span').textContent = text; item.disabled = !!disabled; return item; };
      setButton('next-click', '', !recording || !total).hidden = !recording || !total;
      const playing = this.player && !this.player.paused, play = setButton('play', '', busy || !has);
      play.innerHTML = uiIcon(playing ? 'pause' : 'play');
      play.setAttribute('aria-label', ui(playing ? 'editor.narrationPause' : 'editor.narrationPlay'));
      box.querySelector('.narr-take').hidden = !has && !recording;
      setButton('delete', '', busy || !has);
      setButton('import', '', busy);
      const cues = this.captionCount(scene), name = scene.getAttribute(this.at('data-narration'));
      set('.narr-captions', cues ? ui('editor.narrationCaptionsCount', { count: cues }) : ui('editor.narrationCaptionsNone'));
      setButton('captions-add', '', busy || !has);
      setButton('captions-remove', '', busy || !scene.hasAttribute(this.at('data-narration-captions')));
      const hasClips = !!scene.querySelector(MEDIA_PLAYED), policy = box.querySelector('[data-narr-media]');   // (the slide's own video or sound: how it shares the sound with the voice)
      policy.value = ['pause', 'both'].includes(scene.getAttribute('data-narration-media')) ? scene.getAttribute('data-narration-media') : 'duck';
      policy.disabled = busy;
      box.querySelector('.narr-media-box').hidden = !hasClips;   // (a slide without clips has nothing to choose)
      this.drawSpoken(scene, busy);
      if (name && !this.peaks[name]) {   // (the waveform of the sound is read once)
        this.peaks[name] = [];
        soundPeaks(editor.modelAssets()[name], 160).then(peaks => { this.peaks[name] = peaks; this.paintWave(); });
      }
      this.paintWave();
    },
    /** The waveform: the live one while recording, else the saved sound with the playhead and the marked click moments. */
    paintWave() {
      const canvas = this.box && this.box.querySelector('.narr-wave'), scene = this.sceneNow();
      if (!canvas || !scene || !canvas.clientWidth) return;
      const busy = this.state !== 'idle', length = parseFloat(scene.getAttribute(this.at('data-narration-length'))) || 0;
      const peaks = busy ? this.history : this.peaks[scene.getAttribute(this.at('data-narration'))] || [];
      const played = !busy && this.player ? this.player.currentTime : 0;
      const marks = busy || !length ? [] : this.markedTimes(scene).map(time => time / length);
      const ratio = window.devicePixelRatio || 1, width = canvas.clientWidth, height = canvas.clientHeight, colours = getComputedStyle(canvas);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const paint = canvas.getContext('2d');
      paint.scale(ratio, ratio);
      const count = Math.floor(width / 5), shift = busy ? peaks.length - count : 0;
      for (let bar = 0; bar < count; bar++) {
        const value = busy ? peaks[shift + bar] || 0 : peaks.length ? peaks[Math.floor(bar / count * peaks.length)] : 0;
        const tall = Math.max(3, value * height * 0.92);
        const heard = length && bar / count <= played / length;
        paint.globalAlpha = busy || heard ? 1 : 0.5;
        paint.fillStyle = colours.getPropertyValue(busy ? '--live' : heard ? '--played' : '--rest');
        paint.beginPath();
        paint.roundRect(bar * 5, (height - tall) / 2, 3, tall, 1.5);
        paint.fill();
      }
      paint.globalAlpha = 1;
      paint.fillStyle = colours.getPropertyValue('--mark');
      marks.forEach(mark => paint.fillRect(Math.min(width - 2, mark * width), 0, 2, height));
      const clockText = this.box.querySelector('.narr-length');
      clockText.textContent = busy ? '' : length ? this.clock(played) + ' / ' + this.clock(length) : '';
    },
    /** A click on the waveform: play from there. */
    seek(event) {
      const scene = this.sceneNow(), length = scene ? parseFloat(scene.getAttribute(this.at('data-narration-length'))) || 0 : 0;
      if (this.state !== 'idle' || !length || !this.readyPlayer()) return;
      const box = event.target.getBoundingClientRect();
      this.player.currentTime = Math.min(length, Math.max(0, (event.clientX - box.left) / box.width * length));
      if (this.player.paused) this.togglePlay(); else this.paintWave();
    },
    /** The slide's own clips and the voice: "duck" (the default), "pause" or "both" (data-narration-media; one undo step). */
    setMediaPolicy(value) {
      const slide = this.sceneNow();
      if (!slide || !['duck', 'pause', 'both'].includes(value)) return;
      if ((slide.getAttribute('data-narration-media') || 'duck') === value) return;
      this.change('editor.narrationHistoryMedia', (assets, scene) => { if (value === 'duck') scene.removeAttribute('data-narration-media'); else scene.setAttribute('data-narration-media', value); });
    },
    /** Previous or next slide (step -1 or 1): the window is about that slide now. */
    goToSlide(step) {
      const slides = editor.modelScenes(), target = this.state === 'idle' && slides[slides.indexOf(this.sceneNow()) + step];
      if (!target) return;
      this.stopPlayer();
      if (speech.speaking(this.ttsTest)) speech.stop();
      this.name = target.getAttribute('data-name');
      this.note = '';
      editor.select(target);
      this.draw();
      const focused = document.activeElement;
      if (focused.disabled) this.box.querySelector('[data-narr="' + (step > 0 ? 'prev-slide' : 'next-slide') + '"]').focus();   // (the button at the end of the row: the keyboard stays in the window)
    },
    onClick(what) {
      if (what === 'prev-slide') this.goToSlide(-1);
      else if (what === 'next-slide') this.goToSlide(1);
      else if (what === 'record') { if (this.state === 'recording') this.stop(); else if (this.state === 'counting') { this.discard(); this.draw(); } else this.record(); }
      else if (what === 'next-click') this.markClick();
      else if (what === 'play') this.togglePlay();
      else if (what === 'delete') this.remove();
      else if (what === 'import') this.importFile();
      else if (what === 'captions-add') this.addCaptions();
      else if (what === 'captions-remove') this.removeCaptions();
      else if (what === 'tts-test') this.testSpoken();
      else if (what === 'tts-translate') this.translateSpoken();
      else if (what === 'tts-save') this.saveSpoken(this.box.querySelector('.narr-tts-text').value);
      else if (what === 'tts-notes') this.spokenFromNotes();
      else if (what === 'tts-all') this.spokenForAll();
      else if (what === 'tts-remove') this.saveSpoken('');
    },

    /** The language switch: the window works on another language of the slides (the take, captions and words of that language). */
    setLanguage(code) {
      if (this.state !== 'idle') return;
      this.stopPlayer();
      if (speech.speaking(this.ttsTest)) speech.stop();
      this.lang = code;
      this.note = '';
      this.ttsFor = '';
      this.draw();
    },

    /* ---- Spoken by the computer (data-narration-tts) ---- */
    /** The language the window works on (the voices of that language). */
    spokenLang() { return this.lang || editorLanguages.originalCode(); },
    /** The spoken part of the window: the words and voice of the slide (once per slide), the voices on this device, the buttons. */
    drawSpoken(scene, busy) {
      const box = this.box, area = box.querySelector('.narr-tts-text'), select = box.querySelector('[data-narr-voice]'), lang = this.spokenLang();
      if (this.ttsFor !== this.name) {
        this.ttsFor = this.name;
        area.value = scene.getAttribute(this.at('data-narration-tts')) || '';
        speech.fillSelect(select, lang, scene.getAttribute(this.at('data-narration-voice')) || '');
      }
      const can = speech.supported(), has = scene.hasAttribute(this.at('data-narration-tts')), testing = speech.speaking(this.ttsTest);
      const notes = [speech.supported() ? speech.summary(lang) : editorUi('speech.unsupported')];
      if (has && scene.hasAttribute(this.at('data-narration'))) notes.push(ui('editor.ttsRecordedWins'));
      if (this.translating) notes.unshift(ui('editor.ttsTranslating'));
      box.querySelector('.narr-tts-state').textContent = notes.join(' ');
      const test = box.querySelector('[data-narr="tts-test"]');
      test.disabled = busy || !can;
      test.querySelector('span').textContent = ui(testing ? 'editor.ttsStop' : 'editor.ttsTest');
      box.querySelector('[data-narr="tts-remove"]').disabled = busy || !has;
      const translate = box.querySelector('[data-narr="tts-translate"]');
      translate.hidden = !this.lang || !onDeviceAI.has('translator');   // (the original's words in this language, made on this computer)
      translate.disabled = busy || this.translating;
      if (!translate.hidden) setInternetBadge(translate, onDeviceAI.known('translator', this.translateFrom(), { source: this.translateFrom(), target: this.lang }) === 'available' ? '' : 'first');
      ['tts-save', 'tts-notes', 'tts-all'].forEach(name => { box.querySelector('[data-narr="' + name + '"]').disabled = busy; });
      select.disabled = busy || !can;
    },
    /** Test: the words in the box with the chosen voice (a second press stops). */
    testSpoken() {
      if (speech.speaking(this.ttsTest)) { speech.stop(); this.draw(); return; }
      const box = this.box, words = speechScript(box.querySelector('.narr-tts-text').value, 0).map(sentence => sentence.text);
      if (!words.length) { showToast(ui('editor.ttsEmpty')); return; }
      this.stopPlayer();
      this.ttsTest = speech.say(words, { lang: this.spokenLang(), voice: box.querySelector('[data-narr-voice]').value, onEnd: error => { if (error && error !== 'interrupted' && error !== 'canceled') showToast(editorUi('speech.failed')); this.draw(); } });
      this.draw();
    },
    /** Keeps the words (and the chosen voice) on the slide; empty words remove the spoken narration. One undo step. */
    saveSpoken(words) {
      const text = String(words || '').split('\n').map(line => line.trim()).filter(Boolean).join('\n');
      const voice = this.box ? this.box.querySelector('[data-narr-voice]').value : '';
      const slide = this.sceneNow();
      if (!slide || (!text && !slide.hasAttribute(this.at('data-narration-tts')))) return;
      this.change(text ? 'editor.ttsHistorySave' : 'editor.ttsHistoryRemove', (assets, scene) => {
        if (!text) { scene.removeAttribute(this.at('data-narration-tts')); scene.removeAttribute(this.at('data-narration-voice')); return; }
        scene.setAttribute(this.at('data-narration-tts'), text);
        if (voice) scene.setAttribute(this.at('data-narration-voice'), voice); else scene.removeAttribute(this.at('data-narration-voice'));
      });
      this.ttsFor = '';
      showToast(ui(text ? 'editor.ttsSaved' : 'editor.ttsRemoved'), null, { label: ui('editor.undo'), run: () => { editor.undo(); this.ttsFor = ''; this.draw(); } });
    },
    /** The language the original words are in, for the Translator ("nl" of "nl-be"). */
    translateFrom() { return editorLanguages.originalCode().split('-')[0]; },
    /** Translate the script: the original's spoken words (else its notes) in the language of the window, put in the words box to check;
        Keep these words keeps them (one undo step). Each line is translated alone, so its "@2 " click mark stays. */
    async translateSpoken() {
      const scene = this.sceneNow(), lang = this.lang;
      const source = scene && (scene.getAttribute('data-narration-tts') || narrationFromNotes(this.notesOf(scene, '')));
      if (!source) { showToast(ui('editor.ttsTranslateNone')); return; }
      this.translating = true;
      this.draw();
      try {
        const lines = [];
        for (const line of source.split('\n')) {
          const found = /^(@\d+\s+)?([\s\S]*)$/.exec(line);
          lines.push((found[1] || '') + (await onDeviceAI.translate(found[2], this.translateFrom(), lang.split('-')[0], { onProgress: share => { if (this.box) this.box.querySelector('.narr-tts-state').textContent = ui('editor.ttsTranslating') + ' ' + Math.round(share * 100) + '%'; } })).trim());
        }
        if (this.lang !== lang || this.sceneNow() !== scene || !this.box) return;
        this.box.querySelector('.narr-tts-text').value = lines.join('\n');
        showToast(ui('editor.ttsTranslated'));
      } catch (error) {
        showToast(aiFailedText(error));
      } finally {
        this.translating = false;
        this.draw();
      }
    },
    /** The speaker notes of a slide as [{ text, step }], in language `code` (default: the window's) when they are translated. */
    notesOf(scene, code = this.lang) {
      let aside = scene.querySelector('aside.speaker-notes');
      if (!aside) return [];
      const translated = code ? deckLanguages.translationOf(aside, code) : null;
      if (translated) { aside = document.createElement('div'); aside.innerHTML = translated; }
      const items = Array.from(aside.querySelectorAll('p, li')).filter(item => !item.querySelector('p, li'));
      return (items.length ? items : [aside]).map(item => ({ text: item.textContent, step: parseInt(item.getAttribute('data-note-step'), 10) || 0 }));
    },
    /** Make narration from notes (this slide): the notes become the words, kept at once. */
    spokenFromNotes() {
      const scene = this.sceneNow(), text = scene ? narrationFromNotes(this.notesOf(scene)) : '';
      if (!text) { showToast(ui('editor.ttsNoNotes')); return; }
      this.box.querySelector('.narr-tts-text').value = text;
      this.saveSpoken(text);
    },
    /** Make narration from notes for every slide that has notes and no narration yet (recorded or spoken), with the chosen voice. One undo step. */
    spokenForAll() {
      const voice = this.box.querySelector('[data-narr-voice]').value;
      editor.whenModelFree().then(free => {
        if (!free) { showToast(editorUi('editor.narrationBusy')); return; }
        const slides = editor.modelScenes().filter(scene => !scene.hasAttribute(this.at('data-narration')) && !scene.hasAttribute(this.at('data-narration-tts')) && narrationFromNotes(this.notesOf(scene)));
        if (!slides.length) { showToast(ui('editor.ttsAllNone')); return; }
        editor.nextLabel = ui('editor.ttsHistoryAll');
        try {
          editor.edit(() => slides.forEach(scene => {
            scene.setAttribute(this.at('data-narration-tts'), narrationFromNotes(this.notesOf(scene)));
            if (voice) scene.setAttribute(this.at('data-narration-voice'), voice);
            editor.changedNodes.add(scene);
          }));
        } finally { editor.nextLabel = null; }
        this.ttsFor = '';
        this.draw();
        showToast(ui('editor.ttsAllDone', { count: slides.length }), null, { label: ui('editor.undo'), run: () => { editor.undo(); this.ttsFor = ''; this.draw(); } });
      });
    },
    /** The window closed (replaced: another window took its place): a take in progress is thrown away, as with Esc; the preview stops. */
    finish(replaced) {
      if (this.watcher) { this.watcher.disconnect(); this.watcher = null; }
      if (this.state !== 'idle') { const recording = this.state === 'recording'; this.discard(); if (recording && !replaced) showToast(ui('editor.narrationDiscarded')); }
      if (speech.speaking(this.ttsTest)) speech.stop();
      this.stopPlayer();
      this.box = null;
    },
    /** Called when any window opens (editor.openDialog): if it takes the place of the narration window, the recording is dropped and the microphone freed. */
    replaced() { if (this.box) this.finish(true); },
    /** Throws a recording away: the microphone is freed, the Next click key and the timer go, nothing is saved. */
    discard() {
      clearInterval(this.timer);
      this.timer = 0;
      this.stopLevel();
      if (this.keyHandler) { document.removeEventListener('keydown', this.keyHandler, true); this.keyHandler = null; }
      const recorder = this.recorder, stream = this.stream;
      this.recorder = null;
      this.stream = null;
      this.state = 'idle';
      this.chunks = [];
      this.steps = [];
      if (recorder) { recorder.discarded = true; stopRecorder(recorder); }
      microphone.close(stream);
    },

    /** The level meter stops and falls back to zero. */
    stopLevel() {
      if (this.stopMeter) { this.stopMeter(); this.stopMeter = null; }
      if (this.box) this.box.querySelector('.narr-studio').style.setProperty('--level', '0');
    },

    /* ---- Recording ---- */
    /** Starts recording: the browser asks for the microphone now, not before; then the 3-2-1 count-in (it can be switched off). */
    async record() {
      if (this.state !== 'idle' || !this.sceneNow()) return;
      if (!canRecordSound()) { showToast(ui('editor.narrationNoRecorder')); return; }
      this.stopPlayer();
      const stream = await microphone.openLive();   /* (the chosen microphone: 16-microphone) */
      if (!stream) { showToast(ui('editor.narrationNoMic')); return; }
      if (!this.box || !this.box.isConnected || this.state !== 'idle') { microphone.close(stream); return; }   // (the window closed while the browser asked)
      const recorder = makeRecorder(stream);
      if (!recorder) { showToast(ui('editor.narrationNoRecorder')); return; }
      this.stream = stream;
      this.recorder = recorder;
      this.chunks = [];
      this.steps = [];
      this.history = [];
      this.peak = 0;
      this.note = '';
      this.stopMeter = listenToLevel(stream, level => this.onLevel(level));   // (the meter moves during the count-in too: the voice can be checked first)
      this.state = 'counting';
      this.keyHandler = event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.discard(); this.draw(); } };   // (Esc in the count-in: as while recording, the take stops and the window stays)
      document.addEventListener('keydown', this.keyHandler, true);
      for (this.count = this.countIn ? 3 : 0; this.count > 0; this.count--) {
        this.draw();
        await new Promise(done => setTimeout(done, 1000));
        if (this.recorder !== recorder) return;   // (cancelled, or the window closed: discard has freed the microphone)
      }
      this.startRecording(recorder);
    },
    /** The count-in is over: the recorder starts, the Next click key works. */
    startRecording(recorder) {
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) this.chunks.push(event.data); });
      recorder.addEventListener('stop', () => this.recorded(recorder));
      recorder.start(500);
      this.startedAt = performance.now();
      this.state = 'recording';
      if (this.keyHandler) document.removeEventListener('keydown', this.keyHandler, true);
      this.keyHandler = event => {
        if (!this.box || !this.box.isConnected) { this.discard(); return; }   // (the window is gone: the keys are the deck's again)
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.discard(); this.draw(); this.box.querySelector('.narr-rec').focus(); showToast(ui('editor.narrationDiscarded')); return; }   // (Esc throws the take away; the window and the earlier narration stay)
        if ((event.key === 'ArrowRight' || event.key === 'PageDown') && !event.repeat) { event.preventDefault(); event.stopPropagation(); this.markClick(); } else if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); event.stopPropagation(); }
      };
      document.addEventListener('keydown', this.keyHandler, true);
      this.timer = setInterval(() => { if (!this.box || !this.box.isConnected) this.discard(); else this.draw(); }, 200);
      this.draw();
      const next = this.box.querySelector('[data-narr="next-click"]');
      (next.hidden ? this.box.querySelector('[data-narr="record"]') : next).focus();
    },
    /** A frame of the level meter: the bar, the clock and the live waveform. */
    onLevel(level) {
      if (!this.box || !this.box.isConnected) return;
      this.box.querySelector('.narr-studio').style.setProperty('--level', level.toFixed(2));
      if (this.state !== 'recording') return;
      const seconds = (performance.now() - this.startedAt) / 1000;
      this.box.querySelector('.narr-time').textContent = this.clock(seconds);
      this.peak = Math.max(this.peak, level);
      if (this.history.length < seconds * 10) { this.history.push(this.peak); this.peak = 0; }
      this.paintWave();
    },
    /** Next click: the time of the next click step is marked. */
    markClick() {
      const scene = this.sceneNow(), total = scene ? stepsOf(scene) : 0;
      if (this.state !== 'recording' || !total) return;
      if (this.steps.length >= total) { showToast(ui('editor.narrationAllMarked', { total })); return; }
      const time = Math.round((performance.now() - this.startedAt) / 100) / 10;
      this.steps.push(time);
      this.note = ui('editor.narrationClickMarked', { number: this.steps.length, total, time: this.secondsText(time) });
      this.draw();
    },
    stop() {
      if (this.state !== 'recording' || !this.recorder) return;
      this.stoppedAt = performance.now();
      this.state = 'idle';
      clearInterval(this.timer);
      this.stopLevel();
      document.removeEventListener('keydown', this.keyHandler, true);
      this.keyHandler = null;
      stopRecorder(this.recorder);
      this.draw();
    },
    /** The recorder finished: the sound goes into the slide as one undo step. */
    async recorded(recorder) {
      microphone.close(this.stream);   // (the microphone is free again)
      this.stream = null;
      this.recorder = null;
      if (recorder.discarded) return;   // (thrown away: the window was replaced or closed without keeping it)
      const timed = Math.max(0.1, Math.round((this.stoppedAt - this.startedAt) / 100) / 10);
      const blob = new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' });
      const marked = this.steps.slice();
      this.chunks = [];
      if (!blob.size) { showToast(ui('editor.narrationNoSound')); this.draw(); return; }
      const dataUrl = this.normalized(await this.readAsDataUrl(blob));
      if (!dataUrl) { showToast(ui('editor.narrationNoRecorder')); this.draw(); return; }
      const length = (await this.measure(dataUrl)) || timed;   // (the length of the sound itself; the clock only when the browser cannot tell)
      const latest = Math.max(0, Math.round((length - 0.5) * 10) / 10);   // (a step marked at the very end still shows before the sound ends)
      this.keep(dataUrl, length, marked.map(time => Math.min(time, latest)), 'editor.narrationHistory');
    },
    readAsDataUrl(blob) {
      return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });
    },
    /** A data: URL as the file keeps sounds ("data:audio/webm;base64,…": no codecs part, the common types only); '' when it is not a sound we keep. */
    normalized(dataUrl) {
      const found = /^data:([^;,]+)(?:;[^,]*?)?;base64,(.*)$/s.exec(String(dataUrl));
      const type = found && this.ALLOWED[found[1].toLowerCase()];
      return type ? 'data:' + type + ';base64,' + found[2] : '';
    },

    /* ---- Keeping, deleting, importing ---- */
    /** Whether any slide, layout or reusable block still names the file (so it must stay in the ASSETS block). */
    stillUsed(name) {
      return assetRefsOf(editor.model).some(ref => ref.name === name);
    },
    /** Runs `work(assets)` on the model as ONE undo step named by `labelKey`; files no slide names any more are dropped from the block. */
    change(labelKey, work) {
      editor.whenModelFree().then(free => {
        const scene = this.sceneNow();
        if (!scene) return;
        if (!free) { showToast(editorUi('editor.narrationBusy')); return; }
        const before = [scene.getAttribute(this.at('data-narration')), scene.getAttribute(this.at('data-narration-captions'))];
        editor.nextLabel = ui(labelKey);
        try {
          editor.edit(() => {
            const assets = editor.modelAssets();
            work(assets, scene);
            before.forEach(name => { if (name && hasOwn(assets, name) && !this.stillUsed(name)) delete assets[name]; });
            writeAssetsOf(editor.model, assets);
          }, { node: scene });
        } finally { editor.nextLabel = null; }
        this.draw();
      });
    },
    /** The slide gets this sound (steps: the marked click times; none: they are cleared) and loses the old sound and captions. */
    keep(dataUrl, length, steps, labelKey) {
      this.stopPlayer();
      this.peaks = {};   // (a new take may reuse a freed file name)
      this.change(labelKey, (assets, scene) => {
        const hint = 'narration-' + scene.getAttribute('data-name') + (this.lang ? '-' + this.lang : '');
        scene.removeAttribute(this.at('data-narration-captions'));   // (the words belonged to the old sound)
        scene.setAttribute(this.at('data-narration'), addAsset(assets, dataUrl, hint));
        scene.setAttribute(this.at('data-narration-length'), String(length));
        if (steps.length) scene.setAttribute(this.at('data-narration-steps'), steps.join(',')); else scene.removeAttribute(this.at('data-narration-steps'));
      });
      this.note = '';
      showToast(ui('editor.narrationSaved', { length: this.secondsText(length) }), null, { label: ui('editor.undo'), run: () => { editor.undo(); this.draw(); } });
    },
    /** Delete narration: the sound, its times and its captions leave the slide (one undo step). */
    remove() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute(this.at('data-narration'))) return;
      this.stopPlayer();
      this.change('editor.narrationHistoryDelete', (assets, scene) => [this.at('data-narration'), this.at('data-narration-length'), this.at('data-narration-steps'), this.at('data-narration-captions'), this.lang ? '' : 'data-narration-media'].forEach(name => name && scene.removeAttribute(name)));   // (how the slide's clips share the sound is for every language)
      this.note = '';
      showToast(ui('editor.narrationDeleted'), null, { label: ui('editor.undo'), run: () => editor.undo() });
    },
    /** Use an audio file instead of recording. */
    importFile() {
      if (!this.sceneNow() || this.state !== 'idle') return;
      editorCanvas.pickFile('audio/*', file => {
        if (!this.ALLOWED[String(file.type).toLowerCase()]) { showToast(ui('editor.narrationWrongFile')); return; }
        editorCanvas.readFile(file, async raw => {
          const dataUrl = this.normalized(raw);
          if (!dataUrl) { showToast(ui('editor.narrationWrongFile')); return; }
          const length = await this.measure(dataUrl);
          this.keep(dataUrl, length, [], 'editor.narrationHistoryImport');
        }, { kind: 'none' });
      });
    },
    /** The length of a sound in seconds, to a tenth (0: not known). */
    measure(dataUrl) {
      return new Promise(resolve => {
        const audio = new Audio();
        let done = false;
        const finish = value => { if (done) return; done = true; audio.removeAttribute('src'); resolve(Number.isFinite(value) && value > 0 ? Math.round(value * 10) / 10 : 0); };
        audio.preload = 'metadata';
        audio.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(audio.duration)) finish(audio.duration);
          else { audio.addEventListener('timeupdate', () => finish(audio.duration), { once: true }); audio.currentTime = 1e7; }   // (a recording without a length in its header: moving to the end tells it)
        });
        audio.addEventListener('error', () => finish(0));
        setTimeout(() => finish(0), 5000);
        audio.src = dataUrl;
      });
    },

    /* ---- Captions ---- */
    addCaptions() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute(this.at('data-narration'))) return;
      editorCanvas.pickFile('.vtt,.srt,text/vtt,text/plain', file => {
        if (file.size > mediaCaptions.MAX_BYTES) { showToast(ui('editor.narrationCaptionsBad')); return; }
        file.text().then(text => {
          const cues = mediaCaptions.parse(text);
          if (!cues.length) { showToast(ui('editor.narrationCaptionsBad')); return; }
          this.change('editor.narrationHistoryCaptions', (assets, scene) => {
            scene.setAttribute(this.at('data-narration-captions'), addAsset(assets, mediaCaptions.dataUrlOf(mediaCaptions.toVtt(cues)), 'narration-' + scene.getAttribute('data-name') + (this.lang ? '-' + this.lang : '') + '-captions'));
          });
        }).catch(() => showToast(ui('editor.narrationCaptionsBad')));
      });
    },
    removeCaptions() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute(this.at('data-narration-captions'))) return;
      this.change('editor.narrationHistoryCaptions', (assets, scene) => scene.removeAttribute(this.at('data-narration-captions')));
    },

    /* ---- Preview ---- */
    /** The preview sound, made when first needed (null: the slide has none). */
    readyPlayer() {
      const scene = this.sceneNow(), name = scene && scene.getAttribute(this.at('data-narration')), url = name ? editor.modelAssets()[name] : '';
      if (!url) return null;
      if (!this.player) {
        this.player = new Audio();
        this.player.addEventListener('ended', () => { this.player.currentTime = 0; this.draw(); });
        this.player.addEventListener('pause', () => this.draw());
        this.player.src = url;
      }
      return this.player;
    },
    togglePlay() {
      if (this.player && !this.player.paused) { this.player.pause(); return; }
      if (!this.readyPlayer()) return;
      const started = this.player.play();
      if (started && started.catch) started.catch(() => {});
      this.draw();
      const follow = () => { if (this.player && !this.player.paused && this.box && this.box.isConnected) { this.paintWave(); requestAnimationFrame(follow); } };   // (the playhead moves smoothly)
      requestAnimationFrame(follow);
    },
    stopPlayer() {
      if (!this.player) return;
      this.player.pause();
      this.player.removeAttribute('src');
      this.player = null;
    },

    /** True when a slide has a recorded narration without captions in some language: its notes are its transcript. */
    needsTranscript(scene) { return ['', ...editorLanguages.list().map(entry => entry.code)].some(code => scene.hasAttribute(deckLanguages.narrationName('data-narration', code)) && !scene.hasAttribute(deckLanguages.narrationName('data-narration-captions', code))); },
    /** A narrated copy (no notes): such a slide keeps its speaker notes as data-transcript, one line each ("@2 " in front: the line
        belongs to click step 2), so the Transcript panel has words for it (round 28B); translated notes as data-transcript-<code> (round 171). */
    bakeTranscripts(copy) {
      copy.querySelectorAll('section.scene').forEach(scene => {
        if (!this.needsTranscript(scene)) return;
        const aside = scene.querySelector('aside.speaker-notes');
        ['', ...editorLanguages.list().map(entry => entry.code)].forEach(code => {
          if (code && (!aside || deckLanguages.translationOf(aside, code) === null)) return;
          const lines = this.notesOf(scene, code).map(item => {
            const text = item.text.replace(/\s+/g, ' ').trim();
            return text && item.step ? '@' + item.step + ' ' + text : text;
          }).filter(Boolean);
          if (lines.length) scene.setAttribute(code ? 'data-transcript-' + code : 'data-transcript', lines.join('\n'));
        });
      });
    },
    /* ---- The narrated copy and Play narrated from the editor ---- */
    /** True when some slide has a narration (the model: also what is not saved yet), played in language `code` ('' = the original). */
    hasAny(code = '') { return narratedPlay.hasAny(editor.modelScenes(), code); },
    /** File › Save a narrated copy…: a view-only copy (no editor, presenter view or notes) that plays by itself after a Start click. */
    async exportCopy() {
      editorCanvas.finishTyping();
      if (!this.hasAny()) { showToast(ui('editor.narrationNoneAnywhere')); return; }
      const name = currentFileName().replace(/\.html?$/i, '') + '-narrated.html';
      // speaker notes are private: a slide without captions gets its notes as the transcript only when the author says yes
      const noteSlides = editor.modelScenes().filter(scene => this.needsTranscript(scene) && scene.querySelector('aside.speaker-notes p, aside.speaker-notes li')).length;
      let notesTranscript = false;
      if (noteSlides) {
        notesTranscript = await this.askNotes(noteSlides);
        if (notesTranscript === null) return;   // (the window was closed: no copy)
      }
      await editor.writeNewFile(name, editor.serialize({ narrated: true, notesTranscript }), true);
    },
    /** The question in a window with two named buttons: true (notes in the copy), false (notes out) or null (window closed). */
    askNotes(count) {
      return new Promise(resolve => {
        const dialog = editor.openDialog(ui('editor.narrationNotesTitle'), { icon: 'mic' });
        const grid = dialog.querySelector('.editor-template-grid');
        grid.innerHTML = '<div class="narr-ask"><p>' + escapeHtml(ui('editor.narrationNotesAsk', { count })) + '</p><div class="editor-buttons"><button type="button" class="is-primary" data-answer="no">' + escapeHtml(ui('editor.narrationNotesNo')) + '</button><button type="button" data-answer="yes">' + escapeHtml(ui('editor.narrationNotesYes')) + '</button></div></div>';
        const answer = value => { watcher.disconnect(); if (!dialog.hidden) editor.closeDialog(); resolve(value); };
        const watcher = new MutationObserver(() => { if (dialog.hidden) answer(null); });
        watcher.observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
        grid.querySelector('.narr-ask').addEventListener('click', event => { const button = event.target.closest('[data-answer]'); if (button) answer(button.dataset.answer === 'yes'); });
      });
    },
    /** File › Play narrated: the work as it is now in a new tab, from the slide on screen; the tab asks for a Start click first. */
    playInTab() {
      editorCanvas.finishTyping();
      if (!this.hasAny(editorLanguages.code())) { showToast(ui('editor.narrationNoneAnywhere')); return; }   // (the copy plays the language shown here: editor.serialize bakes it)
      const opened = editor.openPreviewTab('#' + (editor.selected ? editor.selected.getAttribute('data-name') : '') + '?narrated=1');
      showToast(editorUi(opened ? 'editor.playOpened' : 'toast.popupBlockedTab'));
    },
  };

  /* ---- Branching lessons in the editor (round 33B) ----
     An answer of a quiz has "After this answer, show" in the Element tab (data-branch on the answer: a slide of extra help); the slide that ends
     the extra help has "When this extra-help slide is done" in the Slide tab (data-rejoin). Each choice is one undo step. */
  const editorLesson = {
    /** The options of "After this answer, show": every other slide (backup and skipped ones say so), the answer's own choice selected. */
    branchOptionsHtml(answer) {
      const current = answer.getAttribute('data-branch') || '', home = answer.closest('section.scene');
      const option = (value, label) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const slides = editor.modelScenes().filter(scene => scene !== home);
      const isHelp = scene => scene.hasAttribute('data-backup') || scene.hasAttribute('data-skip');   // (extra help: listed first; normal slides go in a group)
      const lineOf = scene => {
        const title = lessonPaths.titleOf(scene);
        return option(lessonPaths.nameOf(scene), scene.hasAttribute('data-backup') ? ui('editor.lessonBranchBackup', { title }) : scene.hasAttribute('data-skip') ? ui('editor.lessonBranchSkipped', { title }) : title);
      };
      const normal = slides.filter(scene => !isHelp(scene));
      const lines = slides.filter(isHelp).map(lineOf);
      if (normal.length) lines.push('<optgroup label="' + escapeHtml(ui('editor.lessonBranchNormalGroup')) + '">' + normal.map(lineOf).join('') + '</optgroup>');
      if (current && !slides.some(scene => lessonPaths.nameOf(scene) === current)) lines.push(option(current, current));   // (a slide that is gone stays visible, to be changed)
      return option('', ui('editor.lessonBranchNone')) + lines.join('');
    },
    /** The Slide tab's "When this extra-help slide is done": only on a backup or skipped slide, on one with the mark, or on one an answer sends to. */
    slideFieldHtml(scene) {
      const name = lessonPaths.nameOf(scene), slides = editor.modelScenes();
      const sent = slides.some(other => Array.from(other.querySelectorAll('.quiz-answers > [data-branch]')).some(card => card.getAttribute('data-branch') === name));
      if (!(sent || scene.hasAttribute('data-rejoin') || scene.hasAttribute('data-backup') || scene.hasAttribute('data-skip'))) return '';
      const current = scene.hasAttribute('data-rejoin') ? scene.getAttribute('data-rejoin') : '-';   // ('-': no mark; '': back after the quiz; else a slide's name)
      const option = (value, label) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const choices = option('-', ui('editor.lessonRejoinNone')) + option('', ui('editor.lessonRejoinAfter')) +
        slides.filter(other => other !== scene).map(other => option(lessonPaths.nameOf(other), ui('editor.lessonRejoinAt', { title: lessonPaths.titleOf(other) }))).join('');
      return editor.field('editor.lessonRejoin', '<select data-slide-field="rejoin">' + choices + '</select>', ui('editor.lessonRejoinNote'));
    },
    /** Writes the Slide tab's choice: '-' removes the mark, '' goes back after the quiz, a name goes on at that slide. */
    assignRejoin(scene, value) {
      editor.nextLabel = ui('editor.lessonRejoinHistory');
      try { editor.edit(() => { if (value === '-') scene.removeAttribute('data-rejoin'); else scene.setAttribute('data-rejoin', value); }, { node: scene }); } finally { editor.nextLabel = null; }
    },
  };
