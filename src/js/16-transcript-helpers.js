//@ Section 16: the kept transcript's pure helpers: times, merging short lines, subtitle cues (42 characters, 2 lines), WebVTT, SRT and plain text, the slide at a time, a take's and a narration's timing, a stored zip.
//@ where: shared
  /* ---- Keep a transcript: the pure parts (transcriptKeeper, 16-transcript-keeper, uses them) ----
     A transcript line is { start, end (ms from the talk's start), name (the slide), step (its click), text, tr: { code: text } }.
     Subtitles follow the usual rules: at most two lines of about 42 characters on screen, a cue at least 0.8 s, never two cues at once. */
  const SUBTITLE_RULES = { lineChars: 42, lines: 2, minMs: 800, charMs: 55, mergeGapMs: 1200, mergeWords: 2 };

  /** "00:01:02.500" (WebVTT) or "00:01:02,500" (SRT, `comma`) for a time in ms; hours always shown. */
  function subtitleTime(ms, comma) {
    const total = Math.max(0, Math.round(Number(ms) || 0)), two = number => String(number).padStart(2, '0');
    return two(Math.floor(total / 3600000)) + ':' + two(Math.floor(total / 60000) % 60) + ':' + two(Math.floor(total / 1000) % 60) + (comma ? ',' : '.') + String(total % 1000).padStart(3, '0');
  }

  /** "1:02" or "1:02:03" for a time in ms (the Transcripts list). */
  function transcriptClock(ms) {
    const seconds = Math.max(0, Math.floor((Number(ms) || 0) / 1000)), two = number => String(number).padStart(2, '0');
    const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds / 60) % 60;
    return (hours ? hours + ':' + two(minutes) : String(minutes)) + ':' + two(seconds % 60);
  }

  /** The words of a text on lines of at most `max` characters (a longer word keeps a line of its own). */
  function subtitleWrap(text, max = SUBTITLE_RULES.lineChars) {
    const lines = [];
    String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean).forEach(word => {
      const last = lines.length ? lines[lines.length - 1] : null;
      if (last !== null && (last + ' ' + word).length <= max) lines[lines.length - 1] = last + ' ' + word;
      else lines.push(word);
    });
    return lines;
  }

  /** Transcript lines cleaned for use: sorted by start, empty ones out, end after start, and a very short line (at most mergeWords words, soon after the one before, same slide) joined to the one before. */
  function mergeTranscriptLines(lines, rules = SUBTITLE_RULES) {
    const out = [];
    (Array.isArray(lines) ? lines : []).filter(line => line && String(line.text || '').trim()).map(line => Object.assign({}, line, { start: Math.max(0, Number(line.start) || 0), text: String(line.text).replace(/\s+/g, ' ').trim(), tr: Object.assign({}, line.tr || {}) }))
      .sort((first, second) => first.start - second.start).forEach(line => {
        line.end = Math.max(Number(line.end) || 0, line.start + rules.minMs);
        const before = out[out.length - 1];
        if (before && before.name === line.name && line.text.split(' ').length <= rules.mergeWords && line.start - before.end <= rules.mergeGapMs) {
          before.text += ' ' + line.text;
          before.end = Math.max(before.end, line.end);
          Object.keys(Object.assign({}, before.tr, line.tr)).forEach(code => { before.tr[code] = ((before.tr[code] || '') + ' ' + (line.tr[code] || '')).trim(); });
          return;
        }
        out.push(line);
      });
    return out;
  }

  /** The text of a line in a language: the original ('' or the spoken language `original`), else its translation ('' when it has none). */
  function transcriptTextIn(line, code, original) {
    return !code || code === original ? String(line.text || '') : String((line.tr && line.tr[code]) || '');
  }

  /** Subtitle cues [{ start, end, text (one or two lines joined by \n) }] from transcript lines in a language: a long line is split into cues of
      at most `rules.lines` lines, its time shared by their length within the room before the next line; cues come in order, never overlap and last at least minMs where there is room. */
  function subtitleCues(lines, code, original, rules = SUBTITLE_RULES) {
    const cues = [], merged = mergeTranscriptLines(lines, rules).filter(line => transcriptTextIn(line, code, original).trim());
    merged.forEach((line, index) => {
      const wrapped = subtitleWrap(transcriptTextIn(line, code, original), rules.lineChars), next = merged[index + 1];
      const groups = [];
      for (let at = 0; at < wrapped.length; at += rules.lines) groups.push(wrapped.slice(at, at + rules.lines).join('\n'));
      const wanted = Math.max(line.end - line.start, rules.minMs * groups.length, wrapped.join(' ').length * rules.charMs / 2), total = groups.reduce((sum, group) => sum + group.length, 0);
      const span = next ? Math.min(wanted, Math.max(groups.length, next.start - line.start)) : wanted;
      let at = line.start;
      groups.forEach(group => {
        const length = span * group.length / total;
        cues.push({ start: Math.round(at), end: Math.round(at + length), text: group });
        at += length;
      });
    });
    let last = 0;
    cues.forEach(cue => {
      cue.start = Math.max(cue.start, last);
      cue.end = Math.max(cue.end, cue.start + 1);
      last = cue.end;
    });
    return cues;
  }

  /** A WebVTT file of cues (its words escaped: & < >); `lang` goes in the header line. */
  function subtitleVtt(cues, lang) {
    const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/-->/g, '--&gt;');
    return 'WEBVTT' + (lang ? ' - ' + String(lang).replace(/[\r\n]|-->/g, '') : '') + '\n\n' + cues.map((cue, index) => (index + 1) + '\n' + subtitleTime(cue.start) + ' --> ' + subtitleTime(cue.end) + '\n' + escape(cue.text)).join('\n\n') + (cues.length ? '\n' : '');
  }

  /** A SubRip (.srt) file of cues: numbered, comma times, CRLF line ends; angle brackets become ‹ › (SRT has no escape and players read <i> as a tag). */
  function subtitleSrt(cues) {
    return cues.map((cue, index) => (index + 1) + '\r\n' + subtitleTime(cue.start, true) + ' --> ' + subtitleTime(cue.end, true) + '\r\n' + String(cue.text).replace(/</g, '‹').replace(/>/g, '›').replace(/\n/g, '\r\n')).join('\r\n\r\n') + (cues.length ? '\r\n' : '');
  }

  /** A plain text transcript: a heading for each slide (its title from `titleOf(name)`), then "[1:02] words" lines. */
  function transcriptPlainText(lines, code, original, titleOf) {
    let slide = null;
    const out = [];
    mergeTranscriptLines(lines).forEach(line => {
      const text = transcriptTextIn(line, code, original);
      if (!text) return;
      if (line.name !== slide) { slide = line.name; if (out.length) out.push(''); out.push('## ' + ((titleOf && titleOf(line.name)) || line.name || '')); }
      out.push('[' + transcriptClock(line.start) + '] ' + text);
    });
    return out.join('\n') + (out.length ? '\n' : '');
  }

  /** The slide and click at `ms` from the marks [[ms, name, step]] kept as the talk went on (sorted by time): { name, step }, or null before the first. */
  function transcriptPlaceAt(marks, ms) {
    let found = null;
    (marks || []).forEach(mark => { if (mark[0] <= ms) found = { name: mark[1], step: Number(mark[2]) || 0 }; });
    return found;
  }

  /** The first visit of each slide from the marks: { name: { start, end } } in ms (end: when another slide came, or `endMs`). */
  function transcriptVisits(marks, endMs) {
    const visits = {};
    (marks || []).forEach((mark, index) => {
      const next = (marks || []).slice(index + 1).find(later => later[1] !== mark[1]);
      if (!visits[mark[1]]) visits[mark[1]] = { start: mark[0], end: next ? next[0] : Math.max(mark[0], Number(endMs) || 0) };
    });
    return visits;
  }

  /** The lines of a slide's first visit timed from that visit's start, for its narration: squeezed when the visit lasted longer than the narration (`lengthMs`), cut at its end. */
  function transcriptForSlide(lines, visit, lengthMs) {
    if (!visit) return [];
    const span = Math.max(1, visit.end - visit.start), scale = lengthMs > 0 && span > lengthMs ? lengthMs / span : 1;
    return (lines || []).filter(line => line.start >= visit.start && line.start < visit.end).map(line => Object.assign({}, line, {
      start: Math.round((line.start - visit.start) * scale), end: Math.round(Math.min(line.end, visit.end) - visit.start) * scale,
    })).map(line => Object.assign(line, { end: Math.round(lengthMs > 0 ? Math.min(line.end, lengthMs) : line.end) })).filter(line => line.end > line.start);
  }

  /** The lines of a transcript (times from `sessionAt`, a clock time) on the time line of a take made of segments [{ at (clock time), ms, cut }] played one after the other:
      a line spoken while a segment recorded (in part) moves to that segment's place in the joined video; lines outside every kept part are left out. */
  function transcriptForTake(lines, sessionAt, segments) {
    const pieces = [];
    let total = 0;
    (segments || []).forEach(segment => {
      const ms = Math.max(0, Number(segment.ms) || 0), end = segment.cut == null ? ms : Math.max(0, Math.min(ms, segment.cut));
      if (end) pieces.push({ from: Number(segment.at) || 0, to: (Number(segment.at) || 0) + end, start: total });
      total += end;
    });
    const out = [];
    (lines || []).forEach(line => {
      const at = sessionAt + line.start, until = sessionAt + line.end, piece = pieces.find(item => at < item.to && until > item.from);   // (a line that began just before the recording counts from its start)
      if (!piece) return;
      out.push(Object.assign({}, line, { start: piece.start + Math.max(at, piece.from) - piece.from, end: piece.start + Math.min(until, piece.to) - piece.from }));
    });
    return out;
  }

  /** The languages of a transcript: the spoken one first, then every language a line was translated into. */
  function transcriptLanguages(lines, original) {
    const codes = [original];
    (lines || []).forEach(line => Object.keys(line.tr || {}).forEach(code => { if (line.tr[code] && !codes.includes(code)) codes.push(code); }));
    return codes;
  }

  /** A zip file (stored, not compressed; names in UTF-8) of text files [{ name, text }], as bytes. */
  function zipTextFiles(files) {
    const table = Array.from({ length: 256 }, (unused, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = bytes => { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    const encoder = new TextEncoder(), now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2), date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const parts = [], central = [];
    let offset = 0;
    const header = (size, fields) => { const bytes = new Uint8Array(size), view = new DataView(bytes.buffer); fields.forEach(([at, length, value]) => { if (length === 4) view.setUint32(at, value >>> 0, true); else view.setUint16(at, value, true); }); return bytes; };
    files.forEach(file => {
      const name = encoder.encode(file.name), data = encoder.encode(file.text), sum = crc(data);
      const local = header(30, [[0, 4, 0x04034B50], [4, 2, 20], [6, 2, 0x0800], [8, 2, 0], [10, 2, time], [12, 2, date], [14, 4, sum], [18, 4, data.length], [22, 4, data.length], [26, 2, name.length], [28, 2, 0]]);
      central.push(header(46, [[0, 4, 0x02014B50], [4, 2, 20], [6, 2, 20], [8, 2, 0x0800], [10, 2, 0], [12, 2, time], [14, 2, date], [16, 4, sum], [20, 4, data.length], [24, 4, data.length], [28, 2, name.length], [30, 2, 0], [32, 2, 0], [34, 2, 0], [36, 2, 0], [38, 4, 0], [42, 4, offset]]), name);
      parts.push(local, name, data);
      offset += local.length + name.length + data.length;
    });
    const size = central.reduce((sum, part) => sum + part.length, 0);
    const end = header(22, [[0, 4, 0x06054B50], [4, 2, 0], [6, 2, 0], [8, 2, files.length], [10, 2, files.length], [12, 4, size], [16, 4, offset], [20, 2, 0]]);
    const all = parts.concat(central, [end]), out = new Uint8Array(offset + size + end.length);
    let at = 0;
    all.forEach(part => { out.set(part, at); at += part.length; });
    return out;
  }
