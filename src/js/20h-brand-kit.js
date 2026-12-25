//@ Section 20h: the brand kit's pure helpers: the main colours of a logo (brandColours, median cut), the theme it is shown in first (brandLookOf), a brand's name from a logo's file name (brandNameOf), the brand read from them (brandOfColours), three themes from a brand (brandThemes: light, dark, bold), an Office theme read from theme1.xml (officeThemeOf), fonts for it (brandFontStack), and a small zip reader (zipEntriesOf, zipEntryText).
//@ uses: hexToRgb, rgbToHex, hexToHsv, hsvToHex, hexContrast, readableOn, readableHex, readableFixes, isDarkColor, isHexColor, HARMONIES, paletteFrom, clamp (from 13-themes, 03-helpers)
//@ where: editor-only
  /* ===========================================================================
     20h. BRAND KIT (brandKit and Make it mine: js 20h-brand-kit-window; css/13 "Brand kit")
     A theme from a brand: from a logo picture (its main colours) or from a PowerPoint theme (.potx, .pptx, .thmx: the colour
     scheme dk1, lt1, dk2, lt2, accent1 to accent6 and the heading and text fonts of ppt/theme/theme1.xml). Every colour
     pair reads as the theme check asks (COLOR_SETTINGS: text 4.5:1 and more, the accent 3:1): readableFixes has the last word.
     =========================================================================== */

  /** The main colours of a picture: `pixels` RGBA bytes (a small copy of it), at most `count` colours as [{ hex, share }],
      biggest first. Median cut: the box of colours with the most spread is cut in two at its middle, until there are 12;
      near colours are joined; (half) transparent pixels do not count, unless the whole logo is see-through (then every pixel that shows a little does). */
  function brandColours(pixels, count) {
    let points = [];
    const collect = least => { points = []; for (let at = 0; at + 3 < pixels.length; at += 4) if (pixels[at + 3] >= least) points.push([pixels[at], pixels[at + 1], pixels[at + 2]]); };
    collect(128);
    if (!points.length) collect(17);
    if (!points.length) return [];
    const boxes = [points];
    const spreadOf = box => [0, 1, 2].map(channel => { let low = 255, high = 0; box.forEach(point => { low = Math.min(low, point[channel]); high = Math.max(high, point[channel]); }); return high - low; });
    while (boxes.length < 12) {
      let pick = -1, best = 0;
      boxes.forEach((box, at) => { const score = Math.max(...spreadOf(box)) * Math.sqrt(box.length); if (box.length > 1 && score > best) { best = score; pick = at; } });
      if (pick < 0 || best < 8) break;   // (every box is one colour already)
      const box = boxes[pick], spread = spreadOf(box), channel = spread.indexOf(Math.max(...spread));
      box.sort((a, b) => a[channel] - b[channel]);
      boxes.splice(pick, 1, box.slice(0, box.length >> 1), box.slice(box.length >> 1));
    }
    let colours = boxes.map(box => ({ rgb: [0, 1, 2].map(channel => box.reduce((sum, point) => sum + point[channel], 0) / box.length), weight: box.length }));
    const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    colours.sort((a, b) => b.weight - a.weight);
    const joined = [];
    colours.forEach(colour => {
      const near = joined.find(other => distance(other.rgb, colour.rgb) < 48);
      if (!near) { joined.push(colour); return; }
      const total = near.weight + colour.weight;
      near.rgb = near.rgb.map((value, channel) => (value * near.weight + colour.rgb[channel] * colour.weight) / total);
      near.weight = total;
    });
    colours = joined.sort((a, b) => b.weight - a.weight);
    return colours.slice(0, Math.max(1, count || 4)).map(colour => ({ hex: rgbToHex(colour.rgb), share: Math.round(colour.weight / points.length * 1000) / 1000 }));
  }

  /** The brand in a logo's colours ([{ hex, share }]): { accent, others, ink, paper }. The accent is the most colourful colour that
      covers a fair part (else the darkest); others are the other colourful ones; ink a very dark colour of it, paper a very light one. */
  function brandOfColours(colours) {
    const list = (colours || []).filter(colour => isHexColor(colour.hex));
    if (!list.length) return { accent: '#3b6fd8', others: [], ink: '', paper: '' };
    const chroma = hex => { const [, saturation, value] = hexToHsv(hex); return saturation * value; };
    const colourful = list.filter(colour => chroma(colour.hex) >= .18).sort((a, b) => chroma(b.hex) * Math.sqrt(b.share) - chroma(a.hex) * Math.sqrt(a.share));
    const byValue = list.slice().sort((a, b) => hexToHsv(a.hex)[2] - hexToHsv(b.hex)[2]);
    const darkest = byValue[0].hex, lightest = byValue[byValue.length - 1].hex;
    return { accent: colourful.length ? colourful[0].hex : darkest, others: colourful.slice(1).map(colour => colour.hex),
      ink: hexToHsv(darkest)[2] <= .3 && darkest !== (colourful[0] || {}).hex ? darkest : '', paper: hexToHsv(lightest)[2] >= .93 && hexToHsv(lightest)[1] <= .12 ? lightest : '' };
  }

  /** The theme a logo is shown in first ('dark' or 'light'), from its pixels (RGBA bytes) and its main colours (brandColours): a logo with a see-through
      background (a tenth of its pixels or more) is drawn for the page behind it: light marks (nine tenths and more of what shows) ask for a dark page, others for a light one;
      a logo without one that is mostly a dark colour is a logo on a dark plate: dark too. */
  function brandLookOf(pixels, colours) {
    if (!colours || !colours.length) return 'light';
    let clear = 0, total = 0;
    for (let at = 3; at < pixels.length; at += 4) { total++; if (pixels[at] < 17) clear++; }
    const lightShare = colours.filter(colour => !isDarkColor(colour.hex)).reduce((sum, colour) => sum + colour.share, 0);
    if (total && clear / total >= .1) return lightShare >= .9 ? 'dark' : 'light';
    return hexToHsv(colours[0].hex)[2] <= .35 && colours[0].share >= .4 ? 'dark' : 'light';
  }
  /** Words in a logo's file name that say what kind of picture it is, not whose ("logo-white-text-on-bg.png"): never part of a brand's name. */
  const BRAND_NAME_SKIP = /^(on|for|text|txt|bg|background|backgrounds|with|without|icon|mark|wordmark|horizontal|vertical|horiz|vert|stacked|color|colour|colors|colours|mono|monochrome|inverse|inverted|reversed|negative|positive|full|small|large|hd|hires|lores|web|print|primary|secondary|version|alt)$/i;
  /** A brand's name from the name a logo's file gives (editorCanvas.logoNameOf): its words without the ones that describe the picture; '' when none are left. */
  function brandNameOf(logoName) {
    return String(logoName || '').split(/\s+/).filter(word => word && !BRAND_NAME_SKIP.test(word)).join(' ');
  }

  /** Three themes from a brand ({ accent, others: [hex], ink, paper, night }: ink a dark text colour, paper a light page, night a dark page; all optional but accent):
      { light, dark, bold }, each the ten colours and --color-accent-text, every pair readable (readableFixes). */
  function brandThemes(brand) {
    const accent = isHexColor(brand.accent) ? brand.accent.toLowerCase() : '#3b6fd8', others = (brand.others || []).filter(isHexColor);
    const steps = HARMONIES[2][1];   // (triadic: the colours the brand does not give)
    /** The theme with the brand's other colours in the teal, rose and violet places; every colour readable on the page and the cards with a margin. */
    const finish = colors => {
      const backs = [colors['--color-background'], colors['--color-surface']], dark = isDarkColor(colors['--color-background']);
      ['--color-teal', '--color-rose', '--color-violet'].forEach((token, at) => { colors[token] = readableHex(others[at] ? others[at].toLowerCase() : colors[token], backs, 5); });
      // (a margin over the rules, as the built-in themes have: numbers and labels sit on cards and on light tints of the accent too)
      colors['--color-accent'] = readableHex(colors['--color-accent'], backs, dark ? 4.5 : 3.6);
      colors['--color-text-muted'] = readableHex(colors['--color-text-muted'], backs, 5);
      Object.assign(colors, readableFixes(colors));
      colors['--color-accent-text'] = readableHex(colors['--color-accent'], [colors['--color-background'], colors['--color-surface']], 4.5);
      return colors;
    };
    const light = paletteFrom(accent, steps, false);
    if (isHexColor(brand.paper) && !isDarkColor(brand.paper) && hexToHsv(brand.paper)[2] < .985) light['--color-background'] = brand.paper.toLowerCase();   // (a pure white page stays the soft tint: the white cards stand out on it)
    if (isHexColor(brand.ink) && isDarkColor(brand.ink)) light['--color-text'] = readableHex(brand.ink.toLowerCase(), [light['--color-background'], light['--color-surface']], 7);
    light['--color-accent'] = readableHex(accent, [light['--color-background']], 3);
    const dark = paletteFrom(accent, steps, true);
    const night = [brand.night, brand.ink].find(hex => isHexColor(hex) && hexToHsv(hex)[2] <= .25);
    if (night) {   // (the brand's own deep colour as the page)
      const [hue, saturation, value] = hexToHsv(night);
      Object.assign(dark, { '--color-background': night.toLowerCase(), '--color-surface': hsvToHex(hue, saturation * .9, Math.min(1, value + .07)), '--color-line': hsvToHex(hue, saturation * .7, Math.min(1, value + .2)), '--color-presenter-background': hsvToHex(hue, saturation, value * .6) });
      dark['--color-text'] = readableOn([dark['--color-background'], dark['--color-surface']], 7, hue, .06, .96);
      dark['--color-text-muted'] = readableOn([dark['--color-background'], dark['--color-surface']], 4.5, hue, .2, .72);
    }
    dark['--color-accent'] = readableOn([dark['--color-background']], 3, ...hexToHsv(accent));
    // bold: the brand colour is the page, deep enough for light text at 11.5:1 (tints and mock screens on it stay readable); a second brand colour (or the opposite hue) is the accent.
    // A grey, black or white brand keeps a neutral page (never a made-up hue); its accent is a colourful brand colour, else blue.
    const [hue, saturation] = hexToHsv(accent), neutral = saturation < .08;
    const page = readableOn(['#ffffff'], 11.5, hue, neutral ? saturation : Math.min(Math.max(saturation, .35), .9), hexToHsv(accent)[2]);
    const [, pageSaturation, pageValue] = hexToHsv(page);
    const backs = () => [bold['--color-background'], bold['--color-surface']];
    const bold = { '--color-background': page, '--color-surface': hsvToHex(hue, pageSaturation * .92, Math.min(1, pageValue + .04)), '--color-line': hsvToHex(hue, pageSaturation * .75, Math.min(1, pageValue + .2)),
      '--color-presenter-background': hsvToHex(hue, pageSaturation, pageValue * .55) };
    bold['--color-text'] = readableOn(backs(), 7, hue, .04, 1);
    bold['--color-text-muted'] = readableOn(backs(), 6, hue, .18, .88);
    const colourful = hex => hexToHsv(hex)[1] >= .25 && hexToHsv(hex)[2] >= .25;
    const second = neutral ? others.find(colourful) || '#3b6fd8' : others.find(hex => Math.abs(((hexToHsv(hex)[0] - hue + 540) % 360) - 180) > 30);
    bold['--color-accent'] = second ? readableOn([page], 3, ...hexToHsv(second)) : readableOn([page], 3, (hue + 180) % 360, .7, 1);
    const tintHue = neutral ? hexToHsv(second)[0] : hue;   // (a neutral page: the other colours turn from the accent's hue)
    ['--color-teal', '--color-rose', '--color-violet'].forEach((token, at) => { bold[token] = readableOn(backs(), 4.5, (tintHue + steps[at] + 360) % 360, .45, .95); });
    return { light: finish(light), dark: finish(dark), bold: finish(bold) };
  }

  /** The colours and fonts of an Office theme (the text of theme1.xml): { name, colors: { dk1, lt1, dk2, lt2, accent1 … accent6 } as #rrggbb, major, minor } (fonts '' when none). */
  function officeThemeOf(xml) {
    const text = String(xml || ''), colors = {};
    const words = value => value.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos);/gi, (whole, code) => {   // (an XML attribute's &amp; and numbered characters as themselves)
      if (code[0] !== '#') return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[code.toLowerCase()];
      const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
    });
    const scheme = (/<(?:\w+:)?clrScheme\b[^>]*>([\s\S]*?)<\/(?:\w+:)?clrScheme>/.exec(text) || [])[1] || '';
    ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].forEach(slot => {
      const body = (new RegExp('<(?:\\w+:)?' + slot + '>([\\s\\S]*?)</(?:\\w+:)?' + slot + '>').exec(scheme) || [])[1] || '';
      const srgb = /<(?:\w+:)?srgbClr\b[^>]*\bval="([0-9a-f]{6})"/i.exec(body), last = /<(?:\w+:)?sysClr\b[^>]*\blastClr="([0-9a-f]{6})"/i.exec(body), system = /<(?:\w+:)?sysClr\b[^>]*\bval="(\w+)"/i.exec(body);
      const hex = srgb ? srgb[1] : last ? last[1] : system ? ({ windowText: '000000', window: 'ffffff' })[system[1]] : '';
      if (hex) colors[slot] = '#' + hex.toLowerCase();
    });
    const font = kind => { const block = (new RegExp('<(?:\\w+:)?' + kind + 'Font>([\\s\\S]*?)</(?:\\w+:)?' + kind + 'Font>').exec(text) || [])[1] || ''; return ((/<(?:\w+:)?latin\b[^>]*\btypeface="([^"]*)"/.exec(block) || [])[1] || '').trim(); };
    const name = ((/<(?:\w+:)?clrScheme\b[^>]*\bname="([^"]*)"/.exec(text) || [])[1] || (/<(?:\w+:)?theme\b[^>]*\bname="([^"]*)"/.exec(text) || [])[1] || '').trim();
    return { name: words(name).trim(), colors, major: words(font('major')).trim(), minor: words(font('minor')).trim() };
  }

  /** The brand of an Office theme (officeThemeOf): accent1 leads, accent2 to accent4 follow; dk1 is the ink, lt1 the paper, dk2 (when dark) the night page. */
  function brandOfOffice(theme) {
    const colors = theme.colors || {}, accents = ['accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map(slot => colors[slot]).filter(isHexColor);
    return { accent: accents[0] || colors.dk2 || '#3b6fd8', others: accents.slice(1, 4), ink: colors.dk1 || '', paper: colors.lt1 || '', night: colors.dk2 && isDarkColor(colors.dk2) ? colors.dk2 : '' };
  }

  /** The built-in font closest to a font name: [font, generic family] (a serif, a monospace, a narrow, a geometric or a plain sans font). */
  function brandFontFallback(name) {
    const font = String(name || '');
    if (/mono|courier|consolas|code|menlo/i.test(font)) return ['JetBrains Mono', 'ui-monospace, Consolas, monospace'];
    if (/(^|\s)(serif)$|times|georgia|garamond|cambria|constantia|palatino|book antiqua|baskerville|didot|bodoni|caslon|minion|merriweather|playfair|lora|slab|fraunces|newsreader|literata|rockwell|sitka|charter|century schoolbook/i.test(font) && !/sans/i.test(font)) return ['Newsreader', 'Georgia, "Times New Roman", serif'];
    if (/condensed|narrow|compressed|impact|bahnschrift|oswald|bebas|league gothic|din\b/i.test(font)) return ['Archivo', '"Segoe UI", system-ui, sans-serif'];
    if (/futura|century gothic|avenir|montserrat|poppins|gotham|proxima|circular|nunito|questrial|tw cen/i.test(font)) return ['Epilogue', '"Segoe UI", system-ui, sans-serif'];
    return ['Instrument Sans', '"Segoe UI", system-ui, sans-serif'];
  }
  /** A theme's font list for an Office font: { stack, fallback } — the font itself first when `usable` (built in or on this computer) and its name is plain, then the closest built-in font;
      fallback is that built-in font's name when the font itself is left out ('' when it is used). */
  function brandFontStack(name, usable) {
    const [builtIn, generic] = brandFontFallback(name), plain = /^[\w .-]{1,60}$/.test(String(name || '')) && !/^\+/.test(name);
    const own = plain && usable && name.toLowerCase() !== builtIn.toLowerCase();
    return { stack: (own ? '"' + name + '", ' : '') + '"' + builtIn + '", ' + generic, fallback: own || !plain || name.toLowerCase() === builtIn.toLowerCase() ? '' : builtIn };
  }

  /* ---- A small zip reader: the list of files, and one file's text (stored, or deflated through the browser's DecompressionStream) ---- */
  /** The files of a zip (bytes: a Uint8Array): [{ name, method, offset, compressedSize, size }] from its central directory; [] when it is not a zip. */
  function zipEntriesOf(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 65557); at--) if (view.getUint32(at, true) === 0x06054b50) { end = at; break; }
    if (end < 0) return [];
    const count = view.getUint16(end + 10, true), entries = [], decoder = new TextDecoder();
    let at = view.getUint32(end + 16, true);
    for (let n = 0; n < count && at + 46 <= bytes.length && view.getUint32(at, true) === 0x02014b50; n++) {
      const nameLength = view.getUint16(at + 28, true), extra = view.getUint16(at + 30, true), comment = view.getUint16(at + 32, true);
      entries.push({ name: decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength)), method: view.getUint16(at + 10, true), compressedSize: view.getUint32(at + 20, true), size: view.getUint32(at + 24, true), offset: view.getUint32(at + 42, true) });
      at += 46 + nameLength + extra + comment;
    }
    return entries;
  }
  /** The stored bytes of one zip entry (still deflated when its method is 8), read past its local header. */
  function zipEntryBytes(bytes, entry) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (entry.offset + 30 > bytes.length || view.getUint32(entry.offset, true) !== 0x04034b50) return null;
    const start = entry.offset + 30 + view.getUint16(entry.offset + 26, true) + view.getUint16(entry.offset + 28, true);
    return bytes.subarray(start, start + entry.compressedSize);
  }
  const ZIP_TEXT_LIMIT = 4 * 1024 * 1024;   // (a theme part is some kilobytes: a made-up file that unpacks to far more would freeze the window)
  /** The text of the zip entry named `name` (bytes: a Uint8Array), or null when there is none, it cannot be read or it is larger than ZIP_TEXT_LIMIT. */
  function zipEntryText(bytes, name) {
    const entry = zipEntriesOf(bytes).find(item => item.name === name), raw = entry && zipEntryBytes(bytes, entry);
    if (!raw) return Promise.resolve(null);
    if (entry.method === 0) return Promise.resolve(raw.length > ZIP_TEXT_LIMIT ? null : new TextDecoder().decode(raw));
    if (entry.method !== 8 || typeof DecompressionStream !== 'function') return Promise.resolve(null);
    const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), decoder = new TextDecoder();
    let size = 0, text = '';
    const read = () => reader.read().then(({ done, value }) => {
      if (done) return text + decoder.decode();
      size += value.length;   // (counted as it unpacks: the size written in the zip may be made up)
      if (size > ZIP_TEXT_LIMIT) { reader.cancel().catch(() => {}); return null; }
      text += decoder.decode(value, { stream: true });
      return read();
    });
    return read().catch(() => null);
  }
  /** The theme part of a PowerPoint file or Office theme (its zip entries' names): the slide master's first theme, else any theme1.xml, else any theme. */
  function officeThemePath(names) {
    return ['ppt/theme/theme1.xml', 'theme/theme/theme1.xml'].find(name => names.includes(name)) || names.find(name => /(^|\/)theme\/theme1\.xml$/.test(name)) || names.find(name => /(^|\/)theme\/theme\d+\.xml$/.test(name)) || '';
  }
