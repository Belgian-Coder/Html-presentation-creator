//@ Section 17: exportScope, editorShowPack, readingVersion (shared copies).
//@ uses: editor, escapeHtml, scenes, editorRoutes, showToast, DEFAULT_TITLE, mediaInventory, currentFileName (from 17-editor-core, 03-helpers, 02-state, 17-editor-routes, 17-editor-links-media, 17-editor-languages)
//@ where: editor-only
  /* ---- Which slides go in a shared copy (Save a copy with the slides only…, Save a reading version…; round 16B) ----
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
    slugOf(text) { return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); },
    /** The choice's markup: whole talk / each version, the backup tick, the count and the list. */
    html(withCurrent) {   // withCurrent: a first choice, the selected slide only (round 17B)
      const talk = editorRoutes.talkScenes(), backups = editor.modelScenes().length - talk.length;
      const versions = editorRoutes.routes().map((route, number) => {
        const scenes = editorRoutes.playedOf(route), seconds = scenes.reduce((sum, scene) => sum + editorRoutes.secondsOf(scene), 0);
        return '<label class="editor-check"><input type="radio" name="scope" value="' + number + '"><span>' + escapeHtml(ui('scope.version', { name: route.name || ui('route.newName', { number: number + 1 }), count: scenes.length, time: formatMinutesSeconds(seconds) })) + '</span></label>';
      }).join('');
      return '<fieldset class="scope-box"><legend>' + escapeHtml(ui('scope.legend')) + '</legend>' +
        (withCurrent ? '<label class="editor-check"><input type="radio" name="scope" value="current" checked><span>' + escapeHtml(ui('scope.current')) + '</span></label>' : '') +
        '<label class="editor-check"><input type="radio" name="scope" value=""' + (withCurrent ? '' : ' checked') + '><span>' + escapeHtml(ui('scope.whole', { count: talk.length })) + '</span></label>' + versions +
        (backups ? '<label class="editor-check scope-backups-row"><input type="checkbox" class="scope-backups" checked><span>' + escapeHtml(ui('scope.backups', { count: backups })) + '</span></label>' : '') +
        '<p class="scope-count" aria-live="polite"></p><ol class="scope-list"></ol><p class="editor-note scope-extra"></p></fieldset>';
    },
    /** Wires the choice inside `box` (markup from html()); options.left: the slides marked Skip are left out of the file;
        options.extra(scenes): one more line under the list; options.onChange(picked). Returns { picked() }. */
    bind(box, options) {
      const opts = options || {};
      const picked = () => {
        const choice = (box.querySelector('input[name="scope"]:checked') || { value: '' }).value;
        const backupBox = box.querySelector('.scope-backups');
        const backups = backupBox ? backupBox.checked : false;
        const all = this.scenesFor(choice, backups);
        const scenes = opts.left ? all.filter(scene => !scene.hasAttribute('data-skip')) : all;
        const route = choice === '' || choice === 'current' ? null : editorRoutes.routes()[Number(choice)];
        return { choice, backups, scenes, route, skipped: all.length - scenes.length };
      };
      const draw = () => {
        const now = picked();
        box.querySelector('.scope-count').textContent = now.scenes.length ? ui('scope.count', { count: now.scenes.length }) : ui('scope.empty');
        box.querySelector('.scope-list').innerHTML = now.scenes.map((scene, index) => '<li>' + escapeHtml(scene.getAttribute('data-title') || scene.getAttribute('data-name')) +
          (scene.hasAttribute('data-backup') ? ' <span class="scope-tag">' + escapeHtml(ui('scope.backupTag')) + '</span>' : '') +
          (scene.hasAttribute('data-skip') ? ' <span class="scope-tag">' + escapeHtml(ui('scope.skipTag')) + '</span>' : '') + '</li>').join('');
        const extra = [now.skipped ? ui('scope.skippedLeft', { count: now.skipped }) : '', opts.extra ? opts.extra(now) : ''].filter(Boolean).join(' ');
        box.querySelector('.scope-extra').textContent = extra;
        box.querySelector('.scope-extra').hidden = !extra;
        if (opts.onChange) opts.onChange(now);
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
    /** The pictures, videos and sounds a shared copy of these slides keeps, of all the files: counted on the copy itself (no editor), as saving makes it. */
    mediaKept(scenes) {
      const assets = editor.modelAssets(), used = new Set(assetRefsOf(editor.buildCopy({ withoutEditor: true, scope: { names: scenes.map(scene => scene.getAttribute('data-name')) } }).copy).map(ref => ref.name));
      const kept = Object.keys(assets).filter(name => used.has(name)), sizeOf = names => names.reduce((sum, name) => sum + String(assets[name]).length, 0);
      return { kept: kept.length, total: Object.keys(assets).length, size: sizeOf(kept) };
    },
    /** Save a copy with the slides only…: the window, then the copy (no editor, no presenter view, no speaker notes). */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('scope.titleSlides'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + this.html() + '<div class="editor-buttons"><button type="button" class="is-primary scope-save"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.scope-save');
      box.querySelector('.editor-note').textContent = ui('scope.introSlides');
      go.textContent = ui('scope.saveSlides');
      const scope = this.bind(box, { extra: picked => {
        const media = this.mediaKept(picked.scenes);
        const cut = this.linksCut(picked.scenes);
        return (media.total ? ui('scope.media', { kept: media.kept, total: media.total, size: mediaInventory.megabytes(media.size) }) : '') + (cut ? ' ' + ui('scope.linksCut', { count: cut }) : '');
      }, onChange: picked => { go.disabled = !picked.scenes.length; } });
      go.addEventListener('click', () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        editor.closeDialog();
        const names = picked.scenes.map(scene => scene.getAttribute('data-name'));
        const whole = !picked.route && picked.backups;   // (everything: the file as it is)
        editor.exportWithout({ editor: true, presenter: true, scope: whole ? null : { names, version: !!picked.route, label: picked.route ? this.slugOf(picked.route.name) : '' } });
      });
    },
    /** How many links (agenda buttons, links to a slide) in these slides point to a slide that is left out. */
    linksCut(scenes) {
      const keep = new Set(scenes.map(scene => scene.getAttribute('data-name')));
      return slideRefs(scenes).filter(ref => !keep.has(ref.target)).length;
    },
  };

  /* ---- File › Save a show pack… (round 32B) ----
     One operation for a backup operator: a matched set of files for the chosen talk version, named alike (deck name, version,
     date) and saved as one zip (the store-only writer of slidePictures) or as separate downloads:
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
      const dialog = editor.openDialog(ui('editor.pack.title'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + exportScope.html() +
        '<label class="editor-field"><span class="pack-how-label"></span><select class="pack-how"></select></label>' +
        '<div class="editor-buttons"><button type="button" class="is-primary pack-save"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.pack-save'), how = box.querySelector('.pack-how');
      box.querySelector('.editor-note').textContent = ui('editor.pack.intro');
      box.querySelector('.pack-how-label').textContent = ui('editor.pack.how');
      how.replaceChildren(new Option(ui('editor.pack.zip'), 'zip'), new Option(ui('editor.pack.files'), 'files'));
      go.textContent = ui('editor.pack.save');
      const scope = exportScope.bind(box, { extra: picked => {
        const media = exportScope.mediaKept(picked.scenes);
        return media.total ? ui('scope.media', { kept: media.kept, total: media.total, size: mediaInventory.megabytes(media.size) }) : '';
      }, onChange: picked => { go.disabled = !picked.scenes.length; } });
      go.addEventListener('click', () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        editor.closeDialog();
        this.save(picked, how.value);
      });
    },
    /** "2026-12-01" and "14:05" of now. */
    dateText(now) { const pad = number => String(number).padStart(2, '0'); return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()); },
    timeText(now) { const pad = number => String(number).padStart(2, '0'); return pad(now.getHours()) + ':' + pad(now.getMinutes()); },
    /** The part every file name starts with: deck name, the version's name when there is one, and the date. */
    baseName(picked, now) {
      const deckName = currentFileName().replace(/\.html?$/i, '').replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '') || 'presentation';
      const version = picked.route ? exportScope.slugOf(picked.route.name) : '';
      return deckName + (version ? '-' + version : '') + '-' + this.dateText(now);
    },

    /** Makes the files and saves them. */
    async save(picked, how) {
      const now = new Date(), base = this.baseName(picked, now);
      const names = picked.scenes.map(scene => scene.getAttribute('data-name'));
      const whole = !picked.route && picked.backups;   // (everything: the file as it is)
      const scope = whole ? null : { names, version: !!picked.route, label: '' };
      showToast(ui('editor.pack.working'));
      await new Promise(resume => setTimeout(resume, 30));   // (the message shows before the heavy work)
      try {
        const audience = base + '-audience.html';
        const files = [
          { name: audience, text: editor.serialize({ withoutEditor: true, scope, showPack: true }), type: 'text/html;charset=utf-8' },
          { name: base + '-print.html', text: this.printLauncher(audience), type: 'text/html;charset=utf-8' },
          { name: base + '-cue-sheet.html', text: this.cueSheet(picked, now), type: 'text/html;charset=utf-8' },
          { name: base + '-media-checklist.txt', text: this.mediaChecklist(picked, now), type: 'text/plain;charset=utf-8' },
        ];
        files.push({ name: how === 'zip' ? 'README.txt' : base + '-README.txt', text: this.readme(picked, now, files), type: 'text/plain;charset=utf-8' });
        if (how === 'zip') {
          const zip = slidePictures.zipStart();
          for (const file of files) await slidePictures.zipAdd(zip, base + '/' + file.name, new Blob([file.text], { type: file.type }), null);
          downloadFile(base + '.zip', slidePictures.zipFinish(zip), 'application/zip');
          showToast(ui('editor.pack.done', { count: files.length, name: base + '.zip' }));
        } else {
          for (const file of files) { downloadFile(file.name, file.text, file.type); await new Promise(resume => setTimeout(resume, 350)); }   // (a pause between downloads: browsers ask about many at once)
          showToast(ui('editor.pack.done', { count: files.length, name: base }));
        }
      } catch (error) {
        showToast(ui('editor.saveFailed', { error: error && error.message ? error.message : String(error) }));
      }
    },

    /** The print copy: a small page that opens the audience copy at its print address (the audience copy prints itself there). */
    printLauncher(audience) {
      const link = encodeURI(audience) + '#print-pdf';
      return '<!doctype html>\n<html lang="' + escapeHtml(document.documentElement.lang || 'en') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<title>' + escapeHtml(DEFAULT_TITLE) + ' · ' + escapeHtml(ui('editor.pack.printTitle')) + '</title>\n<meta http-equiv="refresh" content="0; url=' + escapeHtml(link) + '">\n' +
        '<style>body { font: 18px/1.5 system-ui, sans-serif; max-width: 36em; margin: 12vh auto; padding: 0 1em; } a { color: #0b57d0; }</style>\n</head>\n<body>\n' +
        '<h1>' + escapeHtml(DEFAULT_TITLE) + '</h1>\n<p>' + escapeHtml(ui('editor.pack.printNote')) + '</p>\n<p><a href="' + escapeHtml(link) + '">' + escapeHtml(ui('editor.pack.printLink')) + '</a></p>\n</body>\n</html>\n';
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
      const talk = picked.scenes.filter(scene => !scene.hasAttribute('data-backup') && !scene.hasAttribute('data-skip'));
      const skipped = picked.scenes.filter(scene => !scene.hasAttribute('data-backup') && scene.hasAttribute('data-skip'));
      return { talk, backups, skipped };
    },
    /** The cue sheet as a page of its own: one row per slide of the version (no backup slides, none marked Skip), then the backup slides. */
    cueSheet(picked, now) {
      const { talk, backups } = this.slideLists(picked);
      const slideTitle = scene => scene.getAttribute('data-title') || scene.getAttribute('data-name') || '';
      let done = 0;
      const rows = talk.map((scene, at) => {
        const speaker = editorSpeakers.inForce(scene);   // (from the whole talk: a version may start after the name was given)
        const seconds = parseInt(scene.getAttribute('data-estimate'), 10) || 0;
        done += seconds;
        const clicks = [];
        for (let step = 1; step <= stepsOf(scene); step++) clicks.push(this.clickCue(scene, step));
        const notes = Array.from((scene.querySelector('.speaker-notes') || { children: [] }).children).map(part => {
          const text = part.textContent.replace(/\s+/g, ' ').trim();
          const click = part.hasAttribute('data-note-step') ? parseInt(part.getAttribute('data-note-step'), 10) : 0;
          return text ? '<p>' + (click ? '<b class="at">' + escapeHtml(ui('editor.pack.clickN', { step: click })) + '</b> ' : '') + escapeHtml(text) + '</p>' : '';
        }).join('');
        return { number: at + 1, title: slideTitle(scene), speaker, clicks, cues: productionCues.of(scene), notes, seconds, by: formatMinutesSeconds(done) };
      });
      const total = rows.reduce((sum, row) => sum + row.seconds, 0);
      const summary = [this.versionName(picked), ui(rows.length === 1 ? 'route.oneSlide' : 'route.slides', { count: rows.length }), ui('cuesheet.planned', { time: formatMinutesSeconds(total) }), this.dateText(now) + ' ' + this.timeText(now)];
      return '<!doctype html>\n<html lang="' + escapeHtml(document.documentElement.lang || 'en') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + escapeHtml(DEFAULT_TITLE) + ' · ' + escapeHtml(ui('editor.pack.cueTitle')) + '</title>\n' +
        '<style>\n@page { size: A4 portrait; margin: 10mm; }\nbody { font: 13px/1.4 system-ui, sans-serif; color: #111; margin: 12px; }\nh1 { font-size: 20px; margin: 0 0 2px; }\nh2 { font-size: 15px; margin: 18px 0 4px; }\nheader p { margin: 0 0 10px; color: #444; }\n' +
        'table { border-collapse: collapse; width: 100%; }\nth, td { border: 1px solid #999; padding: 4px 6px; vertical-align: top; text-align: left; }\nth { background: #eee; }\ntr { break-inside: avoid; }\n' +
        'td.cue-number { width: 2.2em; text-align: right; font-weight: 700; }\ntd.cue-title { font-weight: 700; width: 11em; }\ntd.cue-time { white-space: nowrap; width: 5.5em; }\n.cue-time span { display: block; }\nol { margin: 0; padding: 0; list-style: none; }\n.cue-clicks li b { display: inline-block; min-width: 1.4em; }\n.cue-cues { margin: 4px 0 0; padding: 0; list-style: none; font-size: .92em; }\n.cue-cues span { color: #555; }\np { margin: 0 0 4px; }\n.at { color: #7a3d00; }\n.cue-none { color: #777; }\n</style>\n</head>\n<body>\n' +
        '<header><h1>' + escapeHtml(DEFAULT_TITLE) + '</h1><p>' + escapeHtml(summary.join(' · ')) + '</p></header>\n' + cueTableHtml(rows, false) + '\n' +
        (backups.length ? '<h2>' + escapeHtml(ui('editor.pack.backupSlides')) + '</h2>\n<ul>' + backups.map(scene => '<li>' + escapeHtml(slideTitle(scene)) + '</li>').join('') + '</ul>\n' : '') + '</body>\n</html>\n';
    },

    /** Every picture, video and sound the version uses: [{ name, kind, format, bytes, places: ['slide 3 "Title"'], missing }] in the order of first use. */
    mediaOf(picked) {
      const assets = editor.modelAssets(), found = new Map();
      const add = (root, place) => assetRefsOf(root).forEach(({ name }) => {
        if (!found.has(name)) {
          const data = assets[name];
          const info = data ? mediaInventory.kindOf(data) : { kind: 'other', format: '' };
          const vtt = data && /^data:text\/vtt/i.test(String(data));
          const base64 = data ? String(data).replace(/^data:[^,]*,/, '') : '';
          found.set(name, { name, kind: vtt ? 'captions' : info.kind, format: vtt ? 'VTT' : info.format, bytes: Math.floor(base64.length * 3 / 4), places: [], missing: !data });
        }
        const places = found.get(name).places;
        if (!places.includes(place)) places.push(place);
      });
      const lists = this.slideLists(picked);
      picked.scenes.forEach(scene => {   // (numbered as the cue sheet does: the talk 1, 2, …, the backup slides B1, B2, …)
        const title = scene.getAttribute('data-title') || scene.getAttribute('data-name') || '';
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
      const lines = [ui('editor.pack.mediaTitle', { title: DEFAULT_TITLE, version: this.versionName(picked) }), ui('editor.pack.readmeMade', { date: this.dateText(now), time: this.timeText(now), file: currentFileName() }), '', ui('editor.pack.mediaIntro'), ''];
      if (!list.length) lines.push(ui('editor.pack.mediaNone'));
      groups.forEach(([kind, key]) => {
        const some = list.filter(item => item.kind === kind);
        if (!some.length) return;
        lines.push(ui(key, { count: some.length }));
        some.forEach(item => lines.push('[ ] ' + item.name + (item.format ? '  ' + item.format : '') + '  ' + (item.missing ? ui('editor.pack.mediaMissing') : mediaInventory.megabytes(item.bytes)) + '  -  ' + item.places.join('; ')));
        lines.push('');
      });
      if (list.length) lines.push(ui('editor.pack.mediaTotal', { count: list.length, size: mediaInventory.megabytes(list.reduce((sum, item) => sum + item.bytes, 0)) }));
      return lines.join('\r\n') + '\r\n';
    },

    /** README.txt: the files, the deck's version (its save time) and how to run it. */
    readme(picked, now, files) {
      const stamp = deck.getAttribute('data-saved-at');
      const saved = stamp && !Number.isNaN(Date.parse(stamp)) ? new Date(stamp) : null;
      const lists = this.slideLists(picked), talk = lists.talk.length, backups = lists.backups.length;
      const words = ['editor.pack.fileAudience', 'editor.pack.filePrint', 'editor.pack.fileCue', 'editor.pack.fileMedia'];
      const lines = [
        ui('editor.pack.readmeTitle', { title: DEFAULT_TITLE }), '',
        ui('editor.pack.readmeMade', { date: this.dateText(now), time: this.timeText(now), file: currentFileName() }),
        saved ? ui('editor.pack.readmeSaved', { stamp: this.dateText(saved) + ' ' + this.timeText(saved) }) : ui('editor.pack.readmeNotSaved'),
        ...(editor.dirty ? [ui('editor.pack.readmeUnsaved')] : []),
        ui('editor.pack.readmeTalk', { version: this.versionName(picked), count: talk, backups: backups ? ui('editor.pack.readmeBackups', { count: backups }) : '' }), '',
        ui('editor.pack.readmeFiles'), ...words.map((key, at) => files[at].name + '\r\n    ' + ui(key)), '',
        ui('editor.pack.readmeRun'), ui('editor.pack.run1'), ui('editor.pack.run2', { file: files[0].name }), ui('editor.pack.run3'), ui('editor.pack.run4'), ui('editor.pack.run5', { file: files[1].name }),
      ];
      return lines.join('\r\n') + '\r\n';
    },
  };

  const readingVersion = {
    PICTURE_MAX: 960,   // the longest side of an embedded picture, in pixels
    SKIP: 'script, style, template, noscript, iframe, canvas, input, select, textarea, hr, .speaker-notes, .slide-footer, [hidden], [aria-hidden="true"], [role="presentation"], [data-fx-runtime]',
    BLOCKS: 'div, p, ul, ol, li, table, figure, h1, h2, h3, h4, h5, h6, blockquote, section, article, aside, header, footer, nav, pre, img, video, audio, svg, figcaption, dl, button, .qr-code, [role="img"]',
    FORMATS: new Set(['B', 'STRONG', 'I', 'EM', 'MARK', 'SUB', 'SUP', 'CODE', 'S', 'U', 'SMALL']),
    // effects that only move or decorate their words: their words are read, no name in front
    QUIET: new Set(['kinetic', 'decode', 'split-flap', 'particles', 'parallax', 'fireworks', 'emoji-rain', 'scratch']),
    withNotes: false,

    /** Opens the window: what it is, Include the speaker notes, Save. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('reading.title'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + exportScope.html() +
        '<label class="editor-check"><input type="checkbox" class="reading-notes"><span></span></label>' +
        '<div class="editor-buttons"><button type="button" class="is-primary reading-save"></button></div></div>';
      const box = grid.querySelector('.reading-box'), notes = box.querySelector('.reading-notes'), go = box.querySelector('.reading-save');
      const scope = exportScope.bind(box, { left: true, onChange: picked => { go.disabled = !picked.scenes.length; } });   // (the slides marked Skip are not in a reading version)
      box.querySelector('.editor-note').textContent = ui('reading.intro');
      notes.nextElementSibling.textContent = ui('reading.withNotes');
      notes.checked = this.withNotes;
      go.textContent = ui('reading.save');
      go.addEventListener('click', () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        this.withNotes = notes.checked;
        go.disabled = true;
        go.textContent = ui('reading.saving');
        this.build({ notes: notes.checked, scenes: picked.scenes }).then(html => {
          const fileName = currentFileName().replace(/\.html?$/i, '') + (picked.route ? '-' + exportScope.slugOf(picked.route.name) : '') + '-reading.html';
          downloadFile(fileName, html, 'text/html;charset=utf-8');
          editor.closeDialog();
          showToast(ui('reading.saved', { file: fileName }));
        }).catch(error => {
          go.disabled = false;
          go.textContent = ui('reading.save');
          showToast(ui('editor.saveFailed', { error: error && error.message ? error.message : String(error) }));
        });
      });
    },

    /** The reading version as the text of an HTML file (options.notes: with the speaker notes). */
    async build(options) {
      const model = editor.model;
      const assets = editor.modelAssets();
      const included = (options && options.scenes ? options.scenes : editor.modelScenes()).filter(scene => !scene.hasAttribute('data-skip')).map(scene => editorLanguages.bakedScene(scene));   // (the language shown in the editor, round 25A)   // (options.scenes: the slides chosen in the window)
      const ordered = included.filter(scene => !scene.hasAttribute('data-backup')).concat(included.filter(scene => scene.hasAttribute('data-backup')));
      const anchors = new Map(ordered.map((scene, index) => [scene.getAttribute('data-name'), 'slide-' + (index + 1)]));
      // the pictures first (scaled down once each), so the rest is written in one go
      const pictures = new Map();
      for (const scene of ordered) {
        const sources = Array.from(scene.querySelectorAll('img')).map(image => this.pictureUrl(image, assets));
        [scene].concat(Array.from(scene.querySelectorAll('[data-asset-background]'))).forEach(element => { if (element.getAttribute('data-asset-background')) sources.push(String(assetUrl(element.getAttribute('data-asset-background'), assets))); });   // (slide backgrounds too)
        for (const url of sources) if (url && !pictures.has(url)) pictures.set(url, await this.shrinkPicture(url));
      }
      // the reading version is in the language shown; a part without a translation keeps the original's language mark (round 26B)
      const shownLang = editorLanguages.code(), originalLang = (model.documentElement.getAttribute('lang') || 'en').toLowerCase();
      const context = { assets, pictures, anchors, notes: !!(options && options.notes), gaps: new Set(), fallbackLang: shownLang && shownLang !== originalLang ? originalLang : '' };
      // chapters: slides in a row with the same chapter title (the backup slides: one chapter of their own)
      const chapters = [];
      ordered.forEach((scene, index) => {
        const backup = scene.hasAttribute('data-backup');
        const title = backup ? ui('reading.backups') : (scene.getAttribute('data-title') || scene.getAttribute('data-name') || ui('reading.slide', { number: index + 1 }));
        const last = chapters[chapters.length - 1];
        if (last && last.title === title && last.backup === backup) last.slides.push([scene, index]);
        else chapters.push({ title, backup, slides: [[scene, index]] });
      });
      const deckTitle = (model.title || '').trim() || currentFileName().replace(/\.html?$/i, '');
      const lang = editorLanguages.code() || model.documentElement.getAttribute('lang') || document.documentElement.getAttribute('lang') || 'en';
      const contents = chapters.map((chapter, number) => '<li><a href="#chapter-' + (number + 1) + '">' + escapeHtml(chapter.title) + '</a>' +
        (chapter.slides.length > 1 ? ' <span class="count">(' + escapeHtml(ui('reading.slideCount', { count: chapter.slides.length })) + ')</span>' : '') + '</li>').join('\n');
      const body = chapters.map((chapter, number) => '<section class="chapter" aria-labelledby="chapter-' + (number + 1) + '">\n<h2 id="chapter-' + (number + 1) + '">' + escapeHtml(chapter.title) + '</h2>\n' +
        chapter.slides.map(([scene, index]) => this.slideHtml(scene, index, context)).join('\n') + '\n</section>').join('\n');
      const made = ui('reading.made', { date: new Date().toLocaleDateString(lang), count: ordered.length });
      return '<!doctype html>\n<html lang="' + escapeHtml(lang) + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<meta name="color-scheme" content="light dark">\n<title>' + escapeHtml(deckTitle) + '</title>\n<style>\n' + this.css() + '\n</style>\n</head>\n<body>\n' +
        '<header>\n<h1>' + escapeHtml(deckTitle) + '</h1>\n<p class="meta">' + escapeHtml(made) + '</p>\n</header>\n' +
        '<nav aria-labelledby="contents">\n<h2 id="contents">' + escapeHtml(ui('reading.contents')) + '</h2>\n<ol>\n' + contents + '\n</ol>\n</nav>\n' +
        '<main>\n' + body + '\n</main>\n</body>\n</html>\n';
    },

    /** The style of the reading version: plain and readable, light or dark as the system is, and for paper. */
    css() {
      return [
        ':root { color-scheme: light dark; --text: #1c1c21; --muted: #55555f; --back: #ffffff; --line: #cfd0d8; --soft: #f2f3f6; --link: #0b57d0; }',
        '@media (prefers-color-scheme: dark) { :root { --text: #ececf1; --muted: #b4b4c0; --back: #16161b; --line: #43434e; --soft: #22222a; --link: #8ab4f8; } }',
        'body { margin: 0 auto; max-width: 46rem; padding: 2rem 1.25rem 4rem; font: 1.0625rem/1.6 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: var(--text); background: var(--back); }',
        'h1 { font-size: 2rem; line-height: 1.2; margin: 0 0 .5rem; }',
        'h2 { font-size: 1.5rem; line-height: 1.25; margin: 2.5rem 0 .75rem; padding-top: 1rem; border-top: 2px solid var(--line); }',
        'h3 { font-size: 1.2rem; line-height: 1.3; margin: 2rem 0 .5rem; }',
        'h4 { font-size: 1.05rem; margin: 1.25rem 0 .35rem; }',
        'a { color: var(--link); } a:focus-visible { outline: 3px solid var(--link); outline-offset: 2px; }',
        '.meta, .count, .effect, figcaption { color: var(--muted); }',
        '.effect { font-style: italic; margin-bottom: .25rem; }',
        'img { display: block; max-width: 100%; height: auto; border-radius: 4px; }',
        'figure { margin: 1rem 0; } figcaption { font-size: .95rem; margin-top: .3rem; }',
        '.no-description { font-style: italic; }',
        '.not-included { color: var(--muted); font-size: .95rem; font-style: italic; margin: .75rem 0; }',
        'figure.background { border-left: 4px solid var(--line); padding-left: .75rem; }',
        'tfoot td, tfoot th { font-weight: 600; background: var(--soft); }',
        'table { border-collapse: collapse; width: 100%; margin: .75rem 0 1.25rem; font-variant-numeric: tabular-nums; }',
        'caption { text-align: left; font-weight: 600; padding-bottom: .35rem; }',
        'th, td { border: 1px solid var(--line); padding: .35rem .6rem; text-align: left; vertical-align: top; }',
        'thead th { background: var(--soft); }',
        'blockquote { margin: 1rem 0; padding: .25rem 1rem; border-left: 4px solid var(--line); }',
        'pre { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--soft); padding: .75rem; border-radius: 4px; }',
        '.notes { margin: 1rem 0; padding: .25rem 1rem .5rem; border-left: 4px solid var(--line); background: var(--soft); }',
        '.transcript { margin: .75rem 0 1.25rem; padding: .25rem 1rem .5rem; border-left: 4px solid var(--line); } .transcript p { margin: .3rem 0; } .time { display: inline-block; min-width: 3.2rem; color: var(--muted); font-variant-numeric: tabular-nums; }',
        '@media print { :root { --text: #000; --muted: #333; --back: #fff; --line: #999; --soft: #eee; --link: #000; }',
        '  body { max-width: none; padding: 0; font-size: 11pt; } nav { break-after: page; } h2 { border-top: 0; }',
        '  h2, h3, h4, caption { break-after: avoid; } figure, img, tr, .notes, blockquote { break-inside: avoid; } img { max-height: 10cm; width: auto; } a { text-decoration: none; } }',
      ].join('\n');
    },

    /** One slide: its heading (h3), its texts in reading order, its speaker notes when asked. */
    slideHtml(scene, index, context) {
      const title = Array.from(scene.querySelectorAll('h1, h2')).concat(Array.from(scene.querySelectorAll('h3'))).find(heading => !heading.closest(this.SKIP) && this.text(heading));
      const heading = title ? this.text(title, true) : (scene.getAttribute('data-title') || ui('reading.slide', { number: index + 1 }));
      const headingLang = title ? title.getAttribute('lang') : (context.fallbackLang && deckLanguages.translationOf(scene, editorLanguages.code()) !== null ? editorLanguages.code() : null);   // (its own language when it differs from the slide's)
      context.title = title || null;
      context.gaps = new Set();   // what this slide has that the reading version cannot show (one short note at its end)
      scene.querySelectorAll('iframe, canvas').forEach(frame => { if (!(frame.parentElement && frame.parentElement.closest(this.SKIP))) context.gaps.add('embedded'); });
      const content = this.backgroundHtml(scene, context) + Array.from(scene.childNodes).map(node => this.nodeHtml(node, context)).join('');
      let notes = '';
      const aside = scene.querySelector(':scope > .speaker-notes');
      if (context.notes && aside) {
        const lines = Array.from(aside.querySelectorAll('p, li')).map(line => this.inlineHtml(line)).filter(Boolean);
        if (!lines.length && this.text(aside)) lines.push(escapeHtml(this.text(aside)));
        if (lines.length) notes = '<div class="notes"' + (aside.getAttribute('lang') ? ' lang="' + escapeHtml(aside.getAttribute('lang')) + '"' : '') + '>\n<h4>' + escapeHtml(ui('reading.notes')) + '</h4>\n' + lines.map(line => '<p>' + line + '</p>').join('\n') + '\n</div>\n';
      }
      const gaps = context.gaps.size ? '<p class="not-included">' + escapeHtml(ui('reading.notIncluded', { list: Array.from(context.gaps).map(gap => ui('reading.gap_' + gap)).join(', ') })) + '</p>\n' : '';
      return '<section class="slide"' + (context.fallbackLang ? ' lang="' + escapeHtml(context.fallbackLang) + '"' : '') + ' aria-labelledby="' + context.anchors.get(scene.getAttribute('data-name')) + '">\n<h3 id="' + context.anchors.get(scene.getAttribute('data-name')) + '"' + (headingLang ? ' lang="' + escapeHtml(headingLang) + '"' : '') + '>' +
        escapeHtml((index + 1) + '. ' + heading) + '</h3>\n' + content + gaps + notes + '</section>';
    },

    /** The words of an element, spaces tidied (spaced: also a word break between elements side by side and at a line break, for headings). */
    text(element, spaced) {
      if (!element) return '';
      if (!spaced) return element.textContent.replace(/\s+/g, ' ').trim();
      const label = (element.getAttribute('aria-label') || '').trim();
      if (label) return label.replace(/\s+/g, ' ');   // (a heading read as one word, e.g. letters in spans: its label says it)
      const single = node => node && node.nodeType === Node.ELEMENT_NODE && node.textContent.trim().length === 1;   // (one letter each: one word)
      const parts = [];
      // two elements side by side (the lines of a split heading) and a line break are word breaks, even with no space between them in the file
      const walk = node => {
        if (node.nodeType === Node.TEXT_NODE) parts.push(node.data);
        else if (node.nodeType === Node.ELEMENT_NODE) {
          const before = node.previousSibling;
          if (node.localName === 'br' || (before && before.nodeType === Node.ELEMENT_NODE && !(this.FORMATS.has(before.tagName) && this.FORMATS.has(node.tagName)) && !(single(before) && single(node)))) parts.push(' ');   // (as inlineHtml: bold next to italic stays one word)
          node.childNodes.forEach(walk);
        }
      };
      element.childNodes.forEach(walk);
      return parts.join('').replace(/\s+/g, ' ').trim();
    },

    /** The HTML for a node in reading order (a block, or loose text as a paragraph). */
    nodeHtml(node, context) {
      if (node.nodeType === Node.TEXT_NODE) return node.data.trim() ? '<p>' + escapeHtml(node.data.replace(/\s+/g, ' ').trim()) + '</p>\n' : '';
      if (node.nodeType !== Node.ELEMENT_NODE || node.matches(this.SKIP)) return '';
      return this.elementHtml(node, context);
    },
    childrenHtml(element, context) { return Array.from(element.childNodes).map(node => this.nodeHtml(node, context)).join(''); },
    hasBlocks(element) { return !!element.querySelector(this.BLOCKS); },

    /** An element with a background picture (a slide, or a block): the picture as a figure with its description, before its content. */
    elementHtml(element, context) {
      const background = element.hasAttribute('data-asset-background') ? this.backgroundHtml(element, context) : '';
      return background + this.elementBody(element, context);
    },
    /** The background picture of an element (data-asset-background) as a figure: description from data-background-alt, else marked as having none. */
    backgroundHtml(element, context) {
      const name = element.getAttribute('data-asset-background');
      if (!name) return '';
      const small = context.pictures.get(String(assetUrl(name, context.assets)));
      if (!small) { context.gaps.add('picture'); return ''; }
      const alt = (element.getAttribute('data-background-alt') || '').replace(/\s+/g, ' ').trim();
      return '<figure class="background"><img src="' + escapeHtml(small) + '" alt="' + escapeHtml(alt) + '"><figcaption' + (alt ? '' : ' class="no-description"') + '>' + escapeHtml(alt ? ui('reading.backgroundOf', { description: alt }) : ui('reading.backgroundNone')) + '</figcaption></figure>\n';
    },
    /** The words a drawing (svg) says: its label, its title and description, the words drawn in it; '' for an icon or decoration. */
    svgWords(svg) {
      const words = [];
      const label = (svg.getAttribute('aria-label') || '').trim();
      if (label) words.push(label);
      const byId = (svg.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map(id => { const target = svg.ownerDocument.getElementById(id); return target ? target.textContent.replace(/\s+/g, ' ').trim() : ''; }).filter(Boolean);
      words.push(...byId);
      ['title', 'desc'].forEach(name => { const node = svg.querySelector(':scope > ' + name); if (node && node.textContent.trim()) words.push(node.textContent.replace(/\s+/g, ' ').trim()); });
      const drawn = Array.from(svg.querySelectorAll('text')).map(node => node.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
      return { described: Array.from(new Set(words)), drawn };
    },
    /** A drawing: what it says (label, title, description), the words drawn in it; without any of these only a note when it is a real drawing, not an icon. */
    svgHtml(svg, context) {
      const { described, drawn } = this.svgWords(svg);
      if (!described.length && !drawn.length) {
        const box = String(svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
        const width = box.length === 4 ? box[2] : Number(svg.getAttribute('width')) || 0;
        if (width >= 60 && !svg.closest('.shape, .icon-art, .logo, button')) context.gaps.add('drawing');   // (an icon or a shape is decoration; a big drawing is content)
        return '';
      }
      return (described.length ? '<p class="drawing">' + escapeHtml(ui('reading.drawing', { description: described.join('. ') })) + '</p>\n' : '') +
        (drawn.length ? '<p class="drawing">' + escapeHtml(ui('reading.drawingWords', { words: drawn.join(', ') })) + '</p>\n' : '');
    },
    /** A figure: its content, then its caption as the figure's own caption. */
    figureHtml(figure, context) {
      const caption = figure.querySelector(':scope > figcaption');
      const image = figure.querySelector(':scope > img');
      if (image && !figure.querySelector(':scope > :not(img):not(figcaption)')) return this.pictureHtml(image, context, caption ? this.inlineHtml(caption) : '');   // (a picture with its caption: one figure)
      const inner = Array.from(figure.childNodes).filter(node => node !== caption).map(node => this.nodeHtml(node, context)).join('');
      const words = caption ? this.inlineHtml(caption) : '';
      return inner || words ? '<figure>' + inner + (words ? '<figcaption>' + words + '</figcaption>' : '') + '</figure>\n' : '';
    },
    /** An element's reading by its kind (a poll, an effect, a drawing, a list, a table, a picture, a container). */
    elementBody(element, context) {
      const tag = element.tagName;
      if (element.matches('.fx-poll-list')) return this.pollHtml(element, Array.from(element.querySelectorAll('.fx-poll')));
      if (element.matches('figure.chart, .chart') && element.querySelector('table')) return this.chartHtml(element);
      const effect = effects.find(candidate => element.matches(candidate.selector));
      if (effect) {
        const reader = this.EFFECT_READERS[effect.name];
        const made = reader ? reader.call(this, element, effectTitle(effect), context) : '';
        if (made) return made;
        if (!this.QUIET.has(effect.name)) {
          const words = this.blockHtml(element, context);
          if (!words) { context.gaps.add('effect'); return ''; }   // (an effect with no words in it: nothing to read)
          return '<p class="effect">' + escapeHtml(ui('reading.effectLabel', { name: effectTitle(effect) })) + '</p>\n' + words;
        }
      }
      if (element.getAttribute('role') === 'img' && element.getAttribute('aria-label')) return '<p>' + escapeHtml(element.getAttribute('aria-label')) + '</p>\n';   // (a drawing with words for screen readers: those words)
      if (tag === 'svg' || tag === 'SVG') return this.svgHtml(element, context);
      if (tag === 'FIGURE') return this.figureHtml(element, context);
      if (/^H[1-6]$/.test(tag)) return element === context.title || !this.text(element) ? '' : '<h4>' + this.inlineHtml(element) + '</h4>\n';
      if (tag === 'UL' || tag === 'OL') {
        const items = Array.from(element.children).filter(item => item.tagName === 'LI' && !item.matches(this.SKIP)).map(item => this.hasBlocks(item) ? this.childrenHtml(item, context) : this.inlineHtml(item)).filter(Boolean);
        const kind = tag === 'OL' ? 'ol' : 'ul';
        return items.length ? '<' + kind + '>\n' + items.map(item => '<li>' + item + '</li>').join('\n') + '\n</' + kind + '>\n' : '';
      }
      if (tag === 'TABLE') return this.tableHtml(element);
      if (tag === 'IMG') return this.pictureHtml(element, context);
      if (tag === 'VIDEO' || tag === 'AUDIO') {
        context.gaps.add('media');
        const name = element.getAttribute('aria-label') || element.getAttribute('title') || String(element.getAttribute('data-asset') || '').split('/').pop() || '';
        return '<p>' + escapeHtml(ui(tag === 'VIDEO' ? 'reading.video' : 'reading.sound', { name })) + '</p>\n' + this.transcriptHtml(element, context);
      }
      if (element.matches('.qr-code')) {
        const link = element.getAttribute('data-qr') || '';
        return link ? '<p>' + escapeHtml(ui('reading.qr')) + ' ' + this.linkHtml(link, escapeHtml(link)) + '</p>\n' : '';
      }
      if (tag === 'PRE') return '<pre>' + escapeHtml(element.textContent.replace(/^\n+|\s+$/g, '')) + '</pre>\n';
      if (tag === 'BLOCKQUOTE') return '<blockquote>\n' + this.blockHtml(element, context) + '</blockquote>\n';
      return this.blockHtml(element, context);
    },
    /** The captions of a video or sound as a transcript under it: one line a cue, with its time (round 19A). */
    transcriptHtml(media, context) {
      const track = media.querySelector(':scope > track[data-asset]');
      const cues = track ? mediaCaptions.cuesOfTrack(track, context.assets) : [];
      if (!cues.length) return '';
      const time = seconds => {
        const whole = Math.floor(seconds), hours = Math.floor(whole / 3600), rest = String(whole % 60).padStart(2, '0');
        return hours ? hours + ':' + String(Math.floor(whole / 60) % 60).padStart(2, '0') + ':' + rest : Math.floor(whole / 60) + ':' + rest;
      };
      return '<div class="transcript">\n<h4>' + escapeHtml(ui('reading.transcript')) + '</h4>\n' +
        cues.map(cue => '<p><span class="time">' + time(cue.start) + '</span> ' + escapeHtml(cue.text).replace(/\n/g, '<br>') + '</p>').join('\n') + '\n</div>\n';
    },
    /** A container: its parts one after another, or (only words inside) one paragraph. */
    blockHtml(element, context) {
      if (this.hasBlocks(element)) return this.childrenHtml(element, context);
      const inner = this.inlineHtml(element);
      if (!inner) return '';
      const target = element.getAttribute('data-goto');
      return '<p>' + (target && context.anchors.has(target) ? '<a href="#' + context.anchors.get(target) + '">' + inner + '</a>' : inner) + '</p>\n';
    },
    /** The words of an element with their bold, italics and links; two parts side by side get a space between them. */
    inlineHtml(element) {
      let html = '', afterElement = false, afterTag = '';
      element.childNodes.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE) { html += escapeHtml(node.data); afterElement = false; return; }
        if (node.nodeType !== Node.ELEMENT_NODE || node.matches(this.SKIP) || node.tagName.toLowerCase() === 'svg') return;
        if (node.tagName === 'BR') { html += '<br>'; afterElement = false; return; }
        const inner = this.inlineHtml(node);
        if (!inner) return;
        if (afterElement && !(this.FORMATS.has(afterTag) && this.FORMATS.has(node.tagName))) html += ' ';
        const tag = node.tagName.toLowerCase();
        if (this.FORMATS.has(node.tagName)) html += '<' + tag + '>' + inner + '</' + tag + '>';
        else if (tag === 'a' && node.getAttribute('href')) html += this.linkHtml(node.getAttribute('href'), inner);
        else html += inner;
        afterElement = true;
        afterTag = node.tagName;
      });
      html = html.replace(/\s+/g, ' ').replace(/^(\s|<br>)+|(\s|<br>)+$/g, '');
      const own = element.getAttribute('lang');   // a part in a language of its own says so (round 26B)
      return own && html ? '<span lang="' + escapeHtml(own) + '">' + html + '</span>' : html;
    },
    /** A link to the web or an e-mail address (other addresses: only the words). */
    linkHtml(href, inner) {
      return /^(https?:|mailto:)/i.test(href.trim()) ? '<a href="' + escapeHtml(href.trim()) + '">' + inner + '</a>' : inner;
    },

    /* ---- Pictures ---- */
    pictureUrl(image, assets) {
      const path = image.getAttribute('data-asset');
      return path ? String(assetUrl(path, assets)) : (image.getAttribute('src') || '');
    },
    /** A picture as a smaller data: URL (its longest side PICTURE_MAX); a small or vector picture as it is; null when it cannot be read. */
    async shrinkPicture(url) {
      if (!/^data:image\//i.test(url)) return null;   // (a picture elsewhere on the web or the disk: not in an offline file)
      if (/^data:image\/svg/i.test(url) && url.length < 150000) return url;
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const width = image.naturalWidth || 800, height = image.naturalHeight || 600;
        const scale = Math.min(1, this.PICTURE_MAX / Math.max(width, height));
        if (scale === 1 && url.length < 250000) return url;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        let small = canvas.toDataURL('image/webp', .82);
        if (!/^data:image\/webp/.test(small)) small = canvas.toDataURL('image/png');   // (a browser without WebP: PNG keeps see-through parts)
        return small.length < url.length ? small : url;
      } catch (error) {
        return null;
      }
    },
    pictureHtml(image, context, caption) {
      const small = context.pictures.get(this.pictureUrl(image, context.assets));
      const alt = (image.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
      if (!small) { context.gaps.add('picture'); return '<p>' + escapeHtml(ui('reading.pictureMissing', { description: alt || ui('reading.noDescription') })) + '</p>\n'; }
      return '<figure><img src="' + escapeHtml(small) + '" alt="' + escapeHtml(alt) + '"' + (image.getAttribute('lang') ? ' lang="' + escapeHtml(image.getAttribute('lang')) + '"' : '') + '>' + (caption ? '<figcaption>' + caption + '</figcaption>' : alt ? '' : '<figcaption class="no-description">' + escapeHtml(ui('reading.noDescription')) + '</figcaption>') + '</figure>\n';
    },

    /* ---- Tables ---- */
    /** A table with its structure: head, body groups and foot as written, column and row spans, header scopes. A table with
        no head and no header cell at all gets its first row as the header row (a row that is all header cells too). */
    tableHtml(table, caption) {
      const usable = rows => Array.from(rows).filter(row => !row.matches(this.SKIP) && row.cells.length);
      let head = table.tHead ? usable(table.tHead.rows) : [];
      let bodies = Array.from(table.tBodies).map(body => usable(body.rows)).filter(rows => rows.length);
      const foot = table.tFoot ? usable(table.tFoot.rows) : [];
      const loose = usable(Array.from(table.children).filter(child => child.tagName === 'TR'));   // (rows outside any group)
      if (loose.length) bodies.unshift(loose);
      if (!head.length && bodies.length) {
        const first = bodies[0][0], hasHeaders = Array.from(table.querySelectorAll('th')).length > 0;
        if (Array.from(first.cells).every(cell => cell.tagName === 'TH') || !hasHeaders) { head = [first]; bodies[0] = bodies[0].slice(1); }
      }
      bodies = bodies.filter(rows => rows.length);
      if (!head.length && !bodies.length && !foot.length) return '';
      const cell = (node, inHead) => {
        const header = node.tagName === 'TH' || inHead;
        const given = (node.getAttribute('scope') || '').toLowerCase();
        const scope = ['row', 'col', 'rowgroup', 'colgroup'].includes(given) ? given : inHead ? (node.colSpan > 1 ? 'colgroup' : 'col') : (node.rowSpan > 1 ? 'rowgroup' : 'row');
        const tag = header ? 'th' : 'td';
        return '<' + tag + (header ? ' scope="' + scope + '"' : '') + (node.colSpan > 1 ? ' colspan="' + node.colSpan + '"' : '') + (node.rowSpan > 1 ? ' rowspan="' + node.rowSpan + '"' : '') + '>' + this.inlineHtml(node) + '</' + tag + '>';
      };
      const rowHtml = (row, inHead) => '<tr>' + Array.from(row.cells).map(node => cell(node, inHead)).join('') + '</tr>';
      const tableCaption = caption || this.text(table.querySelector('caption'));
      return '<table>' + (tableCaption ? '<caption>' + escapeHtml(tableCaption) + '</caption>' : '') + '\n' +
        (head.length ? '<thead>\n' + head.map(row => rowHtml(row, true)).join('\n') + '\n</thead>\n' : '') +
        bodies.map(rows => '<tbody>\n' + rows.map(row => rowHtml(row, false)).join('\n') + '\n</tbody>\n').join('') +
        (foot.length ? '<tfoot>\n' + foot.map(row => rowHtml(row, false)).join('\n') + '\n</tfoot>\n' : '') + '</table>\n';
    },
    /** A table from rows of plain values: columns (the header), rows ([first cell (a row header), other cells]). */
    dataTableHtml(caption, columns, rows) {
      if (!rows.length) return '';
      return '<table><caption>' + escapeHtml(caption) + '</caption>\n<thead>\n<tr>' + columns.map(column => '<th scope="col">' + escapeHtml(column) + '</th>').join('') + '</tr>\n</thead>\n<tbody>\n' +
        rows.map(row => '<tr><th scope="row">' + escapeHtml(row[0]) + '</th>' + row.slice(1).map(value => '<td>' + escapeHtml(value) + '</td>').join('') + '</tr>').join('\n') + '\n</tbody>\n</table>\n';
    },
    /** "42 %" of the total, one decimal at most. */
    shareText(value, total) { return total ? (Math.round(value / total * 1000) / 10) + '%' : ''; },
    /** A chart (figure.chart): its rows as a table, under the kind of chart. */
    chartHtml(figure) {
      const rows = chartRowsOf(figure);
      const unit = figure.getAttribute('data-unit') || '';
      const kind = figure.getAttribute('data-chart') || 'bar';
      const kindName = ui(kind === 'line' ? 'chart.kindLine' : kind === 'pie' ? 'chart.kindPie' : kind === 'hbar' ? 'chart.kindBarsH' : 'chart.kindBar');
      const caption = this.text(figure.querySelector('figcaption')) || kindName;
      const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0);   // (a pie leaves negative numbers out, like the chart)
      const columns = [ui('reading.colItem'), ui('reading.colValue') + (unit ? ' (' + unit + ')' : '')].concat(kind === 'pie' ? [ui('reading.colShare')] : []);
      return '<p class="effect">' + escapeHtml(ui('reading.effectLabel', { name: kindName })) + '</p>\n' +
        this.dataTableHtml(caption, columns, rows.map(row => [row.label + (row.highlight ? ' (' + ui('reading.highlighted') + ')' : ''), row.valueText].concat(kind === 'pie' ? [row.value < 0 ? ui('chart.negativeNotShown') : this.shareText(row.value, total)] : [])));
    },
    /** Poll bars: answer, votes and share. */
    pollHtml(element, polls) {
      const rows = polls.map(poll => [this.text(poll.querySelector('.poll-label')), this.text(poll.querySelector('.poll-votes'))]).filter(row => row[0] || row[1]);
      const figures = pollFigures(rows.map(row => pollVotes(row[1])));   // (the live poll's own counting: same parser, rounding, share and winner)
      return this.dataTableHtml(ui('reading.poll'), [ui('reading.colAnswer'), ui('reading.colVotes'), ui('reading.colShare')],
        rows.map((row, index) => [row[0] + (figures.winners[index] ? ' (' + ui('reading.winner') + ')' : ''), row[1], figures.percents[index] + '%']));
    },
    /** One number with its label (waffle, gauge, odometer): a table of one row. */
    oneValueHtml(name, label, value) {
      if (!value) return '';
      return this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colValue')], [[label || name, value]]);
    },

    /** Data effects as tables and effects that need a sentence, by effect name (the authored HTML is the end state). */
    EFFECT_READERS: {
      donut(element, name) {
        const rows = Array.from(element.querySelectorAll('.fx-donut-data li')).map(item => [this.text(item.querySelector('b')), this.text(item.querySelector('span'))]);
        const total = rows.reduce((sum, row) => sum + effectNumber(row[1]), 0);   // (the ring's own numbers: effectNumber)
        return this.dataTableHtml(this.text(element.querySelector('.fx-donut-caption')) || name, [ui('reading.colItem'), ui('reading.colValue'), ui('reading.colShare')], rows.map(row => row.concat([this.shareText(effectNumber(row[1]), total)])));
      },
      'bar-race'(element, name) {
        const table = element.querySelector('table');
        return table ? '<p class="effect">' + escapeHtml(ui('reading.barRace')) + '</p>\n' + this.tableHtml(table, name) : '';
      },
      waffle(element, name) { return this.oneValueHtml(name, this.text(element.querySelector('.fx-waffle-label')), this.text(element.querySelector('.fx-waffle-big'))); },
      gauge(element, name) { return this.oneValueHtml(name, this.text(element.querySelector('.fx-gauge-label')), this.text(element.querySelector('.fx-gauge-value'))); },
      odometer(element, name) { return this.oneValueHtml(name, this.text(element.querySelector('.fx-odometer-label')), this.text(element.querySelector('.fx-odometer-number'))); },
      'line-draw'(element, name) {
        const rows = Array.from(element.querySelectorAll('li')).map(item => [this.text(item.querySelector('span')), this.text(item.querySelector('b')), item.getAttribute('data-callout') || '']);
        return this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colValue'), ui('reading.colNote')], rows);
      },
      funnel(element, name) {
        const rows = Array.from(element.querySelectorAll('li')).map(item => [this.text(item.querySelector('b')), this.text(item.querySelector('span'))]);
        const first = rows.length ? effectNumber(rows[0][1]) : 0;
        return this.dataTableHtml(name, [ui('reading.colStage'), ui('reading.colValue'), ui('reading.colOfFirst')], rows.map(row => row.concat([this.shareText(effectNumber(row[1]), first)])));
      },
      heatmap(element, name) {
        const levels = String(element.getAttribute('data-levels') || '').replace(/[^0-9]/g, '');
        if (!levels) return '';
        const rows = [];
        for (let start = 0; start < levels.length; start += 7) rows.push([ui('reading.week', { number: rows.length + 1 })].concat(levels.slice(start, start + 7).split('')));
        const columns = [ui('reading.colWeek')].concat([1, 2, 3, 4, 5, 6, 7].map(number => ui('reading.day', { number })));
        return this.dataTableHtml(ui('reading.heatmap', { name }), columns, rows.map(row => row.concat(new Array(8 - row.length).fill(''))));
      },
      multiples(element, name) {   // (every panel by period, a blank period stays empty: the full table the slide itself does not print)
        const labels = multiplesLabels(element);
        const panels = multiplesPanels(element), width = Math.max(labels.length, ...panels.map(panel => panel.tokens.length));
        const head = [ui('reading.colItem')].concat(Array.from({ length: width }, (value, at) => labels[at] || String(at + 1)));
        return this.dataTableHtml(name, head, panels.map(panel => [panel.title].concat(Array.from({ length: width }, (value, at) => panel.tokens[at] || ''))));
      },
      waterfall(element, name) {   // (every bar with its change and the running total; the one computed total, as the chart shows it)
        const rows = waterfallRows(element).map(row => {
          const label = this.text(row.item.querySelector('b')), note = this.text(row.item.querySelector('em'));
          const change = row.kind === 'start' || row.kind === 'total' ? formatChartNumber(row.to) : (row.to - row.from >= 0 ? '+' : '−') + formatChartNumber(Math.abs(row.to - row.from));
          return [label, change, formatChartNumber(row.to), note];
        });
        return this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colChange'), ui('reading.colRunning'), ui('reading.colNote')], rows);
      },
      'what-if'(element, name) {   // (the baseline and each preset: the slider's number and every measure; the slider itself is a way to see more)
        const { parts, input, measures } = whatIfChecks(element), slider = parts.model.slider;
        if (!slider) return '';
        const rowOf = (label, index) => [label, input.look.format(slider.at(index), input.decimals)].concat(measures.map(measure => measure.look.format(measure.values[index], measure.decimals)));
        const rows = [rowOf(ui('reading.baseline'), slider.baseIndex)].concat(parts.presets.map(preset => rowOf(preset.label + (preset.text ? ' (' + preset.text + ')' : ''), slider.indexOf(parseWrittenNumber(preset.text).value))));
        const intro = ui('reading.whatif', { input: parts.rowLabel || slider.name, from: input.look.format(slider.lo, input.decimals), to: input.look.format(slider.hi, input.decimals), step: formatChartNumber(slider.step), base: input.look.format(slider.at(slider.baseIndex), input.decimals) });
        return '<p class="effect">' + escapeHtml(ui('reading.effectLabel', { name })) + ' ' + escapeHtml(intro) + '</p>\n' +
          this.dataTableHtml(name, [ui('reading.colItem'), parts.rowLabel || slider.name].concat(measures.map(measure => measure.label)), rows);
      },
      interval(element, name) {   // (every row with its group, estimate and ends; the reference line in words)
        let group = '';
        const rows = [];
        intervalRows(element).forEach(row => {
          if (row.group) { group = row.label; return; }
          rows.push([row.label, group, row.estimate.text, row.low.text, row.high.text]);
        });
        const reference = intervalReference(element);
        return (reference ? '<p class="effect">' + escapeHtml(ui('reading.intervalRef', { value: formatChartNumber(reference.value), label: reference.label ? ' (' + reference.label + ')' : '' })) + '</p>\n' : '') +
          this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colGroup'), ui('reading.colEstimate'), ui('reading.colLow'), ui('reading.colHigh')], rows);
      },
      poll(element) { return element.closest('.fx-poll-list') ? '' : this.pollHtml(element, [element]); },
      ranking(element, name) {
        const rows = Array.from(element.querySelectorAll('.rank-row')).map((row, index) => [String(index + 1), this.text(row.querySelector('.rank-name')), this.text(row.querySelector('.rank-note'))]);
        return this.dataTableHtml(name, [ui('reading.colRank'), ui('reading.colItem'), ui('reading.colNote')], rows);
      },
      wheel(element, name) {
        const names = Array.from(element.querySelectorAll('.wheel-names li')).map(item => this.text(item)).filter(Boolean);
        return names.length ? '<p>' + escapeHtml(ui('reading.effectWith', { name }) + ' ' + names.join(', ') + '.') + '</p>\n' : '';
      },
      'word-cloud'(element, name) {
        const words = Array.from(element.querySelectorAll('li')).map((item, index) => ({ word: this.text(item), weight: Number(item.getAttribute('data-weight')) || 1, index })).filter(item => item.word);
        words.sort((a, b) => b.weight - a.weight || a.index - b.index);
        return words.length ? '<p>' + escapeHtml(ui('reading.wordCloud', { name }) + ' ' + words.map(item => item.word).join(', ') + '.') + '</p>\n' : '';
      },
    },
  };

