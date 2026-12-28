//@ Section 17: exportScope and editorShowPack (which slides go in a shared copy; the show pack).
//@ uses: outputScope, notesWithoutSamples, noteLinesOfNotes, slideHeadingOf, editorLanguages, editor, editorNarration, escapeHtml, scenes, editorRoutes, showToast, shownTitle, mediaInventory, currentFileName, formatClockTime, formatDay, fileSlug, mediaShrink, zipWriter, CONFIG, slideWordsHtml, packedTextsOf (from 20e-editor-output-scope, 03d-zip, 17-editor-file-shrink, 13-copy-policy, 17-editor-shrink, 01-config, 17-editor-core-editor, 17-editor-narration, 17-editor-core, 03-helpers, 02-state, 04-texts, 17-editor-routes, 03c-interface, 17-editor-links-media, 04b-languages)
//@ where: editor-only
  /* ---- Which slides go in a shared copy (Save a copy with the slides only…, Save a reading version…) ----
     The whole talk or one talk version, with or without the backup slides, and the list of slides that will be in the
     file, shown before anything is written. A slide that is left out takes its notes, its links and the pictures only it
     uses with it (narrowToSlides, pruneAssetsOf). */
  const exportScope = {
    /** The slides (model scenes) in presentation order: choice '' = the whole talk in the file's order, else the number of a talk version. */
    scenesFor(choice, backups) {
      if (choice === 'current') return editor.selected ? [editor.selected] : [];   // (Save slides as pictures: only the selected slide)
      const all = editor.modelScenes();
      const route = choice === '' ? null : editorRoutes.routes()[Number(choice)];
      if (!route) return all.filter(scene => backups || !scene.hasAttribute('data-backup'));
      return editorRoutes.scenesOf(route).concat(backups ? all.filter(scene => scene.hasAttribute('data-backup')) : []);
    },
    /** "10-minute-version": a file name part from a version's name. */
    slugOf(text) { return fileSlug(text || ''); },
    /** The choice's markup: whole talk / each version, the backup tick, the count and the list. */
    html(withCurrent, currentFirst = withCurrent) {   // withCurrent: a first choice, the selected slide only; currentFirst: it is the one chosen at the start (else the whole talk is)
      const talk = editorRoutes.talkScenes(), backups = editor.modelScenes().length - talk.length, start = outputScope.choice();   // (round 304: the outputs' choice, Share and export's bar or the version the editor works in)
      const versions = editorRoutes.routes().map((route, number) => {
        const scenes = editorRoutes.playedOf(route), seconds = scenes.reduce((sum, scene) => sum + editorRoutes.secondsOf(scene, route), 0);
        return '<label class="editor-check"><input type="radio" name="scope" value="' + number + '"' + (!(withCurrent && currentFirst) && start.choice === String(number) ? ' checked' : '') + '><span>' + escapeHtml(ui('scope.version', { name: route.name || ui('route.newName', { number: number + 1 }), count: scenes.length, time: formatMinutesSeconds(seconds) })) + '</span></label>';
      }).join('');
      return '<fieldset class="scope-box"><legend>' + escapeHtml(ui('scope.legend')) + '</legend>' +
        (withCurrent ? '<label class="editor-check"><input type="radio" name="scope" value="current"' + (currentFirst ? ' checked' : '') + '><span>' + escapeHtml(ui('scope.current')) + '</span></label>' : '') +
        '<label class="editor-check"><input type="radio" name="scope" value=""' + (withCurrent && currentFirst || start.choice !== '' ? '' : ' checked') + '><span>' + escapeHtml(ui('scope.whole', { count: talk.length })) + '</span></label>' + versions +
        (backups ? '<label class="editor-check scope-backups-row"><input type="checkbox" class="scope-backups"' + (start.backups ? ' checked' : '') + '><span>' + escapeHtml(ui('scope.backups', { count: backups })) + '</span></label>' : '') +
        '<p class="scope-count" aria-live="polite"></p><ol class="scope-list"></ol><p class="editor-note scope-extra"></p></fieldset>';
    },
    /** Wires the choice inside `box` (markup from html()); options.left: the slides marked Skip are left out of the file;
        options.extra(scenes): one more line under the list; options.onChange(picked); options.pictures: the list shows a small picture of each slide. Returns { picked() }. */
    bind(box, options) {
      const opts = options || {};
      const picked = () => {
        const choice = (box.querySelector('input[name="scope"]:checked') || { value: '' }).value;
        const backupBox = box.querySelector('.scope-backups');
        const backups = backupBox ? backupBox.checked : false;
        const all = this.scenesFor(choice, backups);
        const scenes = opts.left && choice !== 'current' ? all.filter(scene => !scene.hasAttribute('data-skip')) : all;   // (the one selected slide is saved also when it is skipped)
        const route = choice === '' || choice === 'current' ? null : editorRoutes.routes()[Number(choice)];
        return { choice, backups, scenes, route, skipped: all.length - scenes.length };
      };
      const pictures = new Map();   // (options.pictures: the still copies by model slide, made once per window)
      const draw = () => {
        const now = picked(), list = box.querySelector('.scope-list');
        box.querySelector('.scope-count').textContent = now.scenes.length ? ui('scope.count', { count: now.scenes.length }) : ui('scope.empty');
        list.classList.toggle('has-pictures', !!opts.pictures);
        list.innerHTML = now.scenes.map((scene, index) => '<li>' + (opts.pictures ? '<span class="editor-thumb still-slide" aria-hidden="true"><span class="editor-thumb-stage"></span></span><span class="scope-name"><b>' + (index + 1) + '</b> ' : '') +
          slideWordsHtml(slideHeadingOf(scene, editorLanguages.code()), editorLanguages.code() || editorLanguages.originalCode()) +   // (round 255: the headings in the language the slides are edited in)
          (scene.hasAttribute('data-backup') ? ' <span class="scope-tag">' + escapeHtml(ui('scope.backupTag')) + '</span>' : '') +
          (scene.hasAttribute('data-skip') ? ' <span class="scope-tag">' + escapeHtml(ui('scope.skipTag')) + '</span>' : '') + (opts.pictures ? '</span>' : '') + '</li>').join('');
        if (opts.pictures) this.fillPictures(list, now.scenes, pictures);
        if (opts.collapse && now.scenes.length > opts.collapse + 1) this.collapseList(list, opts.collapse, now.scenes.length);   // (round 265: the first few names, then "+22 more")
        const extra = [now.skipped ? ui('scope.skippedLeft', { count: now.skipped }) : '', opts.extra ? opts.extra(now) : ''].filter(Boolean).join(' ');
        box.querySelector('.scope-extra').textContent = extra;
        box.querySelector('.scope-extra').hidden = !extra;
        if (opts.onChange) opts.onChange(now);
        editorCopyReceipt.refresh(box);   // (round 249: an open receipt follows the slides chosen)
      };
      box.querySelectorAll('input[name="scope"]').forEach(input => input.addEventListener('change', () => {
        const backupBox = box.querySelector('.scope-backups');
        if (backupBox) backupBox.checked = input.value === '';   // (a version: its own slides; the backups are one tick away)
        draw();
      }));
      const backupBox = box.querySelector('.scope-backups');
      if (backupBox) backupBox.addEventListener('change', draw);
      draw();
      return { picked, draw };
    },
    /** Shows only the first `keep` names of a long list, with a button "+N more" (and "Show fewer" once all show) at its end; the choice stays while the list is drawn again. */
    collapseList(list, keep, total) {
      const rows = Array.from(list.children), more = document.createElement('li'), button = document.createElement('button');
      more.className = 'scope-more';
      more.style.listStyle = 'none';
      button.type = 'button';
      button.className = 'scope-more-button';
      const show = all => {
        rows.forEach((row, index) => { row.hidden = !all && index >= keep; });
        button.textContent = all ? ui('scope.fewer') : ui('scope.more', { count: total - keep });
        button.setAttribute('aria-expanded', String(all));
        list.classList.toggle('is-collapsed', !all);
        if (all) scaleThumbnailsNow(rows);   // (a small picture cannot be scaled while its row is hidden)
      };
      button.addEventListener('click', () => { list.dataset.all = list.dataset.all === '1' ? '' : '1'; show(list.dataset.all === '1'); });
      more.appendChild(button);
      list.appendChild(more);
      show(list.dataset.all === '1');
    },
    /** Puts a small still picture of each of `scenes` into the rows of `list` (kept in `made` by slide), a few per idle moment, so a long talk never holds the window up. */
    fillPictures(list, scenes, made) {
      const rows = Array.from(list.children), assets = editor.modelAssets();
      scaleThumbnailsNow(list);
      const idle = window.requestIdleCallback || (work => setTimeout(() => { const end = performance.now() + 8; work({ timeRemaining: () => Math.max(0, end - performance.now()) }); }, 30));
      let at = 0;
      const step = deadline => {
        if (!list.isConnected) return;   // (the window closed, or the list was drawn again)
        const filled = [];
        for (; at < rows.length && (filled.length < 4 || deadline.timeRemaining() > 4); at++) {
          const scene = scenes[at], stage = rows[at] && rows[at].querySelector('.editor-thumb-stage');
          if (!stage || !rows[at].isConnected) return;
          if (!made.has(scene)) made.set(scene, editorCanvas.stillCopyOf(scene, assets));
          stage.replaceChildren(made.get(scene));
          filled.push(rows[at]);
        }
        if (filled.length) scaleThumbnailsNow(filled);
        if (at < rows.length) idle(step, { timeout: 300 });
      };
      idle(step, { timeout: 300 });
    },
    /** The pictures, videos and sounds a shared copy of these slides keeps, of all the files: counted on the copy itself (`base`: how it is saved), as saving makes it. */
    mediaKept(scenes, base = { withoutEditor: true }) {
      const assets = editor.modelAssets(), used = new Set(assetRefsOf(editor.buildCopy({ ...base, scope: { names: scenes.map(scene => scene.getAttribute('data-name')) } }).copy).map(ref => ref.name));
      const kept = Object.keys(assets).filter(name => used.has(name)), sizeOf = names => names.reduce((sum, name) => sum + String(assets[name]).length, 0);   // (what they take in the file, as the Make smaller message and the file size count them)
      return { kept: kept.length, total: Object.keys(assets).length, size: sizeOf(kept), big: kept.some(name => String(assets[name]).length > CONFIG.editor.largePictureBytes && /^data:image\/(png|jpeg|webp)/.test(assets[name])) };
    },
    /** A slow line about the chosen slides (`make` builds a whole copy): made once the ticking stops; gives (picked) => what is made of them, null until then (`redraw` shows it). */
    settled(box, make, redraw, ms = 300) {
      let key = null, value = null, timer = 0;
      return picked => {
        const now = picked.scenes.map(scene => scene.getAttribute('data-name')).join('\n');
        if (now === key) return value;
        clearTimeout(timer);
        timer = setTimeout(() => { if (!box.isConnected) return; key = now; value = make(picked); redraw(); }, ms);
        return null;
      };
    },
    /** Save a copy with the slides only…: the window, then the copy (no editor, no presenter view, no speaker notes). */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('scope.titleSlides'), { icon: 'copy' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box scope-slides-box"><p class="editor-note is-tip"></p>' + this.html() + '<div class="editor-buttons"><button type="button" class="scope-shrink" hidden></button><button type="button" class="is-primary scope-save"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.scope-save'), shrink = box.querySelector('.scope-shrink');
      let textsSaving = null;   // (what packing the interface texts saves: worked out once, then the size shown is the size written)
      box.querySelector('.editor-note').textContent = ui('scope.introSlides');
      go.textContent = ui('scope.saveSlides');
      shrink.textContent = ui('editor.pictureBigShrink');
      shrink.addEventListener('click', () => { mediaInventory.open(); mediaShrink.open(); });   // (big pictures: the Make smaller window, before the copy is saved)
      const sized = this.settled(box, picked => {
        const media = this.mediaKept(picked.scenes, { withoutEditor: true, withoutPresenter: true, withoutNotes: true });
        const names = picked.scenes.map(scene => scene.getAttribute('data-name'));   // (the copy's size: the file as Save the copy writes it)
        const html = picked.scenes.length ? editor.serialize({ withoutEditor: true, withoutPresenter: true, withoutNotes: true, scope: { names } }) : '';
        if (html && textsSaving === null) { textsSaving = 0; packedTextsOf(html).then(packed => { textsSaving = Math.max(0, html.length - packed.length); if (box.isConnected) scope.draw(); }); }   // (the copy's interface texts are packed as it is written: about 125 kB less, the same for any slides)
        return { media, length: html.length };
      }, () => scope.draw());
      const scope = this.bind(box, { extra: picked => {
        const cut = this.linksCut(picked.scenes), made = sized(picked), media = made ? made.media : { total: 0, big: false };
        shrink.hidden = !media.big;
        const bytes = made && made.length ? made.length - textsSaving : 0;
        return (media.total ? ui('scope.media', { kept: media.kept, total: media.total, size: mediaInventory.megabytes(media.size) }) : '') + (bytes ? ' ' + ui('scope.fileSize', { size: mediaInventory.megabytes(bytes) }) : '') + (cut ? ' ' + ui('scope.linksCut', { count: cut }) : '');
      }, onChange: picked => { go.disabled = !picked.scenes.length; }, pictures: true, collapse: matchMedia('(max-width: 600px)').matches ? 6 : 0 });   // (a phone: two rows and "+N more", not a list that scrolls inside the window with no sign of it)
      editorCopyReceipt.place(box, box.querySelector('.editor-buttons'), () => this.copyOptions(scope.picked(), { withoutEditor: true, withoutPresenter: true, withoutNotes: true }));   // (round 249: what leaves with this copy)
      go.addEventListener('click', () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        editor.closeDialog();
        const whole = !picked.route && picked.backups;   // (everything: the file as it is)
        editor.exportWithout({ editor: true, presenter: true, scope: whole ? null : this.scopeOf(picked) });
      });
    },
    /** The serialize options of a copy of the chosen slides (`picked`): `base` with the scope Save the copy gives it (null: the whole talk). */
    copyOptions(picked, base) {
      const whole = !picked.route && picked.backups;   // (everything: the file as it is)
      return Object.assign({}, base, { scope: whole ? null : this.scopeOf(picked) });
    },
    /** The scope serialize narrows a copy of `picked` with: the names, one version or not, its file name part and (round 304) its own times. */
    scopeOf(picked) {
      return { names: picked.scenes.map(scene => scene.getAttribute('data-name')), version: !!picked.route, label: picked.route ? this.slugOf(picked.route.name) : '', times: picked.route && picked.route.times ? picked.route.times : null, ...(picked.route?.minutes ? { minutes: picked.route.minutes } : {}) };
    },
    /** How many links (agenda buttons, links to a slide) in these slides point to a slide that is left out. */
    linksCut(scenes) {
      const keep = new Set(scenes.map(scene => scene.getAttribute('data-name')));
      return slideRefs(scenes).filter(ref => !keep.has(ref.target)).length;
    },
  };

  /* ---- File › Share and export… › Show pack ----
     One operation for a backup operator: a matched set of files for the chosen talk version, named alike (deck name, version,
     date) and saved as one zip (zipWriter, the store-only writer) or as separate downloads:
       -audience.html        the talk without the editor (view-only; the presenter view stays)
       -print.html           opens the audience copy at #print-pdf (the page prints one slide a page: choose Save as PDF);
                             a PDF cannot be made offline without a library, so the print window does it
       -cue-sheet.html       a page of its own: per slide the clicks, the notes and the time (no scripts; prints on A4)
       -media-checklist.txt  every picture, video and sound of the version with its size and slides
       README.txt            the files, the deck's save time, how to run it
     Nothing here changes the deck. */
  const editorShowPack = {
    /** The window: the talk version and how to save it. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.pack.title'), { icon: 'package' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + exportScope.html() +
        '<label class="editor-field"><span class="pack-how-label"></span><select class="pack-how"></select></label>' +
        '<div class="editor-buttons pack-footer"><button type="button" class="is-primary pack-save"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.pack-save'), how = box.querySelector('.pack-how');
      box.querySelector('.editor-note').textContent = ui('editor.pack.intro');
      box.querySelector('.pack-how-label').textContent = ui('editor.pack.how');
      how.replaceChildren(new Option(ui('editor.pack.zip'), 'zip'), new Option(ui('editor.pack.files'), 'files'));
      go.textContent = ui('editor.pack.save');
      const sized = exportScope.settled(box, picked => exportScope.mediaKept(picked.scenes), () => scope.draw());
      const scope = exportScope.bind(box, { collapse: 5, extra: picked => {
        const media = sized(picked) || { total: 0 };
        return media.total ? ui('scope.media', { kept: media.kept, total: media.total, size: mediaInventory.megabytes(media.size) }) : '';
      }, onChange: picked => { go.disabled = !picked.scenes.length; } });
      editorCopyReceipt.place(box, box.querySelector('.editor-buttons'), () => exportScope.copyOptions(scope.picked(), { withoutEditor: true, showPack: true, openLanguage: editorLanguages.code() }));   // (round 249: what leaves with the talk copy of the pack)
      go.addEventListener('click', () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        editor.closeDialog();
        this.save(picked, how.value, go.shareMade);
      });
    },
    /** The part every file name starts with: deck name, the version's name when there is one, and the date. */
    baseName(picked, now) {
      return exportStem(picked.route) + '-' + formatDay(now);
    },

    /** Makes the files and saves them. */
    async save(picked, how, made) {
      if (!editorNarration.beforeSave()) return;
      const now = new Date(), base = this.baseName(picked, now);
      const whole = !picked.route && picked.backups;   // (everything: the file as it is)
      const scope = whole ? null : exportScope.scopeOf(picked);   // (round 304: a version's own times go into its talk copy)
      showToast(ui('editor.pack.working'));
      await new Promise(resume => setTimeout(resume, 30));   // (the message shows before the heavy work)
      try {
        const audience = base + '-talk-with-notes.html';   // (it keeps the presenter view and the notes: a name that never says it is for the audience)
        const files = [
          { name: audience, text: await packedTextsOf(editor.serialize({ withoutEditor: true, scope, showPack: true, openLanguage: editorLanguages.code() }))   /* (every translation stays; the talk opens in the language the README and cue sheet are written in; its interface texts packed, as every copy for others) */, type: 'text/html;charset=utf-8' },
          { name: base + '-print.html', text: this.printLauncher(audience), type: 'text/html;charset=utf-8' },
          { name: base + '-cue-sheet.html', text: this.cueSheet(picked, now), type: 'text/html;charset=utf-8' },
          { name: base + '-media-checklist.txt', text: this.mediaChecklist(picked, now), type: 'text/plain;charset=utf-8' },
        ];
        files.push({ name: how === 'zip' ? 'README.txt' : base + '-README.txt', text: this.readme(picked, now, files), type: 'text/plain;charset=utf-8' });
        if (how === 'zip') {
          const zip = zipWriter.start(), pack = exportStem(picked.route) + '-show-pack-' + formatDay(now);   // ("Talk-Q4-show-pack-2026-12-08.zip": says what it is)
          for (const file of files) await zipWriter.addPacked(zip, pack + '/' + file.name, new Blob([file.text], { type: file.type }), null);   // (round 303: every file is text: deflated where the browser can)
          const size = downloadFile(pack + '.zip', zipWriter.finish(zip), 'application/zip');
          if (made) made(size);
          showToast(ui('editor.pack.done', { count: files.length, name: pack + '.zip' }));
        } else {
          let size = 0;
          for (const file of files) { size += downloadFile(file.name, file.text, file.type); await new Promise(resume => setTimeout(resume, 350)); }   // (a pause between downloads: browsers ask about many at once)
          if (made) made(size);
          showToast(ui('editor.pack.done', { count: files.length, name: base }));
        }
      } catch (error) {
        showToast(ui('editor.saveFailed', { error: error && error.message ? error.message : String(error) }));
      }
    },

    /** The print copy: a small page that opens the audience copy at its print address (the audience copy prints itself there). */
    printLauncher(audience) {
      const link = encodeURI(audience) + '?lang=' + encodeURIComponent(editorLanguages.code() || editorLanguages.originalCode()) + '#print-pdf';   // (the pack's language, not the one this browser last chose)
      return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<title>' + escapeHtml(editorTitle()) + ' · ' + escapeHtml(ui('editor.pack.printTitle')) + '</title>\n<meta http-equiv="refresh" content="0; url=' + escapeHtml(link) + '">\n' +
        '<style>body { font: 18px/1.5 system-ui, sans-serif; max-width: 30em; margin: 12vh auto; padding: 2em; border: 1px solid #d7d8de; border-radius: 16px; box-shadow: 0 12px 40px rgb(0 0 0 / .08); } h1 { margin-top: 0; letter-spacing: -.02em; } a { display: inline-block; padding: .5em 1.2em; border-radius: 99px; background: #0b57d0; color: #fff; text-decoration: none; }</style>\n</head>\n<body>\n' +
        '<h1>' + slideWordsHtml(editorTitle(), editorLanguages.code() || editorLanguages.originalCode()) + '</h1>\n<p>' + escapeHtml(ui('editor.pack.printNote')) + '</p>\n<p><a href="' + escapeHtml(link) + '">' + escapeHtml(ui('editor.pack.printLink')) + '</a></p>\n</body>\n</html>\n';
    },

    /** The version's name for the files' words. */
    versionName(picked) { return picked.route ? picked.route.name : ui('route.fullTalk'); },
    /** The cue of click `step` of a model slide: the presenter's own words when this file has the presenter view, else "Click 2". */
    clickCue(scene, step) {
      const plain = ui('editor.pack.clickN', { step });
      if (!hasPresenterView()) return plain;
      return runSafely('show pack cue', () => stepClickCue(scene, step), plain) || plain;
    },
    /** The slides of a version in three lists: the talk (no backup, none marked Skip; numbered 1, 2, …), the backup slides (B1, B2, …) and the skipped ones. The cue sheet, the media checklist and the README all count from these. */
    slideLists(picked) {
      const backups = picked.scenes.filter(scene => scene.hasAttribute('data-backup'));
      const talk = editor.presentedScenes(picked.scenes);
      const skipped = picked.scenes.filter(scene => !scene.hasAttribute('data-backup') && scene.hasAttribute('data-skip'));
      return { talk, backups, skipped };
    },
    /** A slide's title in the language of the pack (the language the editor shows), else the original's. */
    titleIn(scene) {
      const code = editorLanguages.code(), translated = code && deckLanguages.translationOf(scene, code);
      return translated || scene.getAttribute('data-title') || scene.getAttribute('data-name') || '';
    },
    /** A slide's notes without example tips, in the language of the pack when the slide has them translated; null when there are none. */
    notesIn(scene) {
      const aside = scene.querySelector('.speaker-notes'), code = editorLanguages.code(), translated = aside && code && deckLanguages.translationOf(aside, code);
      if (!translated) return notesWithoutSamples(aside);
      const own = aside.cloneNode(false);
      own.innerHTML = translated;
      return notesWithoutSamples(own);
    },
    /** The cue sheet as a page of its own, its slide words, cues and marks in the language the editor shows. */
    cueSheet(picked, now) { return asLanguage(editorLanguages.code() || editorLanguages.originalCode(), () => this.cueSheetPage(picked, now)); },
    /** One row per slide of the version (no backup slides, none marked Skip), then the backup slides. */
    cueSheetPage(picked, now) {
      const { talk, backups } = this.slideLists(picked);
      const slideTitle = scene => this.titleIn(scene);
      const rows = cueRowsOf(talk, {
        number: (scene, at) => at + 1, title: scene => slideHeadingOf(editorLanguages.bakedScene(scene), editorLanguages.code()), chapter: slideTitle, seconds: scene => editorRoutes.secondsOf(scene, picked.route), by: formatMinutesSeconds,   // (round 304: a version plans its own times)
        speaker: scene => editorSpeakers.inForce(scene),   // (from the whole talk: a version may start after the name was given)
        clicks: scene => stepCues(editorLanguages.bakedScene(scene), this.clickCue),
        notes: scene => {   // (the starter's example tips are not the speaker's words; round 246: nor the bridge lines, notesWithoutSamples; round 319: every line, also bare words and each list item)
          const notes = this.notesIn(scene), code = editorLanguages.code(), aside = code && scene.querySelector('.speaker-notes');
          const written = code && !(aside && deckLanguages.translationOf(aside, code)) ? editorLanguages.originalCode() : '';   // (no translation: these words are not in the file's language)
          const lines = (notes ? noteLinesOfNotes(notes) : []).map(line => {
            const text = line.text.replace(/\s+/g, ' ').trim();
            return text ? '<p>' + (line.step ? '<b class="at" lang="en">' + escapeHtml(ui('editor.pack.clickN', { step: line.step })) + '</b> ' : '') + (written ? escapeHtml(text) : slideWordsHtml(text)) + '</p>' : '';
          }).join('');
          return written && lines ? '<div lang="' + escapeHtml(written) + '">' + lines + '</div>' : lines;
        },
      });
      const total = rows.reduce((sum, row) => sum + row.seconds, 0);
      const summary = [this.versionName(picked), ui(rows.length === 1 ? 'route.oneSlide' : 'route.slides', { count: rows.length }), ui('cuesheet.planned', { time: formatMinutesSeconds(total) }), formatDay(now) + ' ' + formatClockTime(now)];
      return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + escapeHtml(editorTitle()) + ' · ' + escapeHtml(ui('editor.pack.cueTitle')) + '</title>\n' +
        '<style>\n@page { size: A4 portrait; margin: 10mm; }\n@page { @bottom-right { content: counter(page); font: 8pt system-ui, sans-serif; color: #666; } }\nbody { font: 13px/1.4 system-ui, sans-serif; color: #111; margin: 12px; }\nh1 { font-size: 24px; margin: 0 0 2px; }\nh2 { font-size: 15px; margin: 18px 0 4px; }\nheader { margin-bottom: 14px; padding-bottom: 8px; border-bottom: 2px solid #111; }\nheader p { margin: 0; color: #555; }\n' +
        'table { border-collapse: collapse; width: 100%; }\nth, td { border-bottom: 1px solid #bbb; padding: 5px 7px; vertical-align: top; text-align: left; }\nth { background: #eeeef2; font-size: 11px; letter-spacing: .04em; text-transform: uppercase; color: #555; }\ntr { break-inside: avoid; }\n' +
        'td.cue-number { width: 2.2em; text-align: right; font-weight: 700; }\ntd.cue-title { font-weight: 700; width: 11em; }\n.cue-title small { display: block; margin-top: 2px; font-weight: 400; font-size: .85em; color: #555; }\ntd.cue-time { white-space: nowrap; width: 5.5em; }\n.cue-time span { display: block; }\nol { margin: 0; padding: 0; list-style: none; }\n.cue-clicks li b { display: inline-block; min-width: 1.4em; }\n.cue-cues { margin: 4px 0 0; padding: 0; list-style: none; font-size: .92em; }\n.cue-cues span { color: #555; }\np { margin: 0 0 4px; }\n.at { color: #7a3d00; }\n.cue-none { color: #777; }\n@media (max-width: 600px) { table, tbody, tr, td { display: block; } thead, colgroup { display: none; } tr { margin: 0 0 10px; padding: 6px 8px; border: 1px solid #bbb; border-radius: 8px; } th, td { border: 0; padding: 2px 0; } td.cue-number { width: auto; text-align: left; } td.cue-title { width: auto; font-size: 1.1em; } td.cue-time { width: auto; white-space: normal; } .cue-time b, .cue-time span { display: inline; } .cue-time span { margin-left: .5em; } td[data-label]::before { content: attr(data-label); display: block; font-size: 11px; letter-spacing: .04em; text-transform: uppercase; color: #555; } }\n</style>\n</head>\n<body>\n' +
        '<header><h1>' + slideWordsHtml(editorTitle()) + '</h1><p>' + escapeHtml(summary.join(' · ')) + '</p></header>\n' + cueTableHtml(rows, false) + '\n' +
        (backups.length ? '<h2>' + escapeHtml(ui('editor.pack.backupSlides')) + '</h2>\n<ul>' + backups.map(scene => '<li>' + slideWordsHtml(slideTitle(scene)) + '</li>').join('') + '</ul>\n' : '') + '</body>\n</html>\n';
    },

    /** Every picture, video and sound the version uses: [{ name, kind, format, bytes, places: ['slide 3 "Title"'], missing }] in the order of first use. */
    mediaOf(picked) {
      const assets = editor.modelAssets(), found = new Map();
      const add = (root, place) => assetRefsOf(root).forEach(({ name }) => {
        if (!found.has(name)) {
          const data = assets[name];
          const info = data ? mediaInventory.kindOf(data) : { kind: 'other', format: '' };
          const vtt = data && /^data:text\/vtt/i.test(String(data));
          found.set(name, { name, kind: vtt ? 'captions' : info.kind, format: vtt ? 'VTT' : info.format, bytes: data ? dataUrlBytes(data) : 0, places: [], missing: !data });
        }
        const places = found.get(name).places;
        if (!places.includes(place)) places.push(place);
      });
      const lists = this.slideLists(picked);
      picked.scenes.forEach(scene => {   // (numbered as the cue sheet does: the talk 1, 2, …, the backup slides B1, B2, …)
        const title = this.titleIn(scene);
        const talkAt = lists.talk.indexOf(scene), backupAt = lists.backups.indexOf(scene);
        const place = talkAt >= 0 ? ui('editor.pack.mediaSlide', { number: talkAt + 1, title }) : backupAt >= 0 ? ui('editor.pack.mediaSlide', { number: 'B' + (backupAt + 1), title }) : ui('editor.pack.mediaSlideSkipped', { title });
        add(scene, place);
      });
      Array.from(editor.modelStage().children).forEach(child => {
        if (child.matches && child.matches('section.scene') || !child.querySelectorAll) return;
        add(child, ui('editor.pack.mediaLogo'));
      });
      return Array.from(found.values());
    },
    /** The checklist as a text file (Windows line ends), grouped: videos, sounds, pictures, captions and others. */
    mediaChecklist(picked, now) {
      const list = this.mediaOf(picked);
      const groups = [['video', 'editor.pack.mediaVideos'], ['audio', 'editor.pack.mediaSounds'], ['image', 'editor.pack.mediaPictures'], ['captions', 'editor.pack.mediaCaptions'], ['other', 'editor.pack.mediaOthers']];
      const lines = [ui('editor.pack.mediaTitle', { title: editorTitle(), version: this.versionName(picked) }), ui('editor.pack.readmeMade', { date: formatDay(now), time: formatClockTime(now), file: currentFileName() }), '', ui('editor.pack.mediaIntro'), ''];
      if (!list.length) lines.push(ui('editor.pack.mediaNone'));
      groups.forEach(([kind, key]) => {
        const some = list.filter(item => item.kind === kind);
        if (!some.length) return;
        lines.push(ui(key, { count: some.length }));
        some.forEach(item => lines.push('[ ] ' + item.name + (item.format ? '  ' + item.format : '') + '  ' + (item.missing ? ui('editor.pack.mediaMissing') : mediaInventory.megabytes(item.bytes)) + '  -  ' + item.places.join('; ')));
        lines.push('');
      });
      if (list.length) lines.push(ui(list.length === 1 ? 'editor.pack.mediaTotalOne' : 'editor.pack.mediaTotal', { count: list.length, size: mediaInventory.megabytes(list.reduce((sum, item) => sum + item.bytes, 0)) }));
      return lines.join('\r\n') + '\r\n';
    },

    /** README.txt: the files, the deck's version (its save time) and how to run it. */
    readme(picked, now, files) {
      const stamp = deck.getAttribute('data-saved-at');
      const saved = stamp && !Number.isNaN(Date.parse(stamp)) ? new Date(stamp) : null, opened = new Date(Date.now() - performance.now());   // (never saved: the file as it was when this page opened)
      const lists = this.slideLists(picked), talk = lists.talk.length, backups = lists.backups.length;
      const words = ['editor.pack.fileAudience', 'editor.pack.filePrint', 'editor.pack.fileCue', 'editor.pack.fileMedia'];
      const lines = [
        ui('editor.pack.readmeTitle', { title: editorTitle() }), '',
        ui('editor.pack.readmeMade', { date: formatDay(now), time: formatClockTime(now), file: currentFileName() }),
        saved ? ui('editor.pack.readmeSaved', { stamp: formatDay(saved) + ' ' + formatClockTime(saved) }) : ui('editor.pack.readmeNotSaved', { stamp: formatDay(opened) + ' ' + formatClockTime(opened) }),
        ...(editor.dirty ? [ui('editor.pack.readmeUnsaved')] : []),
        ui('editor.pack.readmeTalk', { version: this.versionName(picked), count: talk, backups: backups ? ui('editor.pack.readmeBackups', { count: backups }) : '' }), '',
        ui('editor.pack.readmeFiles'), ...words.map((key, at) => files[at].name + '\r\n    ' + ui(key)), '',
        ui('editor.pack.readmeRun'), ui('editor.pack.run1'), ui('editor.pack.run2', { file: files[0].name }), ui('editor.pack.run3'), ui('editor.pack.run4'), ui('editor.pack.run5', { file: files[1].name }),
      ];
      return lines.join('\r\n') + '\r\n';
    },
  };

