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
      const dialog = editor.openDialog(ui('scope.titleSlides'), { icon: 'copy' });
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
      const dialog = editor.openDialog(ui('editor.pack.title'), { icon: 'package' });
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
        '<style>body { font: 18px/1.5 system-ui, sans-serif; max-width: 30em; margin: 12vh auto; padding: 2em; border: 1px solid #d7d8de; border-radius: 16px; box-shadow: 0 12px 40px rgb(0 0 0 / .08); } h1 { margin-top: 0; letter-spacing: -.02em; } a { display: inline-block; padding: .5em 1.2em; border-radius: 99px; background: #0b57d0; color: #fff; text-decoration: none; }</style>\n</head>\n<body>\n' +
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
      const rows = cueRowsOf(talk, {
        number: (scene, at) => at + 1, title: slideTitle, seconds: scene => parseInt(scene.getAttribute('data-estimate'), 10) || 0, by: formatMinutesSeconds,
        speaker: scene => editorSpeakers.inForce(scene),   // (from the whole talk: a version may start after the name was given)
        clicks: scene => stepCues(scene, this.clickCue),
        notes: scene => Array.from((scene.querySelector('.speaker-notes') || { children: [] }).children).map(part => {
          const text = part.textContent.replace(/\s+/g, ' ').trim();
          const click = part.hasAttribute('data-note-step') ? parseInt(part.getAttribute('data-note-step'), 10) : 0;
          return text ? '<p>' + (click ? '<b class="at">' + escapeHtml(ui('editor.pack.clickN', { step: click })) + '</b> ' : '') + escapeHtml(text) + '</p>' : '';
        }).join(''),
      });
      const total = rows.reduce((sum, row) => sum + row.seconds, 0);
      const summary = [this.versionName(picked), ui(rows.length === 1 ? 'route.oneSlide' : 'route.slides', { count: rows.length }), ui('cuesheet.planned', { time: formatMinutesSeconds(total) }), this.dateText(now) + ' ' + this.timeText(now)];
      return '<!doctype html>\n<html lang="' + escapeHtml(document.documentElement.lang || 'en') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + escapeHtml(DEFAULT_TITLE) + ' · ' + escapeHtml(ui('editor.pack.cueTitle')) + '</title>\n' +
        '<style>\n@page { size: A4 portrait; margin: 10mm; }\n@page { @bottom-right { content: counter(page); font: 8pt system-ui, sans-serif; color: #666; } }\nbody { font: 13px/1.4 system-ui, sans-serif; color: #111; margin: 12px; }\nh1 { font-size: 24px; margin: 0 0 2px; }\nh2 { font-size: 15px; margin: 18px 0 4px; }\nheader { margin-bottom: 14px; padding-bottom: 8px; border-bottom: 2px solid #111; }\nheader p { margin: 0; color: #555; }\n' +
        'table { border-collapse: collapse; width: 100%; }\nth, td { border-bottom: 1px solid #bbb; padding: 5px 7px; vertical-align: top; text-align: left; }\nth { background: #eeeef2; font-size: 11px; letter-spacing: .04em; text-transform: uppercase; color: #555; }\ntr { break-inside: avoid; }\n' +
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
    // effects that only move or decorate their words: their words are read, no name in front
    QUIET: new Set(['kinetic', 'decode', 'split-flap', 'particles', 'parallax', 'fireworks', 'emoji-rain', 'scratch']),
    withNotes: false,

    /** Opens the window: what it is, Include the speaker notes, Save. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('reading.title'), { icon: 'book' });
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
      const context = readingText.context({ assets, pictures, anchors, notes: !!(options && options.notes), fallbackLang: shownLang && shownLang !== originalLang ? originalLang : '',
        effect: element => this.effectHtml(element),
        imageUrl: image => pictures.get(this.pictureUrl(image, assets)),
        backgroundUrl: name => pictures.get(String(assetUrl(name, assets))) });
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
        'h1 { font-size: 2.4rem; line-height: 1.15; letter-spacing: -.02em; margin: 0 0 .6rem; text-wrap: balance; }',
        'h2 { font-size: 1.5rem; line-height: 1.25; margin: 3rem 0 .75rem; padding-top: 1rem; border-top: 1px solid var(--line); letter-spacing: -.01em; }',
        'h3 { font-size: 1.2rem; line-height: 1.3; margin: 2rem 0 .5rem; }',
        'header { padding-bottom: 1.5rem; border-bottom: 1px solid var(--line); } .meta { margin: 0; font-size: .95rem; }',
        'nav h2 { margin: 1.5rem 0 .5rem; padding: 0; border: 0; font-size: .8rem; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); } nav ol { margin: 0; padding-left: 2rem; } nav li { margin: .25rem 0; }',
        'section.slide { margin: 1.5rem 0; padding: 1.25rem 1.5rem; border: 1px solid var(--line); border-radius: 14px; background: color-mix(in srgb, var(--soft) 45%, var(--back)); } section.slide > h3:first-child { margin-top: 0; }',
        'html { scroll-behavior: smooth; scroll-padding-top: 1rem; } @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }',
        '@media (min-width: 1100px) { body { max-width: 72rem; display: grid; grid-template-columns: 15rem minmax(0, 46rem); column-gap: 3rem; justify-content: center; } header { grid-column: 1 / -1; } nav { grid-row: 2; position: sticky; top: 1rem; align-self: start; max-height: calc(100vh - 2rem); overflow: auto; scrollbar-width: thin; scroll-target-group: auto; } nav ol { list-style: none; padding: 0; } nav a { display: block; padding: .15rem 0 .15rem .75rem; border-left: 3px solid var(--line); color: var(--muted); text-decoration: none; } nav a:hover { color: var(--text); } nav a:target-current { border-left-color: var(--link); color: var(--text); font-weight: 600; } main { grid-row: 2; } }',
        '@supports (animation-timeline: scroll()) { @keyframes reading-progress { to { transform: scaleX(1); } } body::before { content: ""; position: fixed; z-index: 2; inset: 0 0 auto 0; height: 3px; background: var(--link); transform: scaleX(0); transform-origin: 0 50%; animation: reading-progress linear both; animation-timeline: scroll(root); } }',
        'h4 { font-size: 1.05rem; margin: 1.25rem 0 .35rem; }',
        'a { color: var(--link); } a:focus-visible { outline: 3px solid var(--link); outline-offset: 2px; }',
        '.meta, .count, .effect, figcaption { color: var(--muted); }',
        '.effect { font-style: italic; margin-bottom: .25rem; }',
        'img { display: block; max-width: 100%; height: auto; border-radius: 10px; }',
        'figure { margin: 1rem 0; } figcaption { font-size: .95rem; margin-top: .3rem; }',
        '.no-description { font-style: italic; }',
        '.not-included { color: var(--muted); font-size: .95rem; font-style: italic; margin: .75rem 0; }',
        'figure.background { border-left: 4px solid var(--line); padding-left: .75rem; }',
        'tfoot td, tfoot th { font-weight: 600; background: var(--soft); }',
        'table { border-collapse: collapse; width: 100%; margin: .75rem 0 1.25rem; font-variant-numeric: tabular-nums; }',
        'caption { text-align: left; font-weight: 600; padding-bottom: .35rem; }',
        'th, td { border: 1px solid var(--line); padding: .35rem .6rem; text-align: left; vertical-align: top; }',
        'thead th { background: var(--soft); }',
        'blockquote { margin: 1rem 0; padding: .25rem 1rem; border-left: 4px solid var(--link); }',
        'pre { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--soft); padding: .75rem 1rem; border-radius: 10px; }',
        '.notes { margin: 1rem 0 0; padding: .25rem 1rem .5rem; border-left: 4px solid var(--line); border-radius: 0 10px 10px 0; background: var(--soft); }',
        '.transcript { margin: .75rem 0 1.25rem; padding: .25rem 1rem .5rem; border-left: 4px solid var(--line); } .transcript p { margin: .3rem 0; } .time { display: inline-block; min-width: 3.2rem; color: var(--muted); font-variant-numeric: tabular-nums; }',
        '@media print { :root { --text: #000; --muted: #333; --back: #fff; --line: #999; --soft: #eee; --link: #000; }',
        '  body { display: block; max-width: none; padding: 0; font-size: 11pt; } body::before { display: none; } nav { position: static; break-after: page; } nav a { border: 0; padding: 0; color: #000; } h2 { border-top: 0; } section.slide { padding: 0; border: 0; background: none; } header { border: 0; } @page { margin: 18mm 16mm; @bottom-right { content: counter(page); font: 8pt system-ui, sans-serif; color: #555; } }',
        '  h2, h3, h4, caption { break-after: avoid; } figure, img, tr, .notes, blockquote { break-inside: avoid; } img { max-height: 10cm; width: auto; } a { text-decoration: none; } }',
      ].join('\n');
    },

    /** An effect as words or a table (null: not an effect, or one that only moves its words, which are read as they are; '' when nothing in it can be read). */
    effectHtml(element) {
      const effect = effects.find(candidate => element.matches(candidate.selector));
      if (!effect) return null;
      const reader = this.EFFECT_READERS[effect.name];
      const made = reader ? reader.call(readingText, element, effectTitle(effect)) : '';
      if (made) return made;
      if (this.QUIET.has(effect.name)) return null;
      const words = readingText.blockHtml(element);
      if (!words) { readingText.cx.gaps.add('effect'); return ''; }   // (an effect with no words in it: nothing to read)
      return '<p class="effect">' + escapeHtml(ui('reading.effectLabel', { name: effectTitle(effect) })) + '</p>\n' + words;
    },

    /** One slide: its heading (h3), its texts in reading order, its speaker notes when asked. */
    slideHtml(scene, index, context) {
      context.gaps = new Set();   // what this slide has that the reading version cannot show (one short note at its end)
      scene.querySelectorAll('iframe, canvas').forEach(frame => { if (!(frame.parentElement && frame.parentElement.closest(readingText.SKIP))) context.gaps.add('embedded'); });
      const { heading: titleElement, title, html: content } = readingText.render(scene, context);
      const heading = title || (scene.getAttribute('data-title') || ui('reading.slide', { number: index + 1 }));
      const headingLang = titleElement ? titleElement.getAttribute('lang') : (context.fallbackLang && deckLanguages.translationOf(scene, editorLanguages.code()) !== null ? editorLanguages.code() : null);   // (its own language when it differs from the slide's)
      let notes = '';
      const aside = scene.querySelector(':scope > .speaker-notes');
      if (context.notes && aside) {
        const lines = readingText.within(context, () => Array.from(aside.querySelectorAll('p, li')).map(line => readingText.inlineHtml(line.cloneNode(true))).filter(Boolean));   // (a bold or linked phrase reads the context render has cleared; the copy is out of the notes, which the reading skips)
        if (!lines.length && readingText.text(aside)) lines.push(escapeHtml(readingText.text(aside)));
        if (lines.length) notes = '<div class="notes"' + (aside.getAttribute('lang') ? ' lang="' + escapeHtml(aside.getAttribute('lang')) + '"' : '') + '>\n<h4>' + escapeHtml(ui('reading.notes')) + '</h4>\n' + lines.map(line => '<p>' + line + '</p>').join('\n') + '\n</div>\n';
      }
      const gaps = context.gaps.size ? '<p class="not-included">' + escapeHtml(ui('reading.notIncluded', { list: Array.from(context.gaps).map(gap => ui('reading.gap_' + gap)).join(', ') })) + '</p>\n' : '';
      return '<section class="slide"' + (context.fallbackLang ? ' lang="' + escapeHtml(context.fallbackLang) + '"' : '') + ' aria-labelledby="' + context.anchors.get(scene.getAttribute('data-name')) + '">\n<h3 id="' + context.anchors.get(scene.getAttribute('data-name')) + '"' + (headingLang ? ' lang="' + escapeHtml(headingLang) + '"' : '') + '>' +
        escapeHtml((index + 1) + '. ' + heading) + '</h3>\n' + content + gaps + notes + '</section>';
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

