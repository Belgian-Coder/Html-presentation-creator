//@ Section 7: mediaTrim, the part of a video or sound that plays (data-trim-start, data-trim-end: Start at, End at), kept in every window; trimTimeText and trimTimeParse.
//@ uses: (none from other parts)
//@ where: shared
  /* ---- Video trim: data-trim-start="4.5" data-trim-end="31" (seconds) on a video.slide-video or audio.slide-audio ----
     The file is never cut or encoded again: the page starts the clip at Start at and stops it at End at (with Loop: back to
     Start at). One listener on the whole page (capture phase: media events do not bubble) keeps every copy inside its part: the
     live slide of the presenter, audience and extra windows, still copies, a narrated copy, and Record a take and Export as
     video (this page in another tab). The time mediaSync sends stays the file's own time, so both windows agree. */
  /** A time in seconds as m:ss or m:ss.s (65.5 -> "1:05.5"). */
  function trimTimeText(seconds) {
    const tenths = Math.round(Math.max(0, Number(seconds) || 0) * 10), whole = Math.floor(tenths / 10), rest = tenths % 10;
    return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0') + (rest ? '.' + rest : '');
  }
  /** A typed time ("1:05.5", "65,5", "65", "1:02:03") in seconds; null when it is no time. */
  function trimTimeParse(text) {
    const parts = String(text == null ? '' : text).trim().replace(',', '.').split(':');
    if (!parts[0] && parts.length === 1) return null;
    if (parts.length > 3 || parts.some(part => !/^\d+(\.\d*)?$/.test(part))) return null;
    return Math.round(parts.reduce((total, part) => total * 60 + parseFloat(part), 0) * 1000) / 1000;
  }
  const mediaTrim = {
    /** The part that plays: { start, end } in seconds (end Infinity: to the clip's own end). */
    range(media) {
      const start = Math.max(0, parseFloat(media.getAttribute('data-trim-start')) || 0), end = parseFloat(media.getAttribute('data-trim-end'));
      return { start, end: Number.isFinite(end) && end > start ? end : Infinity };
    },
    /** True when a video or sound has a Start at or an End at. */
    isTrimmed(media) { return media.hasAttribute('data-trim-start') || media.hasAttribute('data-trim-end'); },
    /** Listens on the whole page (call once at start-up). */
    start() {
      ['loadedmetadata', 'play', 'timeupdate'].forEach(type => document.addEventListener(type, event => this.keep(event.target, event.type), true));
    },
    /** Keeps a clip inside its part: it shows and starts at Start at, and at End at it stops (or starts again with Loop). */
    keep(media, type) {
      if (!(media instanceof HTMLMediaElement) || !this.isTrimmed(media)) return;
      const { start, end } = this.range(media), now = media.currentTime || 0;
      clearTimeout(media.trimTimer);
      if (type !== 'timeupdate') {
        if (now < start - 0.05 || now >= end - 0.05) this.seek(media, start);   // (the first frame shown, Play, a clip played again after its end)
        return;
      }
      if (now >= end - 0.02) {
        if (media.loop) this.seek(media, start);
        else if (!media.paused || now > end + 0.02) { media.pause(); this.seek(media, end); }   // (stopped at its end already: a seek to the same place would call this again, for ever)
      } else if (!media.paused && now < start - 0.3) this.seek(media, start);   // (Loop without an End at: the browser went back to 0)
      else if (!media.paused && end - now < 0.3) media.trimTimer = setTimeout(() => this.keep(media, 'timeupdate'), Math.max(10, (end - now) * 1000 / (media.playbackRate || 1)));   // (timeupdate comes about 4 times a second: the end is met on time)
    },
    /** Moves a clip to a time (a clip not loaded yet keeps its place). */
    seek(media, time) { try { media.currentTime = time; } catch (e) { /* not loaded yet */ } },
  };
