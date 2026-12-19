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
    return slideRefs(roots).filter(ref => {
      const name = rename(ref.target);
      if (name === ref.target) return false;
      if (name) ref.node.setAttribute(ref.attribute, ref.attribute === 'href' ? '#' + name : name);
      else if (ref.attribute === 'data-rejoin') ref.node.setAttribute(ref.attribute, '');
      else ref.node.removeAttribute(ref.attribute);
      return true;
    });
  }

  /** True for a bridge line of the notes ("→ Now the numbers", "-> ..."): what the presenter says to lead into the next slide, the presenter's private cue. */
  function isBridgeLine(text) { return /^\s*(?:→|->)/.test(String(text || '')); }
  /** Round 246: takes the bridge lines out of a copy of a slide's notes (`own`, changed in place) for a page meant for readers, the audience or the crew; returns it.
      Round 247: a line after a <br> inside a paragraph ("Last own line<br>→ next") goes too. */
  function dropBridgeLines(own, isPrivate = isBridgeLine) {   // (round 310: `isPrivate` names other lines to drop too: the handout also drops the stage directions, isPresenterOnlyLine)
    if (!own) return own;
    const trim = (part, remove) => {
      if (!part.querySelector('br')) { if (isPrivate(part.textContent)) remove(); return; }
      const box = document.createElement('template'), kept = part.innerHTML.split(/<br\s*\/?>/i).filter(piece => { box.innerHTML = piece; return !isPrivate(box.content.textContent); });
      if (!kept.length || !kept.join('').trim()) remove(); else part.innerHTML = kept.join('<br>').replace(/(?:<br>\s*)+$/, '');
    };
    const lines = own.querySelectorAll('p, li');
    if (lines.length) lines.forEach(line => trim(line, () => line.remove()));
    else trim(own, () => { own.textContent = ''; });
    return own;
  }
  /** True for a note line that only the presenter can use: it starts with a key to press ("Press → to start, or P for the presenter view"), or, round 303, it is a stage direction that starts with a click, tap or swipe ("Click three times: …", "Swipe left to start."), in English, Dutch or French; round 310: also "No click needed." (shared: the handout leaves these lines out too). */
  function isPresenterHint(text) {
    const line = String(text || '').trim();
    if (/^(no click (is )?needed|geen klik nodig|aucun clic n[ée]cessaire)\b/i.test(line)) return true;
    if (/^(click|tap|swipe|klik|tik|veeg|cliquez|touchez|balayez|glissez)\s+(once|twice|two|three|four|five|six|\d+|again|a|on|to|through|here|now|left|right|up|down|the|anywhere|een|één|twee|drie|vier|vijf|zes|keer|nog|op|naar|om|hier|links|rechts|une|deux|trois|quatre|cinq|fois|encore|sur|pour|ici|vers|à)\b/i.test(line)) return true;
    return /^(press|hit|druk( nu)? op|appuyez sur)\s/i.test(line) && /(→|←|↑|↓|\b(Space|Spatie|Espace|Enter|Entrée|Esc|Échap|[A-Z])\b)/.test(line);
  }
  /** Round 310: a notes line a printed handout leaves out: a bridge line or a stage direction ("Press →", "Swipe left", "Click three times"). */
  function isPresenterOnlyLine(text) { return isBridgeLine(text) || isPresenterHint(text); }
  /** Round 247: the words of one notes line (a paragraph or list line) without its bridge pieces, a <br> read as a space: what a caption or the narration says. */
  function ownNoteText(item) {
    const copy = dropBridgeLines(item.cloneNode(true));
    copy.querySelectorAll('br').forEach(br => br.replaceWith(' '));
    return copy.textContent;
  }
