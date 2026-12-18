//@ Section 3d: zipWriter, the one zip writer (stored, or deflated by the browser's CompressionStream) (the editor's exports: slides as pictures, PowerPoint, carousel, show pack; the transcript's subtitles), and zipTextFiles.
//@ uses: ui (from 04-texts)
//@ where: shared
  /* ---- A zip file (stored; a text part deflated by the browser's own CompressionStream when it has one) ----
     Made piece by piece: start(), add() (a blob, async), addPacked() (a text part: deflated when smaller) or addBytes() (bytes at hand) for each file, then finish() (one
     blob) or finishInto() (a file stream, set as zip.sink before the first add: nothing big stays in memory). Blobs stay
     blobs; their checksums are read in pieces. */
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
    /** The running CRC-32 `c` (start 0xFFFFFFFF) carried over `bytes`; the checksum is (c ^ 0xFFFFFFFF) >>> 0 at the end. */
    crcStep(c, bytes) {
      const table = this.crcTable || (this.crcTable = Array.from({ length: 256 }, (unused, n) => { let k = n; for (let bit = 0; bit < 8; bit++) k = k & 1 ? 0xEDB88320 ^ (k >>> 1) : k >>> 1; return k >>> 0; }));
      for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
      return c;
    },
    /** The CRC-32 of a blob, read in pieces (the page stays responsive and nothing big is held); null when `cancelled()` says stop. */
    async crcOfBlob(blob, cancelled) {
      const reader = (typeof blob.stream === 'function' ? blob.stream() : new Response(blob).body).getReader();
      let c = 0xFFFFFFFF, sinceYield = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        c = this.crcStep(c, value);
        sinceYield += value.length;
        if (sinceYield >= 4194304) {   // (every 4 MB: let the page breathe, and look whether the window was closed)
          sinceYield = 0;
          await new Promise(resume => setTimeout(resume, 0));
          if (cancelled && cancelled()) { reader.cancel().catch(() => {}); return null; }
        }
      }
      return (c ^ 0xFFFFFFFF) >>> 0;
    },
    /** The headers of one file of `size` bytes with checksum `crc` (`packed`: its deflated size, method 8; none: stored): its local header and name now, its directory entry for the end. */
    entry(zip, fileName, size, crc, packed) {
      const name = zip.encoder.encode(fileName), method = packed === undefined ? 0 : 8, stored = packed === undefined ? size : packed;
      const head = this.record(30, [[0, 4, 0x04034B50], [4, 2, 20], [6, 2, 0x0800], [8, 2, method], [10, 2, zip.time], [12, 2, zip.date], [14, 4, crc], [18, 4, stored], [22, 4, size], [26, 2, name.length], [28, 2, 0]]);
      const central = this.record(46, [[0, 4, 0x02014B50], [4, 2, 20], [6, 2, 20], [8, 2, 0x0800], [10, 2, method], [12, 2, zip.time], [14, 2, zip.date], [16, 4, crc], [20, 4, stored], [24, 4, size], [28, 2, name.length], [30, 2, 0], [32, 2, 0], [34, 2, 0], [36, 2, 0], [38, 4, 0], [42, 4, zip.offset]]);
      return { head, name, central };
    },
    /** The blob deflated (raw deflate, the zip's method 8) by the browser's CompressionStream; null when the browser has none, it fails, or it is no smaller. */
    async deflated(blob) {
      if (typeof CompressionStream !== 'function' || blob.size < 128) return null;
      try {
        const packed = await new Response((typeof blob.stream === 'function' ? blob.stream() : new Response(blob).body).pipeThrough(new CompressionStream('deflate-raw'))).blob();
        return packed.size < blob.size ? packed : null;
      } catch (error) { return null; }
    },
    /** Adds one text part (HTML, XML, a text file: a blob): deflated when the browser can and it is smaller, else stored as add() does. False when stopped. */
    async addPacked(zip, fileName, blob, cancelled) {
      const packed = await this.deflated(blob);
      if (!packed) return this.add(zip, fileName, blob, cancelled);
      const crc = await this.crcOfBlob(blob, cancelled);
      if (crc === null || (cancelled && cancelled())) return false;
      const entry = this.entry(zip, fileName, blob.size, crc, packed.size);
      await this.write(zip, [entry.head, entry.name, packed]);
      this.counted(zip, entry, packed.size);
      return true;
    },
    /** Counts a file in: its directory entry is kept and the offset moves on; stops at once past 4 GB (not after every slide is drawn). */
    counted(zip, entry, size) {
      zip.directory.push(entry.central, entry.name);
      zip.offset += 30 + entry.name.length + size;
      zip.count++;
      if (zip.offset > 0xFFFFFFFE) throw new Error(ui('pictures.tooBig'));
    },
    /** Adds one file (a blob) to the zip being made: its headers now, its data as the blob itself. False when stopped. */
    async add(zip, fileName, blob, cancelled) {
      const crc = await this.crcOfBlob(blob, cancelled);
      if (crc === null || (cancelled && cancelled())) return false;
      const entry = this.entry(zip, fileName, blob.size, crc);
      await this.write(zip, [entry.head, entry.name, blob]);
      this.counted(zip, entry, blob.size);
      return true;
    },
    /** Adds one file whose bytes are at hand (a Uint8Array), at once; only for a zip kept in memory (no file stream). */
    addBytes(zip, fileName, bytes) {
      const entry = this.entry(zip, fileName, bytes.length, (this.crcStep(0xFFFFFFFF, bytes) ^ 0xFFFFFFFF) >>> 0);
      zip.pieces.push(entry.head, entry.name, bytes);
      this.counted(zip, entry, bytes.length);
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

  /** A zip file (a blob; stored, names in UTF-8) of text files [{ name, text }]. */
  function zipTextFiles(files) {
    const zip = zipWriter.start();
    files.forEach(file => zipWriter.addBytes(zip, file.name, zip.encoder.encode(file.text)));
    return zipWriter.finish(zip);
  }
