//@ Section 12c: obsMarkers, retake and long-silence marks of an OBS take, kept by the presenter view and saved as a text list and as an EDL for DaVinci Resolve.
//@ uses: obsWindow, extraWindows, microphone, microphoneConstraints, audioContextClass, releaseMicrophone, titleOf, scenes, currentScene, downloadFile, outputStem, pageFileStem, fileStem, shownTitle, showToast, ui, DECK_ID
//@ where: presenter-only
  /** Finds long silences in microphone levels. The returned function takes (time in ms, level 0 to 1) and returns the silence that runs now ({ at, length } in ms), or null. A silence is quiet against the speech heard so far, lasts `least` ms, and counts only after speech. */
  function silenceTracker(least = 3000) {
    let peak = 0, since = 0, heard = false;
    return (at, level) => {
      peak = Math.max(level, peak * .999);
      if (level >= Math.max(.01, peak * .15)) {
        if (level >= .03) heard = true;
        since = 0;
        return null;
      }
      if (!heard) return null;
      if (!since) since = at;
      return at - since >= least ? { at: since, length: at - since } : null;
    };
  }
  /** The markers of the last take, by time: [{ time (s since the sync mark), kind: 'slide' | 'retake' | 'silence', name, length (s) }]. A retake stands 5 s before the key press. */
  function obsMarkerList(rows, marks, start, titleFor) {
    const last = rows.length ? rows[rows.length - 1].take : 0;
    const list = [];
    rows.filter(row => row.take === last).forEach(row => {
      const name = titleFor(row.name);
      if (!list.length || list[list.length - 1].name !== name) list.push({ time: Math.max(0, row.time), kind: 'slide', name, length: 0 });
    });
    marks.filter(mark => mark.at >= start).forEach(mark => list.push({
      time: Math.max(0, (mark.at - start) / 1000 - (mark.kind === 'retake' ? 5 : 0)), kind: mark.kind, name: '', length: (mark.length || 0) / 1000,
    }));
    return list.sort((a, b) => a.time - b.time);
  }
  /** "01:02:03", `from` hours later. */
  function markerClock(seconds, from = 0) {
    const whole = Math.floor(seconds), two = value => String(value).padStart(2, '0');
    return two(from + Math.floor(whole / 3600)) + ':' + two(Math.floor(whole / 60) % 60) + ':' + two(whole % 60);
  }
  /** One marker's words; `word(kind)` gives the word of a kind. */
  function markerWords(marker, word) {
    const what = marker.kind === 'slide' ? marker.name : word(marker.kind) + (marker.length ? ' (' + Math.round(marker.length) + ' s)' : '');
    return what.replace(/[|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  }
  function obsMarkerText(list, word) { return list.map(marker => markerClock(marker.time) + ' ' + markerWords(marker, word)).join('\n') + '\n'; }
  /** The markers as a CMX3600 EDL, for DaVinci Resolve's timeline markers (the timeline starts at 01:00:00:00). Whole seconds, so that frame 00 fits any frame rate. */
  function obsMarkerEdl(title, list, word) {
    const colours = { slide: 'ResolveColorBlue', retake: 'ResolveColorRed', silence: 'ResolveColorYellow' };
    return 'TITLE: ' + String(title || '').replace(/[\r\n]+/g, ' ') + '\nFCM: NON-DROP FRAME\n\n' + list.map((marker, at) => {
      const from = markerClock(marker.time, 1) + ':00', to = markerClock(marker.time, 1) + ':01';
      return String(at + 1).padStart(3, '0') + '  001      V     C        ' + [from, to, from, to].join(' ') +
        '\n |C:' + colours[marker.kind] + ' |M:' + markerWords(marker, word) + ' |D:1\n';
    }).join('\n');
  }
  const obsMarkers = {
    KEY: DECK_ID + '-deck.obsMarks',
    SWITCH: 'deck-tools.obsSilence',
    marks: null,     // [{ at (ms since 1970), kind, length (ms) }]
    start: 0,        // the take that is listened to
    listening: null, // { stream, context }
    opening: false,

    all() {
      if (!this.marks) { try { this.marks = JSON.parse(sessionStorage.getItem(this.KEY)); } catch (e) { /* storage blocked */ } }
      return this.marks || (this.marks = []);
    },
    /** Adds a mark, or makes the one that began at the same moment longer. */
    put(mark) {
      const marks = this.all(), same = marks.find(item => item.at === mark.at && item.kind === mark.kind);
      if (same) same.length = mark.length; else marks.push(mark);
      try { sessionStorage.setItem(this.KEY, JSON.stringify(marks)); } catch (e) { /* kept in this window */ }
    },
    /** `A`: this went wrong, again. True when an OBS window is open, so the key is taken. */
    retake() {
      if (!extraWindows.of('obs').length) return false;
      const log = obsWindow.peer();
      if (!log) { showToast(ui('obs.noMark')); return true; }
      this.put({ at: Date.now(), kind: 'retake' });
      showToast(ui('obs.retaken', { count: this.all().filter(mark => mark.kind === 'retake' && mark.at >= log.start).length }));
      return true;
    },
    findsSilences() { try { return localStorage.getItem(this.SWITCH) !== 'off'; } catch (e) { return true; } },
    toggleSilences() {
      try { localStorage.setItem(this.SWITCH, this.findsSilences() ? 'off' : 'on'); } catch (e) { /* storage blocked */ }
      const log = obsWindow.peer();
      if (!this.findsSilences()) this.stop();
      else if (log) this.listen(log.start);
    },
    /** Called with each word of the OBS window: a new take starts the listening. */
    onTake(start) { if (start !== this.start) this.listen(start); },
    async listen(start) {
      this.start = start;
      if (this.listening || this.opening || !this.findsSilences() || !extraWindows.of('obs').length) return;
      this.opening = true;
      let stream = null;
      try {
        const chosen = microphone.saved(), audio = Object.assign(microphoneConstraints(chosen && chosen.id, false).audio, { noiseSuppression: false, autoGainControl: false });
        stream = await navigator.mediaDevices.getUserMedia({ audio });
        if (!this.findsSilences() || !extraWindows.of('obs').length) { releaseMicrophone(stream); return; }
        const context = new (audioContextClass())(), source = context.createMediaStreamSource(stream);
        const node = context.createScriptProcessor(4096, 1, 1);   // (runs with the sound, so a covered window is not slowed down)
        let track = silenceTracker(), of = this.start;
        node.onaudioprocess = event => {
          if (!extraWindows.of('obs').length) { this.stop(); return; }
          if (of !== this.start) { of = this.start; track = silenceTracker(); }
          const data = event.inputBuffer.getChannelData(0);
          let sum = 0;
          for (let at = 0; at < data.length; at++) sum += data[at] * data[at];
          const quiet = track(Date.now(), Math.sqrt(sum / data.length));
          if (quiet) this.put({ at: quiet.at, kind: 'silence', length: quiet.length });
        };
        source.connect(node);
        node.connect(context.destination);
        context.resume().catch(() => {});
        this.listening = { stream, context, node };
      } catch (e) {
        if (stream) releaseMicrophone(stream);
        showToast(ui('obs.silenceNoMic'));
      } finally { this.opening = false; }
    },
    stop() {
      const now = this.listening;
      if (!now) return;
      this.listening = null;
      now.node.onaudioprocess = null;
      releaseMicrophone(now.stream);
      now.context.close().catch(() => {});
    },
    /** Saves the last take's markers: a text list and an EDL. */
    save() {
      const log = obsWindow.peer();
      if (!log) return;
      const titleFor = name => titleOf(scenes.find(scene => scene.dataset.name === name) || currentScene());
      const list = obsMarkerList(log.rows, this.all(), log.start, titleFor), word = kind => ui('obs.marker.' + kind);
      const stem = outputStem(pageFileStem() || fileStem(shownTitle()), 'markers');
      downloadFile(stem + '.txt', obsMarkerText(list, word), 'text/plain');
      downloadFile(stem + '.edl', obsMarkerEdl(shownTitle(), list, word), 'text/plain');
    },
  };
