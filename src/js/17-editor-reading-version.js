//@ Section 17: readingVersion, File › Share and export… › Reading version (one long accessible page of the talk: texts, tables, pictures, notes).
//@ uses: asLanguage, notesWithoutSamples, noteLineNodes, wrapLooseNoteWords, editor, exportScope, editorCanvas, editorLanguages, deckLanguages, readingText, scenes, currentFileName, escapeHtml, formatChartNumber, chartLocal, ui, pictureCreditsOf, creditHtml, slideWordsHtml, uiHtml, englishHtml, interfaceWords (from 13-copy-policy, 17-editor-core-editor, 17-editor-core, 17-editor-export, 18-editor-canvas, 17-editor-languages, 04b-languages, 16c-reading-text, 02-state, 03-helpers, 07-chart-helpers, 04-texts)
//@ where: editor-only
  /** Round 303: a day as the slides' language writes it, its month in words ("December 18, 2026", "18 december 2026", "18 décembre 2026"); English when the language is unknown. */
  function readingDate(date, lang) {
    try { return date.toLocaleDateString(lang || 'en', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (error) { return date.toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' }); }
  }

  /** File › Share and export… › Reading version: the talk as one plain page to read (texts, tables, pictures, optionally the notes). */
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
        const withNotes = this.withNotes = notes.checked;   // (as it was when Save was pressed: the file and its name agree)
        go.disabled = true;
        go.textContent = ui('reading.saving');
        this.build({ notes: withNotes, scenes: picked.scenes }).then(html => {
          const fileName = exportStem(picked.route) + (withNotes ? '-reading-notes.html' : '-reading.html');
          const size = downloadFile(fileName, html, 'text/html;charset=utf-8');
          if (box.isConnected && !dialog.hidden) {   // (never a window opened since)
            if (go.shareMade) go.shareMade(size, withNotes ? 'notes' : 'plain');
            editor.closeDialog();
          }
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
      const included = (options && options.scenes ? options.scenes : editor.modelScenes()).filter(scene => !scene.hasAttribute('data-skip')).map(scene => editorLanguages.bakedScene(scene));   // (the language shown in the editor)   // (options.scenes: the slides chosen in the window)
      const ordered = included.filter(scene => !scene.hasAttribute('data-backup')).concat(included.filter(scene => scene.hasAttribute('data-backup')));
      const anchors = new Map(ordered.map((scene, index) => [scene.getAttribute('data-name'), 'slide-' + (index + 1)]));
      // the pictures first (scaled down once each), so the rest is written in one go
      const pictures = new Map();
      for (const scene of ordered) {
        const sources = Array.from(scene.querySelectorAll('img')).map(image => this.pictureUrl(image, assets));
        [scene].concat(Array.from(scene.querySelectorAll('[data-asset-background]'))).forEach(element => { if (element.getAttribute('data-asset-background')) sources.push(String(assetUrl(element.getAttribute('data-asset-background'), assets))); });   // (slide backgrounds too)
        for (const url of sources) if (url && !pictures.has(url)) pictures.set(url, await this.shrinkPicture(url));
      }
      const lang = editorLanguages.code() || model.documentElement.getAttribute('lang') || document.documentElement.getAttribute('lang') || 'en';
      return asLanguage(lang, () => {   // (the English words are marked for the language of this file)
        // the reading version is in the language shown; a part without a translation keeps the original's language mark
        const shownLang = editorLanguages.code(), originalLang = (model.documentElement.getAttribute('lang') || 'en').toLowerCase();
        const context = readingText.context({ assets, pictures, anchors, notes: !!(options && options.notes), fallbackLang: shownLang && shownLang !== originalLang ? originalLang : '',
          effect: element => this.effectHtml(element), noHints: true,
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
        const deckTitle = editorTitle();   // (the same title as every other output)
        const contents = chapters.map((chapter, number) => '<li><a href="#chapter-' + (number + 1) + '">' + escapeHtml(chapter.title) + '</a>' +
          (chapter.slides.length > 1 ? ' <span class="count">(' + englishHtml(ui('reading.slideCount', { count: chapter.slides.length })) + ')</span>' : '') + '</li>').join('\n');
        const body = chapters.map((chapter, number) => '<section class="chapter" aria-labelledby="chapter-' + (number + 1) + '">\n<h2 id="chapter-' + (number + 1) + '">' + escapeHtml(chapter.title) + '</h2>\n' +
          chapter.slides.map(([scene, index]) => this.slideHtml(scene, index, context)).join('\n') + '\n</section>').join('\n');
        const made = ui('reading.made', { date: readingDate(new Date(), lang), count: ordered.length });   // (round 303: the date in the slides' language, its month written out: never 12/18 or 18/12)
        const credits = this.creditsHtml(ordered);
        return '<!doctype html>\n<html lang="' + escapeHtml(lang) + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
          '<meta name="color-scheme" content="light dark">\n<title>' + escapeHtml(deckTitle) + '</title>\n<style>\n' + this.css() + '\n</style>\n</head>\n<body>\n' +
          '<header>\n<h1>' + escapeHtml(deckTitle) + '</h1>\n<p class="meta">' + escapeHtml(made) + '</p>\n</header>\n' +
          '<nav aria-labelledby="contents">\n<h2 id="contents">' + englishHtml(ui('reading.contents')) + '</h2>\n<ol>\n' + contents +
          (credits ? '\n<li><a href="#picture-credits">' + englishHtml(ui('print.credits')) + '</a></li>' : '') + '\n</ol>\n</nav>\n' +
          '<main>\n' + body + '\n' + credits + '</main>\n</body>\n</html>\n';
      });
    },

    /** The Picture credits section (the pictures' and icons' credits, each with the numbers of its slides); '' when there are none. */
    creditsHtml(ordered) {
      const credits = pictureCreditsOf(ordered);
      if (!credits.length) return '';
      return '<section class="chapter" aria-labelledby="picture-credits">\n<h2 id="picture-credits">' + englishHtml(ui('print.credits')) + '</h2>\n<ul>\n' +
        credits.map(credit => '<li>' + creditHtml(credit.text) + ' <span class="count">(' + credit.slides.map(index => '<a href="#slide-' + (index + 1) + '">' + (index + 1) + '</a>').join(', ') + ')</span></li>').join('\n') + '\n</ul>\n</section>\n';
    },

    /** The style of the reading version: plain and readable, light or dark as the system is, and for paper. */
    css() {
      return [
        ':root { color-scheme: light dark; --text: #1c1c21; --muted: #55555f; --back: #ffffff; --line: #cfd0d8; --soft: #f2f3f6; --link: #0b57d0; }',
        '@media (prefers-color-scheme: dark) { :root { --text: #ececf1; --muted: #b4b4c0; --back: #16161b; --line: #43434e; --soft: #22222a; --link: #8ab4f8; } }',
        'body { margin: 0 auto; max-width: 46rem; padding: 2rem 1.25rem 4rem; font: 1.0625rem/1.6 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: var(--text); background-color: var(--back); }',
        'h1 { font-size: 2.4rem; line-height: 1.15; letter-spacing: -.02em; margin: 0 0 .6rem; text-wrap: balance; }',
        'h2 { font-size: 1.5rem; line-height: 1.25; margin: 3rem 0 .75rem; padding-top: 1rem; border-top-width: 1px; border-top-style: solid; border-top-color: var(--line); letter-spacing: -.01em; }',
        'h3 { font-size: 1.2rem; line-height: 1.3; margin: 2rem 0 .5rem; }',
        'header { padding-bottom: 1.5rem; border-bottom-width: 1px; border-bottom-style: solid; border-bottom-color: var(--line); } .meta { margin: 0; font-size: .95rem; }',
        'nav h2 { margin: 1.5rem 0 .5rem; padding: 0; border: 0; font-size: .8rem; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); } nav ol { margin: 0; padding-left: 2rem; } nav li { margin: .25rem 0; }',
        'section.slide { margin: 1.5rem 0; padding: 1.25rem 1.5rem; border-width: 1px; border-style: solid; border-color: var(--line); border-radius: 14px; background-color: color-mix(in srgb, var(--soft) 45%, var(--back)); } section.slide > h3:first-child { margin-top: 0; }',
        'html { scroll-behavior: smooth; scroll-padding-top: 1rem; } @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }',
        '@media (min-width: 1100px) { body { max-width: 72rem; display: grid; grid-template-columns: 15rem minmax(0, 46rem); column-gap: 3rem; justify-content: center; } header { grid-column: 1 / -1; } nav { grid-row: 2; position: sticky; top: 1rem; align-self: start; max-height: calc(100vh - 2rem); overflow: auto; scrollbar-width: thin; scroll-target-group: auto; } nav ol { list-style: none; padding: 0; } nav a { display: block; padding: .15rem 0 .15rem .75rem; border-left-width: 3px; border-left-style: solid; border-left-color: var(--line); color: var(--muted); text-decoration: none; } nav a:hover { color: var(--text); } nav a:target-current { border-left-color: var(--link); color: var(--text); font-weight: 600; } nav li { display: flex; align-items: baseline; column-gap: .5rem; } nav li a { flex: 1 1 auto; min-width: 0; } nav .count { flex: none; font-size: .85rem; white-space: nowrap; } main { grid-row: 2; } }',
        '@supports (animation-timeline: scroll()) { @keyframes reading-progress { to { transform: scaleX(1); } } body::before { content: ""; position: fixed; z-index: 2; inset: 0 0 auto 0; height: 3px; background-color: var(--link); transform: scaleX(0); transform-origin: 0 50%; animation: reading-progress linear both; animation-timeline: scroll(root); } }',
        'h4 { font-size: 1.05rem; margin: 1.25rem 0 .35rem; }',
        'a { color: var(--link); } a:focus-visible { outline-width: 3px; outline-style: solid; outline-color: var(--link); outline-offset: 2px; }',
        '.meta, .count, .effect, figcaption { color: var(--muted); }', '.count { white-space: nowrap; }',
        '.effect { font-style: italic; margin-bottom: .25rem; }',
        'img { display: block; max-width: 100%; height: auto; border-radius: 10px; }',
        'figure { margin: 1rem 0; } figcaption { font-size: .95rem; margin-top: .3rem; }',
        '.no-description { font-style: italic; }',
        '.not-included { color: var(--muted); font-size: .95rem; font-style: italic; margin: .75rem 0; }',
        'figure.background { border-left-width: 4px; border-left-style: solid; border-left-color: var(--line); padding-left: .75rem; }',
        'tfoot td, tfoot th { font-weight: 600; background-color: var(--soft); }',
        'table { border-collapse: collapse; width: 100%; margin: .75rem 0 1.25rem; font-variant-numeric: tabular-nums; }',
        'caption { text-align: left; font-weight: 600; padding-bottom: .35rem; }',
        'th, td { border-width: 1px; border-style: solid; border-color: var(--line); padding: .35rem .6rem; text-align: left; vertical-align: top; }',
        'thead th { background-color: var(--soft); }',
        'blockquote { margin: 1rem 0; padding: .25rem 1rem; border-left-width: 4px; border-left-style: solid; border-left-color: var(--link); }',
        'pre { white-space: pre-wrap; overflow-wrap: anywhere; background-color: var(--soft); padding: .75rem 1rem; border-radius: 10px; }',
        '.notes { margin: 1rem 0 0; padding: .25rem 1rem .5rem; border-left-width: 4px; border-left-style: solid; border-left-color: var(--line); border-radius: 0 10px 10px 0; background-color: var(--soft); }',
        '.transcript { margin: .75rem 0 1.25rem; padding: .25rem 1rem .5rem; border-left-width: 4px; border-left-style: solid; border-left-color: var(--line); } .transcript p { margin: .3rem 0; } .time { display: inline-block; min-width: 3.2rem; color: var(--muted); font-variant-numeric: tabular-nums; }',
        '@media (max-width: 600px) { table { display: block; overflow-x: auto; max-width: 100%; } }',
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
      return words;   // (the words as they are: a label with nothing after its colon says nothing)
    },

    /** One slide: its heading (h3), its texts in reading order, its speaker notes when asked. */
    slideHtml(scene, index, context) {
      context.gaps = new Set();   // what this slide has that the reading version cannot show (one short note at its end)
      scene.querySelectorAll('iframe, canvas').forEach(frame => { if (!(frame.parentElement && frame.parentElement.closest(readingText.SKIP))) context.gaps.add('embedded'); });
      const { heading: titleElement, title, html: content } = readingText.render(scene, context);
      const heading = title || (scene.getAttribute('data-title') || ui('reading.slide', { number: index + 1 }));
      const headingLang = titleElement ? titleElement.getAttribute('lang') : (context.fallbackLang && deckLanguages.translationOf(scene, editorLanguages.code()) !== null ? editorLanguages.code() : null);   // (its own language when it differs from the slide's)
      let notes = '';
      const aside = context.notes ? notesWithoutSamples(scene.querySelector('.speaker-notes')) : null;   // (a starter's example tip is never read out; round 246: nor a bridge line, the presenter's private cue)
      if (aside) {
        const lines = readingText.within(context, () => noteLineNodes(wrapLooseNoteWords(aside)).map(line => readingText.inlineHtml(line.cloneNode(true))).filter(Boolean));   // (a bold or linked phrase reads the context render has cleared; the copy is out of the notes, which the reading skips)
        if (lines.length) notes = '<div class="notes"' + (aside.getAttribute('lang') ? ' lang="' + escapeHtml(aside.getAttribute('lang')) + '"' : '') + '>\n<h4>' + englishHtml(ui('reading.notes')) + '</h4>\n' + lines.map(line => '<p>' + line + '</p>').join('\n') + '\n</div>\n';
      }
      const gaps = context.gaps.size ? '<p class="not-included">' + englishHtml(ui('reading.notIncluded', { list: Array.from(context.gaps).map(gap => ui('reading.gap_' + gap)).join(', ') })) + '</p>\n' : '';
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
        canvas.width = canvas.height = 0;   // (its memory back at once: a phone allows only so much canvas)
        return small.length < url.length ? small : url;
      } catch (error) {
        return /^data:image\/svg/i.test(url) ? url : null;   // (a large drawing that cannot be drawn smaller stays as it is)
      }
    },
    /** Data effects as tables and effects that need a sentence, by effect name (the authored HTML is the end state). */
    EFFECT_READERS: {
      donut(element, name) { return this.donutHtml(element, name); },
      'bar-race'(element, name) {
        const table = element.querySelector('table');
        return table ? '<p class="effect">' + englishHtml(ui('reading.barRace')) + '</p>\n' + this.tableHtml(table, name) : '';
      },
      waffle(element, name) { return this.oneValueHtml(name, this.text(element.querySelector('.fx-waffle-label')), this.text(element.querySelector('.fx-waffle-big'))); },
      gauge(element, name) { return this.oneValueHtml(name, this.text(element.querySelector('.fx-gauge-label')), this.text(element.querySelector('.fx-gauge-value'))); },
      odometer(element, name) { return this.oneValueHtml(name, this.text(element.querySelector('.fx-odometer-label')), this.text(element.querySelector('.fx-odometer-number'))); },
      'line-draw'(element, name) {
        const rows = Array.from(element.querySelectorAll('li')).map(item => [this.text(item.querySelector('span')), this.text(item.querySelector('b')), item.getAttribute('data-callout') || '']);
        return this.dataTableHtml(name, [interfaceWords(ui('reading.colItem')), interfaceWords(ui('reading.colValue')), interfaceWords(ui('reading.colNote'))], rows);
      },
      funnel(element, name) { return this.funnelHtml(element, name); },
      heatmap(element, name) {
        const levels = String(element.getAttribute('data-levels') || '').replace(/[^0-9]/g, '');
        if (!levels) return '';
        const rows = [];
        for (let start = 0; start < levels.length; start += 7) rows.push([ui('reading.week', { number: rows.length + 1 })].concat(levels.slice(start, start + 7).split('')));
        const columns = [interfaceWords(ui('reading.colWeek'))].concat([1, 2, 3, 4, 5, 6, 7].map(number => ui('reading.day', { number })));
        return this.dataTableHtml(ui('reading.heatmap', { name }), columns, rows.map(row => row.concat(new Array(8 - row.length).fill(''))));
      },
      multiples(element, name) {   // (every panel by period, a blank period stays empty: the full table the slide itself does not print)
        const labels = multiplesLabels(element);
        const panels = multiplesPanels(element), width = Math.max(labels.length, ...panels.map(panel => panel.tokens.length));
        const head = [interfaceWords(ui('reading.colItem'))].concat(Array.from({ length: width }, (value, at) => labels[at] || String(at + 1)));
        return this.dataTableHtml(name, head, panels.map(panel => [panel.title].concat(Array.from({ length: width }, (value, at) => panel.tokens[at] || ''))));
      },
      waterfall(element, name) { return this.waterfallHtml(element, name); },   // (every bar with its change and the running total; the one computed total, as the chart shows it)
      'what-if'(element, name) {   // (the baseline and each preset: the slider's number and every measure; the slider itself is a way to see more)
        const { parts, input, measures } = whatIfChecks(element), slider = parts.model.slider;
        if (!slider) return '';
        const rowOf = (label, index) => [label, input.look.format(slider.at(index), input.decimals)].concat(measures.map(measure => measure.look.format(measure.values[index], measure.decimals)));
        const rows = [rowOf(ui('reading.baseline'), slider.baseIndex)].concat(parts.presets.filter(preset => parseWrittenNumber(preset.text).ok).map(preset => rowOf(preset.label + (preset.text ? ' (' + preset.text + ')' : ''), slider.indexOf(parseWrittenNumber(preset.text).value))));
        const intro = ui('reading.whatif', { input: parts.rowLabel || slider.name, from: input.look.format(slider.lo, input.decimals), to: input.look.format(slider.hi, input.decimals), step: chartLocal(formatChartNumber(slider.step)), base: input.look.format(slider.at(slider.baseIndex), input.decimals) });
        return '<p class="effect">' + escapeHtml(ui('reading.effectLabel', { name })) + ' ' + escapeHtml(intro) + '</p>\n' +
          this.dataTableHtml(name, [interfaceWords(ui('reading.colItem')), parts.rowLabel || slider.name].concat(measures.map(measure => measure.label)), rows);
      },
      interval(element, name) {   // (every row with its group, estimate and ends; the reference line in words)
        let group = '';
        const rows = [];
        intervalRows(element).forEach(row => {
          if (row.group) { group = row.label; return; }
          rows.push([row.label, group, row.estimate.text, row.low.text, row.high.text]);
        });
        const reference = intervalReference(element);
        return (reference ? '<p class="effect">' + uiHtml('reading.intervalRef', { value: chartLocal(formatChartNumber(reference.value)), label: reference.label ? ' (' + reference.label + ')' : '' }) + '</p>\n' : '') +
          this.dataTableHtml(name, [interfaceWords(ui('reading.colItem')), interfaceWords(ui('reading.colGroup')), interfaceWords(ui('reading.colEstimate')), interfaceWords(ui('reading.colLow')), interfaceWords(ui('reading.colHigh'))], rows);
      },
      poll(element) { return element.closest('.fx-poll-list') ? '' : this.pollHtml(element, [element]); },
      ranking(element, name) {
        const rows = Array.from(element.querySelectorAll('.rank-row')).map((row, index) => [String(index + 1), this.text(row.querySelector('.rank-name')), this.text(row.querySelector('.rank-note'))]);
        return this.dataTableHtml(name, [interfaceWords(ui('reading.colRank')), interfaceWords(ui('reading.colItem')), interfaceWords(ui('reading.colNote'))], rows);
      },
      wheel(element, name) {
        const names = Array.from(element.querySelectorAll('.wheel-names li')).map(item => this.text(item)).filter(Boolean);
        return names.length ? '<p>' + englishHtml(ui('reading.effectWith', { name })) + ' ' + slideWordsHtml(names.join(', ') + '.') + '</p>\n' : '';
      },
      'word-cloud'(element, name) {
        const words = Array.from(element.querySelectorAll('li')).map((item, index) => ({ word: this.text(item), weight: Number(item.getAttribute('data-weight')) || 1, index })).filter(item => item.word);
        words.sort((a, b) => b.weight - a.weight || a.index - b.index);
        return words.length ? '<p>' + englishHtml(ui('reading.wordCloud', { name })) + ' ' + slideWordsHtml(words.map(item => item.word).join(', ') + '.') + '</p>\n' : '';
      },
    },
  };

