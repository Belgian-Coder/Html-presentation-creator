//@ Section 16 (part 2): transcriptKeeper, a take's subtitles, the talk's end, the presenter view's row and the Settings switches.
//@ inside: const transcriptKeeper = { ... } (from 16-transcript-keeper; the object ends here)
//@ uses: transcriptKeeper, ui, sync, liveCaptions, settingsPanel, presenter, talkEnd, byId, showToast, downloadFile, outputStem, zipTextFiles, transcriptForTake, transcriptLanguages, subtitleCues, subtitleVtt (from 16-transcript-keeper, 04-texts, 05-sync, 16-live-captions, 13-settings-panel, 08-talk-end, 03-helpers, 13-files-import, 03d-zip, 16-transcript-helpers)
//@ where: shared
    /* ---- Re-use: a take's subtitles ---- */
    /** After Record a take saved its video (`stem`: the video's file name without extension): when transcripts were kept while it recorded, a message offers their subtitles timed to the video. */
    async offerForTake(segments, stem) {
      await this.cut();   // (the words said last are in it too, translated)
      if (this.session) await this.session.writes;   // (and stored: the length of the transcript counts them)
      const ranges = [];
      for (const segment of segments) {
        const ms = Math.max(0, Number(segment.ms) || 0), end = segment.cut == null ? ms : Math.max(0, Math.min(ms, segment.cut));
        if (!end) continue;
        const start = Number(segment.at) || 0;
        let stop = start + end;
        for (const [pause, length] of segment.pauses || []) if (pause < end) stop += length;
        ranges.push({ start, stop });
      }
      const lines = [];
      let lang = '';
      for (const item of await this.stored()) {
        if (!ranges.some(({ start, stop }) => item.at < stop && item.at + item.ms > start)) continue;
        if (lang && item.lang !== lang) continue;
        const recorded = transcriptForTake(await this.linesOf(item), item.at, segments);
        if (!recorded.length) continue;   // (the transcript may fall entirely inside a pause)
        lang = item.lang;
        lines.push(...recorded);
      }
      if (!lines.length) return;
      const codes = transcriptLanguages(lines, lang), files = codes.map(code => ({ name: stem + '.' + code + '.vtt', text: subtitleVtt(subtitleCues(lines, code, lang), code) }));
      showToast(ui('subs.takeFound', { languages: codes.map(code => code.toUpperCase()).join(', ') }), null, { label: ui('subs.takeSave'), run: () => {
        if (files.length === 1) downloadFile(files[0].name, files[0].text, 'text/vtt');
        else downloadFile(outputStem(stem, 'subtitles') + '.zip', zipTextFiles(files), 'application/zip');
      } });
    },

    /** Subtitles of the words said since `start` (a clock time, the OBS sync mark), 0:00 at that moment: every language as .srt. */
    async saveFromMark(start, stem) {
      await this.cut();
      if (this.session) await this.session.writes;
      const lines = [], segments = [{ at: start, ms: Math.max(0, Date.now() - start) }];
      let lang = '';
      for (const item of await this.stored()) {
        if (item.at + item.ms < start) continue;
        lang = lang || item.lang;
        if (item.lang === lang) lines.push(...transcriptForTake(await this.linesOf(item), item.at, segments));
      }
      if (!lines.length) { showToast(ui('subs.nothing')); return; }
      const files = transcriptLanguages(lines, lang).map(code => ({ name: stem + '.' + code + '.srt', text: subtitleSrt(subtitleCues(lines, code, lang)) }));
      if (files.length === 1) downloadFile(files[0].name, files[0].text, 'text/plain');
      else downloadFile(stem + '.zip', zipTextFiles(files), 'application/zip');
      showToast(ui('obs.subtitlesSaved'));
    },

    /* ---- The talk's end and the presenter view ---- */
    /** The closing grid opened: with a transcript kept, a message offers Export subtitles… (in the presenting window, never the audience's). */
    talkEnded() {
      const session = this.session;
      if (sync.isAudience || !session) return;
      this.tick();
      this.cut(liveCaptions.on);   // (still listening: words being said start the next line)
      if (!session.seq) return;
      const count = session.seq;
      session.ended = true;   // (the talk is over: the transcript is no longer unfinished, until new words are heard)
      if (session.ready) this.journal(session);
      this.render();
      showToast(ui(count === 1 ? 'subs.endedOne' : 'subs.ended', { count }), null, { label: ui('subs.export'), run: () => this.exportLatest() });
    },
    /** The presenter view's transcript row (after the captions row): the microphone mark, the lines kept, Transcripts… and Export subtitles…. */
    setUpPanel(panel) {
      const captions = panel.querySelector('.presenter-captions-row');
      if (!captions || panel.querySelector('.presenter-transcript-row')) return;
      const row = document.createElement('div');
      row.className = 'presenter-stage-row presenter-transcript-row';
      row.hidden = true;
      row.innerHTML = '<span class="presenter-prompter-label"></span><span class="transcript-mic" role="status"><i aria-hidden="true"></i><span></span></span><button type="button" class="transcript-open"></button><button type="button" class="transcript-export"></button>';
      row.querySelector('.presenter-prompter-label').textContent = ui('subs.rowLabel');
      row.querySelector('.transcript-open').textContent = ui('subs.open');
      row.querySelector('.transcript-export').textContent = ui('subs.export');
      row.querySelector('.transcript-open').addEventListener('click', event => { event.currentTarget.blur(); this.openList(); });
      row.querySelector('.transcript-export').addEventListener('click', event => { event.currentTarget.blur(); this.exportLatest(); });
      captions.after(row);
      this.rendered = '';
      this.render();
    },
    /** Draws the presenter view's row and the Settings switches in their state. */
    render() {
      if (settingsPanel.isOpen()) this.renderSettings();
      const row = presenter.panel && presenter.panel.querySelector('.presenter-transcript-row');
      if (!row) return;
      const count = this.session ? this.session.seq + (this.line ? 1 : 0) : 0, listening = liveCaptions.on && (!!this.session || !this.shown());
      const key = [listening, this.shown(), count, !!talkEnd.element, !!(this.session && this.session.lost)].join('|');
      if (key === this.rendered) return;
      this.rendered = key;
      row.hidden = !listening && !(talkEnd.element && count);
      const mic = row.querySelector('.transcript-mic');
      mic.classList.toggle('is-on', liveCaptions.on);
      mic.lastChild.textContent = [liveCaptions.on ? ui(this.shown() ? 'subs.listeningShown' : 'subs.listening') : '', this.session ? ui(count === 1 ? 'subs.linesOne' : 'subs.lines', { count }) : '', this.session && this.session.lost ? ui('subs.notKeptRow') : ''].filter(Boolean).join(' · ');
      row.querySelector('.transcript-export').hidden = !count;
    },

    /* ---- Settings › Live captions ---- */
    /** Wires the two switches and Transcripts… (once). */
    wireSettings() {
      byId('captionsShow').addEventListener('change', event => this.setShown(event.target.checked));
      byId('transcriptKeep').addEventListener('change', event => this.setWanted(event.target.checked));
      byId('btnTranscripts').addEventListener('click', () => this.openList());
    },
    /** Shows the switches as chosen. */
    renderSettings() {
      const show = byId('captionsShow'), keep = byId('transcriptKeep');
      if (!show || !keep) return;
      show.checked = this.shown();
      keep.checked = this.wanted();
      show.disabled = keep.disabled = !liveCaptions.isSupported();
    },
  };
