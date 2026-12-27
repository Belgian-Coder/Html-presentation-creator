//@ Section 17: the AI assistant's output guard (round 255), one layer for every kind of action a model gives: its texts cleaned (an id or a label it put in front, "t3:", "Slide 4:", "Speaker notes:"), junk dropped (an id alone such as "t0", "...", "N/A", "[text]"), and the problems of a text against the old one (keys and numbers lost, notes that are stage directions or speak of "this slide"); a proofreading fix that rewrote more than a few words.
//@ uses: aiLostFacts (from 17-editor-ai-route)
//@ where: editor-only
  /* ---- The output guard (pure helpers, unit-tested in tests/ai-255.test.mjs) ---- */
  /** Drop markup and script or style contents while keeping literal comparisons and names like <vector>. */
  function aiStripTags(text) {
    let out = String(text).replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
    // Keep a bare tag name in prose ("The <style> guide"), never a dangling stylesheet.
    if (/<\s*script\b|^\s*<style\b|<\s*style\b(?!>\s+\p{L}[^{}<]*$)/iu.test(out)) return null;
    out = out.replace(/<\/?(?:svg|math|iframe|frame|frameset|object|embed|applet|img|image|video|audio|source|track|link|meta|base|form|input|button|textarea|select|option|use|foreignObject)(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>/gi, '');
    return out.replace(/<\/?(?:b|i|u|s|em|strong|span|br|p|div|a|sup|sub|mark|code|small|kbd|h[1-6]|li|ul|ol|table|tr|td|th|hr)\b(?:[\s/]+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s<>"']+))*\s*\/?>/gi, '');
  }
  /** A model's text made safe to use: spaces made one (notes keep their lines), an id of the context copied in front dropped ("t3:", "b2 [b1]:", only when the context sent ids of that kind: `ids`), a slide label in front dropped ("Slide 4:", "Dia 4 –", "Diapositive 4 :"), for notes a label ("Speaker notes:", "Sprekersnotities:", "Notes :");
      '' when nothing real is left: an id or a list of ids alone ("t0", "t0, t1"), "...", "N/A", "TODO", "undefined", "[text]", "<title>". `kind`: 'text' or 'notes'; `ids`: the ids the context sent ([t0, t1, b1]). */
  function aiGuardText(value, kind, ids, old) {
    const before = String(old || '');
    /** Drop known markup and paired ** / __ / backticks the old text did not have. */
    function aiWithoutMarkup(text, old) {
      let out = aiStripTags(text);
      if (out === null) return '';
      [['\\*\\*', '**'], ['__', '__'], ['`', '`']].forEach(([mark, plain]) => {
        if (String(old).includes(plain)) return;
        const glued = plain === '`' ? '' : '(?<![\\p{L}\\p{N}])', after = plain === '`' ? '' : '(?![\\p{L}\\p{N}])';
        out = out.replace(new RegExp(glued + mark + '(?=\\S)([^\\n]*?\\S)' + mark + after, 'gu'), (whole, inner) => (plain === '__' && /^[a-z0-9_]+$/.test(inner) ? whole : inner));
      });
      return out;
    }
    /** A one-line text without a leading #, - , * or "1." marker, a wrapping quote pair and a tail of emoji, each only when the old text did not have it. */
    function aiWithoutDecor(text, old) {
      let out = text;
      if (!/(?:^|\n)\s*(?:#{1,6}|[-*•])\s/.test(old)) out = out.replace(/^(?:#{1,6}|[-*•])\s+/, '');
      if (!/(?:^|\n)\s*\d{1,2}[.)]\s/.test(old)) out = out.replace(/^\d{1,2}[.)]\s+/, '');
      const pair = out.match(/^(["“«'‘])([^"“”«»'‘’]+)(["”»'’])$/u);
      if (pair && '"“«\'‘'.includes(pair[1]) && !/(?:^|\n)\s*["“«'‘]/.test(old) && ({ '"': '"”', '“': '”"', '«': '»', "'": "'’", '‘': '’' }[pair[1]] || '').includes(pair[3])) out = pair[2].trim();
      if (!/(?![©®™])\p{Extended_Pictographic}/u.test(old)) out = out.replace(/(?:\s*(?:(?![©®™])\p{Extended_Pictographic}|\u200d|\ufe0f))+$/u, '').trim();
      return out;
    }
    const sent = new Set((ids || []).map(id => String(id)[0]));
    const front = text => text.replace(/^(t\d+|b\d+)(?:\s*\[b\d+\])?(?:\s*\([^)]*\))?\s*:\s*/, (whole, id) => (sent.has(id[0]) ? '' : whole)).replace(/^(?:\*\*)?(?:slide|dia|diapositive|diapo|folie)\s*#?\s*\d{1,3}(?:\*\*)?\s*(?:[:–—]|-\s)\s*/iu, '');
    let text = aiWithoutMarkup(String(value == null ? '' : value), before);
    if (text === '') return '';
    if (kind === 'notes') {
      text = front(text.replace(/\r\n?/g, '\n').split('\n').map(line => line.replace(/[ \t ]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim());
      text = text.replace(/^(?:\*\*)?(?:speaker\s*notes?|notes?\s+(?:de\s+l['’]orateur|du\s+présentateur|for\s+the\s+speaker)|notes|sprekers?\s*notities?|notities)(?:\*\*)?\s*:\s*(?:\*\*)?\s*/iu, '').trim();   // (round 250: a label the model put in front; a note that starts "Note: …" keeps it)
      text = front(text).trim();
    } else text = aiWithoutDecor(front(text.replace(/\s+/g, ' ').trim()).trim(), before);
    if (!/[\p{L}\p{N}]/u.test(text)) return '';
    if (/^(?:[tb]\d{1,3})(?:\s*[,;/&]\s*[tb]\d{1,3})*$/.test(text)) return '';   // (round 255: Granite gave the ids "t0" … "t5" as the points of a new slide)
    if (/^(?:n\/?a|todo|tbd|undefined|null|none|text|new text|placeholder|lorem ipsum.*|\[[^\]]*\]|<[^>]*>|\{[^}]*\})$/iu.test(text)) return '';
    return text;
  }
  /** Notes that are stage directions or speak of the slide instead of to the audience ("Introduce the topic.", "Explain…", "This slide shows…", "Deze dia toont…", "Cette diapositive présente…", "Leg uit…", "The speaker…"): true when the first sentence is one, or at least half of them are. */
  function aiNotesAreDirections(notes) {
    const direction = /^\W*(?:introduce|explain|describe|discuss|present|highlight|mention|talk\s+about|summari[sz]e|emphasi[sz]e|outline|review|welcome\s+the|thank\s+the|show\s+the|walk\s+(?:the\s+audience\s+)?through|point\s+out|the\s+speaker|(?:this|the)\s+slide\s+(?:shows|explains|presents|introduces|covers|is\s+about|describes|highlights|lists|gives|contains|summari[sz]es|displays|outlines)|(?:in|on)\s+this\s+slide,?\s+(?:the\s+speaker|you\s+(?:should|can|will))|introduceer|leg\s+uit|bespreek|presenteer|benadruk|vertel\s+over|beschrijf|vat\s+samen|de\s+spreker|deze\s+dia\s+(?:toont|laat\s+zien|legt\s+uit|gaat\s+over|bevat|geeft|beschrijft)|présente[rz]?|presentez|explique[rz]?|décri(?:s|vez)|souligne[rz]?|mentionne[rz]?|résume[rz]?|l['’]orateur|cette\s+diapositive\s+(?:montre|présente|presente|explique|résume|resume|contient|décrit|decrit|parle))(?![\p{L}])/iu;
    const sentences = String(notes || '').split(/(?<=[.!?])\s+|\n+/).map(line => line.trim()).filter(line => /[\p{L}]/u.test(line));
    if (!sentences.length) return false;
    return direction.test(sentences[0]) || sentences.filter(line => direction.test(line)).length * 2 >= sentences.length;
  }
  /** The problems of a model's new text against the old one, the same for every kind of action: [{ kind ('lost', 'direction', 'big'), facts, text (for the model) }]. `action`: { type, text }; `old`: the words before; `keys`: the <kbd> words of the old text; `proofread`: a fix of mistakes only (the same words is no problem then). */
  function aiGuardProblems(action, old, keys, proofread) {
    const problems = [], fresh = String(action && action.text || ''), before = String(old || '').replace(/\s+/g, ' ').trim();
    if (!action || !['rewrite', 'setNotes'].includes(action.type)) return problems;
    const lost = aiLostFacts(old, fresh, keys);
    if (lost.length) problems.push({ kind: 'lost', facts: lost, text: (action.type === 'setNotes' ? 'the notes lost ' : (action.target || 'the text') + ' lost ') + lost.map(fact => '"' + fact + '"').join(', ') + ': keep the keys, the key to press and the numbers of the old words' });
    if (action.type === 'setNotes' && aiNotesAreDirections(fresh)) problems.push({ kind: 'direction', facts: [], text: 'the notes are stage directions: write the words the speaker says to the audience, in the first person (I, we), never about this slide' });
    if (action.type === 'rewrite' && proofread && before && !aiSmallFix(before, fresh.replace(/\s+/g, ' ').trim())) problems.push({ kind: 'big', facts: [], text: (action.target || 'the text') + ' changed more than its mistakes: fix only the spelling, grammar and typing mistakes and keep every other word' });
    return problems;
  }
  /** True when `after` changes only a few words of `before` (a proofreading fix: at most 2 words, or 30% of them). */
  function aiSmallFix(before, after) {
    const words = text => String(text || '').toLowerCase().split(/\s+/).filter(Boolean), old = words(before), fresh = words(after), left = fresh.slice();
    let kept = 0;
    old.forEach(word => { const at = left.indexOf(word); if (at >= 0) { left.splice(at, 1); kept++; } });
    return Math.max(old.length, fresh.length) - kept <= Math.max(2, Math.ceil(old.length * 0.3));
  }
