//@ Section 17: frenchTypography, French spacing and apostrophes put right while you type a French text (the slide language or a French translation), and typographyWhileTyping that applies it at the cursor.
//@ uses: editor, editorLanguages (from 17-editor-core-editor, 17-editor-languages)
//@ where: editor-only
  /* ---- French typography while typing ----
     In a French text the editor writes what French typesetting asks for, as you type: ’ for a ' after a letter, a narrow
     no-break space (U+202F) before ; ? ! (a no-break space there is kept), a no-break space (U+00A0) before : and inside « », one space where two were typed.
     Only a space you typed is changed (a time 12:30 or "Note:" without a space stays), and web addresses, e-mail addresses
     and code between backticks are left alone. Other languages are never touched. `deck.py validate` warns about the same. */
  const TYPOGRAPHY_KEPT = /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|`[^`]*`/gu;
  /** One piece of French text (no address or code in it) with its spaces and apostrophes put right. */
  function frenchTypographyPiece(text) {
    return text
      .replace(/(\p{L})'/gu, '$1\u2019')
      .replace(/([ \u00a0\u202f]+)([;?!])/g, (all, run, mark) => (run === '\u00a0' ? run : '\u202f') + mark)   // (a no-break space already there is right too: left alone)
      .replace(/[ \u00a0\u202f]+:/g, '\u00a0:')
      .replace(/«[ \u00a0\u202f]*/g, '«\u00a0')
      .replace(/(\S)[ \u00a0\u202f]*»/g, '$1\u00a0»')
      .replace(/[ \u00a0]{2,}/g, (run, at, whole) => (at + run.length === whole.length ? '\u00a0' : ' '));   // (at the very end a no-break space, which the browser keeps visible while you type)
  }
  /** `text` with French typography (see above); web and e-mail addresses and `code` stay exactly as typed. */
  function frenchTypography(text) {
    const source = String(text);
    let out = '', last = 0;
    for (const kept of source.matchAll(TYPOGRAPHY_KEPT)) {
      out += frenchTypographyPiece(source.slice(last, kept.index)) + kept[0];
      last = kept.index + kept[0].length;
    }
    return out + frenchTypographyPiece(source.slice(last));
  }
  /** True when the text being typed in `target` (an editable element of the canvas) is French: its own lang, else the translation on show, else the slides' language. Never in code. */
  function typesFrench(target) {
    if (!target || !target.closest || target.closest('code, pre, kbd, samp, .fx-terminal, .fx-code-diff, .fx-code')) return false;
    const own = target.closest('[lang]:not(html)');
    const lang = (own && own.closest('.scene') ? own.getAttribute('lang') : '') || editorLanguages.code() || (editor.model && editor.model.documentElement.getAttribute('lang')) || '';
    return String(lang).toLowerCase().split('-')[0] === 'fr';
  }
  /** After a letter or sign typed in a French text: the text before the cursor in its text node gets French typography, the cursor stays after the same words. */
  function typographyWhileTyping(event) {
    if (event.inputType !== 'insertText' || !typesFrench(event.target)) return;
    const selection = window.getSelection();
    if (!selection || !selection.isCollapsed || !selection.focusNode || selection.focusNode.nodeType !== 3) return;
    const node = selection.focusNode, at = selection.focusOffset, before = node.nodeValue.slice(0, at), after = node.nodeValue.slice(at);
    const typed = /^[;?!]$/.test(event.data || '') && before.endsWith('\u00a0' + event.data) ? before.slice(0, -2) + ' ' + event.data : before;   // (the browser's no-break space typed just now is a typed space: it becomes narrow; one already in the text stays)
    let head = frenchTypography(typed);
    if (/[\p{L}\p{N}]/u.test(event.data || '') && /[^\s«]\u00a0[\p{L}\p{N}]$/u.test(head)) head = head.slice(0, -2) + ' ' + head.slice(-1);   // (a no-break space left by two typed spaces becomes a plain space when a word goes on)
    if (head === before) return;
    node.nodeValue = head + after;
    selection.collapse(node, head.length);
  }
