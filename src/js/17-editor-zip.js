//@ Section 17: zipWriter, the store-only zip writer the exports share (slides as pictures, PowerPoint, carousel, show pack), and numberedPictureName.
//@ uses: ui (from 03c-interface)
//@ where: editor-only
  /* ---- A zip file without compression (store) ----
     Made piece by piece: start(), add() for each file, then finish() (one blob) or finishInto() (a file stream, set as
     zip.sink before the first add: nothing big stays in memory). The files stay blobs; their checksums are read in pieces. */
  const zipWriter = {
    crcTable: null,

    /** A new, empty zip; its files carry the time of now. */
    start() {
      const now = new Date();
      return { pieces: [], directory: [], offset: 0, count: 0, sink: null, closed: false, encoder: new TextEncoder(),
        time: (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date: ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate() };
    },
    /** A zip record of `size` bytes from [offset, byte count (2 or 4), value] fields, little-endian. */
    record(size, fields) {
      const view = new DataView(new ArrayBuffer(size));
      fields.forEach(([at, bytes, value]) => (bytes === 4 ? view.setUint32(at, value >>> 0, true) : view.setUint16(at, value, true)));
      return new Uint8Array(view.buffer);
    },
    /** The CRC-32 of a blob, read in pieces (the page stays responsive and nothing big is held); null when `cancelled()` says stop. */
    async crcOfBlob(blob, cancelled) {
      const table = this.crcTable || (this.crcTable = Array.from({ length: 256 }, (unused, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
      const reader = (typeof blob.stream === 'function' ? blob.stream() : new Response(blob).body).getReader();
      let c = 0xFFFFFFFF, sinceYield = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        for (let i = 0; i < value.length; i++) c = table[(c ^ value[i]) & 0xFF] ^ (c >>> 8);
        sinceYield += value.length;
        if (sinceYield >= 4194304) {   // (every 4 MB: let the page breathe, and look whether the window was closed)
          sinceYield = 0;
          await new Promise(resume => setTimeout(resume, 0));
          if (cancelled && cancelled()) { reader.cancel().catch(() => {}); return null; }
        }
      }
      return (c ^ 0xFFFFFFFF) >>> 0;
    },
    /** Adds one file (a blob) to the zip being made: its headers now, its data as the blob itself. False when stopped. */
    async add(zip, fileName, blob, cancelled) {
      const crc = await this.crcOfBlob(blob, cancelled);
      if (crc === null || (cancelled && cancelled())) return false;
      const name = zip.encoder.encode(fileName), size = blob.size;
      const head = this.record(30, [[0, 4, 0x04034B50], [4, 2, 20], [6, 2, 0x0800], [8, 2, 0], [10, 2, zip.time], [12, 2, zip.date], [14, 4, crc], [18, 4, size], [22, 4, size], [26, 2, name.length], [28, 2, 0]]);
      const entry = this.record(46, [[0, 4, 0x02014B50], [4, 2, 20], [6, 2, 20], [8, 2, 0x0800], [10, 2, 0], [12, 2, zip.time], [14, 2, zip.date], [16, 4, crc], [20, 4, size], [24, 4, size], [28, 2, name.length], [30, 2, 0], [32, 2, 0], [34, 2, 0], [36, 2, 0], [38, 4, 0], [42, 4, zip.offset]]);
      await this.write(zip, [head, name, blob]);
      zip.directory.push(entry, name);
      zip.offset += 30 + name.length + size;
      zip.count++;
      if (zip.offset > 0xFFFFFFFE) throw new Error(ui('pictures.tooBig'));   // (stops at once, not after every slide is drawn)
      return true;
    },
    /** The pieces of a file's entry go to the file stream when there is one (nothing stays in memory), else they are kept. */
    async write(zip, pieces) {
      if (!zip.sink) { zip.pieces.push(...pieces); return; }
      for (const piece of pieces) await zip.sink.write(piece);
    },
    /** The end of the zip: the directory of the entries and the closing record. */
    tail(zip) {
      const directorySize = zip.directory.reduce((sum, piece) => sum + piece.length, 0);
      const end = this.record(22, [[0, 4, 0x06054B50], [4, 2, 0], [6, 2, 0], [8, 2, zip.count], [10, 2, zip.count], [12, 4, directorySize], [16, 4, zip.offset], [20, 2, 0]]);
      if (zip.offset + directorySize > 0xFFFFFFFE) throw new Error(ui('pictures.tooBig'));
      return zip.directory.concat([end]);
    },
    /** The zip file (a blob of the pieces: nothing is copied) from the files added. */
    finish(zip) { return new Blob(zip.pieces.concat(this.tail(zip)), { type: 'application/zip' }); },
    /** The zip written to its file stream is finished and closed; false (and nothing committed) when `cancelled()` says stop before the last write or the close. */
    async finishInto(zip, cancelled) {
      for (const piece of this.tail(zip)) {
        if (cancelled && cancelled()) return false;
        await zip.sink.write(piece);
      }
      if (cancelled && cancelled()) return false;
      await zip.sink.close();
      zip.closed = true;
      return true;
    },
  };

  /** The name of slide picture `at` (from 0) of `count`: "07-results.png" (three digits from 100 pictures on; a slide without a usable name is "slide"). */
  function numberedPictureName(at, count, slug) {
    return String(at + 1).padStart(String(count).length > 2 ? 3 : 2, '0') + '-' + (slug || 'slide') + '.png';
  }
