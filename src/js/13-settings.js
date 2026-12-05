//@ Section 13: themes, colours, files, export formats, import, COPY_POLICY (what stays private).
//@ uses: CONFIG, storage, hasOwn, root, timePlan, showToast, COLOR_SETTINGS, deck (from 01-config, 03-helpers, 02-state, 10-timer-rehearsals, 17-editor-core, 05-sync)
//@ where: shared
  /* ===========================================================================
     13. SETTINGS PANEL: THEMES, TIME PLAN, EXPORT AND IMPORT (gear button or S)
     Saved in this browser (localStorage). A change in one window reaches the
     other window through the browser's "storage" event. Export and import use
     JSON files with a "type" field; the realized times also export as CSV.
     =========================================================================== */

  /* ---- Themes: named sets of the ten colour tokens ----
     Built-in themes live in the HTML (<script id="deckThemes">). Themes you save or import are
     kept in this browser. A built-in theme always wins over a browser theme with the same name.
     "Save a copy with these settings" writes all of them into a new file. */
  const isHexColor = value => /^#[0-9a-f]{6}$/i.test(String(value));
  /** A safe value for a theme's look (THEME_STYLE_TOKENS): a font list in plain words, or a number (with em or %). */
  const isStyleValue = (token, value) => typeof value === 'string' && value.length <= 200 &&
    (token === '--color-accent-text' ? isHexColor(value) : token.startsWith('--font-') ? /^[\w\s"',.-]+$/.test(value) : token === '--title-scale' ? /^\d*\.?\d+$/.test(value) && Number(value) >= .5 && Number(value) <= 1.5 : /^-?\d*\.?\d+(em|%)?$/.test(value));
  const RESERVED_NAMES = ['__proto__', 'constructor', 'prototype'];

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

  const themeLibrary = {
    builtIn: { active: null, themes: {} },

    /** Reads the themes from the HTML; a broken THEMES block gives a message instead of failing silently. */
    load() {
      let data = null;
      try {
        data = JSON.parse(byId('deckThemes').textContent);
      } catch (e) {
        console.warn('The THEMES block (deckThemes) is not valid JSON.', e);
      }
      if (!data || typeof data !== 'object' || !data.themes || typeof data.themes !== 'object') {
        this.builtIn = { active: null, themes: {} };
        if (!sync.isAudience) showToast(ui('toast.themesBlockBroken'));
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
    /** A theme's name as shown: a built-in name in the interface language (Dark: Donker, Sombre), any other as written. */
    labelOf(name) { return hasOwn(this.NAME_KEYS, name) && this.isBuiltIn(name) ? ui(this.NAME_KEYS[name]) : name; },
    isInBrowser(name) { return hasOwn(storage.read(CONFIG.storageKeys.themes) || {}, name) && !this.isBuiltIn(name); },
    colorsOf(name) {
      const themes = this.all();
      return name && hasOwn(themes, name) && themes[name] && typeof themes[name] === 'object' ? themes[name] : null;
    },
    save(name, colors) {
      const themes = storage.read(CONFIG.storageKeys.themes) || {};
      themes[name] = colors;
      storage.write(CONFIG.storageKeys.themes, themes);
    },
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

    init() {
      root.style.removeProperty('--color-background');   // (the first paint's colour, shell/stage-start: the defaults are the CSS's own)
      COLOR_SETTINGS.forEach(({ token }) => {
        this.cssDefaults[token] = getComputedStyle(root).getPropertyValue(token).trim();
      });
      this.apply();
    },
    overrides() { return storage.read(CONFIG.storageKeys.colors) || {}; },
    hasOverrides() { return Object.keys(this.overrides()).length > 0; },
    /** The theme chosen in this browser, else the "active" theme of the HTML. */
    activeThemeName() {
      const chosen = storage.read(CONFIG.storageKeys.theme);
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
      // a slide on a colour background: its words in whichever of the text and background colours reads better on that colour; when neither reaches 4.5:1, black or white
      ['accent', 'teal', 'violet', 'rose'].forEach(name => {
        const fill = colors['--color-' + name], text = colors['--color-text'], paper = colors['--color-background'];
        let ink = hexContrast(text, fill) > hexContrast(paper, fill) ? text : paper;
        if (hexContrast(ink, fill) < 4.5) ink = hexContrast('#000000', fill) >= hexContrast('#ffffff', fill) ? '#000000' : '#ffffff';
        root.style.setProperty('--ink-on-' + name, ink);
        root.style.setProperty('--paper-on-' + name, ink === '#000000' ? '#ffffff' : ink === '#ffffff' ? '#000000' : ink === text ? paper : text);
      });
      const look = this.look();   // the theme's fonts and shapes (a theme without them: the CSS's own)
      THEME_STYLE_TOKENS.forEach(token => { if (hasOwn(look, token)) root.style.setProperty(token, look[token]); else root.style.removeProperty(token); });
      // the editor's neutral chrome keeps the theme's accent where it reads on it (3:1; small text 4.5:1), else a neutral blue
      const chrome = isDarkColor(colors['--color-background']) ? ['#16191e', '#6ea8ff'] : ['#f4f5f7', '#1d5fd0'], accentOn = (colour, ratio) => hexContrast(colour, chrome[0]) >= ratio ? colour : chrome[1];
      if (!this.trial) {
        root.style.setProperty('--chrome-scheme', root.style.colorScheme);
        root.style.setProperty('--chrome-accent', accentOn(colors['--color-accent'], 3));
        root.style.setProperty('--chrome-accent-text', accentOn(isHexColor(look['--color-accent-text']) ? look['--color-accent-text'] : colors['--color-accent'], 4.5));
      }
      // a colour or theme chosen in this browser: its background is kept for the very first paint of the next start (the script at the top of the stage)
      const chosen = storage.read(CONFIG.storageKeys.theme) || this.hasOverrides();
      storage.write(CONFIG.storageKeys.backdrop, chosen ? colors['--color-background'] : null);
      runSafely('duotone', () => duotone.update(colors));   // the duotone image looks in these colours
      fitHeroTitles(stage);   // (other fonts or title sizes: the cover title fits again)
    },
    /** Changes colours or look tokens ({ token: value }) on top of the theme. */
    set(values) {
      const overrides = Object.assign(this.overrides(), values);
      if (!hasOwn(values, '--color-accent-text') && ['--color-accent', '--color-background', '--color-surface'].some(token => hasOwn(values, token))) delete overrides['--color-accent-text'];
      storage.write(CONFIG.storageKeys.colors, overrides);
      this.apply();
    },
    /** Shows changes ({ token: value }) or a theme (its name) without keeping them: the function it returns puts the theme, colours and fonts back. */
    tryOut(values) {
      const keys = [CONFIG.storageKeys.theme, CONFIG.storageKeys.colors], before = keys.map(key => storage.read(key));
      this.trial = true;   // (a try-out leaves the editor's own colours alone: apply skips the --chrome-* ones)
      if (typeof values === 'string') this.useTheme(values); else this.set(values);
      this.trial = false;
      return () => { keys.forEach((key, at) => storage.write(key, before[at])); this.apply(); };
    },
    useTheme(name) {
      storage.write(CONFIG.storageKeys.theme, name);
      storage.write(CONFIG.storageKeys.colors, null);   // a theme starts without single changes
      this.apply();
    },
    /** Back to the theme the HTML file starts with. */
    reset() {
      storage.write(CONFIG.storageKeys.colors, null);
      storage.write(CONFIG.storageKeys.theme, null);
      this.apply();
    },
  };

  /** true for a dark #rrggbb colour (relative brightness below one half). */
  function isDarkColor(hex) {
    const value = parseInt(String(hex).replace('#', ''), 16);
    const brightness = (0.299 * ((value >> 16) & 255) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255)) / 255;
    return brightness < 0.5;
  }

  /* ---- Files: download and pick ---- */

  /** Lets the browser download `content` (text or bytes) as a file. */
  function downloadFile(fileName, content, mimeType) {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  /** "presentation-time-plan-2026-11-19-1432.json" */
  function exportFileName(kind, extension) {
    const now = new Date();
    const pad = number => String(number).padStart(2, '0');
    const stamp = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
    return CONFIG.exportFilePrefix + '-' + kind + '-' + stamp + '.' + extension;
  }

  /** "1 min 06 s": readable, and Excel keeps it as text (it would read "1:06" as 1 hour 6 minutes). */
  function formatForSpreadsheet(seconds) {
    const sign = seconds < 0 ? '-' : '';
    const rounded = Math.abs(Math.round(seconds));
    return sign + Math.floor(rounded / 60) + ' min ' + String(rounded % 60).padStart(2, '0') + ' s';
  }

  /* ---- Export formats ----
     Every exported JSON file has a "type", so Import knows what it is. */

  /** { type: 'presentation-time-plan', slides: [{ name, title, seconds }] } */
  function buildTimePlanExport() {
    return {
      type: 'presentation-time-plan',
      version: 1,
      presentation: DEFAULT_TITLE,
      exportedAt: new Date().toISOString(),
      totalSeconds: timePlan.totalMs() / 1000,
      slides: scenes.slice(0, mainSlideCount).map((scene, index) => ({ name: scene.dataset.name, title: titleOf(scene), seconds: timePlan.seconds[index] })),   // backup slides are not in the plan
    };
  }

  /** Planned against realized time per slide, from the presenter view timer.
      The slide on screen is still running, so it is marked "in progress". */
  function buildRunReport() {
    const marginSeconds = CONFIG.pace.slideMarginMs / 1000;
    const slides = scenes.slice(0, mainSlideCount).map((scene, index) => {   // backup slides are not in the report
      const plannedSeconds = timePlan.seconds[index];
      const actualSeconds = presenterTimer.initialized ? Math.round(paceTracker.spentOn(index) / 1000) : 0;
      let status = 'on time';
      if (actualSeconds === 0) status = 'not timed';
      else if (index === state.currentIndex) status = 'in progress';
      else if (actualSeconds > plannedSeconds + marginSeconds) status = 'longer';
      else if (actualSeconds < plannedSeconds - marginSeconds) status = 'shorter';
      return {
        number: index + 1, name: scene.dataset.name, title: titleOf(scene),
        plannedSeconds, actualSeconds, differenceSeconds: actualSeconds - plannedSeconds, status,
      };
    });
    const timed = slides.filter(slide => slide.actualSeconds > 0);
    const sum = (list, field) => list.reduce((total, slide) => total + slide[field], 0);
    return {
      type: 'presentation-run-report',
      version: 1,
      presentation: DEFAULT_TITLE,
      exportedAt: new Date().toISOString(),
      totals: {
        plannedSeconds: sum(slides, 'plannedSeconds'),
        actualSeconds: sum(slides, 'actualSeconds'),
        plannedSecondsOfTimedSlides: sum(timed, 'plannedSeconds'),   // compare like with like
        timedSlides: timed.length,
      },
      slides,
    };
  }

  /** The run report as a table for Excel: tab-separated UTF-16 with a byte-order mark, which every
      Excel language opens correctly (accents included). The (s) columns are numbers you can sum. */
  function runReportToSpreadsheet(report) {
    const cell = text => String(text).replace(/[\t\r\n]+/g, ' ');
    const rows = [['Slide', 'Title', 'Planned (s)', 'Actual (s)', 'Difference (s)', 'Planned', 'Actual', 'Difference', 'Status']];
    report.slides.forEach(slide => {
      const timed = slide.actualSeconds > 0;
      rows.push([slide.number, slide.title, slide.plannedSeconds, slide.actualSeconds, timed ? slide.differenceSeconds : '',
        formatForSpreadsheet(slide.plannedSeconds), formatForSpreadsheet(slide.actualSeconds), timed ? formatForSpreadsheet(slide.differenceSeconds) : '', slide.status]);
    });
    const totals = report.totals;
    const difference = totals.actualSeconds - totals.plannedSecondsOfTimedSlides;
    rows.push(['', 'Total (timed slides)', totals.plannedSecondsOfTimedSlides, totals.actualSeconds, difference,
      formatForSpreadsheet(totals.plannedSecondsOfTimedSlides), formatForSpreadsheet(totals.actualSeconds), formatForSpreadsheet(difference), totals.timedSlides + ' slides']);
    const text = rows.map(row => row.map(cell).join('\t')).join('\r\n') + '\r\n';
    const bytes = new Uint16Array(text.length + 1);   // UTF-16 little-endian, starting with the byte-order mark
    bytes[0] = 0xFEFF;
    for (let i = 0; i < text.length; i++) bytes[i + 1] = text.charCodeAt(i);
    return bytes;
  }

  /** { type: 'presentation-theme', name, colors } with the colours on screen now. */
  function buildThemeExport() {
    const name = colorSettings.hasOverrides() || !colorSettings.activeThemeName() ? 'Custom' : colorSettings.activeThemeName();
    return { type: 'presentation-theme', version: 1, name, colors: colorSettings.currentWithLook() };
  }

  /* ---- Using realized times as the plan ---- */

  /** Realized seconds per slide name that are worth keeping: finished slides of at least
      CONFIG.pace.minimumRealizedSeconds (the slide on screen is still running, so it is skipped). */
  function realizedSecondsByName(report) {
    const secondsByName = {};
    report.slides.forEach(slide => {
      if (slide.status === 'in progress' || slide.status === 'not timed') return;
      if (slide.actualSeconds >= CONFIG.pace.minimumRealizedSeconds) secondsByName[slide.name] = slide.actualSeconds;
    });
    return secondsByName;
  }

  /** Sets the plan from { slide name -> seconds }; returns how many slides matched. */
  function applyPlanSeconds(secondsByName) {
    let matched = 0;
    scenes.forEach((scene, index) => {
      if (!hasOwn(secondsByName, scene.dataset.name)) return;
      const seconds = Number(secondsByName[scene.dataset.name]);
      if (Number.isFinite(seconds) && seconds >= 0 && seconds < 36000) {
        timePlan.set(index, Math.round(seconds));
        matched++;
      }
    });
    return matched;
  }

  /* ---- Import: one button, the file's "type" decides what happens ---- */

  function slidesOf(data) {
    if (!Array.isArray(data.slides)) throw new Error('the file has no list of slides');
    return data.slides.filter(slide => slide && typeof slide === 'object' && typeof slide.name === 'string');
  }

  function importTimePlan(data) {
    const secondsByName = {};
    slidesOf(data).forEach(slide => { secondsByName[slide.name] = slide.seconds; });
    return ui('import.timePlan', { count: applyPlanSeconds(secondsByName) });
  }

  /** A realized-times file: its real times become the plan (short or untimed slides keep their time). */
  function importRunReport(data) {
    const report = { slides: slidesOf(data).map(slide => Object.assign({}, slide, { actualSeconds: Number(slide.actualSeconds) || 0 })) };
    return ui('import.runReport', { count: applyPlanSeconds(realizedSecondsByName(report)) });
  }

  function importTheme(data) {
    if (!data.colors || typeof data.colors !== 'object') throw new Error('the file has no colours');
    if (colorSettings.hasOverrides() && !askToConfirm(ui('confirm.importThemeLosesColours'))) return ui('import.cancelled');
    const colors = {};
    let missing = 0;
    COLOR_SETTINGS.forEach(({ token }) => {
      const value = data.colors[token];
      if (isHexColor(value)) colors[token] = value.toLowerCase();
      else { colors[token] = colorSettings.cssDefaults[token]; missing++; }
    });
    THEME_STYLE_TOKENS.forEach(token => { if (isStyleValue(token, data.colors[token])) colors[token] = data.colors[token]; });   // (its fonts and shapes)
    let name = cleanThemeName(data.name, ui('theme.importedName'));
    if (themeLibrary.isBuiltIn(name)) name += ' ' + ui('theme.importedSuffix');
    const replaced = themeLibrary.isInBrowser(name);
    themeLibrary.save(name, colors);
    colorSettings.useTheme(name);
    return ui('import.theme', { name }) + (replaced ? ' ' + ui('import.themeReplaced') : '') +
      (missing ? ', ' + ui('import.themeMissingColours', { count: missing }) : '');
  }

  const IMPORTERS = { 'presentation-time-plan': importTimePlan, 'presentation-run-report': importRunReport, 'presentation-theme': importTheme, 'presentation-texts': importTexts };

  async function importFile(file) {
    try {
      const data = JSON.parse(await file.text());
      const type = data && typeof data === 'object' ? data.type : null;
      if (!hasOwn(IMPORTERS, type)) {
        showToast(ui('toast.importNotRecognized', { file: file.name }));
        return;
      }
      showToast(ui('toast.imported', { what: IMPORTERS[type](data) }));
    } catch (error) {
      showToast(ui('toast.importFailed', { file: file.name, error: error.message }));
    }
    settingsPanel.render();
    updatePresenterView();
  }

  /* ---- Save a copy of the whole presentation with the settings written into it ----
     The page keeps the HTML as it was loaded (originalHtml()). The copy gets the current time plan
     as data-estimate values, all themes in the THEMES block, the spotlight settings as data-spotlight
     on the deck, the changed slide texts in the slides themselves, the interface texts in their
     block, and a new deck id, so the browser starts the copy with exactly these values instead of
     settings saved for the original. */
  function buildPresentationCopy() {
    const copy = new DOMParser().parseFromString(originalHtml(), 'text/html');
    applySlideSettingsTo(copy);
    applyGlobalSettingsTo(copy);
    giveNewDeckId(copy);
    return serializeDocument(copy);
  }

  /** The settings of single slides, kept in this browser, written into `copy`: time plan (only the times
      this browser changed), changed texts, swapped images. Running it twice changes nothing more. */
  function applySlideSettingsTo(copy) {
    const savedTimes = storage.read(CONFIG.storageKeys.estimates) || {};
    copy.querySelectorAll('section.scene[data-name]').forEach(section => {
      const seconds = savedTimes[section.getAttribute('data-name')];
      if (Number.isFinite(seconds)) section.setAttribute('data-estimate', seconds);
    });
    slideTexts.writeInto(copy);
    imageSwaps.writeInto(copy);
  }

  /** The settings of the whole presentation written into `copy`: all themes (the one on screen as "active"),
      the spotlight settings and the interface texts. */
  function applyGlobalSettingsTo(copy, themeName) {
    const themesBlock = copy.getElementById('deckThemes');
    const interfaceTextsBlock = copy.getElementById('deckUiTexts');
    const copyDeck = copy.getElementById('deck');
    if (!themesBlock || !copyDeck || !interfaceTextsBlock) throw new Error(ui('error.copyBlocksMissing'));
    const themes = themeLibrary.all();
    let active = colorSettings.activeThemeName();
    if (themeName && hasOwn(themes, themeName)) {   // New presentation: the theme chosen in the window starts the deck
      active = themeName;
    } else if (colorSettings.hasOverrides() || !active) {
      active = 'Custom';
      for (let n = 2; hasOwn(themes, active); n++) active = 'Custom ' + n;   // never replace an existing theme
      themes[active] = colorSettings.currentWithLook();
    }
    const json = JSON.stringify({ active, themes }, null, 2).replace(/</g, '\\u003c');   // never closes the <script> by accident
    themesBlock.textContent = '\n' + json + '\n';
    copyDeck.setAttribute('data-spotlight', JSON.stringify(spotlightSettings.current()));
    const startColors = themeName && hasOwn(themes, themeName) && isHexColor((themes[themeName] || {})['--color-background']) ? themes[themeName] : colorSettings.current();
    copyDeck.setAttribute('data-backdrop', startColors['--color-background']);   // (the first paint of the copy: the script at the top of the stage)
    interfaceTextsBlock.textContent = '\n' + JSON.stringify(interfaceTexts.merged(), null, 2).replace(/</g, '\\u003c') + '\n';
  }

  /* ---- What stays private (round 37A): ONE table of the private things and the copies they must not reach ----
     A copy is made for a named destination; serialize and New presentation both run applyCopyPolicy on the copy BEFORE the unused
     files are dropped, so a recording, a table or a block that leaves the copy takes its files with it. Destinations:
       view (no editor: also review and narrated copies), share (view without review: no review ids), noPresenter, slidesOnly (no speaker
       notes: also review and narrated), preview (Play from here), new (New presentation: a fresh deck that keeps only theme and layouts).
     A row: [destinations that drop it, kind, what]. 'attr' takes the attributes off every element (the deck too), 'json' empties a data
     block (or, 'empty', clears a text block), 'remove' takes out the elements of a selector, 'texts' drops the interface texts whose key starts with one of the prefixes. */
  const COPY_POLICY = [
    ['view slidesOnly noPresenter preview new', 'attr', 'data-rehearsal-audio'],   // (the author's own voice recordings)
    ['view slidesOnly noPresenter new', 'attr', 'data-cues data-speaker-roles'],   // (production cues are private like the speaker notes)
    ['new', 'attr', 'data-routes data-talk-minutes data-optional-chapters'],   // (the talk versions and length belong to the old slides)
    ['view', 'attr', 'data-editor-note data-editor-note-done data-review-ids data-editor-home data-editor-guides'],   // (notes and comments for the editor)
    ['share', 'attr', 'data-rid data-rid-next'],   // (the ids that tie a review comment to its element: only a copy for review carries them)
    ['view new', 'attr', 'data-from-table data-from-column data-from-row data-block'],   // (the marks that link a slide to a data table or a block)
    ['view slidesOnly preview', 'attr', 'data-sample data-samples'],   // (example-text marks only matter to the editor)
    ['slidesOnly', 'attr', 'data-note-step data-speaker'],   // (who presents which chapter is for the presenters, not for a copy without notes)
    ['view new', 'json', 'deckTables deckBlocks'],
    ['new', 'json', 'deckAnimations'],
    ['new', 'empty', 'deckCustomJs'],   // (the presentation's own program belongs to the old deck: its slides' scripts go with their slides)
    ['view', 'remove', 'template#slideTemplates'],
    ['slidesOnly', 'remove', '.speaker-notes'],
    ['view', 'texts', 'editor. cmd. fx.set. fx.hint.'],   // (shared texts, like the chart kinds of the reading view, have other keys)
  ];

  /** The fonts block of a copy to share (no editor) with only the fonts it uses: the theme's (as shown now) and any
      font named in its slides or text styles. The full file keeps them all, so opening it brings every font back. */
  function usedFontFaces(cssText, copy) {
    const theme = getComputedStyle(root), block = id => (copy.getElementById(id) || {}).outerHTML || '';
    const named = ['--font-display', '--font-body', '--font-mono'].map(token => theme.getPropertyValue(token)).join(' ') + block('deck') + block('deckTextStyles');
    return cssText.replace(/@font-face\s*\{[^}]*\}\s*/g, rule => { const family = (rule.match(/font-family:\s*'([^']+)'/) || [])[1]; return !family || named.includes(family) ? rule : ''; });
  }

  /** The destinations of a copy (the names COPY_POLICY uses) from serialize's options. */
  function copyDestinations(options) {
    const o = options || {}, names = [];
    if (o.previewCopy) names.push('preview');
    if (o.newDeck) names.push('new');
    if (o.withoutEditor || o.review || o.narrated) names.push('view');
    if (o.review) names.push('review'); else if (o.withoutEditor || o.narrated) names.push('share');
    if (o.withoutPresenter || o.review || o.narrated) names.push('noPresenter');
    if (o.withoutNotes || o.review || o.narrated) names.push('slidesOnly');
    return new Set(names);
  }

  /** Takes everything COPY_POLICY lists for these destinations out of `copy`. */
  function applyCopyPolicy(copy, destinations) {
    const scopes = () => [copy, ...Array.from(copy.querySelectorAll('template')).map(template => template.content)];
    COPY_POLICY.filter(row => row[0].split(' ').some(name => destinations.has(name))).forEach(([, kind, what]) => {
      const list = what.split(' ');
      const inAll = selector => scopes().flatMap(scope => Array.from(scope.querySelectorAll(selector)));   // (the layouts a copy keeps are part of it: the policy reaches into them too)
      if (kind === 'attr') inAll(list.map(name => '[' + name + ']').join(', ')).forEach(element => list.forEach(name => element.removeAttribute(name)));
      else if (kind === 'json' || kind === 'empty') list.forEach(id => { const block = copy.getElementById(id); if (block) block.textContent = kind === 'json' ? '\n{}\n' : ''; });
      else if (kind === 'remove') inAll(what).forEach(element => element.remove());
      else {
        const block = copy.getElementById('deckUiTexts'), table = block && parseJsonOr(block.textContent, null);
        if (table) block.textContent = '\n' + JSON.stringify(Object.fromEntries(Object.entries(table).filter(([key]) => !list.some(prefix => key.startsWith(prefix)))), null, 2) + '\n';
      }
    });
  }

  function giveNewDeckId(copy) {
    const baseId = DECK_ID.replace(/-copy-[a-z0-9]+$/, '');
    copy.getElementById('deck').setAttribute('data-deck-id', baseId + '-copy-' + Date.now().toString(36));
  }

  /** Writes the speaker of each slide of a narrowed copy (`kept`, in the copy's order) where the name first speaks there, so a version
      that starts after the name was given keeps it. `speakerOf`: slide -> speaker in the whole talk. */
  function keepSpeakers(kept, speakerOf) {
    let heard = '';
    kept.forEach(scene => {
      const who = scene.hasAttribute('data-backup') ? '' : speakerOf.get(scene);
      if (who && who !== heard) scene.setAttribute('data-speaker', heard = who);
    });
  }

  /** The SLIDE banner comment right before a slide (blank space between them skipped), or null. */
  function slideBannerOf(scene) {
    let node = scene.previousSibling;
    while (node && node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) node = node.previousSibling;
    return node && node.nodeType === Node.COMMENT_NODE && /SLIDE/.test(node.data) && !/END OF THE SLIDES/.test(node.data) ? node : null;
  }
  /** Puts a slide into the stage before `anchor` (null: at the end), on lines of its own with its banner comment: the one given (a moved slide's own;
      null: none), else a new one. Insert, move, bring back, New and a copy of some slides all go through here; the numbers in the banners are written when the file is saved (renumberSlideBanners). */
  function placeSlide(parent, scene, anchor, banner) {
    const owner = parent.ownerDocument;
    if (banner === undefined) banner = owner.createComment(' ==================== SLIDE ' + scene.getAttribute('data-name') + ' ==================== ');
    parent.insertBefore(owner.createTextNode('\n\n  '), anchor);
    if (banner) {
      parent.insertBefore(banner, anchor);
      parent.insertBefore(owner.createTextNode('\n  '), anchor);
    }
    parent.insertBefore(scene, anchor);
  }

  /** Narrows a copy of the file to the slides named in `names`, in that order (version: the file then presents one talk
      version, so its list of versions goes). The other slides leave with their banner comments, links to them (slideRefs)
      are cut, and the versions list loses their names. Returns how many links were cut. */
  function narrowToSlides(copy, names, version) {
    const stageElement = copy.getElementById('stage');
    if (!stageElement) return 0;
    const keep = new Set(names);
    const all = Array.from(stageElement.querySelectorAll(':scope > section.scene'));
    const end = Array.from(stageElement.childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
    const byName = new Map(all.map(scene => [scene.getAttribute('data-name'), scene]));
    const speakerOf = new Map(speakers.namesOf(all).map((who, at) => [all[at], who]));   // (who speaks each slide in the whole talk, before slides leave)
    // the line breaks between the slides go too: the kept ones come back each on its own lines, the end marker on its own line
    const nodes = Array.from(stageElement.childNodes), firstAt = all.length ? nodes.indexOf(slideBannerOf(all[0]) || all[0]) : -1;
    const spaces = firstAt < 0 ? [] : nodes.slice(firstAt, end ? nodes.indexOf(end) : undefined).filter(node => node.nodeType === Node.TEXT_NODE && !node.textContent.trim());
    spaces.forEach(node => node.remove());
    all.forEach(scene => {
      if (keep.has(scene.getAttribute('data-name'))) return;
      const banner = slideBannerOf(scene);
      if (banner) banner.remove();
      scene.remove();
    });
    names.forEach(name => {   // the kept slides in the asked order, each with its banner, before the end marker
      const scene = byName.get(name);
      if (!scene) return;
      placeSlide(stageElement, scene, end, slideBannerOf(scene));
    });
    if (end) stageElement.insertBefore(copy.createTextNode('\n  '), end);
    keepSpeakers(names.map(name => byName.get(name)).filter(Boolean), speakerOf);
    const cut = remapSlideRefs([stageElement], target => keep.has(target) ? target : '').length;
    const deckElement = copy.getElementById('deck');
    const routes = parseJsonOr(deckElement.getAttribute('data-routes'), []);
    if (version || !Array.isArray(routes)) deckElement.removeAttribute('data-routes');
    else {
      const left = routes.map(route => Object.assign({}, route, { slides: (route.slides || []).filter(name => keep.has(name)) })).filter(route => route.slides.length);
      if (left.length) deckElement.setAttribute('data-routes', JSON.stringify(left)); else deckElement.removeAttribute('data-routes');
    }
    return cut;
  }

  /** The document as the text of an HTML file. */
  function serializeDocument(copy) {
    if (!copy.querySelector('meta[charset]')) {   // make sure "·", "≈" and accents survive
      const meta = copy.createElement('meta');
      meta.setAttribute('charset', 'utf-8');
      copy.head.prepend(meta);
    }
    return '<!doctype html>\n' + copy.documentElement.outerHTML;
  }

  /* ---- The settings panel ---- */
  /** The groups of cards of the panel, in order: the id (data-group of a card), its icon (UI_ICONS) and the text of its button in the list on the left. */
  const SETTINGS_GROUPS = [['look', 'palette', 'settings.navLook'], ['time', 'clock', 'settings.navTime'], ['present', 'present', 'settings.navPresent'],
    ['files', 'file', 'settings.navFiles'], ['access', 'eye', 'settings.navAccess'], ['checks', 'check', 'settings.navChecks']];   // (Files and print right after presenting: printing and saving a copy are used often)
  /** The picture of each card's heading, by the heading's interface text key. */
  const SETTINGS_ICONS = { 'settings.themeHeading': 'palette', 'route.heading': 'deck', 'settings.timesHeading': 'clock', 'rehearse.heading': 'timer', 'settings.spotlightHeading': 'pointer',
    'settings.boothHeading': 'play', 'narrated.heading': 'volume', 'settings.clickerHeading': 'keyboard', 'readview.settingsHeading': 'book', 'lang.heading': 'globe', 'settings.calmHeading': 'pause',
    'settings.captionsHeading': 'text', 'settings.projectorHeading': 'eye', 'tech.heading': 'check', 'settings.exportHeading': 'download', 'settings.textsHeading': 'edit', 'settings.printHeading': 'printer', 'settings.fileHeading': 'file' };
  const settingsPanel = {
    element: byId('settingsPanel'),
