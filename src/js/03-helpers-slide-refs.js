//@ Section 3: everything that names a slide (SLIDE_REFS, slideRefs, remapSlideRefs), the counted quiz letters and agenda numbers, the bridge lines and stage directions of the notes.
//@ uses: agenda (from 07-components-agenda-morph)
//@ where: shared
  /* ---- Everything that names a slide ----
     One list for rename, import, restoring one slide and the scoped copy (deck.py has the same list for its checks).
     A reference to a slide that is not there goes; a data-rejoin becomes empty (empty means "after the quiz").
     Talk versions (data-routes) are the editor's own. */
  const SLIDE_REFS = [
    'data-goto', 'data-until',      // agenda items, links, buttons; where an agenda chapter ends
    'data-branch', 'data-rejoin',   // a quiz answer's extra help; where that help ends
    'href',                         // <a href="#name">
  ];

  /** A renamed slide in what the file keeps of a talk: the marks and lines of kept transcripts and the cues of recordings (data-transcripts, data-rehearsal-audio on #deck). */
  function renameInRecords(deckElement, oldName, name) {
    const swap = (row, at) => { if (row && row[at] === oldName) row[at] = name; };
    [['data-transcripts', item => { (item.marks || []).forEach(mark => swap(mark, 1)); (item.lines || []).forEach(line => swap(line, 'name')); }],
      ['data-rehearsal-audio', item => { (item.cues || []).forEach(cue => swap(cue, 0)); }]].forEach(([attribute, rename]) => {
      const written = deckElement.getAttribute(attribute);
      if (!written) return;
      try {
        const list = JSON.parse(written);
        list.forEach(item => { if (item) rename(item); });
        const next = JSON.stringify(list);
        if (next !== JSON.stringify(JSON.parse(written))) deckElement.setAttribute(attribute, next);
      } catch (error) { /* a damaged list stays as written */ }
    });
  }

  /** The file name in this page's address, decoded; as written when it holds a bare % ("100%.html"). */
  function addressFileName() {
    const written = location.pathname.split('/').pop() || '';
    try { return decodeURIComponent(written); } catch (error) { return written; }
  }

  /** A written slide name as the slide address reads it: %20 decoded, spaces around it dropped. */
  function slideNameOf(text) {
    try { return decodeURIComponent(text).trim(); } catch (error) { return text.trim(); }
  }

  /** Every reference to a slide on `roots` and inside them, as { node, attribute, target } (an empty value names none; a link
      to an element of the page, `#footnote` with that id in the document, is no slide link and is left alone). */
  function slideRefs(roots) {
    const refs = [];
    roots.forEach(root => [root, ...root.querySelectorAll('[data-goto], [data-until], [data-branch], [data-rejoin], a[href^="#"]')].forEach(node => SLIDE_REFS.forEach(attribute => {
      const value = node.getAttribute(attribute) || '';
      const target = attribute === 'href' ? (node.matches('a') && value.startsWith('#') && !node.ownerDocument.getElementById(value.slice(1)) ? value.slice(1) : '') : value;
      const name = slideNameOf(target);
      if (name) refs.push({ node, attribute, target: name });
    })));
    return refs;
  }

  /** The mark the style sheet counts for position `at` (0-based): quiz letters A, B, … Z, AA (as upper-alpha) and agenda numbers 01, 02, …. */
  function countedMarkText(kind, at) {
    if (kind === 'agenda') return String(at + 1).padStart(2, '0');
    let text = '', n = at + 1;
    while (n > 0) { text = String.fromCharCode(65 + (n - 1) % 26) + text; n = Math.floor((n - 1) / 26); }
    return text;
  }

  /** The words of a quiz letter or agenda number: what is typed, else the letter or number the style sheet counts in an empty one ('' for any other element). */
  function countedMark(element) {
    const typed = element.textContent.trim();
    if (typed) return typed;
    const quiz = element.matches('.quiz-answers > .card > b'), agenda = !quiz && element.matches('.agenda-number');
    const host = quiz ? element.parentNode : agenda ? element.closest('.agenda-item') : null;
    if (!host || !host.parentNode) return '';
    const same = Array.from(host.parentNode.children).filter(node => node.matches(quiz ? '.card' : '.agenda-item'));
    return countedMarkText(quiz ? 'quiz' : 'agenda', same.indexOf(host));
  }

  /** Points every reference on `roots` to `rename(target)`: another name, or '' for a slide that is not there (the reference goes; a data-rejoin becomes empty). Returns the references changed. */
  function remapSlideRefs(roots, rename) {
    const translated = [];
    roots.forEach(root => [root, ...root.querySelectorAll('*')].forEach(node => Array.from(node.attributes || []).forEach(({ name, value }) => {
      if (!name.startsWith('data-tr-') || !value.includes('href="#')) return;   // (a translation is HTML in an attribute: its links follow too)
      const next = value.replace(/ href="#([^"]+)"/g, (whole, written) => {
        const target = node.ownerDocument.getElementById(written) ? '' : slideNameOf(written), other = target ? rename(target) : target;
        if (other === target) return whole;
        translated.push({ node, attribute: name, target });
        return other ? ' href="#' + other + '"' : '';
      });
      if (next !== value) node.setAttribute(name, next);
    })));
    return slideRefs(roots).filter(ref => {
      const name = rename(ref.target);
      if (name === ref.target) return false;
      if (name) ref.node.setAttribute(ref.attribute, ref.attribute === 'href' ? '#' + name : name);
      else if (ref.attribute === 'data-rejoin') ref.node.setAttribute(ref.attribute, '');
      else ref.node.removeAttribute(ref.attribute);
      return true;
    }).concat(translated);
  }

  /** True for a bridge line of the notes ("→ Now the numbers", "-> ..."): what the presenter says to lead into the next slide, the presenter's private cue. */
  function isBridgeLine(text) { return /^\s*(?:→|->)/.test(String(text || '')); }
  /** Round 246: takes the bridge lines out of a copy of a slide's notes (`own`, changed in place) for a page meant for readers, the audience or the crew; returns it.
      Round 247: a line after a <br> inside a paragraph ("Last own line<br>→ next") goes too. */
  function dropBridgeLines(own, isPrivate = isBridgeLine) {   // (round 310: `isPrivate` names other lines to drop too: the handout also drops the stage directions, isPresenterOnlyLine)
    if (!own) return own;
    const trim = (part, remove) => {
      if (!part.querySelector('br')) { if (isPrivate(part.textContent, part)) remove(); return; }
      const box = document.createElement('template'), kept = part.innerHTML.split(/<br\s*\/?>/i).filter(piece => { box.innerHTML = piece; return !isPrivate(box.content.textContent, box.content); });
      if (!kept.length || !kept.join('').trim()) remove(); else part.innerHTML = kept.join('<br>').replace(/(?:<br>\s*)+$/, '');
    };
    // (round 319: every line, whatever its tag: each block with no block inside, and each run of loose words between blocks; its own list of tags, the editor's noteLineNodes is not in every copy)
    const BLOCKS = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, div, dt, dd, pre, figcaption, caption, td, th, address, summary, ul, ol, dl, table, thead, tbody, tfoot, tr, section, article, figure, header, footer, aside, nav, details, main, hr';
    if (!own.querySelector(BLOCKS)) { trim(own, () => { own.textContent = ''; }); return own; }
    const isBlock = node => node.nodeType === 1 && (node.matches(BLOCKS) || !!node.querySelector(BLOCKS));
    const drop = part => { let up = part.parentNode; part.remove(); while (up && up !== own && !up.textContent.trim() && !up.querySelector('img, svg, video, audio, canvas, iframe, hr')) { const next = up.parentNode; up.remove(); up = next; } };   // (a list item left without words goes too)
    [own, ...Array.from(own.querySelectorAll('*')).filter(isBlock)].forEach(box => {   // (also a span that holds a block: its own words are looked at too)
      if (box !== own && !box.querySelector(BLOCKS)) { trim(box, () => drop(box)); return; }
      let run = [];
      const close = () => {
        if (run.some(node => node.textContent.trim())) {
          const span = own.ownerDocument.createElement('span');   // (holds the run while it is looked at)
          box.insertBefore(span, run[0]);
          run.forEach(node => span.appendChild(node));
          trim(span, () => drop(span));
          if (span.parentNode) span.replaceWith(...Array.from(span.childNodes));
        }
        run = [];
      };
      Array.from(box.childNodes || []).forEach(node => { if (isBlock(node)) close(); else run.push(node); });
      close();
    });
    return own;
  }
  /** True for a note line that only the presenter can use: it starts with a key to press ("Press → to start, or P for the presenter view"), or, round 303, it is a stage direction that starts with a click, tap or swipe ("Click three times: …", "Swipe left to start."), in English, Dutch or French; round 310: also "No click needed." (the narrated transcript's test; the handout uses the stricter isStageDirection). */
  function isPresenterHint(text) {
    const line = String(text || '').trim();
    if (/^(no click (is )?needed|geen klik nodig|aucun clic n[ée]cessaire)\b/i.test(line)) return true;
    if (/^(click|tap|swipe|klik|tik|veeg|cliquez|touchez|balayez|glissez)\s+(once|twice|two|three|four|five|six|\d+|again|a|on|to|through|here|now|left|right|up|down|the|anywhere|een|één|twee|drie|vier|vijf|zes|keer|nog|op|naar|om|hier|links|rechts|une|deux|trois|quatre|cinq|fois|encore|sur|pour|ici|vers|à)\b/i.test(line)) return true;
    return /^(press|hit|druk( nu)? op|appuyez sur)\s/i.test(line) && /(→|←|↑|↓|\b(Space|Spatie|Espace|Enter|Entrée|Esc|Échap|[A-Z])\b)/.test(line);
  }
  /** Round 310: true for a notes line that is nothing but a stage direction, the stricter test of a printed handout (a reader keeps every line with content):
      "No click needed", a click, tap or swipe followed by a count or a direction ("Click three times:", "Swipe left.", "Veeg naar links", "Balayez vers la gauche"),
      a short line of the verb and at most two words that ends at its first "." or ":" ("Click again.", "Tap the screen."), or Press with a real key ("Press →", "Druk op Spatie", "Press 'P'", <kbd>P</kbd>); `holder` (optional) holds the line's HTML. */
  function isStageDirection(text, holder) {
    const line = String(text || '').trim().replace(/\s+/g, ' ');
    if (/^(no click (is )?needed|geen klik nodig|aucun clic n[ée]cessaire)\b/i.test(line)) return true;
    const verb = /^(click|tap|swipe|klik|tik|veeg|cliquez|touchez|balayez|glissez)(?=\s|[.:!]|$)/i.exec(line);
    if (verb) {
      const rest = line.slice(verb[0].length).trim();
      // (the verb alone, or with words about the screen itself: "Tap the screen.", "Click to continue"; never "Click Save.", a step a reader needs)
      const why = '(to (continue|start|advance|begin|reveal|proceed|go on)|om (verder|door) te gaan|om te (starten|beginnen)|pour (continuer|commencer|démarrer))';
      if (new RegExp('^(((on|op|sur) )?((the|your|het|de|la|le) |l[\'’])?(screen|slide|scherm|dia|écran|diapo(sitive)?)( ' + why + ')?|' + why + '|here|now|through|on|for more|door|hier|nu|verder|ici|maintenant)?\\s*[.:!]?$', 'i').test(rest)) return true;
      const what = '(once|twice|again|anywhere|(one|two|three|four|five|six|seven|eight|nine|ten|\\d+) times?|left|right|up|down|' +
        'once more|(een|één|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|\\d+) keer|nog eens|eenmaal|tweemaal|driemaal|de nouveau|nog (een|één) keer|nogmaals|opnieuw|ergens|naar (links|rechts|boven|onder)|' +
        'une fois|(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|\\d+) fois|encore( une fois)?|à nouveau|n\'importe où|vers (la gauche|la droite|le haut|le bas)|à (gauche|droite))';
      return new RegExp('^' + what + '(?=$|\\s*[.:;,!]|\\s(to|and|or|then|om|en|of|dan|pour|et|ou|puis)\\b)', 'i').test(rest);
    }
    const press = /^(press|hit|druk( nu)? op|appuyez sur)\s+/i.exec(line);
    if (!press) return false;
    const key = line.slice(press[0].length);
    if (/^(→|←|↑|↓|(Space|Spatie|Spatiebalk|Espace|Enter|Entrée|Esc|Escape|Échap|Tab)\b|['"‘“«\[]\s?[A-Za-z0-9]\s?['"’”»\]])/i.test(key)) return true;
    const kbd = holder && holder.querySelector && holder.querySelector('kbd');
    return !!(kbd && /^\S{1,6}$/.test(kbd.textContent.trim()) && key.startsWith(kbd.textContent.trim()));   // (<kbd>P</kbd>, <kbd>Esc</kbd>)
  }
  /** Round 310: a notes line a printed handout leaves out: a bridge line or a stage direction ("Press →", "Swipe left", "Click three times"); never a content line ("Tap a new market"). */
  function isPresenterOnlyLine(text, holder) { return isBridgeLine(text) || isStageDirection(text, holder); }
  /** Round 247: the words of one notes line (a paragraph or list line) without its bridge pieces, a <br> read as a space: what a caption or the narration says. */
  function ownNoteText(item) {
    const copy = dropBridgeLines(item.cloneNode(true));
    copy.querySelectorAll('br').forEach(br => br.replaceWith(' '));
    return copy.textContent;
  }
