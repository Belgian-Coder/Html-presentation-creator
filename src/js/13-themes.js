//@ Section 13: themes, colour maths, themeLibrary, duotone, colorSettings, printOnWhite, isDarkColor.
//@ uses: dataBlocks, CONFIG, COLOR_SETTINGS, THEME_STYLE_TOKENS, byId, root, stage, runSafely, clamp, storage, hasOwn, escapeHtml, galleryTileHtml, showToast, ui, sync, slideComponents, ink, saves, editor (from 01b-data-blocks, 01-config, 02-state, 03-helpers, 03c-interface, 04-texts, 05-sync, 07-cover-title, 17-editor-save-transaction, 17-editor-core-editor, 09-controls-ink)
//@ where: shared
  /* ===========================================================================
     13. SETTINGS PANEL: THEMES, TIME PLAN, EXPORT AND IMPORT (gear button or S)
     Saved in this browser (localStorage). A change in one window reaches the
     other window through the browser's "storage" event. Export and import use
     JSON files with a "type" field; the realized times also export as a
     spreadsheet file (.csv, tab-separated UTF-16, which Excel opens directly).
     =========================================================================== */

  /* ---- Themes: named sets of the ten colour tokens ----
     Built-in themes live in the HTML (<script id="deckThemes">). Themes you save or import are
     kept in this browser. A built-in theme always wins over a browser theme with the same name.
     "Save a copy with these settings" writes all of them into a new file. */
  const isHexColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  /** A safe value for a theme's look (THEME_STYLE_TOKENS): a font list in plain words, or a number (with em or %). */
  const isStyleValue = (token, value) => typeof value === 'string' && value.length <= 200 &&
    (token === '--color-accent-text' ? isHexColor(value) : token.startsWith('--font-') ? /^[\w\s"',.-]+$/.test(value) : token === '--title-scale' ? /^\d*\.?\d+$/.test(value) && Number(value) >= .5 && Number(value) <= 1.5 : /^-?\d*\.?\d+(em|%)?$/.test(value));
  const RESERVED_NAMES = ['__proto__', 'constructor', 'prototype'];

  /** The phone browser's bar colour: black or white while the screen is blanked, else the slide's background. */
  function barColour(background) { return deck.classList.contains('is-white') ? '#ffffff' : deck.classList.contains('is-blank') ? '#000000' : background; }
  /** Puts the bar colour on the theme-color meta again (the black or white screen came or went). */
  function refreshBarColour() { const bar = document.head.querySelector('meta[name="theme-color"]'); if (bar && !colorSettings.trial) bar.content = barColour(colorSettings.current()['--color-background']); }
  /** A safe theme name: trimmed, at most 40 characters, never a JavaScript reserved property name. */
  function cleanThemeName(name, fallback) {
    let clean = String(name || '').trim().slice(0, 40) || fallback;
    if (RESERVED_NAMES.includes(clean)) clean += ' theme';
    return clean;
  }

  /* ---- Colour maths for the theme editor: hex, HSV, WCAG contrast, and a palette from one accent colour ---- */
  const hexToRgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
  const rgbToHex = rgb => '#' + rgb.map(value => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, '0')).join('');
  /** [hue 0 to 360, saturation 0 to 1, value 0 to 1] of a #rrggbb colour. */
  function hexToHsv(hex) {
    const [r, g, b] = hexToRgb(hex).map(value => value / 255);
    const high = Math.max(r, g, b), spread = high - Math.min(r, g, b);
    const sector = !spread ? 0 : high === r ? ((g - b) / spread + 6) % 6 : high === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
    return [sector * 60, high ? spread / high : 0, high];
  }
  /** The #rrggbb colour of a hue (any number of degrees), a saturation and a value (0 to 1). */
  function hsvToHex(hue, saturation, value) {
    const channel = step => { const k = (step + hue / 60) % 6; return value - value * saturation * Math.max(0, Math.min(k, 4 - k, 1)); };
    return rgbToHex([channel(5), channel(3), channel(1)].map(part => part * 255));
  }
  /** The WCAG contrast ratio (1 to 21) of two opaque [r, g, b] colours. */
  function wcagContrast(first, second) {
    const light = ([r, g, b]) => [r, g, b].map(value => { value /= 255; return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4); })
      .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    const [high, low] = [light(first), light(second)].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
  }
  const hexContrast = (first, second) => wcagContrast(hexToRgb(first), hexToRgb(second));
  /** The colour (hue, saturation, value) moved until it reads on every colour of `backs` with `ratio`: brighter on a dark page, darker on a light one (and less colourful when brighter is not enough). */
  function readableOn(backs, ratio, hue, saturation, value) {
    const brighter = isDarkColor(backs[0]);
    for (let step = 0; step < 60; step++) {
      const hex = hsvToHex(hue, saturation, value);
      if (backs.every(back => hexContrast(hex, back) >= ratio)) return hex;
      if (brighter && value >= 1) saturation = Math.max(0, saturation - .04);
      else value = clamp(value + (brighter ? .03 : -.03), 0, 1);
    }
    return hsvToHex(hue, saturation, value);
  }
  /** `hex`, or the nearest colour to it that reads on every colour of `backs` with `ratio`. */
  const readableHex = (hex, backs, ratio) => (backs.every(back => hexContrast(hex, back) >= ratio) ? hex : readableOn(backs, ratio, ...hexToHsv(hex)));
  /** The colours that are hard to read (COLOR_SETTINGS: against what, how much contrast), each as the nearest readable one. A colour read on
      the background is made to read on the cards too (as paletteFrom does), so the cards keep their colour; the others come after it. */
  function readableFixes(colors) {
    const fixed = Object.assign({}, colors), changes = {};
    const onBackground = COLOR_SETTINGS.filter(row => row.against === '--color-background');
    onBackground.concat(COLOR_SETTINGS.filter(row => row.against && !onBackground.includes(row))).forEach(({ token, against, min }) => {
      if (!isHexColor(fixed[token]) || !isHexColor(fixed[against]) || hexContrast(fixed[token], fixed[against]) >= min) return;
      const backs = onBackground.some(row => row.token === token) && isHexColor(fixed['--color-surface']) ? [fixed[against], fixed['--color-surface']] : [fixed[against]];
      changes[token] = fixed[token] = readableHex(fixed[token], backs, min);
    });
    return changes;
  }
  /** `base` with `share` (0 to 1) of `over` mixed in, as a hex colour (a tint the panel draws: a pill, a hover, the current tab). */
  const tintHex = (base, over, share) => rgbToHex(hexToRgb(base).map((value, at) => value + (hexToRgb(over)[at] - value) * share));
  /** The text and accent colours of the settings panel: the theme's, moved until they read on its cards AND on the tints the panel draws on them (a state pill, a hover, the current tab: round 222), so bad colours never make Settings unreadable (css/settings). */
  function panelColors(colors, accentText) {
    const surface = colors['--color-surface'], text = colors['--color-text'], accent = colors['--color-accent'];
    const mutedBacks = [surface, tintHex(surface, text, .11)], accentBacks = [surface, tintHex(surface, accent, .16)];
    return { '--panel-text': readableHex(text, [surface], 4.5), '--panel-text-muted': readableHex(colors['--color-text-muted'], mutedBacks, 4.5),
      '--panel-accent': readableHex(accent, [surface], 3), '--panel-accent-text': readableHex(accentText, accentBacks, 4.5) };
  }
  /** A whole palette (the ten colours and the accent for small text) from one accent colour: neutrals tinted with its hue, the three other
      colours at the harmony's hue steps, every text colour read at 4.5:1 or more (the accent 3:1) on the background and on the cards. */
  function paletteFrom(accent, steps, dark) {
    const [hue, saturation, value] = hexToHsv(accent);
    const neutral = (spread, bright) => hsvToHex(hue, saturation ? spread : 0, bright);
    const [background, surface, line, presenter] = dark ? [neutral(.45, .12), neutral(.4, .19), neutral(.3, .3), neutral(.5, .07)] : [neutral(.05, .98), '#ffffff', neutral(.12, .82), neutral(.1, .9)];
    const backs = [background, surface];
    const other = step => readableOn(backs, 4.5, (hue + step + 360) % 360, dark ? .55 : .75, dark ? .8 : .5);
    return { '--color-background': background, '--color-surface': surface, '--color-line': line,
      '--color-text': readableOn(backs, 7, hue, dark ? .06 : .55, dark ? .96 : .16), '--color-text-muted': readableOn(backs, 4.5, hue, dark ? .2 : .3, dark ? .7 : .4),
      '--color-accent': readableOn([background], 3, hue, saturation, value), '--color-accent-text': readableOn(backs, 4.5, hue, saturation, value),
      '--color-teal': other(steps[0]), '--color-rose': other(steps[1]), '--color-violet': other(steps[2]), '--color-presenter-background': presenter };
  }
  /** The palette suggestions: the hue steps of the three colours after the accent (teal, rose, violet) for each harmony. */
  const HARMONIES = [['harmony.analogous', [-40, 40, 80]], ['harmony.complementary', [180, 150, 210]], ['harmony.triadic', [120, 240, 180]], ['harmony.split', [150, 210, 90]], ['harmony.square', [90, 180, 270]]];
  /** The font pairings of the theme editor: display font, text font, mono font, title spacing, title width, title size (* = a serif font). */
  const FONT_PAIRINGS = [
    ['Bricolage Grotesque', 'Instrument Sans', 'JetBrains Mono', '-.02em', '100%', '1'],
    ['*Fraunces', 'Hanken Grotesk', 'Spline Sans Mono', '-.01em', '100%', '1'],
    ['*Fraunces', 'Instrument Sans', 'JetBrains Mono', '-.02em', '100%', '1'],
    ['*Newsreader', 'Schibsted Grotesk', 'Red Hat Mono', '-.005em', '100%', '1'],
    ['*Newsreader', '*Literata', 'IBM Plex Mono', '-.01em', '100%', '1'],
    ['Epilogue', '*Literata', 'DM Mono', '-.035em', '100%', '1'],
    ['Archivo', 'Archivo', 'IBM Plex Mono', '-.03em', '112%', '1'],
    ['Archivo', 'Hanken Grotesk', 'Spline Sans Mono', '-.025em', '118%', '.84'],
    ['Big Shoulders Display', 'Commissioner', 'Spline Sans Mono', '.005em', '100%', '1'],
    ['Red Hat Display', 'Red Hat Text', 'Red Hat Mono', '-.03em', '100%', '1'],
  ];
  /** A font pairing as the theme tokens it sets, and its name. */
  function fontPairingTokens([display, body, mono, tracking, stretch, scale]) {
    const stack = name => '"' + name.replace('*', '') + '", ' + (name.startsWith('*') ? 'Georgia, "Times New Roman", serif' : '"Segoe UI", system-ui, sans-serif');
    return { '--font-display': stack(display), '--font-numbers': stack(display), '--font-body': stack(body), '--font-mono': '"' + mono + '", ui-monospace, Consolas, monospace',
      '--title-tracking': tracking, '--display-stretch': stretch, '--title-scale': scale };
  }
  const fontPairingName = ([display, body]) => display.replace('*', '') + (display === body ? '' : ' + ' + body.replace('*', ''));
  /** Whether all three fonts of a pairing are among `families` (the families the page declares; a copy for others keeps only the fonts it uses). */
  function fontPairingAvailable(pairing, families) { return pairing.slice(0, 3).every(name => families.has(name.replace('*', ''))); }
  /** The font families the page's @font-face rules declare, without quotes. */
  function declaredFontFamilies() { return new Set(Array.from(document.fonts || [], face => face.family.replace(/^['"]|['"]$/g, ''))); }

  const themeLibrary = {
    builtIn: { active: null, themes: {} },

    /** Reads the themes from the HTML; a broken THEMES block gives a message instead of failing silently. */
    load() {
      const data = dataBlocks.read('deckThemes', null);   // (a block that cannot be read: dataBlocks.warn names it at start-up, and every save keeps its text)
      if (!data || !data.themes || typeof data.themes !== 'object') {
        this.builtIn = { active: null, themes: {} };
        if (data && !sync.isAudience) showToast(ui('toast.themesBlockBroken'));   // (valid JSON without its "themes")
        return;
      }
      this.builtIn = { active: typeof data.active === 'string' ? data.active : null, themes: data.themes };
    },
    /** Themes saved in this browser, without the ones a built-in theme of the same name replaces. */
    browserThemes() {
      const saved = storage.read(CONFIG.storageKeys.themes) || {};
      const themes = {};
      Object.keys(saved).forEach(name => { if (!this.isBuiltIn(name)) themes[name] = saved[name]; });
      return themes;
    },
    all() { return Object.assign({}, this.browserThemes(), this.builtIn.themes); },
    names() { return Object.keys(this.all()); },
    /** The names of the themes that can be shown (a broken saved theme has none). */
    usableNames() { return this.names().filter(name => name && this.colorsOf(name) && !Array.isArray(this.colorsOf(name))); },
    /** The small slide of a theme tile: a background, "Aa" in the heading font, the accent and four other colours (colours: the theme's tokens, fonts included). */
    demoHtml(colors) {
      colors = Object.assign({}, colorSettings.cssDefaults, colors);
      const colour = token => (isHexColor(colors[token]) ? colors[token] : colorSettings.cssDefaults[token]) || 'transparent';
      const font = typeof colors['--font-display'] === 'string' && /^[\w\s"',.-]+$/.test(colors['--font-display']) ? ' style="font-family: ' + escapeHtml(colors['--font-display']) + '"' : '';
      const line = '<s style="background: ' + colour('--color-text') + '"></s>';
      return '<span class="gallery-demo gallery-theme" aria-hidden="true" style="background: ' + colour('--color-background') + '; color: ' + colour('--color-text') + '"><b' + font + '>A<span style="color: ' + colour('--color-accent') + '">a</span></b>' +
        '<u style="background: ' + colour('--color-accent') + '"></u>' + line + line + '<span>' + ['--color-accent', '--color-teal', '--color-rose', '--color-violet'].map(token => '<i style="background: ' + colour(token) + '"></i>').join('') + '</span></span>';
    },
    /** A theme as a gallery tile (Settings and the editor's themes pane) over its name. attrs: the tile's own attributes, already escaped. */
    tileHtml(name, current, attrs) {
      return galleryTileHtml({ attrs: attrs + ' data-name="' + escapeHtml(name) + '"', name: this.labelOf(name) + (this.isBuiltIn(name) ? '' : ' ' + ui('theme.thisBrowserSuffix')), current, preview: name, demo: this.demoHtml(this.colorsOf(name) || {}) });
    },
    isBuiltIn(name) { return hasOwn(this.builtIn.themes, name); },
    NAME_KEYS: { Dark: 'theme.nameDark', Light: 'theme.nameLight', 'High contrast': 'theme.nameHighContrast', Editorial: 'theme.nameEditorial', Swiss: 'theme.nameSwiss', Boardroom: 'theme.nameBoardroom', Studio: 'theme.nameStudio', Forest: 'theme.nameForest', Nocturne: 'theme.nameNocturne', Launch: 'theme.nameLaunch' },
    /** A theme's name as shown: a built-in name, any other as written. */
    labelOf(name) { return hasOwn(this.NAME_KEYS, name) && this.isBuiltIn(name) ? ui(this.NAME_KEYS[name]) : name; },
    /** True for a theme kept in this browser that is not a built-in one. */
    isInBrowser(name) { return hasOwn(storage.read(CONFIG.storageKeys.themes) || {}, name) && !this.isBuiltIn(name); },
    /** The colours of theme `name`, or null when there is no such theme. */
    colorsOf(name) {
      const themes = this.all();
      return name && hasOwn(themes, name) && themes[name] && typeof themes[name] === 'object' && !Array.isArray(themes[name]) ? themes[name] : null;
    },
    /** Keeps theme `name` with `colors` in this browser. */
    save(name, colors) {
      const themes = storage.read(CONFIG.storageKeys.themes) || {};
      themes[name] = colors;
      storage.write(CONFIG.storageKeys.themes, themes);
    },
    /** Deletes theme `name` from this browser. */
    remove(name) {
      const themes = storage.read(CONFIG.storageKeys.themes) || {};
      delete themes[name];
      storage.write(CONFIG.storageKeys.themes, themes);
    },
  };

  /** Duotone image looks (Image › Look): one SVG filter per look turns an image grey, then maps its dark parts to the
      theme's darkest colour (the background or the text) and its light parts to a theme colour. The filters live in a
      hidden SVG on the page, never in a slide (so the editor never saves it); an image uses one as url(#duotone-teal)
      in --image-look. colorSettings.apply() calls update(), so the looks follow a theme or colour change. */
  const duotone = {
    LOOKS: { teal: '--color-teal', amber: '--color-accent', violet: '--color-violet' },
    /** '#12abef' (or '#1af') as three numbers from 0 to 1. */
    channels(hex) {
      let digits = String(hex || '').replace('#', '');
      if (digits.length === 3) digits = digits.split('').map(digit => digit + digit).join('');
      return [0, 2, 4].map(start => (parseInt(digits.slice(start, start + 2), 16) || 0) / 255);
    },
    /** Writes the duotone picture filters in the colours on screen. */
    update(colors) {
      let svg = document.getElementById('duotoneFilters');
      if (!svg) {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.id = 'duotoneFilters';
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        svg.style.cssText = 'position: absolute; width: 0; height: 0; overflow: hidden; pointer-events: none;';
        (document.body || document.documentElement).appendChild(svg);
      }
      const light = hex => { const [r, g, b] = this.channels(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const dark = light(colors['--color-background']) <= light(colors['--color-text']) ? colors['--color-background'] : colors['--color-text'];
      const shadow = this.channels(dark);
      // grey first (the same weights as the eye's), then each channel from the dark colour (black) to the look's colour (white)
      svg.innerHTML = Object.keys(this.LOOKS).map(name => {
        const bright = this.channels(colors[this.LOOKS[name]]);
        const table = index => shadow[index].toFixed(3) + ' ' + bright[index].toFixed(3);
        return '<filter id="duotone-' + name + '" color-interpolation-filters="sRGB">' +
          '<feColorMatrix type="matrix" values=".2126 .7152 .0722 0 0  .2126 .7152 .0722 0 0  .2126 .7152 .0722 0 0  0 0 0 1 0"/>' +
          '<feComponentTransfer><feFuncR type="table" tableValues="' + table(0) + '"/><feFuncG type="table" tableValues="' + table(1) + '"/><feFuncB type="table" tableValues="' + table(2) + '"/></feComponentTransfer></filter>';
      }).join('');
    },
  };

  /* ---- Colours on screen = CSS defaults, then the active theme, then single picker changes ---- */
  const colorSettings = {
    cssDefaults: {},      // token -> colour from CSS section 2, read at start-up

    /** Reads the CSS's own colours once, then applies the saved theme and colours. */
    init() {
      root.style.removeProperty('--color-background');   // (the first paint's colour, shell/stage-start: the defaults are the CSS's own)
      COLOR_SETTINGS.forEach(({ token }) => {
        this.cssDefaults[token] = getComputedStyle(root).getPropertyValue(token).trim();
      });
      this.apply();
      if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {   // (Match the system: the device changed mode, the colours follow at once)
        if (!this.auto()) return;
        this.apply();
        if (settingsPanel.isOpen()) settingsPanel.render();
        updatePresenterView();
      });
    },
    trialLook: null,   // what a try-out shows ({ storage key: value }), in memory only; a real choice drops it
    /** A theme setting as the screen shows it: the try-out's, else the stored one. */
    read(key) { return this.trialLook && key in this.trialLook ? this.trialLook[key] : storage.read(key); },
    /** Keeps a theme setting, or only holds it for the try-out. */
    write(key, value) { if (this.trial) this.trialLook[key] = value; else { storage.write(key, value); this.tell(); } },
    telling: false,
    /** The look as kept here, one entry a storage key. */
    kept() { const keys = CONFIG.storageKeys; return Object.fromEntries([keys.colors, keys.theme, keys.themes, keys.themeAuto].map(key => [key, storage.read(key)])); },
    /** Sends the look to the other window once the change is complete: a file opened from disk or blocked storage gives it no storage event. */
    tell() {
      if (this.telling || sync.applyingRemoteMessage) return;
      this.telling = true;
      queueMicrotask(() => { this.telling = false; sendToPeer('look', this.kept()); });
    },
    /** The look the other window sent. */
    take(look) {
      Object.entries(look || {}).forEach(([key, value]) => { if (JSON.stringify(storage.read(key) ?? null) !== JSON.stringify(value ?? null)) storage.write(key, value ?? null); });
      this.apply();
      if (settingsPanel.isOpen()) settingsPanel.render();
    },
    /** Before a change: a real choice ends the try-out, so it starts from the stored settings. */
    choose() { if (!this.trial) this.trialLook = null; },
    overrides() { return this.read(CONFIG.storageKeys.colors) || {}; },
    hasOverrides() { return Object.keys(this.overrides()).length > 0; },
    /** "Match the system": the light and the dark theme this browser follows ({ light, dark }), or null while a single theme is chosen. */
    auto() {
      const kept = this.read(CONFIG.storageKeys.themeAuto);
      return kept && themeLibrary.colorsOf(kept.light) && themeLibrary.colorsOf(kept.dark) ? { light: kept.light, dark: kept.dark } : null;
    },
    /** True while the device asks for dark colours (prefers-color-scheme). */
    systemDark() { return !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); },
    /** True when theme `name` shows a dark page: a theme without a #rrggbb background shows the style sheet's own. */
    isDarkTheme(name) {
      const background = (themeLibrary.colorsOf(name) || {})['--color-background'];
      return isDarkColor(isHexColor(background) ? background : this.cssDefaults['--color-background']);
    },
    /** Match the system on: the theme for the device's mode now; off: the theme on screen now stays as the chosen one. */
    setAuto(on) {
      this.choose();
      if (!on) { const name = this.activeThemeName(); this.write(CONFIG.storageKeys.themeAuto, null); if (name) this.write(CONFIG.storageKeys.theme, name); this.apply(); return; }
      const now = this.activeThemeName(), usable = themeLibrary.usableNames(), side = dark => (now && this.isDarkTheme(now) === dark ? now : usable.find(name => name === (dark ? 'Dark' : 'Light')) || usable.find(name => this.isDarkTheme(name) === dark) || now);
      this.write(CONFIG.storageKeys.themeAuto, { light: side(false), dark: side(true) });
      this.write(CONFIG.storageKeys.colors, null);
      this.apply();
    },
    /** Match the system on: theme `name` becomes the light or the dark side, whichever kind it is. */
    chooseSide(name) {
      this.choose();
      const kept = this.auto();
      if (!kept || !themeLibrary.colorsOf(name)) return;
      kept[this.isDarkTheme(name) ? 'dark' : 'light'] = name;
      this.write(CONFIG.storageKeys.themeAuto, kept);
      this.write(CONFIG.storageKeys.colors, null);
      this.apply();
    },
    /** The theme chosen in this browser (while matching the system: the one for the device's mode), else the "active" theme of the HTML. */
    activeThemeName() {
      const kept = this.auto();
      if (kept) return this.systemDark() ? kept.dark : kept.light;
      const chosen = this.read(CONFIG.storageKeys.theme);
      if (themeLibrary.colorsOf(chosen)) return chosen;
      return themeLibrary.colorsOf(themeLibrary.builtIn.active) ? themeLibrary.builtIn.active : null;
    },
    /** All ten colours as they are on screen now. */
    current() {
      const colors = Object.assign({}, this.cssDefaults, themeLibrary.colorsOf(this.activeThemeName()) || {}, this.overrides());
      const result = {};
      COLOR_SETTINGS.forEach(({ token }) => { result[token] = isHexColor(colors[token]) ? colors[token].toLowerCase() : this.cssDefaults[token]; });
      return result;
    },
    valueOf(token) { return this.current()[token]; },
    /** The active theme's look (fonts, corners, titles) with the changes made in Settings: only the tokens it sets, each checked. */
    look() {
      const theme = themeLibrary.colorsOf(this.activeThemeName()) || {}, picked = this.overrides();
      const darker = ['--color-accent', '--color-background', '--color-surface'].some(token => hasOwn(picked, token));   // (an accent, background or surface picked in Settings: the theme's darker accent no longer matches)
      const look = {}, now = this.current();
      THEME_STYLE_TOKENS.forEach(token => {
        const value = hasOwn(picked, token) ? picked[token] : token === '--color-accent-text' && darker ? readableOn([now['--color-background'], now['--color-surface']], 4.5, ...hexToHsv(now['--color-accent'])) : theme[token];
        if (isStyleValue(token, value)) look[token] = value;
      });
      return look;
    },
    /** The colours on screen and the theme's look: what a saved, exported or copied theme holds. */
    currentWithLook() { return Object.assign({}, this.look(), this.current()); },
    /** Puts the colours on the page, and tells the browser whether the page is dark or light (scrollbars, pickers). */
    apply() {
      const colors = this.current();
      COLOR_SETTINGS.forEach(({ token }) => {
        if (colors[token] === this.cssDefaults[token]) root.style.removeProperty(token);
        else root.style.setProperty(token, colors[token]);
      });
      root.style.colorScheme = isDarkColor(colors['--color-background']) ? 'dark' : 'light';
      if (!this.trial) { let bar = document.head.querySelector('meta[name="theme-color"]'); if (!bar) { bar = document.createElement('meta'); bar.name = 'theme-color'; document.head.appendChild(bar); } bar.content = barColour(colors['--color-background']); }   // (the phone browser's bar takes the slide's background)
      root.dataset.theme = this.activeThemeName() || '';   // (the theme's name on <html>: CSS fine-tunes one theme, e.g. Swiss has flat cards)
      Object.entries(inkOnFills(colors)).forEach(([token, value]) => root.style.setProperty(token, value));
      const look = this.look();   // the theme's fonts and shapes (a theme without them: the CSS's own)
      THEME_STYLE_TOKENS.forEach(token => { if (hasOwn(look, token)) root.style.setProperty(token, look[token]); else root.style.removeProperty(token); });
      // the editor's neutral chrome keeps the theme's accent where it reads on it (3:1; small text 4.5:1), else a neutral blue
      const chrome = isDarkColor(colors['--color-background']) ? ['#16191e', '#6ea8ff'] : ['#f4f5f7', '#1d5fd0'], accentOn = (colour, ratio) => hexContrast(colour, chrome[0]) >= ratio ? colour : chrome[1];
      Object.entries(panelColors(colors, isHexColor(look['--color-accent-text']) ? look['--color-accent-text'] : colors['--color-accent'])).forEach(([token, value]) => root.style.setProperty(token, value));
      if (!this.trial) {
        root.style.setProperty('--chrome-scheme', root.style.colorScheme);
        const chromeAccent = accentOn(colors['--color-accent'], 3);
        root.style.setProperty('--chrome-accent', chromeAccent);
        root.style.setProperty('--chrome-ink', [colors['--color-background'], colors['--color-text'], '#000000', '#ffffff'].find(ink => hexContrast(ink, chromeAccent) >= 4.5) || '#000000');   // (the words on a filled button of the editor: the theme's own ink where it reads)
        root.style.setProperty('--chrome-accent-text', accentOn(isHexColor(look['--color-accent-text']) ? look['--color-accent-text'] : colors['--color-accent'], 4.5));
      }
      // a colour or theme chosen in this browser: its background is kept for the very first paint of the next start (the script at the top of the stage)
      if (!this.trial && !this.trialLook) {
        const chosen = storage.read(CONFIG.storageKeys.theme) || this.hasOverrides() || this.auto();
        storage.write(CONFIG.storageKeys.backdrop, chosen ? colors['--color-background'] : null);
      }
      runSafely('duotone', () => duotone.update(colors));   // the duotone image looks in these colours
      slideComponents.measureAgain();   // (other fonts or title sizes: the slide on screen fits its cover title again now, the others when they come or in free moments)
    },
    /** Changes colours or look tokens ({ token: value }) on top of the theme. */
    set(values) {
      this.choose();
      const overrides = Object.assign(this.overrides(), values);
      if (!hasOwn(values, '--color-accent-text') && ['--color-accent', '--color-background', '--color-surface'].some(token => hasOwn(values, token))) delete overrides['--color-accent-text'];
      this.write(CONFIG.storageKeys.colors, overrides);
      this.apply();
    },
    /** Shows changes ({ token: value }) or a theme (its name) without keeping them: the function it returns puts the theme, colours and fonts back. */
    tryOut(values) {
      const look = this.trialLook = {};
      this.trial = true;   // (a try-out writes nothing and leaves the editor's own colours alone: apply skips the --chrome-* ones)
      try {
        if (typeof values === 'string') this.useTheme(values); else this.set(values);
      } finally { this.trial = false; }
      return () => {
        if (this.trialLook !== look) return;   // (a real choice, or a newer try-out, took its place)
        this.trialLook = null;
        this.apply();
      };
    },
    /** Uses theme `name` without single colour changes. */
    useTheme(name) {
      this.choose();
      this.write(CONFIG.storageKeys.themeAuto, null);   // (a theme picked by name is one theme: Match the system goes off)
      this.write(CONFIG.storageKeys.theme, name);
      this.write(CONFIG.storageKeys.colors, null);   // a theme starts without single changes
      this.apply();
    },
    /** Back to the theme the HTML file starts with. */
    reset() {
      this.choose();
      this.write(CONFIG.storageKeys.themeAuto, null);
      this.write(CONFIG.storageKeys.colors, null);
      this.write(CONFIG.storageKeys.theme, null);
      this.apply();
    },
  };

  /** The custom properties of theme `name` as one element would need them (its colours, the ink on its fills, its fonts and shapes): a picture of a slide in that theme beside the one in use (round 305); null for no such theme. */
  function themeTokensOf(name) {
    const theme = themeLibrary.colorsOf(name);
    if (!theme) return null;
    const colors = Object.assign({}, colorSettings.cssDefaults), tokens = {};
    COLOR_SETTINGS.forEach(({ token }) => { if (isHexColor(theme[token])) colors[token] = theme[token]; tokens[token] = colors[token]; });
    tokens['--color-accent-text'] = isHexColor(theme['--color-accent-text']) ? theme['--color-accent-text'] : colors['--color-accent'];
    Object.assign(tokens, inkOnFills(colors));
    THEME_STYLE_TOKENS.forEach(token => { if (token !== '--color-accent-text' && isStyleValue(token, theme[token])) tokens[token] = theme[token]; });
    return tokens;
  }

  /** A slide on a colour background: its words in whichever of the text and background colours reads better on that colour; when neither
      reaches 4.5:1, black or white. Returns { '--ink-on-accent': ..., '--paper-on-accent': ..., ... } for the four fills. */
  function inkOnFills(colors) {
    const tokens = {};
    ['accent', 'teal', 'violet', 'rose'].forEach(name => {
      const fill = colors['--color-' + name], text = colors['--color-text'], paper = colors['--color-background'];
      let ink = hexContrast(text, fill) > hexContrast(paper, fill) ? text : paper;
      if (hexContrast(ink, fill) < 4.5) ink = hexContrast('#000000', fill) >= hexContrast('#ffffff', fill) ? '#000000' : '#ffffff';
      tokens['--ink-on-' + name] = ink;
      tokens['--paper-on-' + name] = ink === '#000000' ? '#ffffff' : ink === '#ffffff' ? '#000000' : ink === text ? paper : text;
    });
    return tokens;
  }

  /* ---- Print on white (Settings): a dark theme prints nearly all ink, so the printed pages can take light colours ----
     Kept in this browser per kind: slides and handout (both default on). The colours come from the active theme's light
     variant (a theme named "<name> light"), else the Light theme, else a plain light set; the page itself is white. */
  const PLAIN_LIGHT = { '--color-background': '#ffffff', '--color-surface': '#ffffff', '--color-line': '#c9d6d8', '--color-text': '#0f2a31', '--color-text-muted': '#4f6b70',
    '--color-accent': '#c27400', '--color-accent-text': '#925b05', '--color-teal': '#0f736b', '--color-rose': '#ae4239', '--color-violet': '#5b4cc4', '--color-presenter-background': '#e3eaea' };
  const printOnWhite = {
    DEFAULTS: { slides: true, handout: true },
    /** Whether `kind` ('slides' or 'handout') prints on white in this browser. */
    isOn(kind) {
      const saved = storage.read(CONFIG.storageKeys.printWhite);
      return saved && typeof saved[kind] === 'boolean' ? saved[kind] : this.DEFAULTS[kind] === true;
    },
    /** Keeps the choice for `kind`. */
    set(kind, on) {
      const saved = Object.assign({}, storage.read(CONFIG.storageKeys.printWhite) || {});
      saved[kind] = !!on;
      storage.write(CONFIG.storageKeys.printWhite, saved);
    },
    /** The light theme to print with: the active theme's light variant, else Light, else PLAIN_LIGHT. */
    lightColors() {
      const active = (colorSettings.activeThemeName() || '').toLowerCase(), names = Object.keys(themeLibrary.all());
      const light = name => { const colors = themeLibrary.colorsOf(name); return colors && isHexColor(colors['--color-background']) && !isDarkColor(colors['--color-background']) ? colors : null; };
      const pick = [active + ' light', active + ' (light)', 'light'].map(wanted => names.find(name => name.toLowerCase() === wanted)).find(name => name && light(name));
      return pick ? light(pick) : PLAIN_LIGHT;
    },
    /** The custom properties that put the printed pages on white ({ token: value }), or null when the slides are light already. */
    tokens() {
      const now = colorSettings.current();
      if (!isDarkColor(now['--color-background'])) return null;
      const theme = this.lightColors(), colors = {};
      COLOR_SETTINGS.forEach(({ token }) => { colors[token] = isHexColor(theme[token]) ? theme[token].toLowerCase() : PLAIN_LIGHT[token]; });
      colors['--color-background'] = '#ffffff';
      const tokens = Object.assign({}, colors, inkOnFills(colors));
      tokens['--color-accent-text'] = isHexColor(theme['--color-accent-text']) ? theme['--color-accent-text'] : readableOn(['#ffffff', colors['--color-surface']], 4.5, ...hexToHsv(colors['--color-accent']));
      tokens['--color-on-rose'] = '#ffffff';
      tokens['--color-diagram-line'] = 'color-mix(in srgb, ' + colors['--color-text'] + ' 62%, #ffffff)';
      return tokens;
    },
  };

  /** True for a dark #rrggbb colour (relative brightness below one half). */
  function isDarkColor(hex) {
    const value = parseInt(String(hex).replace('#', ''), 16);
    const brightness = (0.299 * ((value >> 16) & 255) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255)) / 255;
    return brightness < 0.5;
  }

