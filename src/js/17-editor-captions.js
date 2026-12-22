//@ Section 17: editorCaptions and captionEditor (captions of video and sound).
//@ uses: editor, editorCanvas, showToast, mediaCaptions, escapeHtml, CONFIG, stage, addAsset (from 17-editor-core-editor, 18-editor-canvas, 03c-interface, 07-components-media, 03-helpers, 01-config, 02-state, 15-images)
//@ where: editor-only
  /* ---- Captions… (Element tab of a video or sound) ----
     A .vtt or .srt file chosen here is read by mediaCaptions.parse (tags stripped) and kept as a clean WebVTT file in the
     ASSETS block (img/<slide>-<file>.vtt), named by a <track kind="captions" data-asset="…"> inside the video or sound.
     Choosing again replaces it; Remove captions takes the track away (the file leaves the presentation when it is saved).
     Each is one undo step. While presenting: C or CC (mediaCaptions, section 7); the reading version lists a transcript. */
  const editorCaptions = {
    /** The video or sound of a selected block (null when it is something else). */
    mediaOf(element) {
      const kind = element ? editorCanvas.kindOf(element) : '';
      return kind === 'video' || kind === 'sound' ? (element.matches('video, audio') ? element : element.querySelector('video, audio')) : null;
    },
    /** The Captions part of the Element tab: what the media has, and the buttons. */
    sectionHtml(media) {
      const track = media.querySelector(':scope > track[data-asset]');
      const count = track ? mediaCaptions.cuesOfTrack(track, editor.modelAssets()).length : 0;
      return '<h4 data-ui="editor.captionsSection"></h4>' +
        '<p class="editor-note">' + escapeHtml(count ? ui('editor.captionsHave', { count }) : ui('editor.captionsNone')) + '</p>' +
        '<div class="editor-buttons">' + (track ? '<button data-action="captions-edit" data-ui="cmd.captionsEdit"></button>' : '') +   //
        '<button data-action="captions" data-ui="' + (track ? 'editor.captionsReplace' : 'editor.captionsButton') + '"></button>' +
        (track ? '<button data-action="captions-remove" data-ui="editor.captionsRemove"></button>' : '') + '</div>' +
        (track ? this.placeHtml(media) : '') +
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.captionsNote')) + '</p>';
    },
    /** Caption place: below the media (the default when it fits), the top or the bottom of the slide, kept as data-caption-place on the media; and the switch of the long-cue preview on the canvas. */
    placeHtml(media) {
      const current = media.getAttribute('data-caption-place') || '';
      const option = (value, label) => '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>';
      return editor.field('editor.captionsPlace', '<select data-element-field="captionPlace">' + option('', 'editor.captionsPlaceAuto') + option('below', 'editor.captionsPlaceBelow') + option('top', 'editor.captionsPlaceTop') + option('bottom', 'editor.captionsPlaceBottom') + '</select>', ui('editor.captionsPlaceNote')) +
        '<label class="editor-check"><input type="checkbox" data-caption-preview' + (this.preview ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.captionsPreview')) + '</span></label>';
    },
    preview: true,   // a long caption is drawn on the canvas at the chosen place (never saved)
    /** The preview switch was clicked. */
    setPreview(on) { this.preview = !!on; editorCanvas.drawSelection(); },
    /** The long-cue preview: a real caption box in the canvas overlay (not part of the slide) at the place the media's choice gives, with its longest cue (or a sample). */
    drawPreview() {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      overlay.querySelectorAll('.editor-caption-preview').forEach(old => old.remove());
      const selected = editorCanvas.selected, media = this.mediaOf(selected);
      if (!media || !this.preview || !editorCanvas.scene || !editorCanvas.scene.contains(selected)) return;
      const track = media.querySelector(':scope > track[data-asset]');
      if (!track) return;
      const cues = mediaCaptions.cuesOfTrack(track, editor.modelAssets()).map(cue => cue.text).filter(Boolean);
      let words = cues.reduce((best, text) => text.length > best.length ? text : best, '');
      if (words.length < 70) words = ui('editor.captionsPreviewSample');
      words = words.replace(/\s+/g, ' ').slice(0, 300);
      const box = document.createElement('div');
      box.className = 'media-captions is-shown editor-caption-preview';
      box.setAttribute('aria-hidden', 'true');
      const line = document.createElement('span');
      line.textContent = words;
      box.appendChild(line);
      box.toggleAttribute('data-long', words.length > 180);
      overlay.appendChild(box);
      const measure = width => { box.style.setProperty('--cap-w', Math.round(width) + 'px'); return { width: box.offsetWidth, height: box.offsetHeight }; };
      mediaCaptions.setSpot(box, mediaCaptions.spot(media.getAttribute('data-caption-place') || '', editorCanvas.boxInStage(selected), { width: CONFIG.stage.width, height: CONFIG.stage.height }, measure));
    },
    /** Captions…: the file chooser, then the file is read and kept. */
    choose(media) {
      if (!media) return;
      showToast(ui('editor.captionsChoose'));
      editorCanvas.pickFile('.vtt,.srt,text/vtt,application/x-subrip,text/plain', file => this.take(media, file));
    },
    /** The chosen file: read, checked for cues, then kept. */
    take(media, file) {
      if (file.size > mediaCaptions.MAX_BYTES) { showToast(ui('editor.captionsTooBig', { file: file.name })); return; }
      file.text().then(text => {
        const cues = mediaCaptions.parse(text);
        if (!cues.length) { showToast(ui('editor.captionsEmpty', { file: file.name })); return; }
        editor.whenModelFree().then(free => { if (free) this.apply(media, file.name, cues); else showToast(ui('editor.captionsBusy')); });
      }).catch(() => showToast(ui('editor.captionsEmpty', { file: file.name })));
    },
    /** The cues become the media's captions (one undo step). */
    apply(media, fileName, cues) {
      if (!media.isConnected) return;
      this.change(ui('editor.historyCaptions'), () => this.setTrack(media, fileName, cues));
      showToast(ui('editor.captionsAdded', { count: cues.length }));
    },
    /** Inside a change: the cues are kept as a WebVTT file in the ASSETS block and named by the media's one <track> (an old track goes). */
    setTrack(media, fileName, cues) {
      const assets = editor.modelAssets();
      const dataUrl = mediaCaptions.dataUrlOf(mediaCaptions.toVtt(cues));
      const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + fileName.replace(/\.[^.]+$/, ''));
      writeAssetsOf(editor.model, assets);
      media.querySelectorAll(':scope > track').forEach(old => old.remove());
      const track = document.createElement('track');
      track.setAttribute('kind', 'captions');
      track.setAttribute('srclang', (editor.model.documentElement.getAttribute('lang') || 'en').slice(0, 2).toLowerCase());
      track.setAttribute('label', ui('editor.captionsLabel'));
      track.setAttribute('data-asset', name);
      track.setAttribute('src', dataUrl);
      media.appendChild(track);
    },
    /** Remove captions (one undo step). */
    remove(media) {
      if (!media || !media.querySelector(':scope > track')) return;
      this.change(ui('editor.historyCaptionsRemove'), () => media.querySelectorAll(':scope > track').forEach(old => old.remove()));
      showToast(ui('editor.captionsRemoved'));
    },
    /** `work` on the canvas as one undo step named `label`; the slide is drawn again from the file. */
    change(label, work) {
      editor.nextLabel = label;
      try { editorCanvas.change(work, { rerender: true }); } finally { editor.nextLabel = null; }
    },
  };

  /* ---- Edit captions… (Element tab of a video or sound that has captions; Insert menu) ----
     A window lists every caption: its start, end and words, one row each. Words and times can be changed, a caption deleted,
     a new one added at the play time of the clip (the window has its own copy of the clip to play; the slide's own clip is not
     touched) and any caption played from its start (it stops at its end). The times are checked when you save: two times like
     01:02.500, the end after the start, some words. The captions are sorted by start time. Save keeps them as the clip's one
     captions file (editorCaptions.setTrack) in one undo step. Esc or Cancel changes nothing. */
  const captionEditor = {
    media: null,     // the video or sound whose captions are edited
    player: null,    // the copy of the clip in the window
    stopAt: null,    // seconds: a caption played from its row pauses the clip here
    first: [],       // the captions when the window opened, [start, end, words] each (to see whether anything changed)
    box: null,       // the content of the window

    /** "01:02.500" for a time in seconds (the hours only when there are some). */
    timeText(seconds) { return mediaCaptions.stamp(Math.max(0, seconds)).replace(/^00:/, ''); },
    /** Seconds for "01:02.500", "1:02", "1:02:03.5" or "62.5"; NaN for anything else. */
    readTime(value) {
      const text = String(value).trim().replace(',', '.');
      let found = /^(\d+(?:\.\d+)?)$/.exec(text);
      if (found) return Number(found[1]);
      found = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(text);
      return found && Number(found[3]) < 60 && Number(found[2]) < 60 ? Number(found[1] || 0) * 3600 + Number(found[2]) * 60 + Number(found[3]) : NaN;
    },
    /** The words of a row as the file keeps them: lines trimmed, none empty, no "-->" (it would start a new cue). */
    cleanWords(value) {
      return String(value).split('\n').map(line => line.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n').replace(/-->/g, '->').slice(0, mediaCaptions.MAX_CHARS);
    },
    /** The rows of the captions list in the open window. */
    rows() { return this.box ? Array.from(this.box.querySelectorAll('.capedit-list > li')) : []; },
    /** The field `name` (start, end, text) of a captions row. */
    field(row, name) { return row.querySelector('[data-field="' + name + '"]'); },

    /** The window for the captions of `media`. */
    open(media) {
      if (!media) return;
      const track = media.querySelector(':scope > track[data-asset]');
      const cues = track ? mediaCaptions.cuesOfTrack(track, editor.modelAssets()) : [];
      if (!cues.length) { showToast(ui('capEdit.none')); return; }
      editorCanvas.finishTyping();
      if (!media.paused) media.pause();
      this.media = media;
      this.stopAt = null;
      this.first = cues.map(cue => [cue.start, cue.end, cue.text]);
      const dialog = editor.openDialog(ui('capEdit.title'), { icon: 'text' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="capedit"><p class="editor-note capedit-intro"></p><div class="capedit-player-box"></div>' +
        '<div class="capedit-bar"><button type="button" data-cap="add"></button><span class="capedit-now"></span></div>' +
        '<ol class="capedit-list"></ol><p class="editor-note capedit-status" role="status" aria-live="polite"></p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary" data-cap="save"></button></div></div>';
      const box = this.box = grid.querySelector('.capedit');
      box.querySelector('.capedit-intro').textContent = ui('capEdit.intro');
      box.querySelector('[data-cap="add"]').textContent = ui('capEdit.add');
      box.querySelector('[data-cap="save"]').textContent = ui('capEdit.save');
      const holder = box.querySelector('.capedit-player-box');
      if (media.currentSrc || media.getAttribute('src')) this.addPlayer(media, holder);
      else { holder.hidden = true; box.querySelector('[data-cap="add"]').disabled = true; }
      const list = box.querySelector('.capedit-list');
      cues.forEach(cue => list.appendChild(this.makeRow(cue)));
      this.renumber();
      this.showTime();
      this.checkAll();
      box.addEventListener('click', event => this.onClick(event));
      box.addEventListener('change', event => this.onChange(event));
      box.addEventListener('input', event => this.onInput(event));
      box.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); this.save(); } });
      new MutationObserver((records, observer) => { if (dialog.hidden) { observer.disconnect(); this.finish(); } }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
    },
    /** A copy of the clip with its own controls, and the caption over it as viewers will see it, in `holder`. */
    addPlayer(media, holder) {
      const source = media.currentSrc || media.getAttribute('src');
      const player = this.player = document.createElement(media.matches('video') ? 'video' : 'audio');
      player.className = 'capedit-player';
      player.controls = true;
      player.preload = 'metadata';
      player.setAttribute('playsinline', '');
      player.setAttribute('aria-label', ui('capEdit.player'));
      player.src = source;
      player.addEventListener('timeupdate', () => this.tick());
      ['seeked', 'loadedmetadata', 'play'].forEach(name => player.addEventListener(name, () => this.showTime()));
      player.addEventListener('loadedmetadata', () => this.checkAll());   // (now the length is known: a caption that starts after the end is flagged)
      ['pause', 'ended'].forEach(name => player.addEventListener(name, () => { this.stopAt = null; this.showTime(); }));
      holder.appendChild(player);
      const overlay = document.createElement('div');   // the caption as viewers will see it over the clip, at the play time
      overlay.className = 'capedit-overlay' + (media.matches('video') ? '' : ' is-audio') + (media.getAttribute('data-caption-place') === 'top' ? ' is-top' : '');
      overlay.setAttribute('aria-hidden', 'true');
      holder.appendChild(overlay);
    },
    /** The window closed: the copy of the clip stops and goes. */
    finish() {
      if (this.player) { this.player.pause(); this.player.removeAttribute('src'); this.player.load(); }
      this.player = this.box = this.media = null;
      this.stopAt = null;
    },
    /** One row: number, start, end, words, Play and Delete. */
    makeRow(cue) {
      const row = document.createElement('li');
      row.className = 'capedit-row';
      row.innerHTML = '<b class="capedit-number"></b>' +
        '<label class="capedit-time"><span data-t="start"></span><input type="text" inputmode="text" autocomplete="off" spellcheck="false" data-field="start"></label>' +
        '<label class="capedit-time"><span data-t="end"></span><input type="text" inputmode="text" autocomplete="off" spellcheck="false" data-field="end"></label>' +
        '<label class="capedit-words"><span data-t="words"></span><textarea rows="2" maxlength="' + mediaCaptions.MAX_CHARS + '" data-field="text"></textarea></label>' +
        '<div class="capedit-actions"><button type="button" data-cap="play"></button><button type="button" data-cap="delete"></button></div>' +
        '<p class="capedit-error" role="alert" hidden></p><p class="capedit-warn" role="status" hidden></p>';
      row.querySelector('[data-t="start"]').textContent = ui('capEdit.start');
      row.querySelector('[data-t="end"]').textContent = ui('capEdit.end');
      row.querySelector('[data-t="words"]').textContent = ui('capEdit.words');
      row.querySelector('[data-cap="play"]').textContent = ui('capEdit.play');
      row.querySelector('[data-cap="delete"]').textContent = ui('capEdit.delete');
      this.field(row, 'start').value = this.timeText(cue.start);
      this.field(row, 'end').value = this.timeText(cue.end);
      this.field(row, 'text').value = cue.text;
      return row;
    },
    /** The numbers of the rows, the names the screen reader hears and the count line. */
    renumber() {
      const rows = this.rows();
      rows.forEach((row, at) => {
        const number = at + 1;
        row.querySelector('.capedit-number').textContent = number + '.';
        this.field(row, 'start').setAttribute('aria-label', ui('capEdit.rowStart', { number }));
        this.field(row, 'end').setAttribute('aria-label', ui('capEdit.rowEnd', { number }));
        this.field(row, 'text').setAttribute('aria-label', ui('capEdit.rowWords', { number }));
        row.querySelector('[data-cap="play"]').setAttribute('aria-label', ui('capEdit.rowPlay', { number }));
        row.querySelector('[data-cap="delete"]').setAttribute('aria-label', ui('capEdit.rowDelete', { number }));
      });
      this.setStatus(this.countText(), false);
    },
    /** The count line, with how many captions have a warning. */
    countText() {
      const warned = this.box ? this.box.querySelectorAll('.capedit-row.has-warn').length : 0;
      const count = this.rows().length;
      return ui(count === 1 ? 'capEdit.countOne' : 'capEdit.count', { count }) + (warned ? ' ' + ui('capEdit.warnings', { count: warned }) : '');
    },
    /** The status line under the list: `words`, marked as a problem when `bad`. */
    setStatus(words, bad) {
      const line = this.box && this.box.querySelector('.capedit-status');
      if (!line) return;
      line.textContent = words;
      line.classList.toggle('is-bad', !!bad);
    },
    /** The play time of the clip, in the line beside the Add button. */
    showTime() {
      const now = this.box && this.box.querySelector('.capedit-now');
      if (now) now.textContent = this.player ? ui('capEdit.now', { time: this.timeText(this.player.currentTime || 0) }) : '';
      this.showCaption();
    },
    /** The words of the captions in the rows (as they are written now) that are on at the play time, over the clip. */
    showCaption() {
      const over = this.box && this.box.querySelector('.capedit-overlay');
      if (!over) return;
      const time = this.player ? this.player.currentTime || 0 : 0;
      const words = this.rows().map(row => this.read(row)).filter(reading => !reading.error && time >= reading.start && time < reading.end).map(reading => reading.words).join('\n');
      over.replaceChildren(...words.split('\n').filter(Boolean).map(line => { const part = document.createElement('span'); part.textContent = line; return part; }));
      over.classList.toggle('is-shown', !!words);
    },
    /** The length of the clip in seconds (its copy in the window, else the slide's clip), 0 while it is not known. */
    lengthOfClip() {
      const own = this.player && Number.isFinite(this.player.duration) ? this.player.duration : 0;
      return own > 0 ? own : (this.media && Number.isFinite(this.media.duration) && this.media.duration > 0 ? this.media.duration : 0);
    },
    /** While the clip plays: a caption started from its row stops at its end. */
    tick() {
      if (this.player && this.stopAt !== null && this.player.currentTime >= this.stopAt) { this.player.pause(); this.stopAt = null; }
      this.showTime();
    },
    /** What a row says: { start, end, words } in seconds and plain text, and `error` (an interface key) with the `field` to fix. */
    read(row) {
      const startField = this.field(row, 'start'), endField = this.field(row, 'end'), wordsField = this.field(row, 'text');
      const start = this.readTime(startField.value), end = this.readTime(endField.value), words = this.cleanWords(wordsField.value);
      const result = { start: Math.round(start * 1000) / 1000, end: Math.round(end * 1000) / 1000, words, error: '', field: null };
      if (!Number.isFinite(start)) { result.error = 'capEdit.errTime'; result.field = startField; }
      else if (!Number.isFinite(end)) { result.error = 'capEdit.errTime'; result.field = endField; }
      else if (end <= start) { result.error = 'capEdit.errOrder'; result.field = endField; }
      else if (!words) { result.error = 'capEdit.errText'; result.field = wordsField; }
      return result;
    },
    /** Marks a row red with its message (or clears it); returns the row's reading. */
    check(row) {
      const result = this.read(row);
      const length = this.lengthOfClip();
      if (!result.error && length > 0 && result.start >= length) { result.error = 'capEdit.errBeyond'; result.field = this.field(row, 'start'); result.vars = { length: this.timeText(length) }; }   // (nobody would ever see it)
      const message = row.querySelector('.capedit-error');
      row.classList.toggle('is-bad', !!result.error);
      message.hidden = !result.error;
      message.textContent = result.error ? ui(result.error, result.vars) : '';
      const warnings = result.error ? [] : this.warningsOf(row, result);
      const warn = row.querySelector('.capedit-warn');
      warn.replaceChildren(...warnings.map(text => { const line = document.createElement('span'); line.textContent = text; return line; }));
      warn.hidden = !warnings.length;
      row.classList.toggle('has-warn', warnings.length > 0);
      ['start', 'end', 'text'].forEach(name => { const field = this.field(row, name); if (field === result.field) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid'); });
      return result;
    },
    /** What looks wrong but is allowed: the caption starts before an earlier one ends (both show together), or it reads too fast (over 20 characters a second). */
    warningsOf(row, result) {
      const warnings = [], rows = this.rows(), at = rows.indexOf(row);
      const earlier = rows.slice(0, at).map((other, index) => ({ number: index + 1, start: this.readTime(this.field(other, 'start').value), end: this.readTime(this.field(other, 'end').value) }))
        .filter(item => Number.isFinite(item.start) && Number.isFinite(item.end) && item.start < result.end && item.end > result.start + 0.001);
      if (earlier.length) warnings.push(ui('capEdit.warnOverlap', { number: earlier[earlier.length - 1].number }));
      const speed = result.words.replace(/\s+/g, ' ').length / (result.end - result.start);
      if (speed > this.MAX_SPEED) warnings.push(ui('capEdit.warnFast', { speed: Math.round(speed), max: this.MAX_SPEED }));
      return warnings;
    },
    MAX_SPEED: 20,   // characters a second that people can still read
    /** Every row that has no error of its own is checked again (the length of the clip, the neighbours and the warnings change with any edit). */
    checkAll() {
      this.rows().forEach(row => { if (!this.read(row).error) this.check(row); });
      this.setStatus(this.countText(), false);
      this.showCaption();
    },
    /** A button in the captions window: add a caption, save, play or delete a row. */
    onClick(event) {
      const button = event.target.closest('[data-cap]');
      if (!button || !this.box || !this.box.contains(button)) return;
      const row = button.closest('.capedit-row'), what = button.dataset.cap;
      if (what === 'add') this.addAtPlayTime();
      else if (what === 'save') this.save();
      else if (what === 'play' && row) this.playRow(row);
      else if (what === 'delete' && row) this.deleteRow(row);
    },
    /** A time field was changed: it is written the standard way, the row checked, the rows sorted. */
    onChange(event) {
      const input = event.target.closest('.capedit-time input');
      if (!input) return;
      const row = input.closest('.capedit-row'), seconds = this.readTime(input.value);
      if (Number.isFinite(seconds)) input.value = this.timeText(seconds);
      this.check(row);
      this.sortRows();
      this.checkAll();
    },
    /** Typing in a row that was marked: the mark goes as soon as the row is right. */
    onInput(event) {
      const row = event.target.closest('.capedit-row');
      if (row && row.classList.contains('is-bad')) this.check(row);
      else if (row && !this.read(row).error) { this.check(row); this.showCaption(); }   // (the speed and the words over the clip follow the typing)
    },
    /** The rows by start time (only when every start is a time; equal starts keep their order). */
    sortRows() {
      const rows = this.rows(), starts = rows.map(row => this.readTime(this.field(row, 'start').value));
      if (starts.some(value => !Number.isFinite(value))) return;
      const order = rows.map((row, at) => ({ row, start: starts[at], at })).sort((a, b) => a.start - b.start || a.at - b.at);
      if (order.every((item, at) => item.row === rows[at])) return;
      const focused = document.activeElement, list = rows[0].parentElement;
      order.forEach(item => list.appendChild(item.row));
      if (focused && focused.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
      this.renumber();
    },
    /** A new caption at the play time of the clip: two seconds long (shorter where the next caption starts), its words to be typed. */
    addAtPlayTime() {
      if (!this.box) return;
      const start = Math.round((this.player ? this.player.currentTime || 0 : 0) * 1000) / 1000;
      const duration = this.player && Number.isFinite(this.player.duration) ? this.player.duration : Infinity;
      const rows = this.rows(), starts = rows.map(row => this.readTime(this.field(row, 'start').value));
      let end = start + 2;
      const next = starts.filter(value => Number.isFinite(value) && value > start + 0.2).sort((a, b) => a - b)[0];
      if (next !== undefined) end = Math.min(end, next);
      if (end > duration && duration > start) end = duration;
      if (end <= start) end = start + 1;
      const row = this.makeRow({ start, end: Math.round(end * 1000) / 1000, text: '' });
      const after = starts.findIndex(value => Number.isFinite(value) && value > start);
      const list = this.box.querySelector('.capedit-list');
      list.insertBefore(row, after >= 0 ? rows[after] : null);
      this.renumber();
      row.scrollIntoView({ block: 'nearest' });
      this.field(row, 'text').focus();
    },
    /** Plays the clip from the start of a caption to its end. */
    playRow(row) {
      if (!this.player) { showToast(ui('capEdit.noPlayer')); return; }
      const result = this.check(row);
      const start = this.readTime(this.field(row, 'start').value), end = this.readTime(this.field(row, 'end').value);
      if (!Number.isFinite(start)) { if (result.field) result.field.focus(); return; }
      this.stopAt = Number.isFinite(end) && end > start ? end : start + 3;
      this.player.currentTime = start;
      const started = this.player.play();
      if (started && started.catch) started.catch(() => { this.stopAt = null; showToast(ui('capEdit.noPlayer')); });
    },
    /** Takes a caption out of the list (it stays in the file until Save). */
    deleteRow(row) {
      const rows = this.rows(), at = rows.indexOf(row), neighbour = rows[at + 1] || rows[at - 1];
      row.remove();
      this.renumber();
      this.checkAll();
      const target = neighbour ? neighbour.querySelector('[data-cap="delete"]') : this.box.querySelector('[data-cap="add"]');
      if (target && !target.disabled) target.focus(); else this.box.querySelector('[data-cap="save"]').focus();
    },
    /** Save: every row checked (the first wrong one is shown), then the captions are kept as one undo step. */
    save() {
      if (!this.box || !this.media) return;
      const readings = this.rows().map(row => this.check(row));
      const wrong = readings.filter(reading => reading.error);
      if (wrong.length) { this.setStatus(ui('capEdit.fixFirst', { count: wrong.length }), true); wrong[0].field.focus(); return; }
      if (!readings.length) { this.setStatus(ui('capEdit.empty'), true); return; }
      const cues = readings.map(reading => ({ start: reading.start, end: reading.end, text: reading.words })).sort((a, b) => a.start - b.start);
      const same = cues.length === this.first.length && cues.every((cue, at) => Math.round(cue.start * 1000) === Math.round(this.first[at][0] * 1000) &&
        Math.round(cue.end * 1000) === Math.round(this.first[at][1] * 1000) && cue.text === this.first[at][2]);
      const media = this.media;
      if (same) { editor.closeDialog(); showToast(ui('capEdit.nothing')); return; }
      editor.whenModelFree().then(free => {
        if (!free) { showToast(ui('editor.captionsBusy')); return; }
        if (!media.isConnected) return;
        editor.closeDialog();
        editorCaptions.change(ui('editor.historyCaptionsEdit'), () => editorCaptions.setTrack(media, 'captions', cues));
        showToast(ui('capEdit.saved', { count: cues.length }));
      });
    },
  };

