//@ Section 5b: numbers as people write them (parseWrittenNumber, formatWrittenNumber, writtenDecimalSign) and as the shown language writes them (numberText, percentText, moneyText, numberGroupFrom, sampleNumberIn).
//@ uses: nothing
//@ where: shared
  /* ---- Numbers as people write them (the effects read their numbers from the slide's text) ----
     "12.5" and "12,5" (a decimal comma), "12,500" and "1.250.000" and "12 500" (thousands), "-5" and "−5", "€ 1,200",
     "45 %", ".5". The first number in the text counts. The rule for one point or one comma:
       - with both, the last one is the decimal sign (1.250,75 and 1,250.75); one sign written twice is thousands (1.250.000);
       - the decimal sign of the presentation's language (documentDecimalMark: a point in English) is always decimals;
       - the other sign is thousands only before exactly three digits with 1 to 3 digits before it, else decimals.
       So in English 12,500 is twelve thousand and 1.500 is one and a half; in German (<html lang="de">) the reverse.
     A minus counts only right before the number and not after a letter or digit ("COVID-19" is 19, "2020-2024" 2020). */
  function documentDecimalMark(lang = shownLanguage.as || document.documentElement.lang || 'en') {   // (or the language of the file being made)
    // the decimal sign of language `lang` (default: the one the page shows): #deck data-decimal="," or ".", else as the language writes it (unknown: English)
    const deckElement = document.getElementById('deck');
    const own = deckElement && deckElement.getAttribute('data-decimal');
    if (own === ',' || own === '.') return own;
    const marks = documentDecimalMark.marks || (documentDecimalMark.marks = {});
    if (!marks[lang]) {
      marks[lang] = '.';
      try { marks[lang] = new Intl.NumberFormat(lang).format(1.5).includes(',') ? ',' : '.'; } catch (error) { /* an unknown language: English */ }
    }
    return marks[lang];
  }
  /** The language the slides are written in: the stage's own while the page shows a translation (deckLanguages.init), else the page's. Numbers are read in it and written in the shown one. */
  function writtenLanguage() {
    const stage = typeof document !== 'undefined' && document.getElementById('stage');
    return (stage && (stage.getAttribute('data-written-lang') || stage.getAttribute('lang'))) || ((typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) || 'en').toLowerCase().split('-')[0];   // (data-written-lang: a copy saved in one other language keeps the numbers as written; never the language a file is being made in)
  }
  /** The decimal sign of a written number `body` (digits with points and commas, a minus allowed): '.', ',' or '' (none), by the rules above.
      Charts read their cells with it too, so "1.200" is 1200 in a Dutch deck and 1.2 in an English one, wherever it is written. */
  function writtenDecimalSign(body, deckMark = documentDecimalMark(writtenLanguage())) {
    const digits = String(body).replace(/^[-\u2212]/, ''), lastPoint = digits.lastIndexOf('.'), lastComma = digits.lastIndexOf(',');
    if (lastPoint >= 0 && lastComma >= 0) return lastPoint > lastComma ? '.' : ',';
    if (lastPoint < 0 && lastComma < 0) return '';
    const sign = lastPoint >= 0 ? '.' : ',';
    if (digits.indexOf(sign) !== digits.lastIndexOf(sign)) return '';   // (written twice, 1.250.000: thousands)
    const thousandsLike = (sign === '.' ? /^[1-9]\d{0,2}\.\d{3}$/ : /^[1-9]\d{0,2},\d{3}$/).test(digits);   // 12,500 / 1.500
    return sign === deckMark || !thousandsLike ? sign : '';
  }
  /** The short code of the language the slides are shown in ("nl" for nl-BE; none: "en"). */
  function numberLanguage() {
    const lang = shownLanguage.as || (typeof document !== 'undefined' && document.documentElement ? document.documentElement.lang : '');
    return (lang || 'en').toLowerCase().split('-')[0];
  }
  /** The digits from which the shown language (or `lang`) writes thousands marks: 4 in French ("1 200", as French typography asks), else 5 ("1200", "12,500"). */
  function numberGroupFrom(lang = numberLanguage()) { return String(lang).toLowerCase().split('-')[0] === 'fr' ? 4 : 5; }
  /** An example number of a layout written with a decimal point ("12.4", "+14%", "\u22124%") as language `code` writes it ("12,4", "+14\u202f%" in French); any other text stays as it is. */
  function sampleNumberIn(text, code) {
    const found = /^(\s*)([+\u2212-]?)(\d+)(?:\.(\d+))?(%?)(\s*)$/.exec(String(text));
    if (!found) return text;
    const [, lead, sign, whole, fraction, percent, trail] = found;
    let comma = false, gap = '';
    try { comma = new Intl.NumberFormat(code).format(1.5).includes(','); gap = /\d[\s\u00a0\u202f]%/.test(new Intl.NumberFormat(code, { style: 'percent' }).format(.25)) ? '\u202f' : ''; } catch (error) { /* an unknown language: as written */ }
    return lead + sign + whole + (fraction ? (comma ? ',' : '.') + fraction : '') + (percent ? gap + '%' : '') + trail;
  }
  /** A number's text with a percent sign, the way the language writes it: "25%" in English and Dutch, "25 %" (a narrow space that never breaks) in French or German. */
  function percentText(number) {
    const lang = numberLanguage();
    if (percentText.lang !== lang) {
      let gap = '';
      try { gap = /\d[\s\u00a0\u202f]%/.test(new Intl.NumberFormat(lang, { style: 'percent' }).format(.25)) ? '\u202f' : ''; } catch (error) { /* an unknown language: no space */ }
      percentText.lang = lang;
      percentText.gap = gap;
    }
    return number + percentText.gap + '%';
  }
  /** The thousands mark of language `lang` (default: the shown one): a narrow space when #deck has data-thousands=" ", else its own when it is not the decimal mark (a narrow no-break space in French), else a point beside a decimal comma and a comma beside a point. */
  function numberGroupMark(lang = numberLanguage()) {
    const deckElement = typeof document !== 'undefined' && document.getElementById('deck');
    if (deckElement && deckElement.getAttribute('data-thousands') === ' ') return '\u202f';   // (All slides › Numbers "1 234,5": a narrow space in every language)
    const decimal = documentDecimalMark(lang), marks = numberGroupMark.marks || (numberGroupMark.marks = {}), key = lang + decimal;
    if (!marks[key]) {
      let mark = '';
      try { mark = (/\d(\D+)\d{3}$/.exec(new Intl.NumberFormat(lang).format(1234567)) || [])[1] || ''; } catch (error) { /* an unknown language: by the decimal mark */ }
      marks[key] = /^\s$/.test(mark) ? '\u202f' : mark.length === 1 && mark !== decimal && /[.,']/.test(mark) ? mark : decimal === ',' ? '.' : ',';
    }
    return marks[key];
  }
  /** A number as the shown language writes it ("1,234.5" English, "1.234,5" Dutch, "1 234,5" French): `decimals` decimals, thousands marks from `groupFrom` digits (numberGroupFrom),
      `unit` "%" or a currency sign placed the way the language places it ("38,4 %", "1 245 300 €", "€1,245,300"); `group` and `decimal` replace the language's marks. Never "-0". */
  function numberText(value, { decimals = 0, groupFrom = numberGroupFrom(), group = numberGroupMark(), decimal = documentDecimalMark(), unit = '' } = {}) {
    const fixed = Math.abs(value).toFixed(decimals), [whole, fraction] = fixed.split('.');
    const text = (value < 0 && Number(fixed) !== 0 ? '\u2212' : '') + (group && whole.length >= groupFrom ? whole.replace(/\B(?=(\d{3})+$)/g, group) : whole) + (fraction ? decimal + fraction : '');
    return unit === '%' ? percentText(text) : unit ? moneyText(text + unit) : text;
  }
  /** An amount of money written the way the slides' language writes it: "€12,480.50" and "€5k" in English, "€ 12.480,50" in Dutch, "12 480,50 €" and "5 k€" in French
      (where the sign goes and the space beside it, as Intl writes euros); a text without one currency sign stays as it is. */
  function moneyText(text) {
    const found = /^([-\u2212]?)([$\u20ac\u00a3\u00a5]?)[\s\u00a0\u202f]*([^$\u20ac\u00a3\u00a5]*\d[^$\u20ac\u00a3\u00a5]*?)[\s\u00a0\u202f]*([$\u20ac\u00a3\u00a5]?)$/.exec(String(text));
    if (!found || !found[2] === !found[4]) return text;
    const lang = numberLanguage(), [, minus, pre, body, post] = found, sign = pre || post;
    if (moneyText.lang !== lang) {
      let shown = '\u20ac1';
      try { shown = new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' }).format(1); } catch (error) { /* an unknown language: as English */ }
      moneyText.lang = lang;
      moneyText.after = shown.indexOf('\u20ac') > shown.search(/\d/);
      moneyText.gap = /\u20ac[\s\u00a0\u202f]\d|\d[\s\u00a0\u202f]\u20ac/.test(shown);
    }
    if (!moneyText.after) return minus + sign + (moneyText.gap ? '\u00a0' : '') + body.replace(/(\d)[\s\u00a0\u202f](k|K|M|bn)$/, '$1$2');
    const scaled = /^(.*\d)[\s\u00a0\u202f]?(k|K|M|Md|bn)$/.exec(body);   // ("5 k€": the sign right after the short word)
    return minus + (scaled ? scaled[1] + '\u00a0' + scaled[2] + sign : body + (moneyText.gap ? '\u202f' : '') + sign);
  }
  /** The first number written in `text`: its value, decimals, decimal sign and thousands sign (rules above). A minus is - or any of
      the dashes people type for it (hyphens, figure dash, en dash U+2013, minus sign U+2212, small and full-width minus; not the em dash, a separator). */
  function parseWrittenNumber(text) {
    const found = /(?:(?<![\p{L}\p{N}])([-\u2010-\u2013\u2212\uFE63\uFF0D])\s?)?(?:(?<![\p{L}\p{N}])([.,])(?=\d))?(\d[\d.,'\s\u00a0\u202f]*)/u.exec(String(text || ''));
    if (!found) return { value: 0, decimals: 0, mark: '.', group: '', negative: false, ok: false };
    if (found[2]) {   // a leading decimal sign: ".5" is 0.5
      const digits = /^\d+/.exec(found[3])[0];
      const size = Number('0.' + digits);
      const minus = !!found[1] && size !== 0;
      return { value: minus ? -size : size, decimals: digits.length, mark: found[2], group: '', negative: minus, ok: true };
    }
    // a space or ' is a thousands sign only before exactly three digits ("12 500"), else the number ends there ("Q1 2024")
    const pieces = found[3].split(/([\s\u00a0\u202f']+)/);
    let body = pieces[0], group = '';
    for (let i = 1; i + 1 < pieces.length; i += 2) {
      if (!/^\d{3}(?![\d])/.test(pieces[i + 1]) || /[.,]/.test(body)) break;
      group = group || (pieces[i].includes("'") ? "'" : '\u202f');   // (written back as a narrow space, which never breaks)
      body += pieces[i + 1];
    }
    body = body.replace(/[.,]+$/, '');
    const mark = writtenDecimalSign(body);
    const cut = mark ? body.lastIndexOf(mark) : body.length;
    const whole = body.slice(0, cut), fraction = mark ? body.slice(cut + 1) : '';
    const thousands = whole.replace(/\d/g, '').charAt(0);
    if (thousands) group = thousands;
    const magnitude = Number(whole.replace(/[.,]/g, '') + (fraction ? '.' + fraction : '')) || 0;
    const negative = !!found[1] && magnitude !== 0;
    return { value: negative ? -magnitude : magnitude, decimals: fraction.length, mark: mark || (group === '.' ? ',' : '.'), group, negative, ok: true };
  }
  /** A number written like `like` (a parseWrittenNumber result): its decimals, decimal sign and thousands sign. */
  function formatWrittenNumber(value, like) {
    const decimals = like ? like.decimals : 0;
    const text = Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: !!(like && like.group) });
    const swapped = text.replace(/[.,]/g, sign => (sign === '.' ? '\u0000' : '\u0001')).replace(/\u0000/g, like ? like.mark : '.').replace(/\u0001/g, like && like.group ? like.group : ',');
    return (value < 0 && Number(Math.abs(value).toFixed(decimals)) !== 0 ? '\u2212' : '') + swapped;
  }

