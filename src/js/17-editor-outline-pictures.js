//@ Section 17: outlineSlides (slides from an outline) and slidePictures (save slides as pictures).
//@ uses: editor, editorTools, scenes, state, root, exportScope, deck, titleOf, slugOf, escapeHtml, uiIcon (from 17-editor-core, 02-state, 17-editor-export, 03-helpers, 18-editor-canvas, 13-settings)
//@ where: editor-only
  /* ---- Slide › Slides from an outline… (round 8A) ----
     People paste an outline: "# " a chapter, "## " a slide title, "- " points, "> " a quote, a line with only a number
     and a label ("42% fewer errors") a big number, "notes:" speaker notes; other lines are points. Each block becomes
     a slide in a layout that fits it (a chapter divider, title and points, cards for 3-5 short points, numbers, a
     quote); the window lists them as you type, and Insert puts them after the selected slide as ONE undo step, with
     titles and planned times. At most MAX slides at once. The outline is typed like an outliner: Tab and Shift+Tab change a line's
     level (chapter, slide, point), Alt+↑ ↓ move the slide the caret is in, Enter goes on with the next line's mark; the list on
     the right can be dragged (by its grip) to put the slides in another order, and a click on a slide finds its lines. */
  /** A text with a count: the `one` key's text ("1 slide") when the count is 1, else the `many` key's. */
  function countText(count, one, many, values) { return ui(count === 1 ? one : many, Object.assign({ count }, values)); }
  const outlineSlides = {
    MAX: 60,
    SECONDS: { chapter: 15, statement: 20, quote: 25, numbers: 30, cards: 40, points: 40 },
    text: '',   // what was typed (it comes back if the window is closed and opened again)
    /** Opens the window: the outline on the left, the slides it makes on the right. */
    open() {
      const dialog = editor.openDialog(ui('editor.outlineTitle'), { icon: 'list' });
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
      const update = () => {
        this.text = textarea.value;
        result = this.parse(textarea.value);
        this.drawPreview(box, result);
        go.textContent = countText(result.slides.length, 'editor.outlineInsertOne', 'editor.outlineInsert');
        go.disabled = !result.slides.length;
      };
      textarea.addEventListener('input', update);
      textarea.addEventListener('keydown', event => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); if (result && result.slides.length) this.insert(result.slides); }   // Ctrl+Enter: Insert
        else this.onKey(event, textarea, result);
      });
      box.querySelector('.outline-list').addEventListener('pointerdown', event => this.onDrag(event, textarea, () => result));
      box.querySelector('.outline-list').addEventListener('click', event => { const row = event.target.closest('li'); if (row) this.findLines(textarea, result.slides[Number(row.dataset.index)]); });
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
      editorTools.dragRow(event, row, Array.from(row.parentElement.children), (from, to) => this.moveSlide(textarea, getResult(), from, to));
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
    /** The outline as slides: { slides: [{ kind, title, chapter, points, numbers, quote, source, notes, number }], total, capped, skipped }. */
    parse(text) {
      const slides = [];
      let chapter = '', chapters = 0, open = null, quote = null, last = null, skipped = 0, fence = '', comment = false, at = 0;
      const pendingNotes = [];
      const start = title => { open = { kind: '', title, chapter, line: at, points: [], numbers: [], notes: pendingNotes.splice(0) }; slides.push(open); last = open; quote = null; return open; };
      String(text || '').split(/\r?\n/).forEach((raw, lineNumber) => {
        const line = raw.trim();
        at = lineNumber;
        let found;
        // a fenced block (``` or ~~~ … the same mark again) and an HTML comment are no slide text: left out as a whole
        // (it closes only with a line of the same mark, at least as long, and nothing else: ```js or ``` text inside the block is code)
        if (fence) { if (new RegExp('^\\' + fence[0] + '{' + fence.length + ',}$').test(line)) fence = ''; skipped++; return; }
        if ((found = /^(`{3,}|~{3,})/.exec(line))) { fence = found[1]; skipped++; return; }
        if (comment) { if (line.includes('-->')) comment = false; skipped++; return; }
        if (line.startsWith('<!--') && !line.includes('-->')) { comment = true; skipped++; return; }
        if (!line) { quote = null; return; }   // (an empty line ends a quote)
        if ((found = /^notes?\s*:\s*(.*)$/i.exec(line))) {   // speaker notes: for the slide just made (none yet: the next one)
          const note = this.clean(found[1]);
          if (note) (last ? last.notes : pendingNotes).push(note);
          return;
        }
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) { open = null; quote = null; return; }   // a rule: the next lines start a new slide
        if (/^(```|~~~|<!--|-->|!\[)/.test(line) || !/[\p{L}\p{N}]/u.test(line)) { skipped++; return; }   // code fences, pictures, only signs
        if ((found = /^#\s+(.*)$/.exec(line))) {
          chapter = this.clean(found[1]);
          chapters++;
          last = { kind: 'chapter', title: chapter, chapter, line: at, number: chapters, points: [], numbers: [], notes: pendingNotes.splice(0) };
          slides.push(last);
          open = null; quote = null;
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
        const bullet = /^(?:[-*+•]|\d+[.)])\s+(.*)$/.exec(line);
        const words = this.clean(bullet ? bullet[1] : line);
        if (!words) { skipped++; return; }
        const number = !bullet && this.numberOf(words);
        if (!open) start('');   // points with no slide title before them: a slide of their own
        if (number && !open.points.length) open.numbers.push(number);
        else { open.points.push(...open.numbers.map(item => item.text), words); open.numbers = []; }   // (numbers among points are points)
      });
      slides.forEach(slide => this.decide(slide));
      const total = slides.length;
      return { slides: slides.slice(0, this.MAX), total, capped: total > this.MAX, skipped };
    },
    /** The layout of one slide, from what it holds (an untitled slide takes its first point, or the chapter, as title). */
    decide(slide) {
      if (slide.kind) return;
      if (slide.numbers.length > 4) { slide.points.unshift(...slide.numbers.map(item => item.text)); slide.numbers = []; }
      if (slide.numbers.length) { slide.kind = 'numbers'; return; }
      if (!slide.title && slide.points.length) slide.title = slide.points.length >= 2 || !slide.chapter ? slide.points.shift() : slide.chapter;
      if (!slide.points.length) slide.kind = 'statement';
      else if (slide.points.length >= 3 && slide.points.length <= 5 && slide.points.every(point => point.length <= 60)) slide.kind = 'cards';
      else slide.kind = 'points';
    },
    /** The slide's title (its name in the slide list): its title, else the start of its quote or its first number. */
    titleOf(slide) {
      const title = slide.title || (slide.kind === 'quote' ? slide.quote : slide.kind === 'numbers' ? slide.numbers[0].label : '') || ui('editor.outlineUntitled');
      return title.length > 60 ? title.slice(0, 60).replace(/\s+\S*$/, '') + '…' : title;
    },
    /** The list on the right: "12 slides, about 7 min", one line a slide, and what was left out. */
    drawPreview(box, result) {
      const summary = box.querySelector('.outline-summary'), list = box.querySelector('.outline-list'), warn = box.querySelector('.outline-warn');
      const seconds = result.slides.reduce((sum, slide) => sum + this.SECONDS[slide.kind], 0);
      summary.textContent = result.slides.length ? countText(result.slides.length, 'editor.outlineSummaryOne', 'editor.outlineSummary', { minutes: Math.max(1, Math.round(seconds / 60)) }) : ui('editor.outlineEmpty');
      list.innerHTML = '';
      result.slides.forEach(slide => {
        const item = document.createElement('li');
        const extra = slide.kind === 'points' || slide.kind === 'cards' ? countText(slide.points.length, 'editor.outlinePointsOne', 'editor.outlinePoints') : slide.kind === 'numbers' ? countText(slide.numbers.length, 'editor.outlineNumbersOne', 'editor.outlineNumbers') : '';
        item.dataset.index = String(list.children.length);
        item.innerHTML = '<span class="outline-grip" aria-hidden="true" title="' + escapeHtml(ui('editor.dragReorder')) + '">' + uiIcon('grip') + '</span><b></b> <span></span>';
        item.querySelector('b').textContent = ui('editor.outlineKind.' + slide.kind);
        const line = item.querySelector('span:not(.outline-grip)'), title = document.createElement('bdi');   // (a right-to-left title keeps its place)
        title.textContent = this.titleOf(slide);
        line.append(title, (extra ? ' + ' + extra : '') + (slide.notes.length ? ' · ' + ui('editor.outlineNotes') : ''));
        const content = this.contentOf(slide);   // what goes on the slide, so a line read the wrong way shows before Insert
        if (content) { const words = document.createElement('small'); words.className = 'outline-content'; words.textContent = content; item.appendChild(words); }
        list.appendChild(item);
      });
      const warnings = [];
      if (result.capped) warnings.push(ui('editor.outlineCapped', { max: this.MAX, count: result.total }));
      if (result.skipped) warnings.push(ui('editor.outlineSkipped', { count: result.skipped }));
      warn.textContent = warnings.join(' ');
      warn.hidden = !warnings.length;
    },
    /** The words a slide gets besides its title: its points, its numbers as they will show, or its quote and source. */
    contentOf(slide) {
      const short = text => (text.length > 70 ? text.slice(0, 70).replace(/\s+\S*$/, '') + '…' : text);
      if (slide.kind === 'numbers') return slide.numbers.map(number => number.prefix + number.value + number.suffix + ' ' + short(number.label)).join(' · ');
      if (slide.kind === 'quote') return '“' + short(slide.quote) + '”' + (slide.source ? ' — ' + slide.source : '');
      if (slide.kind === 'points' || slide.kind === 'cards') return slide.points.slice(0, 6).map(point => '• ' + short(point)).join('  ') + (slide.points.length > 6 ? '  …' : '');
      return '';
    },
    /** One slide made from its layout (a copy of the template, texts filled in), ready for editor.insertSlide. */
    build(slide) {
      const LAYOUT = { chapter: 'template-section', statement: 'template-quote', quote: 'template-quote', numbers: 'template-stats', cards: 'template-cards', points: 'template-title-bullets' };
      const templates = editor.templateScenes();
      const template = templates.find(scene => scene.getAttribute('data-name') === LAYOUT[slide.kind]) || templates.find(scene => scene.getAttribute('data-name') === 'template-title-bullets');
      const scene = (template || editor.blankSlide()).cloneNode(true);
      const doc = scene.ownerDocument;
      const one = selector => scene.querySelector(selector);
      const setText = (element, text) => { if (element) element.textContent = text; };
      const eyebrow = () => { const label = one('.eyebrow'); if (label && slide.chapter) label.textContent = slide.chapter; else if (label) label.remove(); };
      // a list of copies of the first item (with the template's spacing between them)
      const refill = (container, model, items, fill) => {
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
      };
      const kind = template && template.getAttribute('data-name') === LAYOUT[slide.kind] ? slide.kind : 'points';
      const heading = one('h1, h2');
      if (kind === 'chapter') {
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
          refill(stats, model, slide.numbers, (copy, number, index, models) => {
            copy.className = index ? 'stat reveal' : models[0].className;   // (the first one, amber, is the key figure)
            copy.setAttribute('style', '--order:' + (index + 2));
            copy.innerHTML = models[0].innerHTML;
            const value = copy.querySelector('.stat-value');
            value.replaceChildren();
            if (number.prefix) value.appendChild(doc.createTextNode(number.prefix));
            const counter = doc.createElement('span');
            counter.className = 'count-up';
            counter.setAttribute('data-to', number.to);
            if (number.decimals) counter.setAttribute('data-decimals', String(number.decimals));
            if (number.group) counter.setAttribute('data-separator', number.group === '\u202f' ? ' ' : number.group);
            if (number.decimals && number.mark === ',') counter.setAttribute('data-decimal', ',');   // (a decimal comma stays one)
            counter.textContent = number.value;
            value.appendChild(counter);
            if (number.suffix) value.appendChild(doc.createTextNode(number.suffix));
            setText(copy.querySelector('.stat-label'), number.label);
          });
          if (slide.numbers.length !== 3) stats.setAttribute('style', 'grid-template-columns: repeat(' + slide.numbers.length + ', minmax(0, 1fr))');
        }
      } else if (kind === 'cards') {
        eyebrow();
        setText(heading, slide.title);
        const cards = one('.cards'), model = cards && cards.querySelector('.card');
        if (cards && model) {
          refill(cards, model, slide.points, (copy, point, index, models) => {
            copy.innerHTML = models[index % models.length].innerHTML;   // (the icons take turns)
            copy.setAttribute('style', '--order:' + (index + 2));
            const split = /^(.{2,40}?)\s*(?::| — | – | - )\s*(.+)$/.exec(point);
            setText(copy.querySelector('b'), split ? split[1] : point);
            const line = copy.querySelector('span');
            if (split) setText(line, split[2]); else if (line) line.remove();
          });
          cards.classList.remove('cols-4', 'cols-5');
          if (slide.points.length > 3) cards.classList.add('cols-' + slide.points.length);
        }
      } else {
        const label = one('.eyebrow');
        if (label) label.remove();
        if (heading) heading.textContent = slide.title;
        let list = one('ul, ol');
        if (!list && slide.points.length) {   // (an empty slide as layout: a list of its own)
          list = doc.createElement('ul');
          list.className = 'big-list reveal';
          list.setAttribute('style', '--order:1');
          list.innerHTML = '<li><span></span></li>';
          (heading || scene).after(list);
        }
        if (list && list.querySelector('li')) {
          if (slide.points.length) refill(list, list.querySelector('li'), slide.points, (copy, point) => { copy.replaceChildren(); const words = doc.createElement('span'); words.textContent = point; copy.appendChild(words); });
          else list.remove();
        }
      }
      scene.querySelectorAll('[data-morph]').forEach(element => element.removeAttribute('data-morph'));   // (no glide between the new slides)
      scene.querySelectorAll(':scope > .speaker-notes').forEach(notes => { if (notes.previousSibling && notes.previousSibling.nodeType === Node.TEXT_NODE) notes.previousSibling.remove(); notes.remove(); });
      if (slide.notes.length) {
        const notes = doc.createElement('aside');
        notes.className = 'speaker-notes';
        slide.notes.forEach(note => { const paragraph = doc.createElement('p'); paragraph.textContent = note; notes.appendChild(paragraph); });
        scene.appendChild(doc.createTextNode('  '));
        scene.appendChild(notes);
        scene.appendChild(doc.createTextNode('\n    '));
      }
      const title = this.titleOf(slide);
      let name = slugOf(title);
      if (name.length > 32) { const cut = Array.from(name).slice(0, 32).join(''); name = cut.replace(/-[^-]*$/, '') || cut; }   // (a short name, cut at a word)
      scene.setAttribute('data-name', name || 'slide');
      scene.setAttribute('data-title', title);
      scene.setAttribute('data-estimate', String(this.SECONDS[slide.kind]));
      return scene;
    },
    /** Insert: the slides after the selected one, as one undo step; the first one is selected. */
    insert(slides) {
      let first = null;
      editor.closeDialog();
      editor.nextLabel = ui('editor.historyOutline');
      try {
        editor.edit(() => {
          let after = editor.selected;
          slides.forEach(slide => runSafely('outline slide', () => {
            const scene = editor.insertSlide(this.build(slide), after);
            after = scene;
            if (!first) first = scene;
          }));
        }, { render: false });
      } finally { editor.nextLabel = null; }
      this.text = '';
      if (first) editor.select(first); else editor.renderAll();
      showToast(countText(slides.length, 'editor.outlineInsertedOne', 'editor.outlineInserted'));
    },
  };
  /* ---- File › Save slides as pictures… (round 17B) ----
     The selected slide, the whole talk or one talk version as PNG pictures at 1920 x 1080 or 3840 x 2160, finished (after the
     last click) or at its start (before the first click), without the controls. Each slide is drawn offline: a still copy is
     put in a 1600 x 900 box of the page, its markup goes into an SVG image (a foreignObject) together with the page's own CSS
     (the selectors of html and body moved to two wrapper elements) and only the embedded fonts the slide uses, and the browser
     draws that image on a canvas. Pictures are already in the file as data, so nothing is fetched. The result is saved as
     separate files or as one zip (a store-only zip writer below: no library). */
  const slidePictures = {
    SIZES: [[1920, 1080], [3840, 2160]],
    cssCache: null,   // the page's CSS as the picture needs it, made once per run
    job: null,        // the run in progress ({ stopped }): each run has its own, so a window closed and opened again never resumes an old one

    /** The window: which slides, the size, finished or at the start, one zip or separate files. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('pictures.title'), { icon: 'images' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + exportScope.html(true) +
        '<div class="picture-options">' +
        '<label class="editor-field"><span class="pic-size-label"></span><select class="pic-size"></select></label>' +
        '<label class="editor-field"><span class="pic-state-label"></span><select class="pic-state"></select></label>' +
        '<label class="editor-field"><span class="pic-pack-label"></span><select class="pic-pack"></select></label></div>' +
        '<p class="editor-note picture-progress" role="status" aria-live="polite" hidden></p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary pic-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.pic-go'), progress = box.querySelector('.picture-progress');
      const size = box.querySelector('.pic-size'), state = box.querySelector('.pic-state'), pack = box.querySelector('.pic-pack');
      box.querySelector('.editor-note').textContent = ui('pictures.intro');
      box.querySelector('.pic-size-label').textContent = ui('pictures.size');
      box.querySelector('.pic-state-label').textContent = ui('pictures.state');
      box.querySelector('.pic-pack-label').textContent = ui('pictures.pack');
      this.SIZES.forEach(([width, height]) => size.appendChild(new Option(width + ' × ' + height, width + 'x' + height)));
      state.replaceChildren(new Option(ui('pictures.stateEnd'), 'end'), new Option(ui('pictures.stateFirst'), 'first'));
      pack.replaceChildren(new Option(ui('pictures.packZip'), 'zip'), new Option(ui('pictures.packFiles'), 'files'));
      go.textContent = ui('pictures.save');
      const scope = exportScope.bind(box, { onChange: picked => { go.disabled = !picked.scenes.length; } });
      if (this.job) this.job.stopped = true;   // (an older window's run ends here, whatever it is doing)
      const jobs = [];   // the runs started from this window
      const dialogElement = dialog;
      new MutationObserver((records, observer) => { if (dialogElement.hidden) { jobs.forEach(job => { job.stopped = true; }); observer.disconnect(); } }).observe(dialogElement, { attributes: true, attributeFilter: ['hidden'] });   // (closed: stops)
      go.addEventListener('click', async () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        const [width, height] = size.value.split('x').map(Number);
        go.disabled = true;
        const job = this.job = { stopped: false };
        jobs.push(job);
        const options = { scenes: picked.scenes, route: picked.route, width, height, first: state.value === 'first', zip: pack.value === 'zip' && picked.scenes.length > 1, job };
        if (options.zip) {
          options.sink = await this.openZipFile(this.baseName(options));   // (a zip goes straight to its file when the browser lets it; else it is built in memory)
          if (options.sink === false) { go.disabled = false; return; }   // (the save window was cancelled)
        }
        if (job.stopped) { if (options.sink) options.sink.abort().catch(() => {}); return; }
        progress.hidden = false;
        this.save(options, (done, total) => { progress.textContent = ui('pictures.progress', { done, total }); }).then(count => {
          if (job.stopped && !job.finished) { showToast(ui(count === 0 ? 'pictures.stopped0' : count === 1 ? 'pictures.stopped1' : 'pictures.stopped', { count })); return; }   // (Stop: how many separate files were already saved)
          editor.closeDialog();
          showToast(ui(count === 1 ? 'pictures.saved1' : 'pictures.saved', { count }));
        }).catch(error => {
          go.disabled = false;
          progress.textContent = ui('pictures.failed', { error: error && error.message ? error.message : String(error) });
        });
      });
    },

    /** Draws the slides one after another and saves them as they finish (separate files: each is downloaded when drawn; a zip: built
        piece by piece, each picture kept only as a file blob, its checksum read in pieces); resolves with how many were saved.
        Closing the window stops it after the slide being drawn: nothing more is saved, and a half-made zip is dropped. */
    async save(options, onProgress) {
      this.cssCache = null;
      const job = options.job || { stopped: false };   // (this run's own cancellation: closing the window sets it, a later window never clears it)
      const base = this.baseName(options);
      const digits = String(options.scenes.length).length > 2 ? 3 : 2, single = options.scenes.length === 1;
      const zip = options.zip ? this.zipStart() : null;
      if (zip && options.sink) zip.sink = options.sink;
      let count = 0;
      try {
        for (let at = 0; at < options.scenes.length; at++) {
          if (job.stopped) return zip ? 0 : count;
          onProgress(at, options.scenes.length);
          await new Promise(done => setTimeout(done, 20));   // (the window shows the count; the page stays responsive between slides)
          const scene = options.scenes[at], slug = exportScope.slugOf(scene.getAttribute('data-name')) || 'slide';
          const blob = await this.draw(scene, options);
          if (job.stopped) return zip ? 0 : count;   // (closed while this slide was drawn: this one is not saved either)
          const numbered = String(at + 1).padStart(digits, '0') + '-' + slug + '.png';
          if (zip) { if (!(await this.zipAdd(zip, single ? base + '-' + slug + '.png' : numbered, blob, () => job.stopped))) return 0; }
          else downloadFile(single ? base + '-' + slug + '.png' : base + '-' + numbered, blob, 'image/png');   // (a picture leaves memory as soon as it is handed over)
          count++;
        }
        if (job.stopped) return zip ? 0 : count;
        onProgress(count, options.scenes.length);
        if (zip && zip.sink) { if (!(await this.zipFinishInto(zip, () => job.stopped))) return 0; job.finished = true; }   // (closed during the last writes: the file is dropped, not finished)
        else if (zip) downloadFile(base + '-slides.zip', this.zipFinish(zip), 'application/zip');
        return count;
      } finally {
        if (this.job === job || !this.job) this.cssCache = null;
        if (zip && zip.sink && !zip.closed) await zip.sink.abort().catch(() => {});   // (stopped or failed: the half-written file is dropped)
      }
    },
    /** The file name without its ending: the presentation's, with the talk version's name. */
    baseName(options) { return currentFileName().replace(/\.html?$/i, '') + (options.route ? '-' + exportScope.slugOf(options.route.name) : ''); },
    /** A zip goes straight to a file on disk (showSaveFilePicker, then a writable stream: no big blob in memory). Returns the stream,
        null when the browser has no such window (the zip is built in memory), false when the save window was cancelled. */
    async openZipFile(base) {
      if (window.top !== window || typeof window.showSaveFilePicker !== 'function') return null;
      try {
        const handle = await window.showSaveFilePicker({ suggestedName: base + '-slides.zip', types: [{ description: ui('pictures.zipType'), accept: { 'application/zip': ['.zip'] } }] });
        return await handle.createWritable();
      } catch (error) { return error && error.name === 'AbortError' ? false : null; }
    },

    /** One slide as a PNG blob of options.width x options.height. */
    async draw(modelScene, options) {
      const host = offscreenBox();
      try {
        const { box } = this.pictureBox(modelScene, options, host);
        this.freezeMedia(box);
        const markup = new XMLSerializer().serializeToString(box).replace('<div ', '<div id="deck" ');
        const svg = this.svgOf(markup, this.fontsUsedBy(box), options.width, options.height);
        return await this.rasterize(svg, options.width, options.height);
      } finally { host.remove(); }
    },

    /** The deck box of one slide's picture, laid out in `host` (a box out of sight): the still copy and its footer. */
    pictureBox(modelScene, options, host) {
      const assets = editor.modelAssets(), deckModel = editor.model.getElementById('deck');
      const name = modelScene.getAttribute('data-name');
      const step = options.first ? 0 : options.step, atEnd = step === undefined || (step >= stepsOf(modelScene) && step > 0);   // (the click the picture shows: none is the end)
      const box = document.createElement('div');   // the deck box (its id is added in the picture only: the page has its own #deck)
      box.className = 'deck';
      box.dataset.slide = name;
      ['data-font-headings', 'data-font-text', 'data-text-scale'].forEach(attribute => { if (deckModel.getAttribute(attribute)) box.setAttribute(attribute, deckModel.getAttribute(attribute)); });
      box.style.cssText = 'width:1600px;height:900px;';
      deck.querySelectorAll(':scope > .glow').forEach(glow => box.appendChild(glow.cloneNode(true)));
      const area = document.createElement('div');
      area.className = 'stage no-transitions still-slide';
      area.dataset.slide = name;
      area.style.cssText = 'left:0;top:0;transform:none;';
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (logo) { const logoCopy = document.importNode(logo, true); resolveAssets(logoCopy, assets); area.appendChild(logoCopy); }
      const copy = editorCanvas.stillCopyOf(modelScene, assets, step);   // (the cue state of that click: At the start, the effects in their first state, not their end state)
      const all = editor.modelScenes(), same = all.slice(0, all.indexOf(modelScene) + 1).filter(other => other.hasAttribute('data-backup') === modelScene.hasAttribute('data-backup')).length;
      // the number as the talk shows it: along the chosen version for its main slides (a version's own order), else the place in the file
      const along = options.route && !modelScene.hasAttribute('data-backup') ? editorRoutes.playedOf(options.route).indexOf(modelScene) : -2;
      slideFooter.apply(copy, modelScene.hasAttribute('data-backup') ? ui('slides.backupNumber', { number: same }) : along === -2 ? String(same) : along >= 0 ? String(along + 1) : ui('route.leftOutNumber'), deckModel);
      if (atEnd && modelScene.hasAttribute('data-end-state')) copy.classList.add('is-finished');   // (the end state of the slides that have one: as in print)
      area.appendChild(copy);
      box.appendChild(area);
      host.appendChild(box);
      fitHeroTitles(copy);
      return { box, copy };
    },

    /** Checking tool (cue_parity.mjs): the cue state of the picture of slide `name` at click `step`, described. */
    cueState(name, step) {
      const scene = editor.modelScenes().concat(editor.templateScenes()).find(item => item.getAttribute('data-name') === name), host = offscreenBox();
      try { return cueParity.snapshot(this.pictureBox(scene, { step }, host).copy); } finally { host.remove(); }
    },

    /** Videos cannot play in a picture: each becomes its poster picture, or a black box of the same size and classes. */
    freezeMedia(container) {
      container.querySelectorAll('video').forEach(video => {
        if (!video.getAttribute('src') && !video.querySelector('source')) return;   // (a video not chosen yet: the empty frame with its play sign, as on the slide)
        const poster = video.getAttribute('poster');
        const still = document.createElement(poster ? 'img' : 'div');
        still.className = video.className;
        if (video.getAttribute('style')) still.setAttribute('style', video.getAttribute('style'));
        if (poster) still.setAttribute('src', poster); else still.style.background = '#000';
        video.replaceWith(still);
      });
      container.querySelectorAll('audio, canvas, script').forEach(item => item.remove());
    },

    /** The font families a slide uses (all its elements, and the theme's three), lower case. */
    fontsUsedBy(container) {
      const families = new Set();
      const add = value => String(value || '').split(',').forEach(part => { const name = part.trim().replace(/^["']|["']$/g, '').toLowerCase(); if (name) families.add(name); });
      [container].concat(Array.from(container.querySelectorAll('*'))).forEach(element => add(getComputedStyle(element).fontFamily));
      const rootStyle = getComputedStyle(root);
      ['--font-display', '--font-body', '--font-mono', '--font-theme-display', '--font-theme-body', '--font-theme-mono'].forEach(token => add(rootStyle.getPropertyValue(token)));
      return families;
    },

    /** The page's CSS for the picture: every rule of the page's style sheets, html and :root moved to .picture-root and body to
        .picture-body (the two wrapper elements), without the embedded fonts (added by fontFacesFor) and the animations. */
    pageCss() {
      if (this.cssCache !== null) return this.cssCache;
      const moved = selector => selector.replace(/:root\b/g, '.picture-root').replace(/(^|[\s,>+~(])html(?![\w-])/g, '$1.picture-root').replace(/(^|[\s,>+~(])body(?![\w-])/g, '$1.picture-body');
      const text = rule => {
        if (rule.type === CSSRule.STYLE_RULE) {
          const selector = moved(rule.selectorText);
          return selector === rule.selectorText ? rule.cssText : selector + rule.cssText.slice(rule.selectorText.length);
        }
        if (rule.type === CSSRule.FONT_FACE_RULE || rule.type === CSSRule.KEYFRAMES_RULE || rule.type === CSSRule.PAGE_RULE || rule.type === CSSRule.IMPORT_RULE) return '';
        if (rule.cssRules && rule.cssText.indexOf('{') > 0) return rule.cssText.slice(0, rule.cssText.indexOf('{')) + '{' + Array.from(rule.cssRules).map(text).join('\n') + '}';   // (@media, @supports, @layer, @container)
        return rule.cssText;
      };
      const parts = [];
      Array.from(document.styleSheets).forEach(sheet => {
        if (sheet.ownerNode && (sheet.ownerNode.id === 'deckFonts' || sheet.ownerNode.classList.contains('print-page-size'))) return;
        try { Array.from(sheet.cssRules).forEach(rule => parts.push(text(rule))); } catch (e) { /* a sheet the page cannot read */ }
      });
      this.cssCache = parts.join('\n');
      return this.cssCache;
    },

    /** The @font-face rules (with their data) of the families `used`. */
    fontFacesFor(used) {
      const sheet = Array.from(document.styleSheets).find(item => item.ownerNode && item.ownerNode.id === 'deckFonts');
      if (!sheet) return '';
      return Array.from(sheet.cssRules).filter(rule => rule.type === CSSRule.FONT_FACE_RULE && used.has(rule.style.getPropertyValue('font-family').trim().replace(/^["']|["']$/g, '').toLowerCase())).map(rule => rule.cssText).join('\n');
    },

    /** The SVG image text: the slide's markup and CSS inside a foreignObject, scaled to width x height. */
    svgOf(markup, used, width, height) {
      const rootStyle = root.getAttribute('style') || '';
      const css = (this.pageCss() + '\n' + this.fontFacesFor(used) + '\n.picture-root, .picture-body { margin: 0; width: 1600px; height: 900px; overflow: hidden; }').split(']]>').join(']]]]><![CDATA[>');
      const rootAttributes = Array.from(root.attributes).filter(attribute => /^data-/.test(attribute.name)).map(attribute => ' ' + attribute.name + '="' + escapeHtml(attribute.value) + '"').join('');
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 1600 900"><foreignObject x="0" y="0" width="1600" height="900">' +
        '<div xmlns="http://www.w3.org/1999/xhtml" class="picture-root"' + rootAttributes + ' style="' + escapeHtml(rootStyle) + '"><style><![CDATA[' + css + ']]></style>' +
        '<div class="picture-body">' + markup + '</div></div></foreignObject></svg>';
    },

    /** The SVG image drawn on a canvas as a PNG blob. */
    async rasterize(svg, width, height) {
      // (a data address, not a blob one: a canvas that drew a blob address with a foreignObject cannot be saved)
      const url = await new Promise((done, fail) => { const reader = new FileReader(); reader.onload = () => done(reader.result); reader.onerror = () => fail(new Error(ui('pictures.notDrawn'))); reader.readAsDataURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })); });
      {
        const image = new Image();
        image.src = url;
        await image.decode().catch(() => { throw new Error(ui('pictures.notDrawn')); });
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(image, 0, 0, width, height);
        const blob = await new Promise((done, fail) => canvas.toBlob(result => (result ? done(result) : fail(new Error(ui('pictures.notDrawn')))), 'image/png'));
        canvas.width = canvas.height = 0;   // (the 4K canvas memory goes back at once)
        return blob;
      }
    },

    /** A zip file without compression (store), made piece by piece: zipStart(), zipAdd() for each picture, zipFinish(). The pictures stay blobs. */
    zipStart() {
      const now = new Date();
      return { pieces: [], directory: [], offset: 0, count: 0, encoder: new TextEncoder(), time: (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date: ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate() };
    },
    /** The CRC-32 of a blob, read in pieces (the page stays responsive and nothing big is held); null when `cancelled()` says stop. */
    async crcOfBlob(blob, cancelled) {
      const table = this.crcTable || (this.crcTable = Array.from({ length: 256 }, (unused, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
      const reader = (typeof blob.stream === 'function' ? blob.stream() : new Response(blob).body).getReader();
      let c = 0xFFFFFFFF, sinceYield = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        for (let i = 0; i < value.length; i++) c = table[(c ^ value[i]) & 0xFF] ^ (c >>> 8);
        sinceYield += value.length;
        if (sinceYield >= 4194304) {   // (every 4 MB: let the page breathe, and look whether the window was closed)
          sinceYield = 0;
          await new Promise(resume => setTimeout(resume, 0));
          if (cancelled && cancelled()) { reader.cancel().catch(() => {}); return null; }
        }
      }
      return (c ^ 0xFFFFFFFF) >>> 0;
    },
    /** Adds one picture (a blob) to the zip being made: its headers now, its data as the blob itself. False when stopped. */
    async zipAdd(zip, fileName, blob, cancelled) {
      const crc = await this.crcOfBlob(blob, cancelled);
      if (crc === null || (cancelled && cancelled())) return false;
      const name = zip.encoder.encode(fileName), size = blob.size;
      const head = new DataView(new ArrayBuffer(30));
      [[0, 4, 0x04034B50], [4, 2, 20], [6, 2, 0x0800], [8, 2, 0], [10, 2, zip.time], [12, 2, zip.date], [14, 4, crc], [18, 4, size], [22, 4, size], [26, 2, name.length], [28, 2, 0]]
        .forEach(([at, bytes, value]) => (bytes === 4 ? head.setUint32(at, value, true) : head.setUint16(at, value, true)));
      const entry = new DataView(new ArrayBuffer(46));
      [[0, 4, 0x02014B50], [4, 2, 20], [6, 2, 20], [8, 2, 0x0800], [10, 2, 0], [12, 2, zip.time], [14, 2, zip.date], [16, 4, crc], [20, 4, size], [24, 4, size], [28, 2, name.length], [30, 2, 0], [32, 2, 0], [34, 2, 0], [36, 2, 0], [38, 4, 0], [42, 4, zip.offset]]
        .forEach(([at, bytes, value]) => (bytes === 4 ? entry.setUint32(at, value, true) : entry.setUint16(at, value, true)));
      await this.zipWrite(zip, [new Uint8Array(head.buffer), name, blob]);
      zip.directory.push(new Uint8Array(entry.buffer), name);
      zip.offset += 30 + name.length + size;
      zip.count++;
      if (zip.offset > 0xFFFFFFFE) throw new Error(ui('pictures.tooBig'));   // (stops at once, not after every slide is drawn)
      return true;
    },
    /** The pieces of a picture's entry go to the file stream when there is one (nothing stays in memory), else they are kept. */
    async zipWrite(zip, pieces) {
      if (!zip.sink) { zip.pieces.push(...pieces); return; }
      for (const piece of pieces) await zip.sink.write(piece);
    },
    /** The end of the zip: the directory of the entries and the closing record. */
    zipTail(zip) {
      const directorySize = zip.directory.reduce((sum, piece) => sum + piece.length, 0);
      const end = new DataView(new ArrayBuffer(22));
      [[0, 4, 0x06054B50], [4, 2, 0], [6, 2, 0], [8, 2, zip.count], [10, 2, zip.count], [12, 4, directorySize], [16, 4, zip.offset], [20, 2, 0]]
        .forEach(([at, bytes, value]) => (bytes === 4 ? end.setUint32(at, value, true) : end.setUint16(at, value, true)));
      if (zip.offset + directorySize > 0xFFFFFFFE) throw new Error(ui('pictures.tooBig'));
      return zip.directory.concat([new Uint8Array(end.buffer)]);
    },
    /** The zip file (a blob of the pieces: nothing is copied) from the pictures added. */
    zipFinish(zip) { return new Blob(zip.pieces.concat(this.zipTail(zip)), { type: 'application/zip' }); },
    /** The zip written to its file stream is finished and closed; false (and nothing committed) when `cancelled()` says stop before the last write or the close. */
    async zipFinishInto(zip, cancelled) {
      for (const piece of this.zipTail(zip)) {
        if (cancelled && cancelled()) return false;
        await zip.sink.write(piece);
      }
      if (cancelled && cancelled()) return false;
      await zip.sink.close();
      zip.closed = true;
      return true;
    },
  };
  window.__deckCuePicture = (name, step) => slidePictures.cueState(name, step);   // (checking tool cue_parity.mjs, editor open)

  /* ---- File › Save a reading version… (round 12A) ----
     A separate, linear HTML file made from the work as it is now: the title, a table of contents of the chapters (slides
     in a row with the same data-title), then every slide as a section (h1 the presentation, h2 a chapter, h3 a slide, h4
     the headings on it), its texts in reading order, lists as lists, tables with headers, pictures scaled down with their
     description ("No description" where there is none), charts and data effects as tables made from their own numbers,
     other effects named in words ("Wheel with: …"), the speaker notes when asked. No scripts; light and dark follow the
     reader's system; a print style. Skipped slides are left out; backup slides come last. */
