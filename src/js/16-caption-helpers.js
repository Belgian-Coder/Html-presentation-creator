//@ Section 16: live captions' pure helpers: languages to translate to, caption lines, captionMode (on-device or server speech recognition) and its notices and waits.
//@ where: shared
  /* ---- Live captions: pure helpers (tests/live-captions.test.mjs) ---- */
  /** The captions' language when none is saved: the entry of `languages` ([{ code }]) with the base of `lang` (the slides' <html lang>), else the first. */
  function captionDefaultLanguage(languages, lang) { return (languages.find(entry => captionBase(entry.code) === captionBase(lang)) || languages[0]).code; }
  /** The locales to try for on-device recognition of `code` (written the usual way, 'nl_be' is 'nl-BE'): itself first (the speaker's region), then
      the usual ones of its language (one may be downloadable when the other is not), then the base code alone. */
  function captionLocales(code) {
    const SIBLINGS = { nl: ['nl-NL', 'nl-BE'], fr: ['fr-FR', 'fr-BE', 'fr-CA', 'fr-CH'], en: ['en-US', 'en-GB'], de: ['de-DE'], es: ['es-ES'], it: ['it-IT'] };
    const tag = modelLanguageTag(code) || String(code || ''), base = captionBase(tag);
    return [tag, ...(SIBLINGS[base] || []), base].filter((value, i, all) => value && all.indexOf(value) === i);
  }
  /** The best of [{ locale, state }] for on-device use: available, then downloading, then downloadable, then unknown (a try may work); null when none can be. */
  function bestCaptionLocale(results) {
    const RANK = { available: 4, downloading: 3, downloadable: 2, unknown: 1 };
    return results.filter(item => RANK[item.state]).sort((a, b) => RANK[b.state] - RANK[a.state])[0] || null;
  }
  /** The languages captions may be translated to: nl, fr, en and the deck's languages, without the one spoken. */
  function captionTargetChoices(source, deckCodes) {
    const spoken = captionBase(source);
    return ['nl', 'fr', 'en', ...(deckCodes || [])].map(captionBase).filter((code, i, all) => code && code !== spoken && all.indexOf(code) === i);
  }
  /** The chosen languages to translate to that still make sense: among the choices, unique, at most `max` (2). */
  function captionTargets(source, wanted, choices, max = 2) {
    const spoken = captionBase(source);
    return (Array.isArray(wanted) ? wanted : []).map(captionBase).filter((code, i, all) => code !== spoken && choices.includes(code) && all.indexOf(code) === i).slice(0, max);
  }
  /** The translated lines of one round, in the order of `codes`: each language's new words, else (it failed this round) its words of the
      last round `previous` ([{ lang, text }]), so no chosen language drops out of the caption. `results`: { lang, text } or null per code. */
  function captionPairLines(codes, results, previous) {
    return codes.map((code, i) => {
      const result = results[i];
      if (result && result.text) return { lang: code, text: result.text };
      return (previous || []).find(line => line.lang === code && line.text) || null;
    }).filter(Boolean);
  }
  /** The caption sizes, smallest first, and the factor each gives the words (the one --caption-scale of every caption box: this window, the audience window, the overlay, the reading view, a narration). */
  const CAPTION_SCALES = { s: 0.75, m: 1, l: 1.4, xl: 2 };
  /** The size name for a saved or received value: s, m, l or xl; anything else is m. */
  function captionSizeOf(value) { return Object.prototype.hasOwnProperty.call(CAPTION_SCALES, value) ? value : 'm'; }
  /** The size one step smaller (direction below 0) or bigger than `current`, never past the smallest or the biggest. */
  function captionSizeStep(current, direction) { const names = Object.keys(CAPTION_SCALES), at = names.indexOf(captionSizeOf(current)); return names[Math.max(0, Math.min(names.length - 1, at + (direction < 0 ? -1 : 1)))]; }
  /** true when the next words start a new caption line: they come after a pause longer than `gapMs` (0 = never heard before). */
  function captionPaused(lastHeardAt, now, gapMs) { return !lastHeardAt || now - lastHeardAt > gapMs; }
  /** The final phrases of a caption line with `added` (one more phrase of the recognition): the oldest whole phrases go while there are more than `keep` words (the last one always stays). */
  function captionSegments(segments, added, keep) {
    const next = (segments || []).concat(String(added || '').trim() ? [String(added).trim()] : []);
    const count = list => list.join(' ').split(/\s+/).filter(Boolean).length;
    while (next.length > 1 && count(next) > keep) next.shift();
    return next;
  }
  /** Adds words to a running caption and keeps its last `keep` words. */
  function mergeCaptionWords(previous, addition, keep) {
    const words = (String(previous || '') + ' ' + String(addition || '')).trim().split(/\s+/).filter(Boolean);
    return words.slice(-keep).join(' ');
  }
  /** The part of a growing caption line the box shows, rolled up in whole pieces: the words from the same first word as last time (`previous`:
      { start, anchor } or null, found again by its first words when the line lost words at its front), and when more than `max` words would
      show, the first words go `step` at a time, or up to the start of a sentence: the box changes a row at a time, never a word at each new word.
      Returns { text, start, anchor, count (words shown) }. */
  function captionRoll(text, previous, max, step) {
    const words = String(text || '').split(/\s+/).filter(Boolean), key = word => word.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    const anchorOf = at => words.slice(at, at + 3).map(key).join(' ');
    let start = 0;
    if (previous && previous.anchor) {
      const found = words.map((word, at) => at).filter(at => anchorOf(at) === previous.anchor).sort((a, b) => Math.abs(a - previous.start) - Math.abs(b - previous.start))[0];
      start = found !== undefined ? found : Math.max(0, Math.min(previous.start || 0, words.length - (previous.count || max)));   // (its first words were said again otherwise, e.g. a new translation: at least as many words as before, never later than before)
    }
    if (words.length - start > max) {
      const need = words.length - max, sentence = words.findIndex((word, at) => at >= need && at <= need + step && at > 0 && /[.!?…]$/.test(words[at - 1]));
      start = sentence >= 0 ? sentence : Math.min(words.length - 1, start + Math.ceil((need - start) / step) * step);
    }
    return { text: words.slice(start).join(' '), start, anchor: anchorOf(start), count: words.length - start };
  }
  /** How the words on show become `next` (both lists of words): { drop (words gone at the front, a roll-up), keep (words after them that stay) };
      the rest of the old words go and the rest of `next` is new (it fades in). */
  function captionWordsKept(old, next) {
    let best = { drop: old.length, keep: 0 };
    for (let drop = 0; drop < old.length; drop++) {
      let keep = 0;
      while (drop + keep < old.length && keep < next.length && old[drop + keep] === next[keep]) keep++;
      if (keep > best.keep) best = { drop, keep };
      if (drop + keep === old.length && keep) break;   // (all the old words that remain are still there: the earliest such cut)
    }
    return best.keep ? best : { drop: old.length, keep: 0 };
  }
  /** The lines a caption box shows: the original (labelled by `lang`, left out when empty), then each translation ("…" while it is still the spoken words); `only` keeps one
      language (a code, falling back to the original when that one is not there yet) or every translation ('translated': never the original). */
  function captionLines(text, lang, lines, only) {
    const original = String(text || '') ? [{ lang: captionBase(lang), text: String(text), original: true }] : [];
    const same = line => String(line.text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase() === String(text || '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase() && /\s/.test(String(text).trim());
    const translated = (Array.isArray(lines) ? lines : []).filter(line => line && line.text).map(line => ({ lang: captionBase(line.lang), text: same(line) ? '\u2026' : String(line.text), original: false }));   // (the spoken words back unchanged: never under another language's badge, "…" until its translation comes)
    if (only === 'translated') return translated;
    const all = original.concat(translated);
    if (!only) return all;
    const picked = all.filter(line => line.lang === only);
    return picked.length ? picked : original;
  }
  /** What the caption box shows now (the presenting window decides; the other windows paint it). `now`: text (the line heard so far),
      pair (the last translation round: { source (the words it translated), lines: [{ lang, text }] }, or null), targets (how many
      languages can translate now), only ('' or 'translated'), age (ms since the pair's words were heard, or since the line's first words
      when there is no pair), waitMs (how long the original may wait for its translation), behind (newer words than the pair's already
      show: they never go back to older ones, so nothing flickers). Returns { text (the original to show, '' none),
      lines (the translations to show), listening (words are heard but nothing may show yet: a quiet dot) }. With 'translated' the spoken
      words never show; with the original, it shows with its own translation (a slightly older pair while the newest words are translated),
      and alone or with the last translation only after waitMs. */
  function captionView(now) {
    const text = String(now.text || ''), pair = now.pair || null;
    const lines = pair && Array.isArray(pair.lines) ? pair.lines.filter(line => line && line.text) : [];
    if (!text) return { text: '', lines: [], listening: false };
    if (now.only === 'translated') return { text: '', lines, listening: !lines.length };
    if (!now.targets) return { text, lines: [], listening: false };
    if (pair && pair.source === text) return { text, lines, listening: false };
    if (now.age < now.waitMs && !now.behind) return pair && pair.source ? { text: pair.source, lines, listening: false } : { text: '', lines: [], listening: true };
    return { text, lines, listening: false };
  }
  /** Where the live captions go: over the slide at its top or bottom (`place`), or in the empty band of the window above or below the
      slide when that band is high enough for the box (`free`: { above, below } and `height`, in the same pixels; `room`: what must stay
      clear at the window's foot, the controls bar). Returns 'top', 'bottom', 'band-top' or 'band-bottom'; the slide itself never shrinks. */
  function captionSpot(place, free, height, room = 0) {
    const top = place === 'top', gap = 8;
    if (top && free.above >= height + 2 * gap) return 'band-top';
    if (!top && free.below >= height + 2 * gap + room) return 'band-bottom';
    return top ? 'top' : 'bottom';
  }

  /** Where speech is recognised while captions are on (a state machine; liveCaptions feeds it events and acts on the result).
      state: { mode: 'off' | 'on-device' | 'server' | 'none', online, local (on-device availability: available, downloadable,
      downloading, unavailable, unknown (the browser gave no clear answer: Try to download), unsupported, blocked), serverFailed, quickEnds, awayRetries (stops while away in a row: captionRetryMs waits longer each time) }. 'none' = wanted but impossible now (offline, not on this computer).
      event: start { online, local } · retryDevice · stop · online · offline · local { local } · error { code } · end { quick, away } · result · retry (the wait after a failing server is over).
      The answer may also carry `later` (start the recognition again after a wait: it was stopped while the window was hidden or not focused).
      `retries` counts the server failures in a row (liveCaptions waits longer each time: captionRetryMs; a result sets it back to 0).
      The answer is the next state with `restart` (start the recognition again, in its new mode) and `notice` (a message to show once).
      Rules: on-device first when available; the server only when on-device cannot and there is a connection; a lost connection or a failing
      server moves to on-device at once; a connection that returns leaves on-device alone (no flapping). */
  function captionMode(state, event, maxQuickEnds = 5) {
    const next = { mode: 'off', online: true, local: 'unsupported', serverFailed: false, quickEnds: 0, retries: 0, awayRetries: 0, ...state, restart: false, later: false, notice: '' };
    const listening = next.mode === 'on-device' || next.mode === 'server';
    const leaveServer = () => {   // the server cannot be used now: on-device, else wait
      if (next.local === 'available') { next.mode = 'on-device'; next.restart = true; next.notice = 'switched'; }
      else { next.mode = 'none'; next.notice = next.online ? captionBlockedNotice(next.local) : captionOfflineNotice(next.local); }   // (online, yet the server fails: never "no internet")
    };
    switch (event.type) {
      case 'start': captionModeStart(next, event); break;
      case 'stop': next.mode = 'off'; next.quickEnds = 0; break;
      case 'offline':
        next.online = false;
        if (next.mode === 'server') leaveServer();
        break;
      case 'online':
        next.online = true;
        if (next.mode === 'none') {
          if (next.local === 'available') next.mode = 'on-device';
          else if (!next.serverFailed && !next.deviceFailed) next.mode = 'server';
          next.restart = next.mode !== 'none';
        }
        break;
      case 'local':
        next.local = event.local;
        if ((next.mode === 'server' || next.mode === 'none') && next.local === 'available') { next.mode = 'on-device'; next.restart = true; }   // (just downloaded: private and offline from now on)
        break;
      case 'result': next.quickEnds = 0; next.retries = 0; next.awayRetries = 0; break;
      case 'retry':   // (the server failed a while ago: try it again, or on this computer when it got there meanwhile)
        if (next.mode !== 'none') break;
        if (next.local === 'available') next.mode = 'on-device';
        else if (next.online && !next.deviceFailed) { next.mode = 'server'; next.serverFailed = false; }
        next.restart = next.mode !== 'none';
        break;
      case 'retryDevice': next.deviceFailed = false; next.local = 'available'; next.mode = 'on-device'; next.quickEnds = 0; next.restart = true; break;   // (Try again after an on-device failure)
      case 'error': captionModeError(next, event.code, listening, leaveServer); break;
      case 'end': if (listening) captionModeEnd(next, event, maxQuickEnds, leaveServer); break;
      default: break;
    }
    return next;
  }
  /** The notice for no connection: the on-device model is not installed yet, or the browser has none for offline use. */
  function captionOfflineNotice(local) { return ['downloadable', 'downloading'].includes(local) ? 'not-installed' : 'no-offline'; }
  /** captionMode's start: on-device when it is available, else the server when online, else nothing (changes `next`). */
  function captionModeStart(next, event) {
    Object.assign(next, { online: event.online !== false, serverFailed: false, deviceFailed: false, quickEnds: 0, retries: 0, awayRetries: 0 });
    if (event.local) next.local = event.local;
    if (next.local === 'available') next.mode = 'on-device';
    else if (next.online) { next.mode = 'server'; if (next.local === 'downloadable') next.notice = 'can-download'; }
    else { next.mode = 'none'; next.notice = captionOfflineNotice(next.local); }
    next.restart = next.mode !== 'none';
  }
  /** captionMode's end of a recognition run: starts again (later while the window is away), and after too many quick ends leaves the server or stops (changes `next`). */
  function captionModeEnd(next, event, maxQuickEnds, leaveServer) {
    if (event.away) { next.later = true; next.awayRetries++; return; }   // (the browser stopped it while this window was hidden or another window had the focus, e.g. a click in the audience window: start again later, not counted as a failure)
    next.quickEnds = event.quick ? next.quickEnds + 1 : 0;
    next.restart = true;
    if (next.quickEnds >= maxQuickEnds) {   // it keeps stopping at once: the server is failing, or this computer cannot
      next.quickEnds = 0;
      if (next.mode === 'server') { next.serverFailed = true; next.retries++; leaveServer(); if (next.retries > 1 && next.notice !== 'switched') next.notice = ''; }
      else { next.mode = 'off'; next.restart = false; next.notice = 'stopped'; }
    }
  }
  /** captionMode's answer to a recognition error `code`: no microphone stops, a failing server moves to on-device, a failing on-device waits for Try again, never the server (changes `next`). */
  function captionModeError(next, code, listening, leaveServer) {
    if (['not-allowed', 'audio-capture'].includes(code)) { next.mode = 'off'; next.notice = 'no-microphone'; return; }
    if (!listening) return;
    if (next.mode === 'server' && (code === 'network' || code === 'service-not-allowed')) {
      if (code === 'service-not-allowed') next.serverFailed = true;
      next.retries++;
      leaveServer();
      if (next.mode === 'none' && code === 'network' && next.online) next.notice = captionBlockedNotice(next.local);   // (online, yet the server cannot be reached: often a company network or proxy)
      if (next.mode === 'none' && next.retries > 1) next.notice = '';   // (said at the first failure in a row only: the tries after it are quiet)
    } else if (next.mode === 'on-device' && ['language-not-supported', 'service-not-allowed', 'network'].includes(code)) {
      next.local = 'unavailable';
      next.deviceFailed = true;   // (private captions never move to the speech server by themselves: the presenter chooses Try again)
      next.mode = 'none'; next.notice = next.online ? 'local-failed' : 'no-offline';
    } else if (code === 'language-not-supported') { next.mode = 'off'; next.notice = 'language'; }
  }
  /** The notice when the speech server fails while this computer is online (a company network or proxy may block it): with Download when the language can come to this computer. */
  function captionBlockedNotice(local) { return local === 'downloadable' ? 'server-blocked-download' : 'server-blocked'; }
  /** The status line of the captions control for a captionMode state (an interface text key). */
  function captionStatusKey(state) {
    if (state.deviceFailed && state.mode === 'none') return 'captions.state.deviceFailed';
    if (state.local === 'blocked') return 'captions.state.blocked';
    if (state.mode === 'on-device') return state.online ? 'captions.state.onDevice' : 'captions.state.offline';
    if (state.mode === 'server') return 'captions.state.server';
    if (state.mode === 'none') return state.online ? 'captions.state.serverRetry' : 'captions.state.waiting';   // (online: the server failed and is tried again later)
    return { available: 'captions.state.ready', downloadable: 'captions.state.downloadable', downloading: 'captions.state.downloading', unknown: 'captions.state.unknown' }[state.local] || 'captions.state.needsInternet';
  }
  /** The Needs internet mark of the captions for a captionMode state: none on this computer, 'first' while a download would make them offline, else 'always'. */
  function captionNetKind(state) {
    if (state.mode === 'on-device' || state.local === 'available') return '';
    return state.local === 'downloadable' || state.local === 'downloading' ? 'first' : 'always';
  }
  /** How long to wait before trying again after `retries` failures in a row (the speech server, or a stop while away): base, then twice as long each time, at most `max`. */
  function captionRetryMs(base, retries, max = 300000) { return Math.min(max, base * 2 ** Math.max(0, (retries || 1) - 1)); }

  /* ---- An on-device download (a speech language, a translation pair, an AI model): pure helpers (tests/live-captions.test.mjs) ----
     The browser downloads these itself, through its own connection (a company network or proxy may block it); the page only sees
     progress events, a promise that settles, or nothing at all (a blocked download can hang without an error). */
  /** The next state of one download after `event` at `now` (ms). state: { phase ('downloading', 'stalled', 'failed', 'done'), share (0 to 1),
      at (when the share last grew), reason (a failure: downloadFailure), detail (the browser's words) }. event: start · progress { share } ·
      tick (no growth for `stallMs`: stalled; growth again goes on) · done · fail { error }. */
  function downloadStep(state, event, now, stallMs) {
    const next = { phase: 'downloading', share: 0, at: now, reason: '', detail: '', ...state };
    if (event.type === 'start') return { phase: 'downloading', share: 0, at: now, reason: '', detail: '' };
    if (event.type === 'done') return { ...next, phase: 'done', share: 1 };
    if (event.type === 'fail') return { ...next, phase: 'failed', reason: downloadFailure(event.error), detail: String((event.error && event.error.message) || event.error || '') };
    if (next.phase !== 'downloading' && next.phase !== 'stalled') return next;
    if (event.type === 'progress') {
      const share = Math.max(0, Math.min(1, Number(event.share) || 0));
      return share > next.share ? { ...next, phase: 'downloading', share, at: now } : next;
    }
    if (event.type === 'tick' && next.phase === 'downloading' && now - next.at >= stallMs) return { ...next, phase: 'stalled' };
    return next;
  }
  /** What a failed download means: 'click' (the browser wants a click first), 'space' (not enough disk space), 'network' (no connection, or blocked: also a proxy), 'busy' (another download still runs: try again in a moment) or 'other'. */
  function downloadFailure(error) {
    const name = String((error && error.name) || ''), text = String((error && error.message) || error || '');
    if (name === 'NotAllowedError' || /activation|gesture/i.test(text)) return 'click';
    if (name === 'NotSupportedError') return 'busy';   // (Chrome says this now and then while another model is still downloading: a new try works)
    if (name === 'QuotaExceededError' || /disk|space|storage/i.test(text)) return 'space';
    if (name === 'NetworkError' || /network|proxy|connect|internet|download/i.test(text)) return 'network';
    return 'other';
  }
  /** The interface text key of a download's note ('' when there is nothing to say): its progress, a stall or a failure in plain words. */
  function downloadNoteKey(state) {
    if (!state) return '';
    if (state.phase === 'downloading') return 'download.progress';
    if (state.phase === 'stalled') return 'download.stalled';
    if (state.phase === 'failed') return 'download.failed' + state.reason.charAt(0).toUpperCase() + state.reason.slice(1);
    return '';
  }
  /** True when a download needs the person's click to go on: it stalled or failed (Try again). */
  function downloadNeedsRetry(state) { return !!state && (state.phase === 'stalled' || state.phase === 'failed'); }

  /* ---- The microphone choice: pure helpers (tests/microphone.test.mjs; the microphone object is in 16-microphone.js) ---- */
  /** A label to compare microphones by: no "Default - " in front, no port number ("2- ") and no USB id ("(2e1a:0001)"), lower case. */
  function micLabelKey(label) {
    return String(label || '').replace(/^(default|communications)\s*-\s*/i, '').replace(/\(\d+-\s*/g, '(').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim().toLowerCase();
  }
  /** The real audio inputs of enumerateDevices (not the "default" and "communications" stand-ins): [{ deviceId, label }]. */
  function micInputs(devices) {
    return (Array.isArray(devices) ? devices : []).filter(device => device && device.kind === 'audioinput' && !['default', 'communications', ''].includes(device.deviceId))
      .map(device => ({ deviceId: device.deviceId, label: String(device.label || '') }));
  }
  /** The microphone to use for the saved choice { label, id }: { device, state }. state: default (nothing chosen), chosen (found by its label, else by its id),
      missing (the names are known and it is not there: the system's default is used) or unknown (the browser hides the names until the microphone is allowed). */
  function pickMicrophone(inputs, saved) {
    if (!saved || (!saved.label && !saved.id)) return { device: null, state: 'default' };
    const list = Array.isArray(inputs) ? inputs : [], key = micLabelKey(saved.label);
    const same = key ? list.filter(input => micLabelKey(input.label) === key) : [];
    const device = same.find(input => input.deviceId === saved.id) || same[0] || (saved.id && list.find(input => input.deviceId === saved.id)) || null;
    if (device) return { device, state: 'chosen' };
    return { device: null, state: list.some(input => input.label) || !list.length ? 'missing' : 'unknown' };
  }
  /** The note to show when the microphone in use changes: lost (the chosen one went, the default is used), back (it returned), missing (not there at the start) or ''. */
  function microphoneNote(before, now) {
    if (now === 'missing') return before === 'chosen' ? 'lost' : before === 'missing' ? '' : 'missing';
    if (now === 'chosen' && before === 'missing') return 'back';
    return '';
  }
  /** The getUserMedia audio constraints for a device ('' = the system's default): voice settings, no echo cancellation (it clips a clip mic's speech). */
  function microphoneConstraints(deviceId, exact = true) {
    const audio = { echoCancellation: false, noiseSuppression: true, autoGainControl: true };
    if (deviceId) audio.deviceId = exact ? { exact: deviceId } : { ideal: deviceId };
    return { audio };
  }
  /** Whether SpeechRecognition.start() takes a microphone track (Chrome and Edge 135+): a browser with processLocally has it, else the Chromium version tells. */
  function speechTakesTrack(info) {
    if (info && info.processLocally) return true;
    const brands = (info && info.brands) || [];
    const chromium = brands.find(item => /^(Chromium|Google Chrome|Microsoft Edge)$/.test(item.brand));
    return !!chromium && parseInt(chromium.version, 10) >= 135;
  }
