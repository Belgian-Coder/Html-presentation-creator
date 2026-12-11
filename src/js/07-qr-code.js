//@ Section 7: the QR code encoder (byte mode, level M, versions 1 to 10), short links and the .qr-code drawing.
//@ uses: escapeHtml, ui, slideText, slideTextLang (from 03-helpers, 04-texts, 04b-languages)
//@ where: shared
  /* ---- QR code: a small QR encoder (byte mode, error correction level M, versions 1 to 10).
     Up to 213 characters. It follows the QR standard (ISO/IEC 18004); a junior never needs to
     change it: put <div class="qr-code" data-qr="https://..."> on a slide. */
  const qrEncoder = (() => {
    // per version: [total codewords, error-correction codewords per block, blocks]
    const LEVEL_M = [null, [26, 10, 1], [44, 16, 1], [70, 26, 1], [100, 18, 2], [134, 24, 2], [172, 16, 4], [196, 18, 4], [242, 22, 4], [292, 22, 5], [346, 26, 5]];
    const ALIGNMENT = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

    function gfMultiply(x, y) {
      let z = 0;
      for (let i = 7; i >= 0; i--) {
        z = (z << 1) ^ ((z >>> 7) * 0x11D);
        z ^= ((y >>> i) & 1) * x;
      }
      return z & 0xFF;
    }
    function reedSolomonDivisor(degree) {
      const result = new Array(degree).fill(0);
      result[degree - 1] = 1;
      let root = 1;
      for (let i = 0; i < degree; i++) {
        for (let j = 0; j < degree; j++) {
          result[j] = gfMultiply(result[j], root);
          if (j + 1 < degree) result[j] ^= result[j + 1];
        }
        root = gfMultiply(root, 0x02);
      }
      return result;
    }
    function reedSolomonRemainder(data, divisor) {
      const result = divisor.map(() => 0);
      data.forEach(byte => {
        const factor = byte ^ result.shift();
        result.push(0);
        divisor.forEach((coefficient, i) => { result[i] ^= gfMultiply(coefficient, factor); });
      });
      return result;
    }

    /** The data codewords and error correction, interleaved as the standard says. */
    function codewordsFor(bytes, version) {
      const [total, eccPerBlock, blockCount] = LEVEL_M[version];
      const dataCapacity = total - eccPerBlock * blockCount;
      const bits = [];
      const push = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
      push(0b0100, 4);                                  // byte mode
      push(bytes.length, version < 10 ? 8 : 16);        // character count
      bytes.forEach(byte => push(byte, 8));
      push(0, Math.min(4, dataCapacity * 8 - bits.length));   // terminator
      while (bits.length % 8) bits.push(0);
      const data = [];
      for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
      for (let pad = 0xEC; data.length < dataCapacity; pad ^= 0xEC ^ 0x11) data.push(pad);
      // split into blocks: the first blocks are one codeword shorter when it does not divide evenly
      const shortLength = Math.floor(dataCapacity / blockCount);
      const longBlocks = dataCapacity % blockCount;
      const divisor = reedSolomonDivisor(eccPerBlock);
      const blocks = [];
      let offset = 0;
      for (let b = 0; b < blockCount; b++) {
        const length = shortLength + (b >= blockCount - longBlocks ? 1 : 0);
        const blockData = data.slice(offset, offset + length);
        offset += length;
        blocks.push({ data: blockData, ecc: reedSolomonRemainder(blockData, divisor) });
      }
      const result = [];
      for (let i = 0; i <= shortLength; i++) blocks.forEach(block => { if (i < block.data.length) result.push(block.data[i]); });
      for (let i = 0; i < eccPerBlock; i++) blocks.forEach(block => result.push(block.ecc[i]));
      return result;
    }

    function maskBit(mask, x, y) {
      switch (mask) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
        case 5: return (x * y) % 2 + (x * y) % 3 === 0;
        case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
        default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
      }
    }

    /** Builds the module grid for one mask: true = dark. */
    function buildMatrix(codewords, version, mask) {
      const size = version * 4 + 17;
      const modules = Array.from({ length: size }, () => new Array(size).fill(false));
      const isFunction = Array.from({ length: size }, () => new Array(size).fill(false));
      const set = (x, y, dark) => { modules[y][x] = dark; isFunction[y][x] = true; };
      // finder patterns with their separators
      [[3, 3], [size - 4, 3], [3, size - 4]].forEach(([cx, cy]) => {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= size || y >= size) continue;
          const distance = Math.max(Math.abs(dx), Math.abs(dy));
          set(x, y, distance !== 2 && distance !== 4);
        }
      });
      // timing patterns
      for (let i = 0; i < size; i++) {
        if (!isFunction[6][i]) set(i, 6, i % 2 === 0);
        if (!isFunction[i][6]) set(6, i, i % 2 === 0);
      }
      // alignment patterns
      const positions = ALIGNMENT[version];
      positions.forEach((cy, i) => positions.forEach((cx, j) => {
        const last = positions.length - 1;
        if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }));
      // format information (level M = 00) with its error correction
      const formatData = (0b00 << 3) | mask;
      let remainder = formatData;
      for (let i = 0; i < 10; i++) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
      const format = ((formatData << 10) | remainder) ^ 0x5412;
      const formatBit = i => ((format >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) set(8, i, formatBit(i));
      set(8, 7, formatBit(6));
      set(8, 8, formatBit(7));
      set(7, 8, formatBit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, formatBit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, formatBit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, formatBit(i));
      set(8, size - 8, true);   // always dark
      // version information (versions 7 and up)
      if (version >= 7) {
        let versionRemainder = version;
        for (let i = 0; i < 12; i++) versionRemainder = (versionRemainder << 1) ^ ((versionRemainder >>> 11) * 0x1F25);
        const versionBits = (version << 12) | versionRemainder;
        for (let i = 0; i < 18; i++) {
          const dark = ((versionBits >>> i) & 1) === 1;
          const a = size - 11 + (i % 3), b = Math.floor(i / 3);
          set(a, b, dark);
          set(b, a, dark);
        }
      }
      // the data, in the zigzag order of the standard, with the mask
      let bitIndex = 0;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vertical = 0; vertical < size; vertical++) {
          for (let j = 0; j < 2; j++) {
            const x = right - j;
            const upward = ((right + 1) & 2) === 0;
            const y = upward ? size - 1 - vertical : vertical;
            if (isFunction[y][x]) continue;
            let dark = false;
            if (bitIndex < codewords.length * 8) dark = ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) === 1;
            bitIndex++;
            modules[y][x] = dark !== maskBit(mask, x, y);
          }
        }
      }
      return modules;
    }

    /** How hard a mask makes the code to read (rules 1, 2 and 4 of the standard; lower is better). */
    function penalty(modules) {
      const size = modules.length;
      let score = 0, dark = 0;
      for (let y = 0; y < size; y++) {
        let runRow = 1, runColumn = 1;
        for (let x = 0; x < size; x++) {
          if (modules[y][x]) dark++;
          if (x > 0) {
            if (modules[y][x] === modules[y][x - 1]) { runRow++; if (runRow === 5) score += 3; else if (runRow > 5) score++; } else runRow = 1;
            if (modules[x][y] === modules[x - 1][y]) { runColumn++; if (runColumn === 5) score += 3; else if (runColumn > 5) score++; } else runColumn = 1;
          }
          if (x > 0 && y > 0) {
            const colour = modules[y][x];
            if (colour === modules[y][x - 1] && colour === modules[y - 1][x] && colour === modules[y - 1][x - 1]) score += 3;
          }
        }
      }
      score += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
      return score;
    }

    return {
      /** The module grid for `text` (true = dark), or null when it is too long. */
      encode(text) {
        const bytes = Array.from(new TextEncoder().encode(String(text)));
        let version = 1;
        for (; version <= 10; version++) {
          const [total, eccPerBlock, blockCount] = LEVEL_M[version];
          const capacityBits = (total - eccPerBlock * blockCount) * 8;
          if (4 + (version < 10 ? 8 : 16) + bytes.length * 8 <= capacityBits) break;
        }
        if (version > 10) return null;
        const codewords = codewordsFor(bytes, version);
        let best = null, bestScore = Infinity;
        for (let mask = 0; mask < 8; mask++) {
          const modules = buildMatrix(codewords, version, mask);
          const score = penalty(modules);
          if (score < bestScore) { best = modules; bestScore = score; }
        }
        return best;
      },
    };
  })();

  /** A short, typeable form of a QR address: no scheme, no www., no query or trailing slash ("https://www.example.com/feedback/?x=1" gives "example.com/feedback"). */
  function qrShortLink(link) {
    return String(link || '').trim().replace(/^(?:[a-z][a-z0-9+.-]*:\/\/|mailto:)/i, '').replace(/^www\./i, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
  }

  /** The link written beside a QR code follows a new address (the editor's field and the Texts drawer): while it is still the
      layout's example (data-sample, "Votre lien") or shows what the old address gave, so words typed on purpose stay. */
  function followQrLink(element, oldAddress, newAddress) {
    const group = element.closest('.thanks-qr, .qr-block'), written = group && group.querySelector('.qr-link');
    if (!written) return;
    const shown = written.textContent.trim(), old = String(oldAddress || '');
    if (!written.hasAttribute('data-sample') && shown !== '' && shown !== qrShortLink(old) && shown !== old.trim()) return;
    written.removeAttribute('data-sample');
    const node = written.firstChild;
    if (node && node.nodeType === Node.TEXT_NODE && written.childNodes.length === 1) node.nodeValue = qrShortLink(newAddress);   // (the same text node: the Texts drawer's item keeps it)
    else written.textContent = qrShortLink(newAddress);
  }

  /** Draws the QR code of data-qr into the element, as an SVG (dark modules on a white square). */
  function drawQrCode(element) {
    const link = (element.getAttribute('data-qr') || '').trim();
    if (!link) {
      element.innerHTML = '<p class="qr-too-long">' + escapeHtml(ui('components.qrEmpty')) + '</p>';
      return;
    }
    const modules = qrEncoder.encode(link);
    if (!modules) {
      element.innerHTML = '<p class="qr-too-long">' + escapeHtml(ui('components.qrTooLong')) + '</p>';
      return;
    }
    const quiet = 4, size = modules.length + quiet * 2;
    let path = '';
    modules.forEach((row, y) => row.forEach((dark, x) => { if (dark) path += 'M' + (x + quiet) + ' ' + (y + quiet) + 'h1v1h-1z'; }));
    const lang = slideTextLang();   // (the label is in the slides' language: it says so when the stage keeps the original's)
    element.innerHTML = '<svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + escapeHtml(slideText('qr.label', { link })) + '"' + (lang ? ' lang="' + lang + '"' : '') +
      ' shape-rendering="crispEdges"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + path + '" fill="#000"/></svg>';
  }
