//@ Section 17: Paste your notes (round 256): notesBulletOf and notesPrepass (plain notes, Word and Outlook lists read as an outline, line for line), notesFromHtml (pasted text/html as an outline), outlineAutoKind and outlineVary (the layout a slide's words fit; never the same layout three times in a row), outlineSpread (planned times over a talk length) and notesStart (the welcome tile, the New presentation tile and the notes window open Slides from an outline for a new talk).
//@ uses: editor, outlineSlides, outlineLayouts, pastedTables, editorNotesPane, editorTools, editorLanguages, fitEstimates, escapeHtml, uiIcon, runSafely, ui (from 17-editor-core-editor, 17-editor-outline-pictures, 17-editor-outline-layouts, 19c-table-text, 20f-editor-notes-pane, 19-tools-animations-2, 17-editor-languages, 10-timer, 03-helpers, 03b-icons, 04-texts)
//@ where: editor-only
  /* ---- Paste your notes (round 256) ----
     A page of notes needs no model: Slides from an outline reads it as it is. Before its own rules, notesPrepass turns each line of plain notes
     into an outline line (the same number of lines, so a click in the list still finds its line): Word's and Outlook's list marks ("·<tab>",
     "●", "○", "▪", "–", "1.<tab>") become points (their level kept), the first line the title slide, a short line that starts a block of lines
     a slide title, a line in capitals (or ending in ":") before other titles a chapter. Text that already has "#" titles is left as it is.
     outlineAutoKind gives each slide a layout its words fit (numbered points are steps, dates a timeline, "Label: 12" rows a chart, "A vs B" a
     comparison, a last "Questions?" a closing slide), outlineVary keeps three slides in a row from sharing one, and outlineSpread spreads the
     planned times over the talk length asked for. */

  /** The list marks of Word, Outlook and Google Docs at a line's start: { level (0 a point, 1 its sub-point, 2 deeper), mark ('- ' or '1. '), words }; null for a line without one. */
  function notesBulletOf(raw) {
    const found = /^([ \t\u00a0]*)(?:([·•●\uf0b7\uf0a7\uf0d8▪■§►➢✓✔○◦–])[ \t\u00a0]+|(o)(?:\t|[ \u00a0]{2,})[ \t\u00a0]*|(\d{1,3}[.)]|[a-z][.)])[ \t\u00a0]*\t[ \t\u00a0]*|([-*+]|\d{1,3}[.)])[ \t\u00a0]+)(\S.*)$/.exec(String(raw));
    if (!found) return null;
    const glyph = found[2] || found[3] || '', number = found[4] || found[5] || '';
    const indent = found[1].replace(/\t/g, '    ').replace(/\u00a0/g, ' ').length, byIndent = Math.min(2, Math.floor(indent / 4) + (indent % 4 >= 2 ? 1 : 0));
    const byGlyph = /^[o○◦]$/.test(glyph) ? 1 : /^[▪■§\uf0a7]$/.test(glyph) ? 2 : 0;
    const ordered = /^\d/.test(number), mark = ordered ? number.replace(/\)$/, '.') + ' ' : '- ';
    return { level: Math.max(byIndent, byGlyph), mark, words: found[6].trim(), ordered };
  }
  /** True for a line in capitals ("WHY WE ARE HERE"): two or more letters, all of them capitals. */
  function notesInCapitals(text) { const letters = String(text).replace(/[^\p{L}]/gu, ''); return letters.length >= 2 && letters === letters.toUpperCase() && letters !== letters.toLowerCase(); }
  /** A line in capitals written as a title ("WHY WE ARE HERE": "Why we are here"); other lines as they are. */
  function notesCalm(text) { return notesInCapitals(text) ? text.charAt(0) + text.slice(1).toLowerCase() : text; }
  /** The lines of notes as outline lines, one for one (so a line number stays the same): list marks as points, and in plain notes (no "#" title) the title slide, slide titles and chapters. */
  function notesPrepass(lines) {
    let fence = '', quoted = false;
    const out = lines.map(raw => {   // (1) the list marks of Word and Outlook as "- " points, with their level; code blocks and the source line under a quote stay as they are
      const line = String(raw), text = line.trim();
      if (fence) { if (text.startsWith(fence)) fence = ''; return line; }
      if (/^(```|~~~)/.test(text)) { fence = text.slice(0, 3); return line; }
      const afterQuote = quoted && /^[—–]/.test(text);
      quoted = text.startsWith('>') || (afterQuote && quoted);
      if (afterQuote || /^#|^>|^(-{3,}|\*{3,}|_{3,})$/.test(text)) return line;
      const bullet = notesBulletOf(line);
      return bullet ? '  '.repeat(bullet.level) + bullet.mark + bullet.words : line;
    });
    if (out.some(line => /^\s*#{1,6}\s/.test(line))) return out;   // (an outline already: its own titles)
    const text = out.map(line => line.trim()), blank = at => at < 0 || at >= text.length || !text[at];
    const isPoint = at => !blank(at) && /^(?:[-*+]|\d{1,3}[.)])\s/.test(text[at]);
    const isMarker = at => /^(notes?|notit(?:ie|ies)|remarques?|opmerkingen?|layout|title)\s*:|^>|^\||^(```|~~~|<!--)/i.test(text[at]) || /\S\t+\S/.test(out[at]);
    const titleLike = at => !blank(at) && !isPoint(at) && !isMarker(at) && text[at].length <= 80 && !/[.,;]$/.test(text[at]) && /\p{L}/u.test(text[at]);
    const nextLine = at => { let next = at + 1; while (next < text.length && blank(next)) next++; return next < text.length ? next : -1; };
    const starts = at => blank(at - 1) || (isPoint(at - 1) && isPoint(at + 1));   // (after an empty line, or between two runs of points)
    const opens = at => titleLike(at) && starts(at) && (!blank(at + 1) || (nextLine(at) >= 0 && !titleLike(nextLine(at))));   // (a short line over a block of lines, or over a paragraph after an empty line)
    const alone = at => titleLike(at) && blank(at - 1) && blank(at + 1) && !opens(at);
    const first = text.findIndex(line => !!line);
    if (first < 0) return out;
    const titles = text.map((line, at) => at !== first && opens(at));
    if (titles.filter(Boolean).length + (opens(first) ? 1 : 0) < 2) return out;   // (no plain notes: a list or a few lines stay as the outline reads them)
    let end = first + 1;   // (2) the first line is the title slide when the lines under it (at most two short ones, no points) are its subtitle, or a title follows it
    while (!blank(end) && end - first <= 3) end++;
    const under = text.slice(first + 1, end), after = nextLine(end - 1);
    const titleSlide = titleLike(first) && under.length <= 2 && under.every((line, at) => !isPoint(first + 1 + at) && !/[.;]$/.test(line) && line.length <= 100) && (under.length > 0 || after < 0 || titles[after] || alone(after));
    if (titleSlide) out[first] = 'title: ' + text[first]; else titles[first] = opens(first);   // (else the first line is a slide title like the others)
    text.forEach((line, at) => {
      if (at === first && titleSlide) return;
      if (!titles[at] && !alone(at)) return;   // (3) slide titles and chapters
      const next = nextLine(at);
      if (alone(at) && (notesInCapitals(line) || /:$/.test(line)) && next >= 0 && titles[next]) { out[at] = '# ' + notesCalm(line.replace(/\s*:$/, '')); return; }   // (a chapter: a line in capitals or ending in ":" with slide titles after it)
      if (titles[at] || alone(at)) out[at] = '## ' + line;
    });
    return out;
  }
  /** Pasted text/html (Word, Google Docs, a web page) as outline lines: h1 a chapter, h2 to h6 a slide title, a list item a point (numbered in an ordered list, indented under its parent), a paragraph a line. */
  function notesFromHtml(html) {
    const doc = new DOMParser().parseFromString(String(html), 'text/html'), lines = [];
    const words = node => node.textContent.replace(/[\s\u00a0]+/g, ' ').trim();
    // Keep adjacent text and inline formatting together, including words beside a list.
    let paragraph = '';
    const flush = (className = '') => {
      const clean = paragraph.split(/\n+/).map(line => line.replace(/[ \t\r]+/g, ' ').trim()).filter(Boolean);   // (Word puts non-breaking spaces after its list marks)
      paragraph = '';
      if (!clean.length) return;
      lines.push(...clean);
      if (/MsoListParagraph/i.test(className) && !/MsoListParagraphCxSpLast/i.test(className)) return;
      if (!notesBulletOf(clean[clean.length - 1])) lines.push('');
    };
    // Source line wraps are spaces except in preformatted text. Only a br forces a new line.
    const walk = (node, depth, pre = false) => {
      if (node.nodeType === 3) { paragraph += pre ? node.textContent : node.textContent.replace(/[\r\n]+/g, ' '); return; }
      if (node.nodeType !== 1) return;
      const tag = node.tagName.toLowerCase();
      if (/^(script|style|head|title|meta|template)$/.test(tag)) return;
      if (tag === 'br') { paragraph += '\n'; return; }
      const block = /^(body|p|div|section|article|li|dd|dt|pre|h[1-6]|ul|ol|table|tr|blockquote)$/.test(tag);
      if (block) flush();
      if (/^h[1-6]$/.test(tag)) { const text = words(node); if (text) lines.push('', (tag === 'h1' ? '# ' : '## ') + text); return; }
      if (tag === 'ul' || tag === 'ol') {
        Array.from(node.children).filter(item => item.tagName.toLowerCase() === 'li').forEach((item, index) => {
          const own = item.cloneNode(true);
          own.querySelectorAll('ul, ol').forEach(list => list.remove());
          const text = words(own);
          if (text) lines.push('  '.repeat(Math.min(depth, 1)) + (tag === 'ol' ? (index + 1) + '. ' : '- ') + text);
          item.querySelectorAll('ul, ol').forEach(list => { if (list.closest('li') === item) walk(list, depth + 1); });
        });
        if (!depth) lines.push('');
        return;
      }
      if (tag === 'blockquote') { const text = words(node); if (text) lines.push('> ' + text); return; }
      if (tag === 'tr') { lines.push('| ' + Array.from(node.children).map(cell => words(cell).replace(/\|/g, '/')).join(' | ') + ' |'); return; }
      node.childNodes.forEach(child => walk(child, depth, pre || tag === 'pre'));
      if (block) {
        if (tag === 'p' && !paragraph.trim()) lines.push('');
        flush(node.className);
      }
    };
    walk(doc.body, 0);
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  /** A slide's words as "When: what" when its point starts with a date, a year, a quarter or a month (en, nl, fr); null when it does not. */
  function outlineWhenOf(point) {
    const found = /^((?:(?:19|20)\d{2}(?:[-–/](?:19|20)?\d{2})?|Q[1-4](?:\s(?:19|20)\d{2})?|T[1-4](?:\s(?:19|20)\d{2}|(?=\s*[:–—-])|$)|H[12](?:\s(?:19|20)\d{2})?|(?:week|wk|maand|month|semaine|mois|kwartaal|trimestre|semestre|semester|quarter)\s\d{1,2}|\d{1,2}[./-]\d{1,2}(?:[./-]\d{2,4})?|(?:\d{1,2}\s)?(?:jan|feb|febr|mar|mrt|apr|may|mei|jun|jul|aug|sep|sept|oct|okt|nov|dec|janv|févr|fév|mars|avr|mai|juin|juil|août|déc|january|february|march|april|june|july|august|september|october|november|december|januari|februari|maart|juni|juli|augustus|oktober|janvier|février|avril|juillet|septembre|octobre|novembre|décembre)\.?(?:\s(?:19|20)\d{2})?))(?=$|[\s:,–—-])\s*[:,–—-]?\s*(.*)$/iu.exec(String(point).trim());
    return found ? { when: found[1], rest: found[2].trim() } : null;
  }
  /** A whole number and its words ("2 days to the first answer") as a figure, for a slide of figures (numberOf leaves such a line a sentence); null for other lines. */
  function outlineLooseFigure(point) {
    const found = /^(\d{1,6})\s+(\p{L}.{0,78})$/u.exec(String(point).trim());
    return found ? { text: point, prefix: '', value: found[1], to: found[1], decimals: 0, mark: '', group: '', suffix: '', label: found[2] } : null;
  }
  /** The words in a slide's title or points that ask for two columns side by side: "A vs B", before and after, pros and cons (en, nl, fr). */
  const OUTLINE_COMPARE_WORDS = /(^|\s)(vs\.?|versus|tegenover)(\s|$)|before and after|before\s*\/\s*after|pros and cons|voor en na|voor- en nadelen|voordelen en nadelen|avant et après|avant\s*\/\s*après|pour et contre|avantages et inconvénients/i;
  /** The head of a "Head: item" point that names a column of a comparison (before, after, pros, cons, old, new, today, tomorrow, in en, nl, fr). */
  const OUTLINE_COLUMN_HEADS = /^(before|after|pros?|cons?|old|new|today|tomorrow|now|then|voor|na|voordelen?|nadelen?|oud|nieuw|vandaag|morgen|nu|straks|avant|après|pour|contre|avantages?|inconvénients?|aujourd'hui|demain|ancien|nouveau)$/i;
  /** The words of a last slide that thanks or asks for questions (en, nl, fr). */
  const OUTLINE_THANKS = /^(thank(s| you)( all| everyone| so much| very much)?( for (listening|watching|your (attention|time)|coming))?|(any )?questions|q\s?&\s?a|bedankt( voor (jullie|uw|je) (aandacht|tijd))?|dank (je|u)( wel)?( voor (jullie|uw|je) (aandacht|tijd))?|dankjewel|vragen|nog vragen|merci( beaucoup)?( (de|pour) (votre|ton|à tous) (attention|écoute))?|des questions|questions\s?)[\s!?.…]*$/i;
  /** The layout a slide's words fit (round 256), for a slide without a "layout:" line: its kind, and its points made ready for it (a date as "When: what", numbers as figures). `numberOf` reads "42% fewer errors". */
  function outlineAutoKind(slide, numberOf) {
    const points = slide.points, count = points.length;
    if (!count) return slide.numbers.length === 1 ? 'bignumber' : slide.numbers.length ? 'numbers' : 'statement';
    if (slide.numbers.length === 1 && count === 1) return 'bignumber';   // (one figure and the line that explains it)
    if (slide.numbers.length) return 'numbers';
    const figures = points.map(point => numberOf(point)), real = figures.filter(Boolean).length;
    if (real >= 2) points.forEach((point, at) => { if (!figures[at]) figures[at] = outlineLooseFigure(point); });   // (among figures, "2 days to the first answer" is one too)
    if (count >= 2 && count <= 4 && figures.filter(Boolean).length >= Math.max(2, count - 1) && points.every((point, at) => figures[at] || point.length <= 80)) {   // (mostly figures: their cards; a line that is no figure goes to the notes)
      slide.numbers = figures.filter(Boolean);
      slide.notes = slide.notes.concat(points.filter((point, at) => !figures[at]));
      slide.points = [];
      return 'numbers';
    }
    if (slide.ordered && count >= 2 && count <= 6) return 'steps';
    if (count >= 2 && count <= 12 && points.every(point => /^(.+?):\s*[-\u2212]?\d[\d.,]*\s*%?$/.test(point))) return 'chart';
    const heads = points.map(point => (/^(.{1,30}?)\s*:\s*(.+)$/.exec(point) || [])[1]).filter(Boolean), named = new Set(heads.map(head => head.toLowerCase()));
    if (count >= 2 && (OUTLINE_COMPARE_WORDS.test(slide.title || '') || (heads.length === count && named.size === 2 && Array.from(named).every(head => OUTLINE_COLUMN_HEADS.test(head))))) return 'compare';
    const times = points.map(outlineWhenOf);
    if (count >= 2 && count <= 6 && times.every(Boolean)) { slide.points = times.map((time, at) => (time.rest ? time.when + ': ' + time.rest : points[at])); return 'timeline'; }
    if (count >= 3 && count <= 5 && points.every(point => point.length <= 60 && !/[.!?]$/.test(point))) return 'cards';   // (short points, not sentences)
    return 'points';
  }
  /** After every slide has its layout: a last slide of thanks or questions becomes the closing slide, and no layout made by outlineAutoKind shows three times in a row (the third takes another that fits). */
  function outlineVary(slides) {
    const last = slides[slides.length - 1];
    if (last && last.auto && last.kind === 'statement' && OUTLINE_THANKS.test(last.title || '')) last.kind = 'thanks';
    const other = { cards: 'points', points: 'cards', steps: 'points', timeline: 'points', compare: 'points' };
    slides.forEach((slide, at) => {
      const one = slides[at - 1], two = slides[at - 2];
      if (!slide.auto || !one || !two || one.kind !== slide.kind || two.kind !== slide.kind || !other[slide.kind]) return;
      const count = slide.points.length, next = other[slide.kind];
      if (next === 'cards' && !(count >= 2 && count <= 5 && slide.points.every(point => point.length <= 60 && !/[.!?]$/.test(point)))) return;
      if (next === 'points' && slide.kind === 'timeline') slide.points = slide.points.slice();
      slide.kind = next;
    });
    return slides;
  }
  /** E5 (round 257): the talk length offered for `count` slides (a minute a slide, between 1 and 600; 10 with no slide yet). */
  function outlineDefaultMinutes(count) { return count > 0 ? Math.min(600, Math.max(1, Math.round(count))) : 10; }
  /** The planned seconds of each slide when the talk lasts `minutes` (their share by layout, `seconds` per kind; in steps of 5 seconds), or each kind's own time without minutes. */
  function outlineSpread(slides, seconds, minutes) {
    const own = slides.map(slide => seconds[slide.kind] || 40);
    if (!(minutes > 0) || !slides.length) return own;
    const fitted = fitEstimates(own.map((value, at) => ({ name: String(at), seconds: value, fixed: false })), minutes);
    return own.map((value, at) => fitted[String(at)] || value);
  }

  /* ---- Start a talk from notes: the welcome tile, the New presentation tile, the notes window without a model ---- */
  /** The language ('nl', 'fr' or 'en') the words of the outline's slides are written in, by how many small common words of each language they hold; `fallback` when no language clearly leads, and always `chosen` when the person picked a language (round 267). */
  function notesLanguageOf(slides, fallback, chosen) {
    if (chosen) return chosen;
    const SMALL = { nl: 'het een van dat voor met niet op zijn ook ik naar aan om dit als maar door bij uit wordt kunnen niet geen onze jullie wij zijn hebben deze wat hoe waarom dan er hun worden zal kan moet wil nog nu hier daar weer zo veel meer alle elke mijn zij ze haar wie waar wanneer jij is', fr: 'le la les un une des et est que qui pour dans pas sur avec nous vous au du ce ces sont ont par plus mais ou nos votre notre cette être avoir comment pourquoi ça ils elles où quand quoi leur leurs vos mon ma mes son sa ses ceci cela', en: 'the and of to that for with are this we you it as be at have our your from not but by an will can their was what how why then all each my who where when here there they were has had do does is' };
    const sets = Object.keys(SMALL).map(code => [code, new Set(SMALL[code].split(' '))]), counts = { nl: 0, fr: 0, en: 0 };
    const walk = value => {
      if (typeof value === 'string') (value.toLowerCase().match(/\p{L}+/gu) || []).forEach(word => { sets.forEach(([code, set]) => { if (set.has(word)) counts[code]++; }); if (/ij/.test(word) || /^(?:één|eén)$/.test(word)) counts.nl++; else if (/[éèêçàùâîôû]/.test(word)) counts.fr++; });   // (round 269: "ij" is Dutch, an accent such as é or ç is French: they count too)
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') Object.keys(value).filter(key => key !== 'kind' && key !== 'line').forEach(key => walk(value[key]));
    };
    walk(slides);
    const ranked = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    return counts[ranked[0]] >= 3 && counts[ranked[0]] >= 2 * counts[ranked[1]] ? ranked[0] : fallback;   // (round 269: three words are enough when one language leads twice over; else the fallback)
  }
  const notesStart = {
    /** Opens Slides from an outline for a NEW talk (`options`: theme, the slide language and the text already typed); Insert then replaces the slides. */
    open(options = {}) {
      outlineSlides.open({ start: { theme: options.theme || '', lang: options.lang || '', langChosen: !!options.langChosen, minutes: options.minutes || 10, auto: !options.minutes }, text: options.text });
    },
    /** True when `scene` holds only a layout's example words (a new deck's title slide nobody typed in yet). */
    onlySamples(scene) {
      if (!scene || this.holdsOwn(scene)) return false;
      const texts = Array.from(scene.querySelectorAll('*')).filter(element => !element.children.length && element.textContent.trim() && !element.closest('.speaker-notes, svg, math, script, style'));
      return texts.length > 0 && texts.every(element => editorTools.isSampleElement(element) || (element.matches('h1, h2, h1 *, h2 *') && editor.isSampleHeading(element.closest('h1, h2'))));
    },
    /** True when a slide of example words holds something of the author: notes (no layout's and no starter's tip), a narration, a picture, video, sound or kept drawing no layout has. */
    holdsOwn(scene) {
      if (Array.from(scene.attributes).some(attribute => /^data-(narration|transcript)/.test(attribute.name))) return true;
      if (scene.querySelector('svg[data-ink], audio, video[data-asset]:not([data-asset=""])')) return true;
      const layouts = editor.templateScenes(), code = editorLanguages.originalCode(), words = node => node.textContent.replace(/\s+/g, ' ').trim();
      const files = new Set(layouts.flatMap(layout => Array.from(layout.querySelectorAll('img[data-asset]'), image => image.getAttribute('data-asset'))));
      if (Array.from(scene.querySelectorAll('img[data-asset]')).some(image => image.getAttribute('data-asset') && !files.has(image.getAttribute('data-asset')))) return true;
      const examples = new Set(layouts.flatMap(layout => Array.from(layout.querySelectorAll('.speaker-notes p'), words)).flatMap(text => [text, editor.sampleWord(text, code) || text]));
      return Array.from(scene.querySelectorAll('.speaker-notes p, .speaker-notes li')).some(line => words(line) && !line.closest('[data-sample]') && !line.querySelector('[data-sample]') && !examples.has(words(line)));
    },
    /** The closing slide (the Thank you layout): its words as the big heading, the layout's example address, QR code and label left out. */
    fillThanks(scene, slide) {
      const doc = scene.ownerDocument, heading = scene.querySelector('h1, h2'), words = String(slide.title || '').split(/\s+/).filter(Boolean);
      scene.querySelectorAll('.eyebrow, .contact-mail, .thanks-qr').forEach(element => element.remove());
      if (heading) {
        heading.replaceChildren(...words.flatMap((word, at) => { const part = doc.createElement('span'); part.style.setProperty('--order', String(at)); part.textContent = word; return at ? [doc.createTextNode(' '), part] : [part]; }));
        heading.setAttribute('aria-label', slide.title);
      }
      const line = scene.querySelector('p.subtitle');
      if (line && slide.points.length) line.textContent = slide.points.join(' '); else if (line) line.remove();
    },
    /** True when the deck holds nothing of its own yet: the shipped example, or slides with only a layout's example words. */
    isFreshDeck() {
      const deckElement = editor.model.getElementById('deck'), scenes = editor.modelScenes();
      return (deckElement.hasAttribute('data-sample-deck') && !editor.dirty) || (scenes.length > 0 && scenes.every(scene => this.onlySamples(scene)));
    },
    /** The tile "From my notes" of the New presentation window (beside Blank): a page of lines as its picture. */
    tileHtml(index) {
      return '<button type="button" class="starter-tile is-notes" data-action="new-notes" style="--n:' + index + '" aria-label="' + escapeHtml(ui('notesStart.tileLabel')) + '"><div class="starter-fan"><div class="starter-notes-page" aria-hidden="true">' + uiIcon('list') + '<i></i><i></i><i></i><i></i></div></div>' +
        '<span class="starter-name">' + escapeHtml(ui('notesStart.tile')) + '</span><span class="editor-starter-info">' + escapeHtml(ui('notesStart.tileInfo')) + '</span></button>';
    },
    /** E5 (round 257): while the talk length was never typed, it follows the notes: one minute a slide (10 with no notes yet). */
    autoLength(start, box, count) {
      if (!start.auto) return;
      start.minutes = outlineDefaultMinutes(count);
      const input = box.querySelector('.outline-length input');
      if (input) input.value = String(start.minutes);
    },
    /** The parts the outline window adds for notes: the talk length (a new talk), a paste of formatted text (Word, Google Docs) read as an outline, and a slide's layout chosen in the list. */
    wire(box, textarea, getResult, start) {
      const intro = box.querySelector('.outline-intro');
      if (intro && editor.element.classList.contains('is-touch')) {   // (E9, round 257: a finger has no room for the syntax lines: they fold under "How to write an outline")
        const fold = document.createElement('details');
        fold.className = 'outline-syntax';
        fold.innerHTML = '<summary></summary>';
        fold.querySelector('summary').textContent = ui('editor.outlineSyntax');
        intro.replaceWith(fold);
        fold.appendChild(intro);
        const quick = document.createElement('p');   // (the three marks that matter stay in sight above the field, also once words are typed and the example is gone)
        quick.className = 'editor-note outline-quick';
        quick.textContent = ui('editor.outlineQuick');
        fold.before(quick);
      }
      if (start) {
        const field = document.createElement('label');
        field.className = 'outline-length';
        field.innerHTML = '<span>' + escapeHtml(ui('notesStart.length')) + '</span><input type="number" min="1" max="600" step="1" inputmode="numeric"><span>' + escapeHtml(ui('notesStart.minutes')) + '</span>';
        const input = field.querySelector('input');
        input.value = String(start.minutes);
        input.addEventListener('input', () => { start.auto = false; start.minutes = Math.max(0, Math.round(parseFloat(input.value) || 0)); textarea.dispatchEvent(new Event('input')); });
        box.querySelector('.outline-actions').prepend(field);
        const note = document.createElement('p');
        note.className = 'editor-note outline-start-note';
        note.textContent = ui(this.isFreshDeck() ? 'notesStart.replacesExample' : 'notesStart.replaces');
        box.querySelector('.outline-actions').prepend(note);
      }
      textarea.addEventListener('paste', event => {
        const html = event.clipboardData && event.clipboardData.getData('text/html');
        if (!html || !/<(h[1-6]|li)\b|mso-list|MsoList/i.test(html)) return;   // (plain text: the browser pastes it as it is)
        const text = runSafely('notes from html', () => notesFromHtml(html));
        if (!text) return;
        event.preventDefault();
        if (!document.execCommand('insertText', false, text)) { textarea.setRangeText(text, textarea.selectionStart, textarea.selectionEnd, 'end'); textarea.dispatchEvent(new Event('input')); }
      });
      box.querySelector('.outline-list').addEventListener('change', event => {
        const pick = event.target.closest('select.outline-kind'), row = pick && pick.closest('li');
        if (!row) return;
        const index = Number(row.dataset.index);
        this.chooseLayout(textarea, getResult(), index, pick.value);
        const again = box.querySelector('.outline-list > li[data-index="' + index + '"] select.outline-kind');
        if (again) again.focus();
      });
    },
    /** The kind of a slide in the outline window's list: a menu of the layouts its words fit (a "layout:" line under its title once one is picked), or the plain name for a chapter, quote, title or table. */
    kindPill(label, slide, index) {
      const kinds = slide.table || /^(chapter|quote|title|thanks)$/.test(slide.kind) ? [] : outlineSlides.LAYOUTS.filter(kind => kind !== 'chapter' && kind !== 'quote' && (kind === slide.kind || outlineSlides.fitLayout(Object.assign(JSON.parse(JSON.stringify(slide)), { layout: kind, kind: '' }))));
      if (kinds.length < 2) return;
      const pick = document.createElement('select');
      pick.className = 'outline-kind';
      pick.setAttribute('aria-label', ui('notesStart.layoutOf', { number: index + 1 }));
      pick.title = ui('notesStart.layoutTip');
      kinds.forEach(kind => { const option = document.createElement('option'); option.value = kind; option.textContent = ui('editor.outlineKind.' + kind); option.selected = kind === slide.kind; pick.appendChild(option); });
      label.replaceWith(pick);
    },
    /** A layout picked for slide `index`: its "layout:" line is written (or changed) under its title, as typing (the textarea's own undo takes it back). */
    chooseLayout(textarea, result, index, kind) {
      const slide = result && result.slides[index];
      if (!slide) return;
      const lines = textarea.value.split('\n'), next = result.slides[index + 1], end = next ? next.line : result.end ?? lines.length;
      let at = -1;
      for (let line = slide.line; line < end && at < 0; line++) if (/^\s*layout\s*:/i.test(lines[line])) at = line;
      if (at >= 0) lines[at] = 'layout: ' + kind; else lines.splice(slide.titled ? slide.line + 1 : slide.line, 0, 'layout: ' + kind);
      const value = lines.join('\n'), caret = lines.slice(0, (at >= 0 ? at : slide.titled ? slide.line + 1 : slide.line) + 1).join('\n').length;
      outlineSlides.write(textarea, value, caret);
    },
    /** Insert over a title slide nobody typed in yet (E8): that slide is replaced by the outline's title slide (made from its first chapter when the outline has none). { scene, slides }. */
    coverToFill(slides) {
      const scene = editor.selected;
      if (!scene || !scene.querySelector('h1') || !this.onlySamples(scene) || !slides.length) return { scene: null, slides };
      return { scene, slides: this.withTitle(slides) };
    },
    /** `slides` with a title slide first: the outline's own, else one named after its first chapter (or first slide). */
    withTitle(slides) {
      if (!slides.length || slides.some(slide => slide.kind === 'title')) return slides;
      if (slides[0].kind === 'chapter' && slides.filter(slide => slide.kind === 'chapter').length === 1 && !(slides[0].points || []).length && !(slides[0].numbers || []).length && !slides[0].subtitle) {   // (round 265: a lone first "# Title" is the title slide, never a title slide and a chapter 01 of the same words; with a second "#" the chapters stay)
        const first = slides[0];
        return [{ kind: 'title', title: first.title, subtitle: '', chapter: '', points: [], numbers: [], notes: first.notes || [] }].concat(slides.slice(1));
      }
      const only = slides.length === 1 && slides[0], plain = list => !(list || []).length;
      if (only && only.kind === 'statement' && only.title && !only.subtitle && !only.table && plain(only.points) && plain(only.numbers)) return [Object.assign({}, only, { kind: 'title' })];   // (round 318: one line of notes is the title slide, not a title slide and a statement of the same words)
      const lead = slides.find(slide => slide.kind === 'chapter') || slides[0];
      return [{ kind: 'title', title: outlineSlides.titleOf(lead), subtitle: '', chapter: '', points: [], numbers: [], notes: [] }].concat(slides);
    },
    /** Insert for a new talk: the deck's slides are replaced by these (ONE undo step with the theme, the slide language and the talk length), their planned times spread over its minutes. */
    insertNew(slides, start) {
      const made = this.withTitle(slides);
      const lead = made[0], seconds = outlineSpread(made, outlineSlides.SECONDS, start.minutes), inserted = [];
      editor.starterLang = notesLanguageOf(made, start.lang || editorLanguages.originalCode(), start.langChosen ? start.lang : '');   // (round 267: a Dutch outline makes a Dutch talk, whatever language the old file was in)
      pastedTables.pending = [];
      try {
        editor.newHere('', start.theme, start.minutes, {
          label: ui('notesStart.history'), done: countText(made.length, 'notesStart.doneOne', 'notesStart.done', { minutes: start.minutes }), title: lead ? outlineSlides.titleOf(lead) : '',
          fill: () => {
            let after = null;
            made.forEach((slide, at) => runSafely('notes slide', () => { after = editor.insertSlide(outlineSlides.build(slide), after); after.setAttribute('data-estimate', String(seconds[at])); inserted.push(after); }));
            if (inserted[0]) inserted[0].setAttribute('data-opening', 'cinematic');   // (a new deck opens with the cinematic title opening, as a starter's)
            runSafely('notes agenda', () => outlineLayouts.linkAgenda(inserted));
            runSafely('notes tables', () => pastedTables.keepPending(inserted));
          },
        });
      } finally { pastedTables.pending = null; }
      this.showNotes();
    },
    /** After the slides came in: the notes under the slide open (where they fit), so the notes of the outline show; only while the person never chose, and never kept as a choice. */
    showNotes() {
      if (!editorNotesPane.element || editorNotesPane.open || editorNotesPane.chosen()) return;
      editorNotesPane.open = true;
      editorNotesPane.apply();
      if (!editorNotesPane.shown()) { editorNotesPane.open = false; editorNotesPane.apply(); }
    },
  };
