//@ Section 16: live captions' pure helpers: languages to translate to, caption lines, and captionMode (on-device or server speech recognition).
//@ where: shared
  /* ---- Live captions: pure helpers (tests/live-captions.test.mjs) ---- */
  /** The language part of a code: 'nl-BE' -> 'nl'. */
  function captionBase(code) { return String(code || '').toLowerCase().split(/[-_]/)[0]; }
  /** The captions' language when none is saved: the entry of `languages` ([{ code }]) with the base of `lang` (the slides' <html lang>), else the first. */
  function captionDefaultLanguage(languages, lang) { return (languages.find(entry => captionBase(entry.code) === captionBase(lang)) || languages[0]).code; }
  /** The locales to try for on-device recognition of `code`: itself first, then the usual ones of its language (one may be downloadable when the other is not). */
  function captionLocales(code) {
    const SIBLINGS = { nl: ['nl-NL', 'nl-BE'], fr: ['fr-FR', 'fr-BE', 'fr-CA', 'fr-CH'], en: ['en-US', 'en-GB'], de: ['de-DE'], es: ['es-ES'], it: ['it-IT'] };
    const base = captionBase(code);
    return [code, ...(SIBLINGS[base] || [base])].filter((value, i, all) => value && all.indexOf(value) === i);
  }
  /** The best of [{ locale, state }] for on-device use: available, then downloading, then downloadable; null when none can be. */
  function bestCaptionLocale(results) {
    const RANK = { available: 3, downloading: 2, downloadable: 1 };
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
  /** true when the next words start a new caption line: they come after a pause longer than `gapMs` (0 = never heard before). */
  function captionPaused(lastHeardAt, now, gapMs) { return !lastHeardAt || now - lastHeardAt > gapMs; }
  /** Adds words to a running caption and keeps its last `keep` words. */
  function mergeCaptionWords(previous, addition, keep) {
    const words = (String(previous || '') + ' ' + String(addition || '')).trim().split(/\s+/).filter(Boolean);
    return words.slice(-keep).join(' ');
  }
  /** The lines a caption box shows: the original (labelled by `lang`), then each translation; `only` keeps one language (a code)
      or every translation ('translated'), falling back to the original when there is none yet. */
  function captionLines(text, lang, lines, only) {
    const all = [{ lang: captionBase(lang), text: String(text || ''), original: true }]
      .concat((Array.isArray(lines) ? lines : []).filter(line => line && line.text).map(line => ({ lang: captionBase(line.lang), text: String(line.text), original: false })));
    if (!all[0].text) return [];
    if (!only) return all;
    const picked = all.filter(line => (only === 'translated' ? !line.original : line.lang === only));
    return picked.length ? picked : all.slice(0, 1);
  }

  /** Where speech is recognised while captions are on (a state machine; liveCaptions feeds it events and acts on the result).
      state: { mode: 'off' | 'on-device' | 'server' | 'none', online, local (on-device availability: available, downloadable,
      downloading, unavailable, unsupported, blocked), serverFailed, quickEnds }. 'none' = wanted but impossible now (offline, not on this computer).
      event: start { online, local } · stop · online · offline · local { local } · error { code } · end { quick } · result.
      The answer is the next state with `restart` (start the recognition again, in its new mode) and `notice` (a message to show once).
      Rules: on-device first when available; the server only when on-device cannot and there is a connection; a lost connection or a failing
      server moves to on-device at once; a connection that returns leaves on-device alone (no flapping). */
  function captionMode(state, event, maxQuickEnds = 5) {
    const next = { mode: 'off', online: true, local: 'unsupported', serverFailed: false, quickEnds: 0, ...state, restart: false, notice: '' };
    const listening = next.mode === 'on-device' || next.mode === 'server';
    const offlineNotice = () => (['downloadable', 'downloading'].includes(next.local) ? 'not-installed' : 'no-offline');
    const leaveServer = () => {   // the server cannot be used now: on-device, else wait
      if (next.local === 'available') { next.mode = 'on-device'; next.restart = true; next.notice = 'switched'; }
      else { next.mode = 'none'; next.notice = offlineNotice(); }
    };
    switch (event.type) {
      case 'start':
        Object.assign(next, { online: event.online !== false, serverFailed: false, quickEnds: 0 });
        if (event.local) next.local = event.local;
        if (next.local === 'available') next.mode = 'on-device';
        else if (next.online) { next.mode = 'server'; if (next.local === 'downloadable') next.notice = 'can-download'; }
        else { next.mode = 'none'; next.notice = offlineNotice(); }
        next.restart = next.mode !== 'none';
        break;
      case 'stop': next.mode = 'off'; next.quickEnds = 0; break;
      case 'offline':
        next.online = false;
        if (next.mode === 'server') leaveServer();
        break;
      case 'online':
        next.online = true;
        if (next.mode === 'none') {
          if (next.local === 'available') next.mode = 'on-device';
          else if (!next.serverFailed) next.mode = 'server';
          next.restart = next.mode !== 'none';
        }
        break;
      case 'local':
        next.local = event.local;
        if ((next.mode === 'server' || next.mode === 'none') && next.local === 'available') { next.mode = 'on-device'; next.restart = true; }   // (just downloaded: private and offline from now on)
        break;
      case 'result': next.quickEnds = 0; break;
      case 'error': {
        const code = event.code;
        if (['not-allowed', 'audio-capture'].includes(code)) { next.mode = 'off'; next.notice = 'no-microphone'; break; }
        if (!listening) break;
        if (next.mode === 'server' && (code === 'network' || code === 'service-not-allowed')) {
          if (code === 'service-not-allowed') next.serverFailed = true;
          leaveServer();
          if (next.mode === 'none' && code === 'network' && next.online) next.notice = 'no-internet';
        } else if (next.mode === 'on-device' && ['language-not-supported', 'service-not-allowed', 'network'].includes(code)) {
          next.local = 'unavailable';
          if (next.online && !next.serverFailed) { next.mode = 'server'; next.restart = true; next.notice = 'local-failed'; }
          else { next.mode = 'none'; next.notice = 'no-offline'; }
        } else if (code === 'language-not-supported') { next.mode = 'off'; next.notice = 'language'; }
        break;
      }
      case 'end':
        if (!listening) break;
        next.quickEnds = event.quick ? next.quickEnds + 1 : 0;
        next.restart = true;
        if (next.quickEnds >= maxQuickEnds) {   // it keeps stopping at once: the server is failing, or this computer cannot
          next.quickEnds = 0;
          if (next.mode === 'server') { next.serverFailed = true; leaveServer(); }
          else { next.mode = 'off'; next.restart = false; next.notice = 'stopped'; }
        }
        break;
      default: break;
    }
    return next;
  }
  /** The status line of the captions control for a captionMode state (an interface text key). */
  function captionStatusKey(state) {
    if (state.local === 'blocked') return 'captions.state.blocked';
    if (state.mode === 'on-device') return state.online ? 'captions.state.onDevice' : 'captions.state.offline';
    if (state.mode === 'server') return 'captions.state.server';
    if (state.mode === 'none') return 'captions.state.waiting';
    return { available: 'captions.state.ready', downloadable: 'captions.state.downloadable', downloading: 'captions.state.downloading' }[state.local] || 'captions.state.needsInternet';
  }
  /** The Needs internet mark of the captions for a captionMode state: none on this computer, 'first' while a download would make them offline, else 'always'. */
  function captionNetKind(state) {
    if (state.mode === 'on-device' || state.local === 'available') return '';
    return state.local === 'downloadable' || state.local === 'downloading' ? 'first' : 'always';
  }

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
    const device = (key && list.find(input => micLabelKey(input.label) === key)) || (saved.id && list.find(input => input.deviceId === saved.id)) || null;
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
