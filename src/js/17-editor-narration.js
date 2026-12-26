//@ Section 17: countDown (the 3-2-1 before a narration or a take), and editorNarration, first half: the Narration window, its drawing, languages and the words spoken by the computer (the rest is in 17-editor-narration-record).
//@ uses: canRecordSound, editor, showToast, state, escapeHtml, editorCanvas, mediaCaptions, microphone, soundPeaks, uiIcon, titleOf, speech, speechScript, narrationFromNotes, ownNoteText, narratedPlay, deckLanguages, editorLanguages, onDeviceAI, aiFailedText, setInternetBadge, stopRecorder, ui (from 17-editor-core-editor, 03c-interface, 02-state, 03-helpers, 18-editor-canvas, 07-components-media, 03b-icons, 16-microphone, 04b-languages, 17-editor-languages, 17-editor-ai, 04-texts, 03-helpers-data, 16c-read-aloud, 03-helpers-slide-refs, 16-narrated-play)
//@ where: editor-only
  /** Counts 3, 2, 1, a second each: `show` draws the number. True when it ran out; false as soon as `goesOn()` says no after a second (cancelled). */
  async function countDown(show, goesOn) {
    for (let left = 3; left > 0; left--) {
      show(left);
      await new Promise(done => setTimeout(done, 1000));
      if (!goesOn()) return false;
    }
    return true;
  }

  /* ---- Narration (the player is narratedPlay, section 16) ----
     Slide › Narration…: a window to record your voice for the slide on screen (the microphone is asked for only when you press
     Record), play it, delete it, or use an audio file instead. The sound is kept in the ASSETS block like a sound on a slide; the
     slide names it in data-narration and its length in data-narration-length. While you record, Next click (or the Right arrow key)
     marks the moment a click step appears: data-narration-steps="1.2,4.8". Captions: a WebVTT or SubRip file (Add captions file…),
     kept as data-narration-captions. Each change is ONE undo step. File › Share and export… › Narrated copy writes the self-running copy.
     Spoken by the computer: words for the browser's voice (data-narration-tts, "@2 " lines from the notes' click steps) and a
     voice name (data-narration-voice); a browser cannot record its own voice to a file, so the words are said live when the copy plays.
     Languages: when the deck has languages, a switch at the top picks the language the window works on; every change then
     goes to that language's attributes (deckLanguages.narrationName: data-narration-tts-nl, ...). Translate the script fills the words
     box with the original's words translated on this computer (the browser's Translator); Keep these words keeps them. */
  const editorNarration = {
    ALLOWED: { 'audio/webm': 'audio/webm', 'audio/ogg': 'audio/ogg', 'audio/mp4': 'audio/mp4', 'audio/mpeg': 'audio/mpeg', 'audio/mp3': 'audio/mpeg', 'audio/wav': 'audio/wav', 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/x-m4a': 'audio/x-m4a', 'audio/aac': 'audio/aac' },
    state: 'idle',        // 'idle', 'counting' (the 3-2-1 before the recording) or 'recording'
    box: null,            // the window's content while it is open
    name: '',             // the data-name of the slide the window is about (its element is found again each time: Undo replaces the model)
    recorder: null,
    stream: null,
    steps: [],            // the click moments marked while recording (seconds)
    startedAt: 0,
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
    ttsKept: '',          // the kept words and voice the text box was filled from (keptWords)
    ttsFor: '',           // the slide whose spoken words the text box holds (typed words stay while the window draws again)
    ttsTest: 0,           // the speech token of Test while it speaks
    translating: false,   // Translate the script is at work
    translateRun: 0,      // counts the runs of Translate the script: an old one writes nothing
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
      const url = name && editor.modelAssets()[name];
      if (!url) return 0;
      if (!mediaCaptions.cache.has(url)) { if (mediaCaptions.cache.size > 40) mediaCaptions.cache.clear(); mediaCaptions.cache.set(url, mediaCaptions.parse(mediaCaptions.textOfUrl(url))); }   // (read once: the window draws 5 times a second while recording)
      return mediaCaptions.cache.get(url).length;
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
        '<div class="narr-captions-box"><h4>' + text('editor.narrationCaptions') + '</h4><p class="narr-captions"></p>' +
        '<div class="editor-buttons narr-buttons">' + button('captions-add', 'editor.narrationCaptionsAdd') + button('captions-remove', 'editor.narrationCaptionsRemove') + '</div></div>' +
        '<div class="narr-media-box"><h4>' + text('editor.narrationMedia') + '</h4>' +
        '<select class="narr-media" data-narr-media aria-label="' + text('editor.narrationMedia') + '"><option value="duck">' + text('editor.narrationMediaDuck') + '</option><option value="pause">' + text('editor.narrationMediaPause') + '</option><option value="both">' + text('editor.narrationMediaBoth') + '</option></select></div>' +
        '<div class="narr-tts"><h4>' + text('editor.ttsHeading') + '</h4><p class="editor-note">' + text('editor.ttsIntro') + '</p>' +
        '<textarea class="text-field narr-tts-text" rows="4" spellcheck="true" aria-label="' + text('editor.ttsHeading') + '" placeholder="' + text('editor.ttsPlaceholder') + '"></textarea>' +
        '<label class="narr-tts-voice"><span>' + text('editor.ttsVoice') + '</span> <select data-narr-voice></select></label>' +
        '<p class="editor-note narr-tts-state" role="status"></p>' +
        '<div class="editor-buttons narr-buttons">' + button('tts-notes', 'editor.ttsFromNotes', 'text') + button('tts-save', 'editor.ttsSave', 'check') + button('tts-test', 'editor.ttsTest', 'play') + button('tts-translate', 'editor.ttsTranslate', 'globe') + button('tts-all', 'editor.ttsAll') + button('tts-remove', 'editor.ttsRemove', 'trash') + '</div></div></div>';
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
      this.stopTranslating();
      const box = this.box;
      speech.ready().then(() => this.voicesReady(box));   // (the voices come a moment later)
      this.watcher = new MutationObserver(() => { if (dialog.hidden) this.finish(false); });
      this.watcher.observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
      this.draw();
      this.box.querySelector(canRecordSound() ? '.narr-rec' : '[data-narr="import"]').focus();   // (the record button first, not the slide switcher)
    },
    /** The voices arrived: the voice list is filled again, the typed words stay. */
    voicesReady(box) {
      if (this.box !== box) return;
      const scene = this.sceneNow(), select = box.querySelector('[data-narr-voice]');
      if (scene) speech.fillSelect(select, this.spokenLang(), select.value || scene.getAttribute(this.at('data-narration-voice')) || '');
      this.draw();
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
      record.disabled = !canRecordSound();   // (no microphone here: the line below says what to do instead)
      if (record.dataset.shown !== shown) { record.dataset.shown = shown; record.innerHTML = counting ? '<b class="narr-count">' + this.count + '</b>' : uiIcon(recording ? 'stop' : 'mic'); }
      set('.narr-rec-label', label);
      box.querySelector('[data-narr-countin]').disabled = busy || !canRecordSound();
      box.querySelector('.mic-select').disabled = busy || !canRecordSound();
      const language = box.querySelector('[data-narr-lang]');
      if (language) { language.disabled = busy; language.value = this.lang; }   // (the take belongs to the language it began in)
      if (!recording) set('.narr-time', this.clock(counting ? 0 : length));
      set('.narr-status', counting ? ui('editor.narrationCountingIn') : recording ? ui('editor.narrationRecording') : has ? ui('editor.narrationInfo', { length: length ? this.secondsText(length) : '?' }) : ui(canRecordSound() ? 'editor.narrationNone' : 'editor.narrationNoneHere'));
      set('.narr-steps', this.note || (!total ? ui('editor.narrationNoSteps') : has || recording ? (marked.length ? ui('editor.narrationStepsInfo', { done: Math.min(marked.length, total), total, times: marked.map(time => this.secondsText(time)).join(', ') }) : ui('editor.narrationStepsNone', { total })) : ''));
      const setButton = (name, text, disabled) => { const item = box.querySelector('[data-narr="' + name + '"]'); if (text) item.querySelector('span').textContent = text; item.disabled = !!disabled; return item; };
      setButton('next-click', '', !recording || !total).hidden = !recording || !total;
      const playing = this.player && !this.player.paused, play = setButton('play', '', busy || !has);
      play.hidden = busy;   // (while recording: the live waveform alone, nothing to press by mistake)
      play.innerHTML = uiIcon(playing ? 'pause' : 'play');
      play.setAttribute('aria-label', ui(playing ? 'editor.narrationPause' : 'editor.narrationPlay'));
      box.querySelector('.narr-take').hidden = !has && !recording;
      setButton('delete', '', busy || !has).parentElement.hidden = busy;   // (Delete and Use an audio file wait until the take is over)
      box.querySelector('[data-narr="delete"]').hidden = !has;   // (round 298: Delete shows once there is a recording)
      setButton('import', '', busy);
      const cues = this.captionCount(scene), name = scene.getAttribute(this.at('data-narration'));
      set('.narr-captions', cues ? ui('editor.narrationCaptionsCount', { count: cues }) : ui('editor.narrationCaptionsNone'));
      setButton('captions-add', '', busy || !has);
      setButton('captions-remove', '', busy).hidden = !scene.hasAttribute(this.at('data-narration-captions'));   // (round 298: only when there are captions to remove)
      box.querySelector('.narr-captions-box').hidden = !has && !cues;   // (captions go with a recording: shown once there is one)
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
      this.keepTypedWords();
      this.stopPlayer();
      if (speech.speaking(this.ttsTest)) speech.stop();
      this.name = target.getAttribute('data-name');
      this.stopTranslating();
      this.note = '';
      editor.select(target);
      this.draw();
      const focused = document.activeElement;
      if (focused.disabled) this.box.querySelector('[data-narr="' + (step > 0 ? 'prev-slide' : 'next-slide') + '"]').focus();   // (the button at the end of the row: the keyboard stays in the window)
    },
    /** A button in the Narration window. */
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
      else if (what === 'tts-all') { this.keepTypedWords(); this.spokenForAll(); }
      else if (what === 'tts-remove') this.saveSpoken('');
    },

    /** The language switch: the window works on another language of the slides (the take, captions and words of that language). */
    setLanguage(code) {
      if (this.state !== 'idle') return;
      this.keepTypedWords();
      this.stopPlayer();
      if (speech.speaking(this.ttsTest)) speech.stop();
      this.lang = code;
      this.stopTranslating();
      this.note = '';
      this.ttsFor = '';
      this.draw();
    },

    /* ---- Spoken by the computer (data-narration-tts) ---- */
    /** The language the window works on (the voices of that language). */
    spokenLang() { return this.lang || editorLanguages.originalCode(); },
    /** The words and the voice the slide keeps in this language, as one text. */
    keptWords(scene) { return [scene.getAttribute(this.at('data-narration-tts')), scene.getAttribute(this.at('data-narration-voice'))].join('|'); },
    /** The spoken part of the window: the words and voice of the slide (once per slide), the voices on this device, the buttons. */
    drawSpoken(scene, busy) {
      const box = this.box, area = box.querySelector('.narr-tts-text'), select = box.querySelector('[data-narr-voice]'), lang = this.spokenLang();
      if (this.ttsFor !== this.name) {
        this.ttsFor = this.name;
        this.ttsKept = this.keptWords(scene);
        area.value = scene.getAttribute(this.at('data-narration-tts')) || '';
        speech.fillSelect(select, lang, scene.getAttribute(this.at('data-narration-voice')) || '');
      }
      const can = speech.supported(), has = scene.hasAttribute(this.at('data-narration-tts')), testing = speech.speaking(this.ttsTest);
      const notes = [speech.supported() ? speech.summary(lang) : ui('speech.unsupported')];
      if (has && scene.hasAttribute(this.at('data-narration'))) notes.push(ui('editor.ttsRecordedWins'));
      if (this.translating) notes.unshift(ui('editor.ttsTranslating'));
      box.querySelector('.narr-tts-state').textContent = notes.join(' ');
      const test = box.querySelector('[data-narr="tts-test"]');
      test.disabled = busy || !can;
      test.querySelector('span').textContent = ui(testing ? 'editor.ttsStop' : 'editor.ttsTest');
      box.querySelector('[data-narr="tts-remove"]').disabled = busy;
      box.querySelector('[data-narr="tts-remove"]').hidden = !has;   // (round 298: only when there are spoken words to remove)
      const fromNotes = box.querySelector('[data-narr="tts-notes"]');   // (round 298: an empty box on a slide with notes: making the words from the notes is the main button)
      fromNotes.classList.toggle('is-primary', !area.value.trim() && !!narrationFromNotes(this.notesOf(scene)));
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
      this.ttsTest = speech.say(words, { lang: this.spokenLang(), voice: box.querySelector('[data-narr-voice]').value, onEnd: error => { if (error && error !== 'interrupted' && error !== 'canceled') showToast(ui('speech.failed')); this.draw(); } });
      this.draw();
    },
    /** Keeps the words (and the chosen voice) on the slide; empty words remove the spoken narration. One undo step. */
    saveSpoken(words, now) {
      const text = String(words || '').split('\n').map(line => line.trim()).filter(Boolean).join('\n');
      const voice = this.box ? this.box.querySelector('[data-narr-voice]').value : '';
      const slide = this.sceneNow();
      if (!slide || (!text && !slide.hasAttribute(this.at('data-narration-tts')))) return;
      const target = this.target(), done = () => {
        if (target.name === this.name && target.lang === this.lang) this.ttsFor = '';
        this.said(ui(text ? 'editor.ttsSaved' : 'editor.ttsRemoved'));
      };
      const label = text ? 'editor.ttsHistorySave' : 'editor.ttsHistoryRemove', work = (assets, scene) => {
        if (!text) { scene.removeAttribute(this.at('data-narration-tts')); scene.removeAttribute(this.at('data-narration-voice')); return; }
        scene.setAttribute(this.at('data-narration-tts'), text);
        if (voice) scene.setAttribute(this.at('data-narration-voice'), voice); else scene.removeAttribute(this.at('data-narration-voice'));
      };
      if (!now) this.change(label, work, target, done);
      else if (this.changeNow(label, work, true)) done();   // (at once: the window goes on, or the file is saved)
    },
    /** Words typed in the box and not kept yet are kept: the window leaves this slide or language, closes, or the file is saved. */
    keepTypedWords() {
      const scene = this.box && editor.model && !editor.saving && this.state === 'idle' && this.ttsFor === this.name && this.sceneNow();
      if (!scene) return;
      const tidy = words => String(words || '').split('\n').map(line => line.trim()).filter(Boolean).join('\n');
      const words = this.box.querySelector('.narr-tts-text').value;
      const voice = this.box.querySelector('[data-narr-voice]');
      if (tidy(words) !== tidy(scene.getAttribute(this.at('data-narration-tts'))) || (tidy(words) && voice && voice.value !== (scene.getAttribute(this.at('data-narration-voice')) || ''))) this.saveSpoken(words, true);
    },
    /** A run of Translate the script belongs to the slide and language it began on: it is dropped. */
    stopTranslating() { this.translateRun++; this.translating = false; },
    /** The language the original words are in, for the Translator ("nl" of "nl-be"). */
    translateFrom() { return editorLanguages.originalCode().split('-')[0]; },
    /** Translate the script: the original's spoken words (else its notes) in the language of the window, put in the words box to check;
        Keep these words keeps them (one undo step). Each line is translated alone, so its "@2 " click mark stays. */
    async translateSpoken() {
      const scene = this.sceneNow(), lang = this.lang;
      const source = scene && (scene.getAttribute('data-narration-tts') || narrationFromNotes(this.notesOf(scene, '')));
      if (!source) { showToast(ui('editor.ttsTranslateNone')); return; }
      const run = this.translateRun = (this.translateRun || 0) + 1, current = () => run === this.translateRun;
      this.translating = true;
      this.draw();
      try {
        const lines = [];
        for (const line of source.split('\n')) {
          const found = /^(@\d+\s+)?([\s\S]*)$/.exec(line);
          if (!current()) return;
          lines.push((found[1] || '') + (await onDeviceAI.translate(found[2], this.translateFrom(), lang.split('-')[0], { chosen: true, onProgress: share => { if (current() && this.box) this.box.querySelector('.narr-tts-state').textContent = ui('editor.ttsTranslating') + ' ' + Math.round(share * 100) + '%'; } })).trim());
        }
        if (!current() || this.sceneNow() !== scene || !this.box) return;
        this.box.querySelector('.narr-tts-text').value = lines.join('\n');
        showToast(ui('editor.ttsTranslated'));
      } catch (error) {
        if (current()) showToast(aiFailedText(error));
      } finally {
        if (current()) { this.translating = false; this.draw(); }
      }
    },
    /** The speaker notes of a slide as [{ text, step }], in language `code` (default: the window's) when they are translated; bridge lines left out. */
    notesOf(scene, code = this.lang) {
      let aside = scene.querySelector('aside.speaker-notes');
      if (!aside) return [];
      const translated = code ? deckLanguages.translationOf(aside, code) : null;
      if (translated) { aside = document.createElement('aside'); aside.innerHTML = translated; }   // (an aside: bare words in it become a line)
      return noteLineNodes(wrapLooseNoteWords(aside.cloneNode(true))).filter(item => !item.hasAttribute('data-sample')).map(item => ({ text: ownNoteText(item), step: parseInt(item.getAttribute('data-note-step'), 10) || 0 })).filter(line => line.text.trim());   // (round 245: a "→ next slide" bridge line is for the presenter only: never spoken, never in a narrated copy's transcript)
    },
    /** The notes a slide can be narrated from in the window's language: none when that language has no translation of them (they would be spoken as it). */
    notesToSpeak(scene) {
      const aside = scene.querySelector('aside.speaker-notes');
      return this.lang && !(aside && deckLanguages.translationOf(aside, this.lang)) ? [] : this.notesOf(scene);
    },
    /** Make narration from notes (this slide): the notes become the words, kept at once. */
    spokenFromNotes() {
      const scene = this.sceneNow(), text = scene ? narrationFromNotes(this.notesToSpeak(scene)) : '';
      if (!text) { showToast(ui(scene && narrationFromNotes(this.notesOf(scene, '')) && this.lang ? 'editor.ttsNoTranslatedNotes' : 'editor.ttsNoNotes')); return; }
      this.box.querySelector('.narr-tts-text').value = text;
      this.saveSpoken(text);
    },
    /** Make narration from notes for every slide that has notes and no narration yet (recorded or spoken), with the chosen voice. One undo step. */
    spokenForAll() {
      const voice = this.box.querySelector('[data-narr-voice]').value;
      editor.whenModelFree().then(free => {
        if (!free) { showToast(ui('editor.narrationBusy')); return; }
        const open = editor.modelScenes().filter(scene => !scene.hasAttribute(this.at('data-narration')) && !scene.hasAttribute(this.at('data-narration-tts')));
        const slides = open.filter(scene => narrationFromNotes(this.notesToSpeak(scene)));
        const skipped = this.lang ? open.filter(scene => !slides.includes(scene) && narrationFromNotes(this.notesOf(scene, ''))).length : 0;   // (notes not translated into this language)
        const left = skipped ? ' ' + countText(skipped, 'editor.ttsAllSkippedOne', 'editor.ttsAllSkipped') : '';
        if (!slides.length) { showToast(skipped ? left.trim() : ui('editor.ttsAllNone')); return; }
        editor.nextLabel = ui('editor.ttsHistoryAll');
        try {
          editor.edit(() => slides.forEach(scene => {
            scene.setAttribute(this.at('data-narration-tts'), narrationFromNotes(this.notesToSpeak(scene)));
            if (voice) scene.setAttribute(this.at('data-narration-voice'), voice);
            editor.changedNodes.add(scene);
          }));
        } finally { editor.nextLabel = null; }
        this.ttsFor = '';
        this.draw();
        this.said(ui('editor.ttsAllDone', { count: slides.length }) + left);
      });
    },
    /** The window closed (replaced: another window took its place): a take in progress is thrown away, as with Esc; the preview stops. */
    finish(replaced) {
      if (this.watcher) { this.watcher.disconnect(); this.watcher = null; }
      this.keepTypedWords();
      if (this.state !== 'idle') { const recording = this.state === 'recording'; this.discard(); if (recording && !replaced) showToast(ui('editor.narrationDiscarded')); }
      if (speech.speaking(this.ttsTest)) speech.stop();
      this.stopPlayer();
      this.stopTranslating();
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
      this.steps = [];
      if (recorder) { recorder.discarded = true; stopRecorder(recorder); }
      microphone.close(stream);
    },

    /** The level meter stops and falls back to zero. */
    stopLevel() {
      if (this.stopMeter) { this.stopMeter(); this.stopMeter = null; }
      if (this.box) this.box.querySelector('.narr-studio').style.setProperty('--level', '0');
    },

