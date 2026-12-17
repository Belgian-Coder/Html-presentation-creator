//@ Section 7: the code window's colours (codeTokens, a small offline tokenizer: comments, strings, numbers, keywords) and its editor fields (language, title, lines lit per click, Replace code), the guess of a pasted code's language and a paste that keeps lines and indents.
//@ uses: effectSettings, fxTextSetting, fxFirstStep, revealStepOf, escapeHtml, ui (from 07-effect-settings, 03-helpers, 04-texts)
//@ where: editor-only
  /* EDITOR-ONLY-START: "Export without editor" leaves the code colouring out (the colours are written in the slide's markup, the copy needs no script) */
  /* ---- fx-code: the colours of a code window ----
     codeTokens(text, language) cuts code into [kind, text] pieces: 'k' keyword, 's' string, 'c' comment, 'n' number, '' the rest.
     codeLinesHtml gives one line of HTML per line of code (<span class="tok-k">…), which the editor writes into the .code-line rows,
     so the colours are saved with the slide. No library and no network: each language is a few rules. */
  const CODE_LANGUAGES = {
    js: { name: 'JavaScript', line: '//', block: ['/*', '*/'], quotes: '\'"`', words: 'async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield' },
    ts: { name: 'TypeScript', line: '//', block: ['/*', '*/'], quotes: '\'"`', words: 'abstract any as async await boolean break case catch class const continue declare default do else enum export extends false finally for from function if implements import in interface keyof let never new null number of private protected public readonly return static string super switch this throw true try type typeof undefined unknown var void while' },
    python: { name: 'Python', line: '#', triple: true, quotes: '\'"', words: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return self True try while with yield' },
    csharp: { name: 'C#', line: '//', block: ['/*', '*/'], quotes: '\'"', words: 'abstract async await base bool break case catch class const continue decimal default do double else enum false finally for foreach get if in int interface internal is namespace new null object out override private protected public readonly record return sealed set static string struct switch this throw true try using var virtual void while' },
    html: { name: 'HTML', block: ['<!--', '-->'], quotes: '\'"', tags: true, words: '' },
    css: { name: 'CSS', block: ['/*', '*/'], quotes: '\'"', at: true, words: 'important inherit initial none auto' },
    json: { name: 'JSON', quotes: '"', words: 'true false null' },
    bash: { name: 'Bash', line: '#', quotes: '\'"', words: 'case cd do done echo elif else esac exit export fi for function if in local read return set then until while' },
  };
  /** The code in pieces [kind, text] for one language (an unknown one: plain text); the pieces joined give the text back exactly. */
  function codeTokens(text, language) {
    const spec = CODE_LANGUAGES[language], source = String(text), out = [];
    const push = (kind, piece) => { if (!piece) return; const last = out[out.length - 1]; if (last && last[0] === kind) last[1] += piece; else out.push([kind, piece]); };
    if (!spec) { push('', source); return out; }
    const words = new Set(spec.words.split(' ').filter(Boolean));
    let at = 0;
    const startsWith = mark => !!mark && source.startsWith(mark, at);
    const until = (end, from) => { const found = source.indexOf(end, from); return found < 0 ? source.length : found + end.length; };
    while (at < source.length) {
      const char = source[at], before = at ? source[at - 1] : '';
      if (startsWith(spec.line) && !(language === 'bash' && /[\w$]/.test(before))) { const end = source.indexOf('\n', at); push('c', source.slice(at, end < 0 ? source.length : end)); at = end < 0 ? source.length : end; continue; }
      if (spec.block && startsWith(spec.block[0])) { const end = until(spec.block[1], at + spec.block[0].length); push('c', source.slice(at, end)); at = end; continue; }
      if (spec.triple && (startsWith('"""') || startsWith("'''"))) { const end = until(source.substr(at, 3), at + 3); push('s', source.slice(at, end)); at = end; continue; }
      if (spec.quotes.includes(char) && !(spec.tags && !codeInTag(source, at))) {
        let end = at + 1;
        while (end < source.length && source[end] !== char && !(source[end] === '\n' && char !== '`')) end += source[end] === '\\' && !spec.tags ? 2 : 1;
        end = Math.min(source.length, end + 1);
        push('s', source.slice(at, end)); at = end; continue;
      }
      if (spec.tags && char === '<' && /[\w/!]/.test(source[at + 1] || '')) { const name = /^<\/?[\w-]+/.exec(source.slice(at)); if (name) { push('k', name[0]); at += name[0].length; continue; } }
      if (spec.at && char === '@') { const name = /^@[\w-]+/.exec(source.slice(at)); if (name) { push('k', name[0]); at += name[0].length; continue; } }
      if (!spec.tags && (/\d/.test(char) || (char === '.' && /\d/.test(source[at + 1] || ''))) && !/[\w$.]/.test(before)) {
        const number = /^(?:0[xX][\da-fA-F_]+|\d[\d_]*\.?\d*(?:[eE][+-]?\d+)?|\.\d+)[a-zA-Z%]*/.exec(source.slice(at))[0];
        push('n', number); at += number.length; continue;
      }
      if (/[A-Za-z_$]/.test(char)) {
        const word = ((language === 'css' ? /^[A-Za-z_][\w-]*/ : /^[A-Za-z_$][\w$]*/).exec(source.slice(at)) || [char])[0];   // (a "$" in CSS starts no word: it stays one plain character)
        push(words.has(word) && before !== '.' ? 'k' : '', word); at += word.length; continue;
      }
      push('', char); at++;
    }
    return out;
  }
  /** True when the place `at` in HTML is inside a tag (a quote there starts an attribute value; in the text between tags it is only a quote). */
  function codeInTag(source, at) { return source.lastIndexOf('<', at) > source.lastIndexOf('>', at - 1); }
  /** One line of HTML per line of the code, each piece of colour as <span class="tok-…">; a piece that runs over lines is cut at each line end. */
  function codeLinesHtml(text, language) {
    const lines = [''];
    codeTokens(text, language).forEach(([kind, piece]) => piece.split('\n').forEach((part, index) => {
      if (index) lines.push('');
      if (part) lines[lines.length - 1] += kind ? '<span class="tok-' + kind + '">' + escapeHtml(part) + '</span>' : escapeHtml(part);
    }));
    return lines;
  }
  /** "2-3, 5+7" as the lines of each click: [[2, 3], [5, 7]] (a comma ends a click; a range or a + lights several lines at one click); numbers outside 1..count go. */
  function codeHighlightGroups(text, count) {
    return String(text || '').split(/[,;]/).map(click => {
      const lines = [];
      click.split('+').forEach(part => {
        const range = /^\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*$/.exec(part);
        if (!range) return;
        const from = Number(range[1]), to = Number(range[2] || range[1]);
        for (let line = Math.max(1, Math.min(from, to)); line <= Math.max(from, to) && line <= count; line++) if (!lines.includes(line)) lines.push(line);
      });
      return lines;
    }).filter(lines => lines.length);
  }
  /** The lines of each click as text again ("2-3, 5+7"), from the clicks written on the rows. */
  function codeHighlightText(steps) {
    const groups = new Map();
    steps.forEach((step, index) => { if (step) { if (!groups.has(step)) groups.set(step, []); groups.get(step).push(index + 1); } });
    return Array.from(groups.keys()).sort((a, b) => a - b).map(step => {
      const lines = groups.get(step), parts = [];
      lines.forEach(line => { const last = parts[parts.length - 1]; if (last && last[1] === line - 1) last[1] = line; else parts.push([line, line]); });
      return parts.map(([from, to]) => (from === to ? String(from) : from + '-' + to)).join('+');
    }).join(', ');
  }
  /** The code of a window as plain text: its rows' words, one line each (a line break typed inside a row counts as a new line). */
  function codeTextOf(el) { return Array.from(el.querySelectorAll('.code-line')).map(row => codeRowText(row)).join('\n'); }
  /** The text of a code row (or of a piece of one), a <br> counted as a line end; `whole`: a row, whose last line end is dropped. */
  function codeRowText(node, whole = true) {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
    return whole ? copy.textContent.replace(/\n$/, '') : copy.textContent;
  }
  /** Writes the code again in its language's colours (a row per line); `groups` (from codeHighlightGroups) are the lines each click lights, from `first`. */
  function codeRewrite(el, groups, first) {
    const body = el.querySelector('.fx-code-body');
    if (!body) return;
    const html = codeLinesHtml(codeTextOf(el), el.getAttribute('data-lang') || '');
    body.innerHTML = html.map(line => '<span class="code-line">' + line + '</span>').join('');
    const rows = body.querySelectorAll('.code-line');
    groups.forEach((lines, index) => lines.forEach(line => { if (rows[line - 1]) rows[line - 1].setAttribute('data-reveal-step', first + index); }));
  }
  /** The click steps on a window's rows, one per row (0: no click). */
  function codeRowSteps(el) { return Array.from(el.querySelectorAll('.code-line')).map(row => revealStepOf(row)); }
  /** Writes `text` as the window's rows in its language's colours; `steps` (one per line, 0: none) are the clicks that light each row. */
  function codeWriteRows(el, text, steps) {
    const body = el.querySelector('.fx-code-body');
    if (!body) return;
    body.innerHTML = codeLinesHtml(text, el.getAttribute('data-lang') || '').map((line, index) => '<span class="code-line"' + (steps[index] ? ' data-reveal-step="' + steps[index] + '"' : '') + '>' + line + '</span>').join('');
  }
  /** Sets the window's language (its name in the head; '' plain text); the caller writes the rows again. */
  function codeSetLanguage(el, value) {
    if (value) el.setAttribute('data-lang', value); else el.removeAttribute('data-lang');
    const tag = el.querySelector('.fx-code-head small');
    if (tag) tag.textContent = value ? CODE_LANGUAGES[value].name : '';
  }
  /** The language that pasted code most likely is (a key of CODE_LANGUAGES), or '' when nothing points to one. A few telling marks per language, no more. */
  function codeGuessLanguage(text) {
    const source = String(text || '').trim();
    if (!source) return '';
    if (/^[[{]/.test(source)) { try { JSON.parse(source); return 'json'; } catch (error) { /* not JSON: go on */ } }
    if (/^(<!doctype html|<!--|<[a-z][\w-]*[\s>/])/i.test(source) && /<\/?[a-z][\w-]*[^>]*>/i.test(source)) return 'html';
    if (/^#!.*\b(ba|z)?sh\b/.test(source) || /^\s*(\$ |echo |cd |sudo |apt(-get)? |npm |git |export [A-Z_]+=)/m.test(source) && !/[;{]\s*$/m.test(source)) return 'bash';
    if (/^\s*(def \w+\(.*\)\s*(->.*)?:|class \w+(\(.*\))?:|from [\w.]+ import |import \w+(\.\w+)*\s*$|elif .*:|print\()/m.test(source) && !/;\s*$/m.test(source)) return 'python';
    if (/\b(namespace [\w.]+|using System|Console\.Write|public (static |override |async )*(void|class|int|string|bool|Task)\b|\bget; set;)/.test(source)) return 'csharp';
    if (/\b(interface \w+\s*\{|type \w+\s*=|:\s*(string|number|boolean|void|any|unknown)\b[\s,;)=]|as const\b|<\w+>\(|readonly \w+:)/.test(source)) return 'ts';
    if (/\b(function\b|const |let |var |=>|console\.|document\.|require\(|import .+ from |export (default|const|function|async))/.test(source)) return 'js';
    if (/^\s*(@media|@import|:root|[.#]?[\w-][\w\s.#:>,*[\]="'-]*)\s*\{[\s\S]*?[\w-]+\s*:\s*[^;{}]+;/m.test(source)) return 'css';
    return '';
  }
  /** The click steps after a paste: lines `from` to `to` (0-based) of `steps` became `count` lines. Pasted into one line, every new line keeps its click;
      over several, the first keeps the click of `from`, the last that of `to`, the ones in between none. The clicks left are then numbered again one after another from the first. */
  function codeSpliceSteps(steps, from, to, count) {
    const middle = Array.from({ length: Math.max(1, count) }, (unused, index) => (from === to ? steps[from] || 0 : index === 0 ? steps[from] || 0 : index === count - 1 ? steps[to] || 0 : 0));
    const next = steps.slice(0, from).concat(middle, steps.slice(to + 1));
    const lit = steps.filter(step => step > 0), first = lit.length ? Math.min(...lit) : 1;
    const kept = Array.from(new Set(next.filter(step => step > 0))).sort((a, b) => a - b);
    return next.map(step => (step > 0 ? first + kept.indexOf(step) : 0));
  }
  /** The place of a point (node, offset) of a code window's body in its code text (rows joined by line ends); past the end: the text's length. */
  function codeOffsetIn(body, node, offset) {
    const point = document.createRange();
    point.setStart(node, offset);
    let total = 0;
    for (const row of body.querySelectorAll('.code-line')) {
      const length = codeRowText(row).length;
      if (point.comparePoint(row, row.childNodes.length) < 0) { total += length + 1; continue; }   // (the row ends before the point; a point at its very end is in it)
      if (point.comparePoint(row, 0) > 0) return total;   // (the row starts after it)
      const part = document.createRange();
      part.setStart(row, 0);
      part.setEnd(node, offset);
      return total + Math.min(length, codeRowText(part.cloneContents(), false).length);
    }
    return Math.max(0, total - 1);
  }
  /** The selection in a code window's body as [start, end] places in its code text, or null when the selection is not in it. */
  function codeSelectionIn(body) {
    const selection = document.getSelection(), range = selection && selection.rangeCount ? selection.getRangeAt(0) : null;
    if (!range || !body.contains(range.startContainer) || !body.contains(range.endContainer)) return null;
    return [codeOffsetIn(body, range.startContainer, range.startOffset), codeOffsetIn(body, range.endContainer, range.endOffset)];
  }
  /** `pasted` takes the place of [start, end] in the window's code: the rows written again in its colours; the clicks of the lines around stay.
      Replacing all of it clears the lit lines and picks the language the new code looks like (unchanged when nothing points to one). */
  function codeReplaceRange(el, start, end, pasted) {
    const text = codeTextOf(el), clean = String(pasted).replace(/\r\n?/g, '\n');
    const whole = start <= 0 && end >= text.length;
    const next = text.slice(0, start) + clean + text.slice(end);
    const lineOf = at => text.slice(0, at).split('\n').length - 1;
    const steps = whole ? [] : codeSpliceSteps(codeRowSteps(el), lineOf(start), lineOf(end), clean.split('\n').length);
    const guess = whole ? codeGuessLanguage(next) : '';
    if (guess) codeSetLanguage(el, guess);
    codeWriteRows(el, next, steps);
  }

  effectSettings('code', [
    fxTextSetting('title', 'fx.set.windowTitle', '.fx-code-title'),
    { key: 'language', label: 'fx.set.codeLanguage', note: 'fx.set.codeLanguageNote', type: 'choice',
      options: () => [['', ui('fx.set.codePlain')]].concat(Object.keys(CODE_LANGUAGES).map(code => [code, CODE_LANGUAGES[code].name])),
      read: el => el.getAttribute('data-lang') || '',
      write(el, value) {   // (also colours the code again after typing in it)
        const rows = Array.from(el.querySelectorAll('.code-line')), steps = codeRowSteps(el);
        codeSetLanguage(el, value);
        codeRewrite(el, codeHighlightGroups(codeHighlightText(steps), codeTextOf(el).split('\n').length), fxFirstStep(rows.filter(row => row.hasAttribute('data-reveal-step'))));
      } },
    { key: 'highlight', label: 'fx.set.codeHighlight', note: 'fx.set.codeHighlightNote', type: 'text',
      read: el => codeHighlightText(codeRowSteps(el)),
      write(el, text) {
        const rows = Array.from(el.querySelectorAll('.code-line')), first = fxFirstStep(rows.filter(row => row.hasAttribute('data-reveal-step')));
        rows.forEach(row => row.removeAttribute('data-reveal-step'));
        codeHighlightGroups(text, rows.length).forEach((lines, index) => lines.forEach(line => rows[line - 1].setAttribute('data-reveal-step', first + index)));
      } },
    { key: 'replace', label: 'fx.set.codeReplace', note: 'fx.set.codeReplaceNote', type: 'code',
      read: () => '',
      write(el, text) { codeReplaceRange(el, 0, codeTextOf(el).length, text); } },   // (round 290: all the code at once, with its lines and indents; the lit lines go, the language follows the code)
  ], 'fx.hint.code');
  /* EDITOR-ONLY-END */
