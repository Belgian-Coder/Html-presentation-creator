//@ Section 10: speakers of the chapters, production cues, the cue sheet rows and table.
//@ uses: revealStepsBehaviour, scenes, mainSlideCount, previousSlideIndex, nextSlideIndex, timePlan, paceTracker, notesOf, CONFIG, ui, escapeHtml, slideWordsHtml, shownLanguage, slidesNotEnglish (from 06-behaviours, 02-state, 10-talk-routes, 10-timer, 10-stills-print, 01-config, 04-texts, 03-helpers, 04b-languages)
//@ where: shared
  /* ---- Speakers: who presents which chapter ----
     A chapter is the slides in a row with the same data-title. It goes to a speaker with data-speaker="Anna" on its FIRST slide
     (the editor's Slide tab › Speaker writes it there). A chapter without one stays with the speaker before it, so one name
     covers everything up to the next name; chapters before the first name have no speaker. (A name on a later slide of a chapter
     also starts a new speaker there: the way to hand over inside a chapter by hand.) Backup slides have none.
     The presenter view shows who speaks and who is next (speakerPanel), the cue sheet and the rehearsal report list them. */
  const speakers = {
    cached: null,   // the speaker of each slide of the talk, by index in `scenes` (the slides do not change while the page runs)

    /** A speaker name as kept: spaces tidied, at most 60 letters. */
    clean(text) { return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 60); },
    /** The speaker of each slide in `list` (slide elements of the talk in file order, as an array): an array of names ('' none). */
    namesOf(list) {
      let current = '';
      return list.map(scene => {
        const own = this.clean(scene.getAttribute('data-speaker'));
        if (own) current = own;
        return current;
      });
    },
    /** The speaker of slide `index` ('' none, and for every backup slide). */
    of(index) {
      if (!this.cached) this.cached = this.namesOf(scenes.slice(0, mainSlideCount));
      return index >= 0 && index < this.cached.length ? this.cached[index] : '';
    },
    /** True when the file gives any chapter to a speaker. */
    any() { return scenes.slice(0, mainSlideCount).some(scene => this.clean(scene.getAttribute('data-speaker'))); },
    /** The slides of the speaker's turn that slide `index` belongs to, in the talk being presented: the slides around it with the same speaker. */
    turnOf(index) {
      const name = this.of(index), indexes = [index];
      for (let at = previousSlideIndex(index), guard = 0; at >= 0 && guard < scenes.length && this.of(at) === name; at = previousSlideIndex(at), guard++) indexes.unshift(at);
      for (let at = nextSlideIndex(index), guard = 0; at >= 0 && guard < scenes.length && this.of(at) === name; at = nextSlideIndex(at), guard++) indexes.push(at);
      return indexes;
    },
    /** The next handoff after slide `index`: { name, index (its first slide), away (slides from here, 1 = the next slide) }, or null. */
    handoffAfter(index) {
      const name = this.of(index);
      for (let at = nextSlideIndex(index), away = 1; at >= 0 && away <= scenes.length; at = nextSlideIndex(at), away++) {
        if (this.of(at) !== name && this.of(at)) return { name: this.of(at), index: at, away };
      }
      return null;
    },
    /** The planned seconds of these slides. */
    planSeconds(indexes) { return indexes.reduce((sum, at) => sum + (timePlan.seconds[at] || 0), 0); },
    /** The milliseconds spent on these slides in this run (the presenter's timer). */
    usedMs(indexes) { return indexes.reduce((sum, at) => sum + paceTracker.spentOn(at), 0); },
    /** A speaker's first line of notes on slide `index` ('' none): the first paragraph of its speaker notes as plain text, cut short. */
    openingLine(index) {
      const holder = document.createElement('div');
      holder.innerHTML = notesOf(scenes[index]);
      const first = notesLinesOf(holder).map(line => line.replace(/\s+/g, ' ').trim()).find(Boolean) || '';
      return first.length > CONFIG.speakers.openingLetters ? first.slice(0, CONFIG.speakers.openingLetters - 1).trimEnd() + '…' : first;
    },
  };

  /* ---- Production cues: private cues for the person who runs sound, lights or a demo ----
     A slide may carry data-cues, one cue a line (the editor's Slide tab › Production cues writes it):
       Sound: intro music | at click 2 | stand by 1 slide before
     The first part is "Kind: text" (the kind, such as Sound, Lights or Demo, is what stands before the first colon; a line
     without a colon is a cue of kind Cue). Then, in any order: "at start" (default), "at click N" or "at end" says when it goes;
     "stand by N slides before" or "stand by N clicks before" says when the operator is warned (default: 1 click before;
     "no stand by" = no warning). "nl = Geluid: zachte muziek" (a language code, then Kind: text) is the same cue in that language,
     used while the page shows it. A cue of kind Lower third (or Overlay) is not for the operator: it shows a lower third in the
     broadcast overlay window; its text is "Name / Role", or empty for the chapter's speaker. The operator window and the presenter
     view's light (js 12c operatorDesk) and the overlay (js 12c broadcastOverlay) use these; the cue sheets list them.
     Private like the speaker notes: copies for the audience, review, narrated play and the show pack's audience copy do not carry
     data-cues. data-speaker-roles on #deck ({"Anna": "Head of product"}) gives the speakers' roles to the overlay. This only reads. */
  const productionCues = {
    LOWER_THIRD: /^(lower[ -]?third|overlay)$/i,
    DEMO: /^demo$/i,   // ("Demo: ..." also starts Demo mode: operatorDesk)
    /** The codes a "xx = ..." part may use: the page's language, the original and the listed ones. */
    knownLanguages() { return [shownLanguage.as, deckLanguages.code, deckLanguages.originalCode].concat(deckLanguages.list ? deckLanguages.list().map(entry => entry.code) : []).filter(Boolean).map(code => String(code).toLowerCase()); },
    /** The text of data-cues for a file of one language: each line's "code = Kind: text" part for `code` comes first, every "xx = ..." part is dropped. */
    bake(text, code) {
      const mark = /^([a-z]{2,3}(?:-[a-z0-9]+)?)\s*=\s*(.+)$/i;
      return String(text || '').split(/\r?\n/).map(line => {
        const parts = line.split('|').map(part => part.trim());
        const own = code && parts.slice(1).map(part => mark.exec(part)).find(found => found && found[1].toLowerCase() === String(code).toLowerCase());
        const rest = parts.slice(1).filter(part => !mark.test(part));
        let first = parts[0];
        if (own) {   // (the translation's words; the kind stays when it gives none, and "Lower third" always: the overlay knows that word)
          const base = this.kindAndText(parts[0]), words = this.kindAndText(own[2].trim()), keep = base && (!words || this.LOWER_THIRD.test(base[1].trim()) || this.DEMO.test(base[1].trim()));
          first = keep ? base[1].trim() + ': ' + (words ? words[2] : own[2]).trim() : own[2].trim();
        }
        return [first].concat(rest).join(' | ');
      }).join('\n');
    },
    /** "Kind: text" split as a match ([1] the kind, [2] the text), else null: a clock time or a web address is not a kind. */
    kindAndText(text) {
      const found = /^([^:]{1,24}):\s*(.*)$/.exec(text);
      const clock = found && /\d$/.test(found[1]) && /^[0-5]\d(?![\d%])/.test(text.slice(found[1].length + 1));   // ("Break at 14:30")
      return found && !clock && /\p{L}/u.test(found[1]) && !found[1].includes('//') && !found[2].startsWith('//') ? found : null;
    },
    /** The cues of a text, one a line: { raw, kind, text, click ('start', a number or 'end'), standN, standUnit ('click' or 'slide'), overlay (a lower third), problems: [{ key, part }] }. */
    parse(text) {
      return String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(raw => {
        const parts = raw.split('|').map(part => part.trim());
        if (!parts[0]) return null;   // (a line with nothing before its first bar, such as "|||", is no cue)
        const cue = { raw, kind: 'Cue', text: '', click: 'start', standN: 1, standUnit: 'click', overlay: false, problems: [] };
        const first = this.kindAndText(parts[0]);
        if (first) { cue.kind = first[1].trim() || 'Cue'; cue.text = first[2].trim(); } else cue.text = parts[0];
        cue.overlay = this.LOWER_THIRD.test(cue.kind);
        cue.demo = this.DEMO.test(cue.kind);   // (before a translation renames the kind)
        cue.obs = /^obs(\s+scene)?$/i.test(cue.kind);   // ("OBS: Wide" switches OBS's scene (obsLink), not the operator's)
        if (!cue.text && !cue.overlay && !cue.demo) cue.problems.push({ key: 'cues.problemNoText', part: '' });
        parts.slice(1).forEach(part => {
          let match;
          if (/^at\s+start$/i.test(part)) cue.click = 'start';
          else if (/^at\s+end$/i.test(part)) cue.click = 'end';
          else if ((match = /^at\s+click\s+(\d{1,3})$/i.exec(part))) cue.click = Number(match[1]);
          else if (/^no\s+stand[ -]?by$/i.test(part)) cue.standN = 0;
          else if ((match = /^stand[ -]?by\s+(\d{1,2})\s+(slide|click|step)s?(?:\s+before)?$/i.exec(part))) { cue.standN = Number(match[1]); cue.standUnit = match[2].toLowerCase() === 'slide' ? 'slide' : 'click'; }
          else if ((match = /^([a-z]{2,3}(?:-[a-z0-9]+)?)\s*=\s*(.+)$/i.exec(part))) {   // ("nl = Geluid: zachte muziek": the cue in the language the page shows; without "Kind:" the words are the text)
            const lang = match[1].toLowerCase(), words = this.kindAndText(match[2]);
            if (!this.knownLanguages().includes(lang)) cue.problems.push({ key: 'cues.problemUnknown', part });
            else if (cue.obs) return;   // (a scene name is OBS's own: never translated)
            else if (lang === String(shownLanguage.as || deckLanguages.code).toLowerCase()) { cue.lang = lang; if (words) { cue.kind = words[1].trim() || cue.kind; cue.text = words[2].trim(); } else cue.text = match[2].trim(); }
          }
          else if (part) cue.problems.push({ key: 'cues.problemUnknown', part });
        });
        return cue;
      }).filter(Boolean);
    },
    /** The cues of a slide element (a slide of the page or of the editor's file). */
    of(scene) { return scene && scene.hasAttribute('data-cues') ? this.parse(scene.getAttribute('data-cues')) : []; },
    /** True when a slide of the page has cues. */
    any() { return scenes.some(scene => scene.hasAttribute('data-cues')); },
    /** The cue as words: "Sound: intro music". */
    label(cue) { return cue.kind + (cue.text ? (/^fr/i.test(shownLanguage.as || deckLanguages.code || deckLanguages.originalCode || '') ? '\u202f: ' : ': ') + cue.text : ''); },
    /** When it goes and when the operator stands by, in words: "at click 2 · stand by 1 slide before". */
    timing(cue) {
      const when = cue.click === 'start' ? ui('cues.timeStart') : cue.click === 'end' ? ui('cues.timeEnd') : ui('cues.timeClick', { n: cue.click });
      let stand = ui('cues.standNone');
      if (cue.standN > 0) stand = ui(cue.standUnit === 'slide' ? (cue.standN === 1 ? 'cues.standOneSlide' : 'cues.standSlides') : (cue.standN === 1 ? 'cues.standOneClick' : 'cues.standClicks'), { n: cue.standN });
      return when + ' · ' + stand;
    },
    /** A slide's cues as an HTML list for the cue sheets ('' without cues). */
    sheetHtml(cues) {
      return cues.length ? '<ul class="cue-cues">' + cues.map(cue => '<li><b>' + slideWordsHtml(this.label(cue), cue.lang || deckLanguages.originalCode) + '</b> <span>' + escapeHtml(this.timing(cue)) + '</span></li>').join('') + '</ul>' : '';
    },
    /** The role of a speaker ('' none), from data-speaker-roles on #deck. */
    roleOf(name) {
      const roles = parseJsonOr(deck.getAttribute('data-speaker-roles'), null);
      return roles && typeof roles === 'object' && hasOwn(roles, name) && typeof roles[name] === 'string' ? roles[name] : '';
    },
  };

  /** A slide's notes (HTML) on a cue sheet: without a translation they say the language they are written in, not the shown one. */
  function writtenNotes(scene, html) {
    const aside = scene.querySelector('.speaker-notes');
    return html && deckLanguages.code && !(aside && aside.getAttribute('lang')) ? '<div lang="' + escapeHtml(deckLanguages.originalCode) + '">' + html + '</div>' : html;
  }

  /** The rows of a cue sheet for the slides of a talk, in order: the printout and the show pack alike. `source` gives what differs between the live deck and a model copy:
      number(scene, at), title(scene), chapter(scene) (optional: its chapter title), speaker(scene), seconds(scene), clicks(scene) (words, one per click), notes(scene) (HTML), by(secondsDone) (words). */
  function cueRowsOf(talk, source) {
    let done = 0;
    return talk.map((scene, at) => {
      const seconds = source.seconds(scene);
      done += seconds;
      const chapter = source.chapter ? source.chapter(scene) : '', title = source.title(scene);
      const opens = !!chapter && chapter !== title && (at === 0 || source.chapter(talk[at - 1]) !== chapter);   // (round 250 S5: a chapter's first row names the chapter under the slide's own heading)
      return { scene, number: source.number(scene, at), title, chapter: opens ? chapter : '', speaker: source.speaker(scene), clicks: source.clicks(scene), cues: productionCues.of(scene), notes: source.notes(scene), seconds, doneAt: done, by: source.by(done) };
    });
  }
  /** One cue for each click of a slide, in the words of wordsOf(scene, step); round 303: whole, not cut at 40 characters as the live cue is (a cue sheet has room to wrap). */
  function stepCues(scene, wordsOf) {
    const words = [];
    revealStepsBehaviour.labelWhole = true;
    try { for (let step = 1; step <= stepsOf(scene); step++) words.push(wordsOf(scene, step)); } finally { revealStepsBehaviour.labelWhole = false; }
    return words;
  }

  /** The table of a cue sheet, the printout and the show pack alike. rows: [{ number, title, chapter (on a chapter's first row), speaker, clicks: [words], cues (production cues), notes (HTML), seconds, by (words) }];
      `thumbs` adds an empty picture cell to each row (the printout fills it). */
  function cueTableHtml(rows, thumbs) {
    const none = key => '<span class="cue-none">' + escapeHtml(ui(key)) + '</span>';
    const columns = [['cue-number', '#'], thumbs ? ['cue-thumb-cell', ''] : null, ['cue-title', ui('cuesheet.slide')], ['cue-clicks', ui('cuesheet.clicks')], ['cue-notes', ui('cuesheet.notes')], ['cue-time', ui('cuesheet.time')]].filter(Boolean);
    const body = rows.map((row, at) => {
      const speaker = row.speaker && (at === 0 || rows[at - 1].speaker !== row.speaker) ? '<small class="cue-speaker">' + escapeHtml(row.speaker) + '</small>' : '';   // (round 251 S2: who speaks is a line under the heading where it changes, no column of its own: the notes get the room)
      const clicks = row.clicks.length ? '<ol>' + row.clicks.map((cue, at) => '<li><b>' + (at + 1) + '</b> ' + escapeHtml(cue) + '</li>').join('') + '</ol>' : none('cuesheet.noClicks');
      return '<tr><td class="cue-number">' + escapeHtml(row.number) + '</td>' + (thumbs ? '<td class="cue-thumb-cell"></td>' : '') + '<td class="cue-title">' + slideWordsHtml(row.title) + (row.chapter ? '<small class="cue-chapter">' + slideWordsHtml(row.chapter) + '</small>' : '') + speaker + '</td>' +
        '<td class="cue-clicks" data-label="' + escapeHtml(ui('cuesheet.clicks')) + '">' + clicks + productionCues.sheetHtml(row.cues) + '</td>' +
        '<td class="cue-notes" data-label="' + escapeHtml(ui('cuesheet.notes')) + '">' + (row.notes ? (slidesNotEnglish() ? '<div lang="' + escapeHtml(shownLanguage()) + '">' + row.notes + '</div>' : row.notes) : none('print.noNotes')) + '</td>' +
        '<td class="cue-time"><b>' + formatMinutesSeconds(row.seconds) + '</b><span>' + escapeHtml(ui('cuesheet.by', { time: row.by })) + '</span></td></tr>';
    }).join('');
    return '<table class="cue-table"><colgroup>' + columns.map(([name]) => '<col class="' + name + '-col">').join('') + '</colgroup><thead><tr>' +
      columns.map(([name, label]) => '<th class="' + name + '">' + escapeHtml(label) + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table>';
  }

