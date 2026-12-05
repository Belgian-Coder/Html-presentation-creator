//@ Section 16: liveCaptions, speech recognition shown as captions under the slide (Settings › Live captions).
//@ uses: CONFIG, stage, storage, showToast, ui, sync, sendToPeer, settingsPanel, readingView (from 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 05-sync, 13-settings-panel, 16c-reading-view)
//@ where: shared
  /* ---- Live captions ---- */
  const liveCaptions = {
    recognition: null,
    on: false,
    hideTimer: null,
    finalText: '',

    /** true when this browser has speech recognition. */
    isSupported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); },
    /** The language the captions listen for (saved in this browser, else the first of CONFIG.captions.languages). */
    language() {
      const saved = storage.read(CONFIG.storageKeys.captions) || {};
      return typeof saved.language === 'string' ? saved.language : CONFIG.captions.languages[0].code;
    },
    /** Keeps the chosen language and restarts the captions when they are on. */
    saveLanguage(code) {
      storage.write(CONFIG.storageKeys.captions, { language: code });
      if (this.on) { this.stop(); this.start(); }
    },

    /** Starts listening and showing what is said as captions (never in the audience window). */
    start() {
      if (this.on || sync.isAudience) return;
      if (!this.isSupported()) { showToast(ui('toast.captionsUnsupported')); return; }
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = this.recognition = new Recognition();
      recognition.lang = this.language();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.onresult = event => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) this.finalText = (this.finalText + ' ' + text).trim();
          else interim += text;
        }
        const words = (this.finalText + ' ' + interim).trim().split(/\s+/);
        this.finalText = this.finalText.split(/\s+/).slice(-CONFIG.captions.keepWords).join(' ');
        this.show(words.slice(-CONFIG.captions.showWords).join(' '));
      };
      recognition.onerror = event => {
        const messages = { 'not-allowed': 'toast.captionsNoMicrophone', 'service-not-allowed': 'toast.captionsNoMicrophone', 'audio-capture': 'toast.captionsNoMicrophone',
          network: 'toast.captionsNoInternet', 'language-not-supported': 'toast.captionsLanguage' };
        if (messages[event.error]) { this.stop(); showToast(ui(messages[event.error])); }
      };
      // it stops by itself after a pause: start again, but give up when it keeps stopping at once
      let quickEnds = 0, startedAt = performance.now();
      recognition.onend = () => {
        if (!this.on) return;
        quickEnds = performance.now() - startedAt < CONFIG.captions.quickEndMs ? quickEnds + 1 : 0;
        if (quickEnds >= CONFIG.captions.maxQuickRestarts) { this.stop(); showToast(ui('toast.captionsStopped')); return; }
        startedAt = performance.now();
        try { recognition.start(); } catch (e) { /* already started */ }
      };
      this.on = true;
      this.finalText = '';
      try { recognition.start(); } catch (e) { /* already started */ }
      settingsPanel.render();
    },
    stop() {
      this.on = false;
      if (this.recognition) {
        this.recognition.onend = null;
        try { this.recognition.stop(); } catch (e) { /* not running */ }
        this.recognition = null;
      }
      this.show('');
      if (settingsPanel.isOpen()) settingsPanel.render();
    },
    /** Shows the caption here and in the other window; it disappears after a moment of silence. */
    show(text) {
      this.display(text);
      sendToPeer('caption', { text });
    },
    /** Puts the text in the caption bar of this window (also called for a message from the other window). */
    display(text, hold) {
      readingView.caption(text, hold);   // (the reading view shows them in big type, round 34A)
      let bar = stage.querySelector('.live-captions');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'live-captions';
        stage.appendChild(bar);
      }
      bar.textContent = String(text || '');
      bar.classList.toggle('is-shown', !!text);
      clearTimeout(this.hideTimer);
      if (text && !hold) this.hideTimer = setTimeout(() => bar.classList.remove('is-shown'), CONFIG.captions.hideAfterMs);   // (hold: the narration's captions go away by themselves)
    },
  };
