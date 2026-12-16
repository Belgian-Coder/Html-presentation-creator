//@ Section 17: outlineSlides (slides from an outline) and slidePictures (save slides as pictures).
//@ uses: editor, pastedTables, tableRunsOf, notesPrepass, outlineAutoKind, outlineVary, notesStart, officeImport, outlineLayouts, countText, editorTools, scenes, state, root, exportScope, deck, titleOf, slugOf, escapeHtml, uiIcon (from 17-editor-core-editor, 19c-table-text, 17-editor-core, 19-tools-animations-2, 02-state, 17-editor-export, 03-helpers, 03b-icons, 17-editor-outline-layouts, 17-editor-outline-notes, 17-editor-office-import)
//@ where: editor-only
  /* ---- Slide › Slides from an outline… ----
     People paste an outline: "# " a chapter, "## " a slide title, "- " points, "> " a quote, a line with only a number
     and a label ("42% fewer errors") a big number, "notes:" speaker notes; other lines are points. Each block becomes
     a slide in a layout that fits it (a chapter divider, title and points, cards for 3-5 short points, numbers, a
     quote); the window lists them as you type, and Insert puts them after the selected slide as ONE undo step, with
     titles and planned times. At most MAX slides at once. The outline is typed like an outliner: Tab and Shift+Tab change a line's
     level (chapter, slide, point), Alt+↑ ↓ move the slide the caret is in, Enter goes on with the next line's mark; the list on
     the right can be dragged (by its grip) to put the slides in another order, and a click on a slide finds its lines. */
  const outlineSlides = {
    MAX: 60,
    SECONDS: { chapter: 15, statement: 20, quote: 25, numbers: 30, cards: 40, points: 40, bignumber: 25, steps: 45, timeline: 40, agenda: 30, compare: 45, chart: 40, table: 45, title: 30, thanks: 20 },
    LAYOUTS: ['chapter', 'statement', 'quote', 'numbers', 'bignumber', 'cards', 'points', 'steps', 'timeline', 'agenda', 'compare', 'chart'],   // what a "layout:" line may ask for
    text: '',   // what was typed (it comes back if the window is closed and opened again)
    /** Opens the window: the outline on the left, the slides it makes on the right. `options` (round 256): text (what to start with), start ({ theme, lang, minutes }: a new talk, notesStart). */
    open(options = {}) {
      if (typeof options.text === 'string') this.text = options.text;
      this.start = options.start || null;
      const dialog = editor.openDialog(ui(this.start ? 'notesStart.title' : 'editor.outlineTitle'), { icon: 'list' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="outline-box"><p class="editor-note is-tip outline-intro"></p><div class="outline-columns">' +
        '<div class="outline-edit"><textarea class="outline-text" spellcheck="true"></textarea><p class="editor-note outline-keys"></p></div>' +
        '<div class="outline-preview"><p class="outline-summary" role="status"></p><p class="editor-note is-warning outline-warn" hidden></p><ol class="outline-list"></ol></div></div>' +
        '<div class="editor-buttons outline-actions"><button type="button" class="is-primary outline-insert"></button></div></div>';
      const box = grid.querySelector('.outline-box'), textarea = box.querySelector('textarea'), go = box.querySelector('.outline-insert');
      box.querySelector('.outline-intro').textContent = ui('editor.outlineIntro');
      box.querySelector('.outline-keys').textContent = ui('editor.outlineKeys');
      textarea.placeholder = ui('editor.outlinePlaceholder');
      textarea.setAttribute('aria-label', ui('editor.outlineTitle'));
      textarea.value = this.text;
      let result = null;
      const start = this.start;
      const update = () => {
        this.text = textarea.value;
        result = this.parse(textarea.value);
        if (start) notesStart.autoLength(start, box, notesStart.withTitle(result.slides).length);
        this.drawPreview(box, result);
        go.textContent = start ? countText(notesStart.withTitle(result.slides).length, 'notesStart.goOne', 'notesStart.go') : countText(result.slides.length, 'editor.outlineInsertOne', 'editor.outlineInsert');
        go.disabled = !result.slides.length;
      };
      textarea.addEventListener('input', update);
      textarea.addEventListener('keydown', event => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); if (result && result.slides.length) this.insert(result.slides); }   // Ctrl+Enter: Insert
        else this.onKey(event, textarea, result);
      });
      box.querySelector('.outline-list').addEventListener('pointerdown', event => this.onDrag(event, textarea, () => result));
      notesStart.wire(box, textarea, () => result, start);
      box.querySelector('.outline-list').addEventListener('click', event => {
        if (event.target.closest('select')) return;   // (a slide's layout menu: the text keeps its place)
        const as = event.target.closest('[data-table-as]'), row = event.target.closest('li');
        if (as && row) { pastedTables.choose(result.slides[Number(row.dataset.index)], as.dataset.tableAs); update(); const again = box.querySelector('.outline-list > li[data-index="' + row.dataset.index + '"] [data-table-as="' + as.dataset.tableAs + '"]'); if (again) again.focus(); return; }   // (round 252: Chart or Table for rows of cells)
        if (row) this.findLines(textarea, result.slides[Number(row.dataset.index)]);
      });
      go.addEventListener('click', () => { if (result && result.slides.length) this.insert(result.slides); });
      update();
    },
    /** Keys in the outline: Tab / Shift+Tab (level), Alt+↑ ↓ (move the slide), Enter (the next line's mark). */
    onKey(event, textarea, result) {
      const plain = !event.ctrlKey && !event.metaKey;
      if (event.key === 'Tab' && plain && !event.altKey && this.changeLevel(textarea, event.shiftKey ? -1 : 1)) event.preventDefault();   // (nothing to change: Tab moves on as ever)
      else if (event.altKey && plain && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && result) {
        event.preventDefault();
        const caret = textarea.value.slice(0, textarea.selectionStart).split('\n').length - 1;
        const from = result.slides.findIndex((slide, index) => slide.line <= caret && !(result.slides[index + 1] && result.slides[index + 1].line <= caret));
        if (from >= 0) this.moveSlide(textarea, result, from, from + (event.key === 'ArrowUp' ? -1 : 1));
      } else if (event.key === 'Enter' && plain && !event.shiftKey && !event.altKey) this.continueLine(textarea, event);
    },
    /** The text of the textarea becomes `value`, as typing (the browser's own undo keeps working); the caret goes to [start, end]. */
    write(textarea, value, start, end) {
      textarea.focus();
      textarea.select();
      if (!document.execCommand('insertText', false, value)) textarea.value = value;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.setSelectionRange(start, end === undefined ? start : end);
    },
    /** Tab (+1) turns the selected lines down a level (# chapter, ## slide, - point); Shift+Tab (-1) up. False when no line changes. */
    changeLevel(textarea, step) {
      const text = textarea.value, from = text.lastIndexOf('\n', textarea.selectionStart - 1) + 1;
      let to = text.indexOf('\n', textarea.selectionEnd);
      if (to < 0) to = text.length;
      const marks = ['# ', '## ', '- '];
      let changed = 0;
      const lines = text.slice(from, to).split('\n').map(line => {
        const found = /^\s*(#{1,6}(?:\s+|$)|[-*+•](?:\s+|$))?(.*)$/.exec(line);
        if (!found[1] && !found[2].trim() || /^\s*(>|notes?\s*:)/i.test(line)) return line;
        const level = !found[1] ? 2 : found[1][0] === '#' ? (found[1].trim().length === 1 ? 0 : 1) : 2;
        const next = level + step;
        if (next < 0 || next > 2 || (!found[1] && step > 0)) return line;
        changed++;
        return marks[next] + found[2];
      });
      if (!changed) return false;
      const block = lines.join('\n');
      const plain = textarea.selectionStart === textarea.selectionEnd;   // (a caret stays a caret, at the end of its line)
      this.write(textarea, text.slice(0, from) + block + text.slice(to), plain ? from + block.length : from, from + block.length);
      return true;
    },
    /** Enter at the end of a line goes on with a line of the same kind: after a point another point, after a title a first point
        (an empty point: the mark goes, as in any outliner). */
    continueLine(textarea, event) {
      const text = textarea.value, caret = textarea.selectionStart;
      const from = text.lastIndexOf('\n', caret - 1) + 1, end = text.indexOf('\n', caret) < 0 ? text.length : text.indexOf('\n', caret);
      const found = /^(\s*)(#{1,2}\s+|[-*+]\s+)(.*)$/.exec(text.slice(from, end));
      if (!found || caret !== end || textarea.selectionEnd !== end) return;
      event.preventDefault();
      if (!found[3].trim()) { this.write(textarea, text.slice(0, from) + found[1] + text.slice(end), from + found[1].length); return; }
      const mark = found[2][0] === '#' ? (found[2].trim().length === 1 ? '## ' : '- ') : found[2];
      this.write(textarea, text.slice(0, end) + '\n' + found[1] + mark + text.slice(end), end + 1 + found[1].length + mark.length);
    },
    /** The slide `from` goes to place `to` (its lines with it): the text is written anew; the caret is at its first line. */
    moveSlide(textarea, result, from, to) {
      if (to < 0 || to >= result.slides.length || to === from) return;
      const lines = textarea.value.split('\n'), starts = result.slides.map(slide => slide.line);
      const blocks = starts.map((start, index) => lines.slice(start, index + 1 < starts.length ? starts[index + 1] : lines.length));
      const [moved] = blocks.splice(from, 1);
      blocks.splice(to, 0, moved);
      const head = lines.slice(0, starts[0]), value = head.concat(...blocks).join('\n');
      const caret = head.concat(...blocks.slice(0, to)).join('\n').length + (head.length || to ? 1 : 0);
      this.write(textarea, value, caret);
    },
    /** A press on a slide's grip drags it (the shared row drag: a line shows where it lands). */
    onDrag(event, textarea, getResult) {
      const grip = event.target.closest('.outline-grip'), row = grip && grip.closest('li');
      if (!row || event.button !== 0) return;
      event.preventDefault();
      editorTools.dragRow(event, row, Array.from(row.parentElement.children).filter(item => item.dataset.index !== undefined), (from, to) => this.moveSlide(textarea, getResult(), from, to));
    },
    /** A click on a slide of the list: its first line is selected in the text. */
    findLines(textarea, slide) {
      if (!slide) return;
      const lines = textarea.value.split('\n'), start = lines.slice(0, slide.line).join('\n').length + (slide.line ? 1 : 0);
      textarea.focus();
      textarea.setSelectionRange(start, start + (lines[slide.line] || '').length);
    },
    /** Inline marks out (**bold**, `code`, [text](link)), spaces tidied: the words of a line. */
    clean(text) {
      return String(text || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/(\*\*|__|`)/g, '').replace(/(^|\s)[*_]([^*_\s][^*_]*)[*_](?=\s|$|[.,;:!?])/g, '$1$2').replace(/\s+/g, ' ').trim();
    },
    /** "42% fewer errors", "$1.2M saved", "3x faster", "12,5% faster", ",5% faster" (a leading decimal sign), "-3% lower", "12 500 users" (a space as thousands sign): { text, prefix, value (as written),
        to, decimals, mark, group (read the way the slides read numbers: parseWrittenNumber), suffix, label }; else null. */
    numberOf(text) {
      const found = /^([€$£¥]?)\s?([-\u2212]?(?:\d(?:[\d.,]*\d)?(?:[ \u00a0\u202f]\d{3}(?!\d)(?:[.,]\d+)?)*|[.,]\d+))(%|[x×+]|[kKmMbB](?![a-zA-Z])|\s?bn(?![a-zA-Z]))?\s+(.+)$/u.exec(text);
      if (!found || !/\p{L}/u.test(found[4]) || found[4].length > 80) return null;
      const number = parseWrittenNumber(found[2]);
      if (!number.ok) return null;
      // "3 100 metre races": one digit, a space and three digits are a number only with a unit or a one-word label ("3 100 users"); else a 3 and words
      if (!found[1] && !found[3] && /^[-\u2212]?\d[ \u00a0\u202f]\d{3}$/.test(found[2]) && /\s/.test(found[4].trim())) return null;
      if (!found[1] && !found[3] && !number.decimals && !number.group && !number.negative) return null;   // a whole number with words and no unit ("2024 goals", "3 reasons why") is a sentence
      return { text, prefix: found[1], value: found[2].replace('\u2212', '-').replace(/[ \u00a0]/g, '\u202f'), to: String(number.value), decimals: number.decimals, mark: number.mark, group: number.group, suffix: (found[3] || '').trim(), label: found[4] };
    },
    /** The lines left out as a whole: a fenced block (``` or ~~~ … the same mark again) and an HTML comment are no slide text.
        Returns skips(line), true for each of their lines (a block closes only with a line of the same mark, at least as long, and nothing else: ```js or ``` text inside it is code). */
    skipper() {
      let fence = '', comment = false;
      return line => {
        let found;
        if (fence) { if (new RegExp('^\\' + fence[0] + '{' + fence.length + ',}$').test(line)) fence = ''; return true; }
        if ((found = /^(`{3,}|~{3,})/.exec(line))) { fence = found[1]; return true; }
        if (comment) { if (line.includes('-->')) comment = false; return true; }
        if (line.startsWith('<!--') && !line.includes('-->')) { comment = true; return true; }
        return false;
      };
    },
    /** A line of words on the open slide: a number before any point is a big number, the line under one big number its explanation, else a point (numbers among points are points too). */
    addLine(open, words, number, level) {
      if (number && !open.points.length && !level) open.numbers.push(number);
      else if (open.layout === 'bignumber' && open.numbers.length) open.points.push(words);
      else { open.points.push(...open.numbers.map(item => item.text), words); open.numbers = []; }
      if (level || open.levels.length) { while (open.levels.length < open.points.length - 1) open.levels.push(0); open.levels.push(level ? 1 : 0); }   // (round 252: a sub-point keeps its level; levels runs beside points)
    },
    /** The outline as slides: { slides: [{ kind, title, chapter, points, numbers, quote, source, notes, number }], total, capped, skipped }. */
    parse(text) {
      const slides = [];
      let chapter = '', chapters = 0, open = null, quote = null, last = null, skipped = 0, at = 0, cover = null;
      const pendingNotes = [], skips = this.skipper();
      const start = title => { open = { kind: '', title, titled: !!title, chapter, line: at, points: [], numbers: [], levels: [], notes: pendingNotes.splice(0) }; slides.push(open); last = open; quote = null; cover = null; return open; };
      const all = notesPrepass(String(text || '').split(/\r?\n/)), tables = tableRunsOf(all);   // (round 256: plain notes and Word's lists read as an outline, line for line)
      let tableEnd = -1;
      all.forEach((raw, lineNumber) => {
        const line = raw.trim();
        at = lineNumber;
        let found;
        if (lineNumber < tableEnd) return;   // (the rows of a table taken below)
        if (skips(line)) { skipped++; return; }
        const table = tables.find(run => run.start === lineNumber);
        if (table) {   // (round 252: rows of | cells, tabs or CSV: a chart or a table, on the slide whose title came just before it, else on one of its own)
          if (!(open && open.kind === '' && !open.points.length && !open.numbers.length)) start('');
          open.table = table;
          tableEnd = table.end;
          open = null; quote = null;
          return;
        }
        if (!line) { quote = null; cover = null; return; }   // (an empty line ends a quote, and the title slide's subtitle)
        if ((found = /^notes?\s*:\s*(.*)$/i.exec(line))) {   // speaker notes: for the slide just made (none yet: the next one)
          const note = this.clean(found[1]);
          if (note) (last ? last.notes : pendingNotes).push(note);
          return;
        }
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) { open = null; quote = null; return; }   // a rule: the next lines start a new slide
        if ((found = /^layout\s*:\s*([a-z]+)\s*$/i.exec(line)) && this.LAYOUTS.includes(found[1].toLowerCase())) {   // "layout: timeline": the layout this slide asks for (decide checks it fits)
          if (!open) start('');
          open.layout = found[1].toLowerCase();
          return;
        }
        if (/^(```|~~~|<!--|-->|!\[)/.test(line) || !/[\p{L}\p{N}]/u.test(line)) { skipped++; return; }   // code fences, pictures, only signs
        if ((found = /^title\s*:\s*(.*\S)\s*$/i.exec(line))) {   // "title: Our talk": the title slide (round 256; the lines right under it are its subtitle)
          last = cover = { kind: 'title', title: this.clean(found[1]), chapter: '', line: at, points: [], numbers: [], notes: pendingNotes.splice(0), subtitle: '' };
          slides.push(last);
          open = null; quote = null;
          return;
        }
        if ((found = /^#\s+(.*)$/.exec(line))) {
          chapter = this.clean(found[1]);
          chapters++;
          last = { kind: 'chapter', title: chapter, chapter, line: at, number: chapters, points: [], numbers: [], notes: pendingNotes.splice(0) };
          slides.push(last);
          open = null; quote = null; cover = null;
          return;
        }
        if ((found = /^#{2,6}\s+(.*)$/.exec(line))) { start(this.clean(found[1])); return; }
        if ((found = /^>\s?(.*)$/.exec(line))) {
          const words = this.clean(found[1]);
          if (!words) return;
          const source = /^(?:—|–|-{1,2}|~)\s*(.+)$/.exec(words);
          if (quote && source) { quote.source = source[1]; return; }
          if (quote) { quote.quote += ' ' + words; return; }
          // a quote takes the slide whose title came just before it; else it is a slide of its own
          if (!(open && open.kind === '' && !open.points.length && !open.numbers.length)) start('');
          open.kind = 'quote';
          open.quote = words;
          quote = open;
          open = null;
          return;
        }
        if (quote && (found = /^(?:—|–)\s*(.+)$/.exec(line))) { quote.source = this.clean(found[1]); return; }   // "— Name" under a quote: its source
        quote = null;
        const bullet = /^(?:[-*+•·●○◦▪–]|\d+[.)])\s+(.*)$/.exec(line);
        const words = this.clean(bullet ? bullet[1] : line);
        if (!words) { skipped++; return; }
        if (cover && !bullet && !open && cover.subtitle.split(' · ').length < 2) { cover.subtitle = cover.subtitle ? cover.subtitle + ' · ' + words : words; return; }   // (the title slide's subtitle: the lines right under its title)
        cover = null;
        const number = !bullet && this.numberOf(words);
        if (!open) start('');   // points with no slide title before them: a slide of their own
        const indent = /^[ \t]*/.exec(raw)[0].replace(/\t/g, '  ').length;   // (round 252: a point indented under the one before is its sub-point)
        const sub = !!bullet && open.points.length > 0 && open.indent !== undefined && indent > open.indent;
        if (bullet && !sub) open.indent = indent;
        if (!sub) open.ordered = !!bullet && /^\d/.test(line) && open.ordered !== false;   // (round 256: only numbered points: steps)
        this.addLine(open, words, number, sub);
      });
      slides.forEach(slide => this.decide(slide));
      outlineVary(slides);   // (round 256)
      const total = slides.length;
      return { slides: slides.slice(0, this.MAX), total, capped: total > this.MAX, skipped };
    },
    /** The layout of one slide, from what it holds (an untitled slide takes its first point, or the chapter, as title). */
    decide(slide) {
      if (slide.kind) return;
      if (slide.table) { pastedTables.decide(slide); return; }   // (round 252: a chart or a table slide)
      const subs = (slide.levels || []).some(Boolean);
      if (subs && !slide.layout) {   // (sub-points: a list with its levels; the title is never one of the points)
        if (!slide.title && !slide.chapter && !slide.levels[0] && !slide.levels[1]) { slide.title = slide.points.shift(); slide.levels.shift(); }
        if (!slide.title) slide.title = slide.chapter;
        slide.kind = 'points';
        return;
      }
      slide.levels = [];   // (a layout a "layout:" line asks for has no levels: sub-points are points of their own there)
      if (slide.layout && this.fitLayout(slide)) return;
      if (slide.numbers.length > 4) { slide.points.unshift(...slide.numbers.map(item => item.text)); slide.numbers = []; }
      slide.auto = true;   // (round 256: the layout its words fit, outlineAutoKind; outlineVary may change it)
      const figure = slide.points.length === 2 && !slide.numbers.length && this.numberOf(slide.points[0]);
      if (figure && !this.numberOf(slide.points[1])) { slide.numbers = [figure]; slide.points = slide.points.slice(1); }   // (a figure and the line that explains it: a big number)
      if (!slide.numbers.length && !slide.title && slide.points.length) slide.title = slide.points.length >= 2 || !slide.chapter ? slide.points.shift() : slide.chapter;
      slide.kind = outlineAutoKind(slide, text => this.numberOf(text));
    },
    /** A slide that asks for a layout ("layout:" line) gets it when what it holds fits; true when it did. */
    fitLayout(slide) {
      const count = slide.points.length, chartRow = /^(.+?):\s*[-\u2212]?\d[\d.,]*\s*%?$/;
      const fits = {
        statement: !count && !slide.numbers.length,
        numbers: slide.numbers.length > 0 && slide.numbers.length <= 4,
        bignumber: slide.numbers.length > 0,
        cards: count >= 2 && count <= 5,
        points: count > 0,
        steps: count >= 2 && count <= 6, timeline: count >= 2 && count <= 6, agenda: count >= 2 && count <= 6,
        compare: count >= 2,
        chart: count >= 2 && count <= 12 && slide.points.every(point => chartRow.test(point)),
      };
      if (!fits[slide.layout]) return false;
      if (slide.layout === 'bignumber') { slide.points.unshift(...slide.numbers.slice(1).map(item => item.text)); slide.numbers = slide.numbers.slice(0, 1); }   // (one number: the others are points)
      if (!slide.title && slide.layout !== 'statement' && slide.layout !== 'bignumber' && slide.layout !== 'numbers') slide.title = slide.chapter;
      slide.kind = slide.layout;
      return true;
    },
    /** The slide's title (its name in the slide list): its title, else the start of its quote or its first number. */
    titleOf(slide) {
      const title = slide.title || (slide.kind === 'quote' ? slide.quote : slide.numbers.length && (slide.kind === 'numbers' || slide.kind === 'bignumber') ? slide.numbers[0].label : '') || ui('editor.outlineUntitled');
      return title.length > 60 ? title.slice(0, 60).replace(/\s+\S*$/, '') + '…' : title;
    },
    /** The list on the right: "12 slides, about 7 min", one line a slide, and what was left out. */
    drawPreview(box, result) {
      const summary = box.querySelector('.outline-summary'), list = box.querySelector('.outline-list'), warn = box.querySelector('.outline-warn');
      const shown = this.start ? notesStart.withTitle(result.slides) : result.slides, offset = shown.length - result.slides.length;   // (a new talk gets a title slide row)
      const seconds = shown.reduce((sum, slide) => sum + (this.SECONDS[slide.kind] || 40), 0), asked = this.start && this.start.minutes;
      summary.textContent = result.slides.length ? countText(shown.length, 'editor.outlineSummaryOne', 'editor.outlineSummary', { minutes: asked || Math.max(1, Math.round(seconds / 60)) }) : ui('editor.outlineEmpty');
      list.innerHTML = '';
      shown.forEach((slide, at) => {
        const item = document.createElement('li'), made = at < offset;
        const extra = slide.table ? pastedTables.sizeText(slide) : slide.points.length && slide.kind !== 'bignumber' ? countText(slide.points.length, 'editor.outlinePointsOne', 'editor.outlinePoints') : slide.kind === 'numbers' ? countText(slide.numbers.length, 'editor.outlineNumbersOne', 'editor.outlineNumbers') : '';
        if (!made) item.dataset.index = String(at - offset);
        item.innerHTML = (made ? '<span class="outline-grip is-off" aria-hidden="true"></span>' : '<span class="outline-grip" aria-hidden="true" title="' + escapeHtml(ui('editor.dragReorder')) + '">' + uiIcon('grip') + '</span>') + '<b></b> <span></span>';
        item.querySelector('b').textContent = ui('editor.outlineKind.' + slide.kind);
        if (!made) notesStart.kindPill(item.querySelector('b'), slide, at);
        const line = item.querySelector('span:not(.outline-grip)'), title = document.createElement('bdi');   // (a right-to-left title keeps its place)
        title.textContent = this.titleOf(slide);
        const more = document.createElement('span');   // (E4, round 257: "+ 2 points" is dimmed, the title is the line)
        more.className = 'outline-extra';
        more.textContent = (extra ? (slide.table ? ' · ' : ' + ') + extra : '') + (slide.notes.length ? ' · ' + ui('editor.outlineNotes') : '');
        line.append(title, more);
        item.classList.toggle('is-chapter', slide.kind === 'chapter');
        if (slide.table) item.insertAdjacentHTML('beforeend', pastedTables.choiceHtml(slide));
        const content = this.contentOf(slide);   // what goes on the slide, so a line read the wrong way shows before Insert
        if (content) { const words = document.createElement('small'); words.className = 'outline-content'; words.textContent = content; item.appendChild(words); }
        list.appendChild(item);
      });
      const warnings = [];
      if (result.capped) warnings.push(ui('editor.outlineCapped', { max: this.MAX, count: result.total }));
      if (result.skipped) warnings.push(countText(result.skipped, 'editor.outlineSkippedOne', 'editor.outlineSkipped'));
      warn.textContent = warnings.join(' ');
      warn.hidden = !warnings.length;
      outlineThumbs.draw(list, shown, this.start);
    },
    /** The words a slide gets besides its title: its points, its numbers as they will show, or its quote and source. */
    contentOf(slide) {
      const short = text => (text.length > 70 ? text.slice(0, 70).replace(/\s+\S*$/, '') + '…' : text);
      if (slide.kind === 'numbers') return slide.numbers.map(number => number.prefix + number.value + number.suffix + ' ' + short(number.label)).join(' · ');
      if (slide.kind === 'quote') return '“' + short(slide.quote) + '”' + (slide.source ? ' — ' + slide.source : '');
      if (slide.kind === 'title') return slide.subtitle || '';
      if (slide.kind === 'bignumber') return slide.numbers.map(number => number.prefix + number.value + number.suffix + ' ' + short(number.label)).join('') + (slide.points.length ? ' · ' + short(slide.points[0]) : '');
      if (slide.table) return pastedTables.contentOf(slide);
      if (slide.points.length) return slide.points.slice(0, 6).map((point, index) => ((slide.levels || [])[index] ? '◦ ' : '• ') + short(point)).join('  ') + (slide.points.length > 6 ? '  …' : '');
      return '';
    },
    /** Puts `text` in `element`, when the layout has that element. */
    setText(element, text) { if (element) element.textContent = text; },
    /** One slide made from its layout (a copy of the template, texts filled in), ready for editor.insertSlide. */
    build(slide) {
      if (slide.kind === 'title') { const cover = officeImport.buildTitle(slide); cover.setAttribute('data-estimate', String(this.SECONDS.title)); return cover; }
      const LAYOUT = { thanks: 'template-thanks', chapter: 'template-section', statement: 'template-quote', quote: 'template-quote', numbers: 'template-stats', cards: 'template-cards', points: 'template-title-bullets',
        bignumber: 'template-big-number', steps: 'template-process', timeline: 'template-roadmap', agenda: 'template-agenda', compare: 'template-compare', chart: 'template-chart', table: 'template-table' };
      const templates = editor.templateScenes();
      const template = templates.find(scene => scene.getAttribute('data-name') === LAYOUT[slide.kind]) || templates.find(scene => scene.getAttribute('data-name') === 'template-title-bullets');
      const scene = (template || editor.blankSlide()).cloneNode(true);
      const one = selector => scene.querySelector(selector);
      const setText = this.setText, refill = this.refill;
      const eyebrow = () => { const label = one('.eyebrow'); if (label && slide.chapter) label.textContent = slide.chapter; else if (label) label.remove(); };
      const kind = template && template.getAttribute('data-name') === LAYOUT[slide.kind] ? slide.kind : 'points';
      const heading = one('h1, h2');
      if (slide.table && pastedTables.fill(kind, scene, slide, { one, eyebrow, heading })) {   // (round 252: a chart or table from rows of cells, js 19c-table-text)
      } else if (outlineLayouts.fill(kind, scene, slide, { one, setText, eyebrow, refill, heading })) {   // the layouts a "layout:" line asks for (17-editor-ai-deck.js)
      } else if (kind === 'thanks') notesStart.fillThanks(scene, slide);   // (round 256)
      else if (kind === 'chapter') {
        setText(one('.section-number'), String(slide.number).padStart(2, '0'));
        setText(heading, slide.title);
      } else if (kind === 'quote' || kind === 'statement') {
        setText(one('blockquote'), kind === 'quote' ? slide.quote : slide.title);
        const source = one('.quote-source');
        if (source && kind === 'quote' && slide.source) source.textContent = slide.source; else if (source) source.remove();
      } else if (kind === 'numbers') {
        eyebrow();
        if (slide.title) setText(heading, slide.title); else if (heading) heading.remove();
        const stats = one('.stats'), model = stats && stats.querySelector('.stat');
        if (stats && model) {
          refill(stats, model, slide.numbers, (copy, number, index, models) => this.fillStat(copy, number, index, models));
          if (slide.numbers.length !== 3) stats.setAttribute('style', 'grid-template-columns: repeat(' + slide.numbers.length + ', minmax(0, 1fr))');
        }
      } else if (kind === 'cards') {
        eyebrow();
        setText(heading, slide.title);
        const cards = one('.cards'), model = cards && cards.querySelector('.card');
        if (cards && model) {
          refill(cards, model, slide.points, (copy, point, index, models) => this.fillCard(copy, point, index, models));
          cards.classList.remove('cols-4', 'cols-5');
          if (slide.points.length > 3) cards.classList.add('cols-' + slide.points.length);
        }
      } else this.fillPoints(scene, slide, heading);
      this.finishBuilt(scene, slide);
      return scene;
    },
    /** `container`'s items made again: a copy of its first item for each of `items` (from the matching item when the layout has more), filled by fill(copy, item, index, models), with the layout's spacing between them. */
    refill(container, model, items, fill) {
      const doc = container.ownerDocument;
      const space = model.previousSibling && model.previousSibling.nodeType === Node.TEXT_NODE ? model.previousSibling.nodeValue : '\n';
      const end = container.lastChild && container.lastChild.nodeType === Node.TEXT_NODE ? container.lastChild.nodeValue : '';
      const models = Array.from(container.children);
      container.replaceChildren();
      items.forEach((item, index) => {
        container.appendChild(doc.createTextNode(space));
        const copy = models[Math.min(index, models.length - 1)].cloneNode(true);
        fill(copy, item, index, models);
        container.appendChild(copy);
      });
      container.appendChild(doc.createTextNode(end));
    },
    /** A slide of points: its title, and a list item a point (an empty slide as layout gets a list of its own). */
    fillPoints(scene, slide, heading) {
      const doc = scene.ownerDocument, label = scene.querySelector('.eyebrow');
      if (label) label.remove();
      if (heading) heading.textContent = slide.title;
      let list = scene.querySelector('ul, ol');
      if (!list && slide.points.length) {
        list = doc.createElement('ul');
        list.className = 'big-list reveal';
        list.setAttribute('style', '--order:1');
        list.innerHTML = '<li><span></span></li>';
        (heading || scene).after(list);
      }
      if (list && list.querySelector('li')) {
        if (slide.points.length) this.refill(list, list.querySelector('li'), slide.points, (copy, point, index) => { copy.replaceChildren(); const words = doc.createElement('span'); words.textContent = point; copy.appendChild(words); if ((slide.levels || [])[index]) copy.setAttribute('data-level', '2'); else copy.removeAttribute('data-level'); });
        else list.remove();
      }
    },
    /** One figure of a numbers slide: a copy of the layout's first figure with the number counting up, its prefix, suffix and label. */
    fillStat(copy, number, index, models) {
      copy.className = index ? 'stat reveal' : models[0].className;   // (the first one, amber, is the key figure)
      copy.setAttribute('style', '--order:' + (index + 2));
      copy.innerHTML = models[0].innerHTML;
      const value = copy.querySelector('.stat-value');
      value.replaceChildren();
      if (number.prefix) value.appendChild(copy.ownerDocument.createTextNode(number.prefix));
      const counter = copy.ownerDocument.createElement('span');
      counter.className = 'count-up';
      counter.setAttribute('data-to', number.to);
      if (number.decimals) counter.setAttribute('data-decimals', String(number.decimals));
      if (number.group) counter.setAttribute('data-separator', number.group === '\u202f' ? ' ' : number.group);
      if (number.decimals && number.mark === ',') counter.setAttribute('data-decimal', ',');   // (a decimal comma stays one)
      counter.textContent = number.value;
      value.appendChild(counter);
      if (number.suffix) value.appendChild(copy.ownerDocument.createTextNode(number.suffix));
      this.setText(copy.querySelector('.stat-label'), number.label);
    },
    /** One card of a cards slide: its words split into a bold name and a line ("Name: what it does"); the icons take turns. */
    fillCard(copy, point, index, models) {
      copy.innerHTML = models[index % models.length].innerHTML;   // (the icons take turns)
      copy.setAttribute('style', '--order:' + (index + 2));
      const split = /^(.{2,40}?)\s*(?::| — | – | - )\s*(.+)$/.exec(point);
      this.setText(copy.querySelector('b'), split ? split[1] : point);
      const line = copy.querySelector('span');
      if (split) this.setText(line, split[2]); else if (line) line.remove();
    },
    /** The end of a made slide: no glides, the outline's speaker notes, a short data-name from the title, the title and the planned time. */
    finishBuilt(scene, slide) {
      scene.querySelectorAll('[data-morph]').forEach(element => element.removeAttribute('data-morph'));   // (no glide between the new slides)
      scene.querySelectorAll(':scope > .speaker-notes').forEach(notes => { if (notes.previousSibling && notes.previousSibling.nodeType === Node.TEXT_NODE) notes.previousSibling.remove(); notes.remove(); });
      writeSpeakerNotes(scene, slide.notes);
      const title = this.titleOf(slide);
      let name = slugOf(title);
      if (name.length > 32) { const cut = Array.from(name).slice(0, 32).join(''); name = cut.replace(/-[^-]*$/, '') || cut; }   // (a short name, cut at a word)
      scene.setAttribute('data-name', name || 'slide');
      scene.setAttribute('data-title', slide.chapter && slide.kind !== 'thanks' ? slide.chapter : title);   // (round 256: a chapter's slides share its title)
      scene.setAttribute('data-estimate', String(this.SECONDS[slide.kind] || 40));
    },
    /** Insert: the slides after the selected one, as one undo step; the first one is selected. */
    insert(slides) {
      if (this.start) { const start = this.start; this.start = null; this.text = ''; editor.closeDialog(); notesStart.insertNew(slides, start); return; }   // (round 256: a new talk from notes)
      let first = null;
      const inserted = [], cover = notesStart.coverToFill(slides);   // (round 256: a title slide of example words is replaced)
      slides = cover.slides;
      editor.closeDialog();
      pastedTables.pending = [];   // (the charts made now keep their rows as data tables: keepPending)
      editor.nextLabel = ui('editor.historyOutline');
      try {
        editor.edit(() => {
          let after = editor.selected;
          slides.forEach(slide => runSafely('outline slide', () => {
            const scene = editor.insertSlide(this.build(slide), after);
            after = scene;
            inserted.push(scene);
            if (!first) first = scene;
          }));
          if (cover.scene && inserted.length) editor.detachSlide(cover.scene);
          runSafely('outline agenda', () => outlineLayouts.linkAgenda(inserted));   // (agenda lines go to the chapters of the same name)
          runSafely('outline tables', () => pastedTables.keepPending(inserted));   // (round 252: the rows of a chart become a data table of the file, linked to it)
        }, { render: false });
      } finally { editor.nextLabel = null; pastedTables.pending = null; }
      this.text = '';
      if (first) editor.select(first); else editor.renderAll();
      showToast(countText(slides.length, 'editor.outlineInsertedOne', 'editor.outlineInserted'));
      notesStart.showNotes();
    },
  };
  /* ---- File › Share and export… › Pictures ----
