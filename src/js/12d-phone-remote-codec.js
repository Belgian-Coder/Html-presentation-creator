//@ Section 12d: remoteCodec, the pure helpers of Phone as remote: a WebRTC description made small (packed or deflated), split into QR codes and joined again, the typed code, and the phone's messages checked.
//@ where: shared
  /* ---- Phone as remote: the codes (js 12d phoneRemote uses them) ----
     No server: the laptop's offer and the phone's answer travel as QR codes (or a typed code). A data-channel description
     is mostly ICE user name and password, the DTLS fingerprint and the candidates; `pack` keeps only those (about 75 bytes
     for a phone, base64url in a QR), `buildSdp` writes a full description again. A description that does not fit that
     shape is deflated whole (CompressionStream). A body is "c" + packed or "z" + deflated, in base64url. A QR holds one
     chunk: R1, the kind (O offer, A answer), a 2-letter id, its number and the count, then a piece of the body. */
  const remoteCodec = {
    PREFIX: 'R1',
    B32: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',
    SETUPS: ['actpass', 'active', 'passive'],
    MAX_SDP: 64 * 1024,   // description bytes after decoding
    MAX_BODY: 96 * 1024,  // base64url including the kind letter
    MAX_PASTE: 192 * 1024,   // grouped base32 or QR links with separators
    UUID: /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i,
    /** ICE credentials and setup must each fit one token, including when read from a packed code. */
    validIce(ufrag, pwd, setup) {
      return /^[A-Za-z0-9+/]{4,255}$/.test(ufrag) && /^[A-Za-z0-9+/]{22,255}$/.test(pwd) && this.SETUPS.includes(setup);
    },
    /** A host address and its UDP port, safe to put on a candidate line. */
    validCandidate({ address, port }) {
      return Number.isInteger(port) && port > 0 && port < 65536 && /^[\w.:-]{1,255}$/.test(address);
    },
    /** The parts of one data channel, or null. A whole description keeps its own media id and SCTP port. */
    parseSdp(sdp, whole = false) {
      const raw = String(sdp || '');
      if (/\r(?!\n)/.test(raw)) return null;
      const lines = raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      const media = lines.filter(line => line.startsWith('m='));
      if (media.length !== 1 || !/^m=application \d+ UDP\/DTLS\/SCTP webrtc-datachannel$/.test(media[0])) return null;
      const value = name => { const line = lines.find(item => item.startsWith('a=' + name + ':')); return line ? line.slice(name.length + 3).trim() : ''; };
      const ufrag = value('ice-ufrag'), pwd = value('ice-pwd'), setup = value('setup'), mid = value('mid'), port = value('sctp-port');
      const print = /^sha-256 ((?:[0-9A-F]{2}:){31}[0-9A-F]{2})$/i.exec(value('fingerprint'));
      if (!this.validIce(ufrag, pwd, setup) || !print) return null;
      if (whole) {
        if (lines[0] !== 'v=0' || !/^\S+$/.test(mid) || (port && (!/^\d{1,5}$/.test(port) || Number(port) > 65535))) return null;
      } else if (mid !== '0' || (port && port !== '5000')) return null;
      const candidates = [];
      lines.filter(line => line.startsWith('a=candidate:')).forEach(line => {
        const field = line.slice(12).split(/\s+/);   // foundation component protocol priority address port typ type ...
        if (field.length < 8 || field[1] !== '1' || field[2].toLowerCase() !== 'udp' || field[6] !== 'typ' || field[7] !== 'host') return;
        const candidate = { address: field[4], port: Number(field[5]) };
        if (!this.validCandidate(candidate)) return;
        if (!candidates.some(known => known.address === candidate.address && known.port === candidate.port)) candidates.push(candidate);
      });
      return { ufrag, pwd, setup, fingerprint: print[1].split(':').map(byte => parseInt(byte, 16)), candidates };
    },
    /** A full data-channel description from the parts of parseSdp. */
    buildSdp(info) {
      if (!this.validIce(info.ufrag, info.pwd, info.setup)) throw new Error('bad sdp');
      if (!info.candidates.every(candidate => this.validCandidate(candidate))) throw new Error('bad candidate');
      const hex = info.fingerprint.map(byte => byte.toString(16).toUpperCase().padStart(2, '0')).join(':');
      return ['v=0', 'o=- 4611731400430051336 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS',
        'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
        ...info.candidates.map((candidate, index) => 'a=candidate:' + (index + 1) + ' 1 udp ' + (2122260223 - index) + ' ' + candidate.address + ' ' + candidate.port + ' typ host generation 0'),
        'a=end-of-candidates', 'a=ice-ufrag:' + info.ufrag, 'a=ice-pwd:' + info.pwd, 'a=ice-options:trickle', 'a=fingerprint:sha-256 ' + hex,
        'a=setup:' + info.setup, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144'].join('\r\n') + '\r\n';
    },
    /** The parts as bytes. Version 2 (the usual one): setup in the first byte (2 + 16 x setup), ICE name and password as their base64 bytes
        (length byte + 128: 3 bytes for "Wz7q" in place of 4), then the fingerprint and the candidates (4: IPv4, 16: a .local name, 0: a name)
        with their ports. Version 1 (first byte 1, then setup; texts as they are) when a text does not fit version 2. */
    pack(info) {
      const encoder = new TextEncoder();
      const plainText = value => { const bytes = Array.from(encoder.encode(value)); return [bytes.length, ...bytes]; };
      const compactText = value => {
        if (/^[A-Za-z0-9+/]+$/.test(value) && value.length % 4 === 0) { const bytes = Array.from(atob(value), char => char.charCodeAt(0)); if (bytes.length < 128 && btoa(String.fromCharCode(...bytes)) === value) return [128 + bytes.length, ...bytes]; }
        const bytes = plainText(value);
        return bytes[0] < 128 ? bytes : null;
      };
      const texts = [info.ufrag, info.pwd, ...info.candidates.map(candidate => candidate.address)];
      const compact = texts.every(value => compactText(value));   // (a text of 128 bytes or more: version 1)
      const text = compact ? compactText : plainText;
      const out = compact ? [2 + 16 * this.SETUPS.indexOf(info.setup)] : [1, this.SETUPS.indexOf(info.setup)];
      out.push(...text(info.ufrag), ...text(info.pwd), ...info.fingerprint, info.candidates.length);
      info.candidates.forEach(({ address, port }) => {
        const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(address), uuid = this.UUID.exec(address);
        if (ipv4 && ipv4.slice(1).every(part => Number(part) < 256)) out.push(4, ...ipv4.slice(1).map(Number));
        else if (uuid) out.push(16, ...uuid.slice(1).join('').match(/../g).map(pair => parseInt(pair, 16)));
        else out.push(0, ...plainText(address));
        out.push(port >> 8, port & 255);
      });
      return new Uint8Array(out);
    },
    /** The parts from pack's bytes, version 1 or 2 (throws on bytes it did not make). */
    unpack(bytes) {
      let at = 0;
      const take = count => { if (at + count > bytes.length) throw new Error('short code'); const part = Array.from(bytes.slice(at, at + count)); at += count; return part; };
      const plainText = () => new TextDecoder().decode(new Uint8Array(take(take(1)[0])));
      const compactText = () => { const length = take(1)[0]; return length >= 128 ? btoa(String.fromCharCode(...take(length - 128))) : new TextDecoder().decode(new Uint8Array(take(length))); };
      const first = take(1)[0], version = first === 1 ? 1 : first & 15, setupIndex = version === 1 ? take(1)[0] : first >> 4;
      if ((version !== 1 && version !== 2) || !this.SETUPS[setupIndex]) throw new Error('unknown code');
      const text = version === 2 ? compactText : plainText;
      const info = { setup: this.SETUPS[setupIndex], ufrag: text(), pwd: text(), fingerprint: take(32), candidates: [] };
      const count = take(1)[0];
      for (let index = 0; index < count; index++) {
        const kind = take(1)[0];
        let address;
        if (kind === 4) address = take(4).join('.');
        else if (kind === 16) { const hex = take(16).map(byte => byte.toString(16).padStart(2, '0')).join(''); address = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-') + '.local'; }
        else if (kind === 0) address = plainText();
        else throw new Error('unknown candidate');
        const [high, low] = take(2);
        info.candidates.push({ address, port: high * 256 + low });
      }
      if (at !== bytes.length) throw new Error('long code');
      return info;
    },
    /** Bytes as base64url (no padding). */
    toBase64url(bytes) { let text = ''; bytes.forEach(byte => { text += String.fromCharCode(byte); }); return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    /** Base64url back to bytes. */
    fromBase64url(text) { const plain = atob(String(text).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(plain, char => char.charCodeAt(0)); },
    /** Bytes as base32 (A-Z, 2-7): the code to type, in groups of four. */
    toBase32(bytes) {
      let bits = 0, value = 0, text = '';
      bytes.forEach(byte => { value = (value << 8) | byte; bits += 8; while (bits >= 5) { text += this.B32[(value >>> (bits - 5)) & 31]; bits -= 5; } value &= 255; });
      if (bits > 0) text += this.B32[(value << (5 - bits)) & 31];
      return text.match(/.{1,4}/g).join(' ');
    },
    /** A typed base32 code back to bytes (spaces, dashes and lower case allowed; 0, 1 and 8 read as O, I and B); null when it holds other letters. */
    fromBase32(text) {
      const input = String(text);
      if (input.length > this.MAX_PASTE) return null;
      const clean = input.toUpperCase().replace(/[\s-]/g, '').replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B');
      if (Math.floor(clean.length * 5 / 8) > Math.floor((this.MAX_BODY - 1) * 3 / 4) + 1) return null;
      if (!clean || /[^A-Z2-7]/.test(clean)) return null;
      const out = [];
      let bits = 0, value = 0;
      for (const char of clean) { value = (value << 5) | this.B32.indexOf(char); bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } value &= (1 << bits) - 1; }
      return new Uint8Array(out);
    },
    /** Text deflated (CompressionStream, raw deflate). */
    async deflate(text) { return new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); },
    /** Stop oversized descriptions while inflating, before collecting all their text. */
    async inflate(bytes) {
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const decoder = new TextDecoder('utf-8', { fatal: true });
      let total = 0, text = '';
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) return text + decoder.decode();
          total += value.byteLength;
          if (total > this.MAX_SDP) throw new Error('code too large');
          text += decoder.decode(value, { stream: true });
        }
      } finally { reader.cancel().catch(() => {}); }
    },
    /** A description (its sdp) as a body: "c" + packed parts, else "z" + the whole description deflated. */
    async encode(sdp) {
      const info = this.parseSdp(sdp);
      return info && info.candidates.length <= 255 ? 'c' + this.toBase64url(this.pack(info)) : 'z' + this.toBase64url(await this.deflate(sdp));
    },
    /** A body back to a description (throws on a broken body). */
    async decode(body) {
      const code = String(body);
      if (code.length > this.MAX_BODY) throw new Error('code too large');
      const kind = code.charAt(0), bytes = this.fromBase64url(code.slice(1));
      if (kind === 'c') {
        const sdp = this.buildSdp(this.unpack(bytes));
        if (sdp.length > this.MAX_SDP) throw new Error('code too large');   // Packed fields are ASCII.
        return sdp;
      }
      if (kind === 'z') {
        const sdp = await this.inflate(bytes);
        if (!this.parseSdp(sdp, true)) throw new Error('bad sdp');
        return sdp;
      }
      throw new Error('unknown code');
    },
    /** A body as the code to type: base32 of its kind letter and its bytes; a packed version 2 body leaves the letter out (its first byte tells it). */
    typedCode(body) {
      const bytes = this.fromBase64url(String(body).slice(1));
      return this.toBase32(String(body).charAt(0) === 'c' && this.isCompactStart(bytes[0]) ? bytes : Uint8Array.from([String(body).charCodeAt(0), ...bytes]));
    },
    /** True for the first byte of a version 2 pack (2, 18 or 34: never "c" or "z"). */
    isCompactStart(byte) { return (byte & 15) === 2 && byte >> 4 < this.SETUPS.length; },
    /** The 2-letter id of a pairing, made from its offer's body: a typed offer (no QR chunk to carry the id) gives the phone the same id. */
    pairId(body) {
      const letters = 'abcdefghijkmnpqrstuvwxyz23456789';
      let hash = 0;
      for (const char of String(body)) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
      return letters[hash & 31] + letters[(hash >>> 5) & 31];
    },
    /** A typed code back to a body, or null. */
    bodyOfTyped(text) {
      const bytes = this.fromBase32(text);
      if (!bytes || bytes.length < 2) return null;
      const compact = this.isCompactStart(bytes[0]);
      if (!compact && bytes[0] !== 99 && bytes[0] !== 122) return null;   // ("c" or "z")
      const data = compact ? bytes : bytes.subarray(1);
      if (data.length > Math.floor((this.MAX_BODY - 1) * 3 / 4)) return null;
      return (compact ? 'c' : String.fromCharCode(bytes[0])) + this.toBase64url(data);
    },
    /** The body cut into QR chunks of at most `size` letters of body each (at most 9 chunks; null when it needs more). */
    split(kind, id, body, size) {
      const step = Math.max(20, size), count = Math.ceil(body.length / step);
      if (count > 9) return null;
      return Array.from({ length: count }, (unused, index) => this.PREFIX + kind + id + (index + 1) + count + body.slice(index * step, (index + 1) * step));
    },
    /** One chunk read from a QR or an address (#R1…): { kind, id, index, count, data }, or null. */
    parseChunk(text) {
      const input = String(text || '');
      if (input.length > this.MAX_PASTE) return null;
      const found = /(?:^|#)R1([OA])([A-Za-z0-9]{2})([1-9])([1-9])([A-Za-z0-9_-]+)$/.exec(input.trim());
      if (!found || found[5].length > this.MAX_BODY || Number(found[3]) > Number(found[4])) return null;
      return { kind: found[1], id: found[2], index: Number(found[3]), count: Number(found[4]), data: found[5] };
    },
    /** Keep one bounded set in index order. The newest scan comes first. */
    collect(chunks, kind, id) {
      const count = chunks.find(item => item && item.kind === kind && item.id === id)?.count;
      if (!Number.isInteger(count) || count < 1 || count > 9) return null;
      const parts = [];
      for (const item of chunks) {
        if (!item || item.kind !== kind || item.id !== id || item.count !== count) continue;
        const { index, data } = item;
        if (Number.isInteger(index) && index >= 1 && index <= count && typeof data === 'string' && !parts[index - 1]) parts[index - 1] = { kind, id, index, count, data };
      }
      return parts.reduce((size, item) => size + item.data.length, 0) <= this.MAX_BODY ? parts.filter(Boolean) : null;
    },
    /** The whole body once every chunk of one code is there, else null. */
    join(chunks, kind, id) {
      const parts = this.collect(chunks, kind, id);
      return parts && parts.length === parts[0]?.count ? parts.map(item => item.data).join('') : null;
    },
    /** What a phone's message asks the presenting page to do ({ kind: next | back | go | blank | demo | pointer, ... }), or null for anything else.
        go: a slide number within 0..slideCount-1; pointer: x and y from 0..1 to stage pixels. */
    action(message, slideCount, width, height) {
      if (!message || typeof message !== 'object') return null;
      const unit = value => Math.min(1, Math.max(0, Number(value)));
      switch (message.t) {
        case 'next': return { kind: 'next' };
        case 'prev': return { kind: 'back' };
        case 'go': return Number.isInteger(message.index) && message.index >= 0 && message.index < slideCount ? { kind: 'go', index: message.index } : null;
        case 'black': return { kind: 'blank', on: message.on === true };
        case 'demo': return { kind: 'demo', on: message.on === true };
        case 'pointer':
          if (message.on !== true) return { kind: 'pointer', on: false };
          if (!Number.isFinite(Number(message.x)) || !Number.isFinite(Number(message.y))) return null;
          return { kind: 'pointer', on: true, x: Math.round(unit(message.x) * width), y: Math.round(unit(message.y) * height) };
        default: return null;
      }
    },
  };
