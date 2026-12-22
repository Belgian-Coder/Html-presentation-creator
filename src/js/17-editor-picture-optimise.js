//@ Section 17: pictureOptimiser, a picture chosen for the deck is shrunk to what a slide can show (at most 2560 px, 3840 when it fills the slide, a screenshot by whole steps only; never enlarged) and saved as WebP, AVIF or PNG, or the original when that is not smaller; SVG is cleaned; wide colours (Display P3) are kept.
//@ uses: mediaShrink, blobToDataUrl, CONFIG (from 17-editor-shrink, 03-helpers, 01-config)
//@ where: editor-only
  /* ---- A new picture is saved small ----
     Insert, paste, drop, background, logo, Replace and Picture from the web all read a file through editorCanvas.readFile, which asks
     pictureOptimiser.shrink before the picture goes into the ASSETS block. The browser's own encoders do the work (canvas.toBlob), offline.
     A photo becomes WebP (or AVIF when this browser writes it and that is smaller); a picture with see-through parts or few colours
     (a logo, a screenshot, a drawing) stays PNG unless a lossless WebP is smaller; a GIF and an animated picture are not touched;
     an SVG only loses its comments, metadata and editor leftovers. The original stays whenever the new file is not smaller.
     A background or a picture that fills the slide is kept up to 3840 px (a 4K screen); a flat or see-through picture (a Retina screenshot)
     is only made smaller when it is over twice the limit, and then by a whole factor (half, a third), so its text stays sharp.
     A picture with wide colours (a Display P3 photo from a phone) is drawn on a Display P3 canvas and kept only when the new file still
     carries its colour profile; else the original stays. The picture is decoded at the size it is kept at (a 96 MP photo never whole).
     The alt text, the credit and every reference are on the element and do not change: only the file's data does. */
  const pictureOptimiser = {
    MAX_LONG_SIDE: 2560,        // no picture is kept bigger than this on its long side
    FILL_LONG_SIDE: 3840,       // a background or a picture that fills the slide: a 4K screen
    SAMPLE_LONG_SIDE: 2048,     // the colours and see-through parts are looked at in a copy at most this big
    DISPLAY_FACTOR: 2,          // a picture is kept at up to twice the size it is likely shown at
    MIN_BYTES: 16 * 1024,       // a smaller file is not worth the work
    QUALITY: 0.85,              // lossy WebP and AVIF
    FLAT_RATIO: 0.08,           // a picture whose sampled pixels hold fewer different colours than this share is flat (a logo, a screenshot)
    RASTER: /^image\/(png|jpeg|webp|bmp|avif)$/,   // the pictures that may be written again (a GIF and anything else stay)

    /** The longest side a picture is kept at: twice the size it is likely shown at (its `displayLong`, in px), never over 2560 (3840 when it `fills` the slide). */
    longSideLimit(displayLong, fills) {
      const cap = fills ? this.FILL_LONG_SIDE : this.MAX_LONG_SIDE;
      const shown = Number(displayLong) > 0 ? Number(displayLong) : cap / this.DISPLAY_FACTOR;
      return Math.max(1, Math.min(cap, Math.round(shown * this.DISPLAY_FACTOR)));
    },
    /** The size a w x h picture is kept at for this limit on its long side: { w, h, resized }; a picture is never made bigger. */
    targetSize(w, h, limit) {
      const long = Math.max(w, h);
      if (!(long > limit)) return { w, h, resized: false };
      const scale = limit / long;
      return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)), resized: true };
    },
    /** The size a flat or see-through w x h picture (a screenshot, a logo) is kept at: as it is up to twice the limit, else divided by the
        smallest whole number that brings it under the limit (no blurred letters from a step such as 0.89). */
    flatSize(w, h, limit) {
      const long = Math.max(w, h);
      if (!(long > limit * 2)) return { w, h, resized: false };
      const factor = Math.ceil(long / limit);
      return { w: Math.max(1, Math.round(w / factor)), h: Math.max(1, Math.round(h / factor)), resized: true };
    },
    /** The size a picture is kept at: flatSize for a flat or see-through one, else targetSize. */
    keptSize(w, h, limit, flat) {
      return flat ? this.flatSize(w, h, limit) : this.targetSize(w, h, limit);
    },
    /** True when a pixel list (RGBA bytes) holds a see-through pixel. */
    hasAlphaIn(data) {
      for (let at = 3; at < data.length; at += 4) if (data[at] < 255) return true;
      return false;
    },
    /** True when a pixel list (RGBA bytes) is flat: a sample of its pixels holds few different colours (a logo, a screenshot, a drawing), a photo holds many. */
    isFlat(data) {
      const pixels = Math.floor(data.length / 4);
      if (!pixels) return true;
      const step = Math.max(1, Math.floor(pixels / 16384)) | 1;   // (an odd step: it does not line up with the rows)
      const seen = new Set();
      let sampled = 0;
      for (let at = 0; at < pixels; at += step, sampled++) seen.add(((data[at * 4] << 24) | (data[at * 4 + 1] << 16) | (data[at * 4 + 2] << 8) | data[at * 4 + 3]) >>> 0);
      return seen.size / sampled < this.FLAT_RATIO;
    },
    /** What to do with a picture: { action: 'skip' | 'svg' | 'encode', candidates: [{ type, quality }] }. `info`: { mime, animated, alpha, flat, avif (this browser writes AVIF), bytes, wide (its colours are wider than sRGB), p3 (this browser draws on a Display P3 canvas) }. */
    plan(info) {
      if (info.mime === 'image/svg+xml') return { action: 'svg', candidates: [] };
      if (!this.RASTER.test(info.mime || '') || info.animated || !(info.bytes >= this.MIN_BYTES) || (info.wide && !info.p3)) return { action: 'skip', candidates: [] };
      if (info.alpha || info.flat) return { action: 'encode', candidates: [{ type: 'image/png' }, { type: 'image/webp', quality: 1 }] };   // (PNG, unless a lossless WebP is smaller)
      const candidates = [{ type: 'image/webp', quality: this.QUALITY }];
      if (info.avif) candidates.push({ type: 'image/avif', quality: this.QUALITY });
      return { action: 'encode', candidates };
    },
    /** The smallest of the new files ([{ type, size }]) when it is smaller than the original (`originalSize`), else null: the original stays. */
    smallest(originalSize, candidates) {
      let best = null;
      candidates.forEach(candidate => { if (candidate && candidate.size > 0 && candidate.size < originalSize && (!best || candidate.size < best.size)) best = candidate; });
      return best;
    },
    /** An SVG's text without its XML line, comments, metadata and the leftovers of editors (Inkscape, Sodipodi); a file with a script or its own entities is left as it is. */
    svgCleaned(text) {
      let out = String(text);
      if (/<script[\s>]|<!ENTITY/i.test(out)) return out;   // (entities are defined in the DOCTYPE, which would be taken out)
      out = out.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<metadata[\s\S]*?<\/metadata>/gi, '').replace(/<sodipodi:namedview\b[^>]*?(?:\/>|>[\s\S]*?<\/sodipodi:namedview>)/gi, '')
        .replace(/\s(?:inkscape|sodipodi):[\w-]+\s*=\s*"[^"]*"/g, '');
      ['inkscape', 'sodipodi', 'dc', 'cc', 'rdf'].forEach(prefix => {   // (a declaration goes when nothing is left that uses its prefix)
        if (!new RegExp('[<\\s]' + prefix + ':').test(out)) out = out.replace(new RegExp('\\sxmlns:' + prefix + '\\s*=\\s*"[^"]*"', 'g'), '');
      });
      return out.trim();
    },
    /** An SVG data: URL with its text cleaned (the same way of writing it: base64 or text); the same string when nothing could be cleaned or it did not get smaller. */
    svgDataUrl(dataUrl) {
      const at = dataUrl.indexOf(',');
      if (at < 0) return dataUrl;
      const head = dataUrl.slice(0, at + 1), base64 = /;base64/i.test(head);
      let text;
      try {
        text = base64 ? new TextDecoder().decode(Uint8Array.from(atob(dataUrl.slice(at + 1)), char => char.charCodeAt(0))) : decodeURIComponent(dataUrl.slice(at + 1));
      } catch (error) { return dataUrl; }
      const cleaned = this.svgCleaned(text);
      if (cleaned === text) return dataUrl;
      let body;
      if (base64) { let binary = ''; new TextEncoder().encode(cleaned).forEach(byte => { binary += String.fromCharCode(byte); }); body = btoa(binary); }
      else body = encodeURIComponent(cleaned).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/'/g, '%27');   // (readable, and still a valid data: URL; round 319: both quotes stay encoded, so the SVG keeps its own and src="…" and url(…) stay whole)
      const made = head + body;
      return made.length < dataUrl.length ? made : dataUrl;
    },

    /** The colours of an ICC profile's bytes: 'srgb' (an sRGB or grey profile) or 'wide' (any other: Display P3, Adobe RGB, ...). */
    profileKind(icc) {
      if (icc.length >= 20 && String.fromCharCode(icc[16], icc[17], icc[18], icc[19]) === 'GRAY') return 'srgb';
      let text = '';
      for (let at = 0; at < icc.length; at++) text += icc[at] ? String.fromCharCode(icc[at]) : '';   // (a UTF-16 name reads as ASCII without its zero bytes)
      return /sRGB/.test(text) ? 'srgb' : 'wide';
    },
    /** The colour profile a picture file carries: 'none', 'srgb' or 'wide' (JPEG APP2 ICC_PROFILE, PNG iCCP or sRGB, WebP ICCP, AVIF colr). */
    colourProfileOf(bytes, mime) {
      const name = (at, length = 4) => { let text = ''; for (let k = 0; k < length && at + k < bytes.length; k++) text += String.fromCharCode(bytes[at + k]); return text; };
      const big = (at, length = 4) => { let value = 0; for (let k = 0; k < length; k++) value = value * 256 + (bytes[at + k] || 0); return value; };
      if (mime === 'image/jpeg') {
        for (let at = 2; at + 4 <= bytes.length && bytes[at] === 0xFF;) {
          const marker = bytes[at + 1], size = big(at + 2, 2);
          if (marker === 0xDA || marker === 0xD9 || size < 2) break;   // (the picture's data starts: no more header segments)
          if (marker === 0xE2 && name(at + 4, 12) === 'ICC_PROFILE\0') return this.profileKind(bytes.subarray(at + 18, at + 2 + size));
          at += 2 + size;
        }
        return 'none';
      }
      if (mime === 'image/png') {
        for (let at = 8; at + 8 <= bytes.length;) {
          const type = name(at + 4), size = big(at);
          if (type === 'iCCP') { let end = at + 8; while (end < at + 8 + size && bytes[end]) end++; return /srgb/i.test(name(at + 8, end - at - 8)) ? 'srgb' : 'wide'; }   // (its name; the profile itself is compressed)
          if (type === 'sRGB') return 'srgb';
          if (type === 'IDAT' || type === 'IEND') break;
          at += 12 + size;
        }
        return 'none';
      }
      if (mime === 'image/webp') {
        for (let at = 12; at + 8 <= bytes.length;) {
          const size = bytes[at + 4] + bytes[at + 5] * 256 + bytes[at + 6] * 65536 + bytes[at + 7] * 16777216;
          if (name(at) === 'ICCP') return this.profileKind(bytes.subarray(at + 8, at + 8 + size));
          const next = at + 8 + size + (size % 2);
          if (!(next > at)) break;
          at = next;
        }
        return 'none';
      }
      if (mime === 'image/avif') {
        const end = Math.min(bytes.length, 65536);   // (the colr box is in the header, before the picture's data)
        for (let at = 4; at + 12 <= end; at++) {
          if (bytes[at] !== 0x63 || name(at) !== 'colr') continue;
          const kind = name(at + 4), size = big(at - 4);
          if (kind === 'nclx') return [1, 2].includes(big(at + 8, 2)) ? 'srgb' : 'wide';   // (colour primaries 1: sRGB, 2: unspecified)
          if (kind === 'prof' || kind === 'rICC') return this.profileKind(bytes.subarray(at + 8, at - 4 + size));
        }
        return 'none';
      }
      return 'none';
    },
    /** True once the browser has shown it draws on a Display P3 canvas (asked once). */
    p3Drawn: null,
    /** Whether this browser draws on a Display P3 canvas. */
    canDrawP3() {
      if (this.p3Drawn === null) {
        try {
          const context = document.createElement('canvas').getContext('2d', { colorSpace: 'display-p3' });
          this.p3Drawn = !!context && typeof context.getContextAttributes === 'function' && context.getContextAttributes().colorSpace === 'display-p3';
        } catch (error) { this.p3Drawn = false; }
      }
      return this.p3Drawn;
    },
    /** The picture of `blob` decoded at w x h, made smaller smoothly (`how` 'high'), by the nearest pixel ('pixelated': a sample of the colours),
        or as a picture element ('element': a wide-colour picture, whose colours the canvas converts; also the fallback). */
    async decoded(blob, w, h, natural, how) {
      const resize = w !== natural.w || h !== natural.h;
      try {
        if (how === 'element') throw new Error('a picture element');
        return await createImageBitmap(blob, resize ? { resizeWidth: w, resizeHeight: h, resizeQuality: how } : {});
      } catch (error) {
        const image = new Image(), url = URL.createObjectURL(blob);
        try { image.src = url; await image.decode(); } finally { URL.revokeObjectURL(url); }
        return image;
      }
    },
    /** The natural size of the picture of `blob` ({ w, h }), read without decoding all of it. */
    async naturalSize(blob) {
      const image = new Image(), url = URL.createObjectURL(blob);
      try {
        await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('The picture cannot be read.')); image.src = url; });
        return { w: image.naturalWidth, h: image.naturalHeight };
      } finally { URL.revokeObjectURL(url); }
    },
    /** True once the browser has shown it writes AVIF through a canvas (asked once). */
    avifWritten: null,
    /** Whether this browser writes AVIF: a one pixel canvas is asked for it. */
    async canWriteAvif() {
      if (this.avifWritten === null) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        this.avifWritten = await new Promise(resolve => canvas.toBlob(blob => resolve(!!blob && blob.type === 'image/avif'), 'image/avif', 0.5)).catch(() => false);
      }
      return this.avifWritten;
    },
    /** The picture saved small: { dataUrl (the new file, or the original when that is not smaller), changed, from, to } ({ w, h } in px, from the picture's own size). `options.displayLong`: the longest side it is likely shown at (default: the slide's); `options.maxLong`: a hard limit on the long side; `options.fills`: it fills the slide (a background). */
    async shrink(dataUrl, options) {
      const settings = options || {};
      const unchanged = { dataUrl, changed: false, from: null, to: null };
      const mime = mediaShrink.mimeOf(dataUrl);
      if (mime === 'image/svg+xml') {
        const cleaned = this.svgDataUrl(dataUrl);
        return Object.assign(unchanged, { dataUrl: cleaned, changed: cleaned !== dataUrl });
      }
      if (!this.RASTER.test(mime)) return unchanged;
      const blob = await (await fetch(dataUrl)).blob();
      if (blob.size < this.MIN_BYTES) return unchanged;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (mediaShrink.isAnimated(bytes, mime)) return unchanged;
      const wide = this.colourProfileOf(bytes, mime) === 'wide', p3 = wide && this.canDrawP3();
      if (wide && !p3) return unchanged;   // (this browser would write it in sRGB: its colours would fade)
      const from = await this.naturalSize(blob);
      // the colours and see-through parts, from a copy at most SAMPLE_LONG_SIDE big (nearest pixels: no blended colours)
      const sampleSize = this.targetSize(from.w, from.h, this.SAMPLE_LONG_SIDE);
      const sample = await this.decoded(blob, sampleSize.w, sampleSize.h, from, 'pixelated');
      const look = document.createElement('canvas');
      look.width = sampleSize.w; look.height = sampleSize.h;
      const lookContext = look.getContext('2d');
      lookContext.drawImage(sample, 0, 0, sampleSize.w, sampleSize.h);
      if (sample.close) sample.close();
      const pixels = lookContext.getImageData(0, 0, sampleSize.w, sampleSize.h).data;
      const alpha = this.hasAlphaIn(pixels), flat = this.isFlat(pixels);
      look.width = look.height = 0;
      const slide = Math.max(CONFIG.stage.width, CONFIG.stage.height);
      let limit = this.longSideLimit(settings.displayLong || slide, !!settings.fills);
      if (settings.maxLong > 0) limit = Math.min(limit, settings.maxLong);
      const to = this.keptSize(from.w, from.h, limit, (alpha || flat) && !(settings.maxLong > 0));
      const plan = this.plan({ mime, animated: false, alpha, flat, avif: await this.canWriteAvif(), bytes: blob.size, wide, p3 });
      if (plan.action !== 'encode') return Object.assign(unchanged, { from, to: { w: to.w, h: to.h } });
      const picture = await this.decoded(blob, to.w, to.h, from, wide ? 'element' : 'high');
      const canvas = document.createElement('canvas');
      canvas.width = to.w; canvas.height = to.h;
      const made = [];
      try {
        const context = (p3 && canvas.getContext('2d', { colorSpace: 'display-p3' })) || canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(picture, 0, 0, to.w, to.h);
        if (picture.close) picture.close();
        for (const candidate of plan.candidates) {
          const out = await new Promise(resolve => canvas.toBlob(resolve, candidate.type, candidate.quality)).catch(() => null);
          if (!out || out.type !== candidate.type) continue;
          if (wide && this.colourProfileOf(new Uint8Array(await out.arrayBuffer()), candidate.type) !== 'wide') continue;   // (the new file lost the wide colours: not used)
          made.push({ type: candidate.type, size: out.size, blob: out });
        }
      } finally { canvas.width = canvas.height = 0; }   // (the canvas's pixels, megabytes for a 4K picture, are given back at once, also after an error)
      const best = this.smallest(blob.size, made);
      if (!best) return Object.assign(unchanged, { from, to: { w: to.w, h: to.h } });
      return { dataUrl: await blobToDataUrl(best.blob), changed: true, from, to: { w: to.w, h: to.h } };
    },
  };
