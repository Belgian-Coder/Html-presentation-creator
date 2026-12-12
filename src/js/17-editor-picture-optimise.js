//@ Section 17: pictureOptimiser, a picture chosen for the deck is shrunk to what a slide can show (at most 2560 px, never enlarged) and saved as WebP, AVIF or PNG, or the original when that is not smaller; SVG is cleaned.
//@ uses: mediaShrink, blobToDataUrl, CONFIG (from 17-editor-shrink, 03-helpers, 01-config)
//@ where: editor-only
  /* ---- A new picture is saved small ----
     Insert, paste, drop, background, logo, Replace and Picture from the web all read a file through editorCanvas.readFile, which asks
     pictureOptimiser.shrink before the picture goes into the ASSETS block. The browser's own encoders do the work (canvas.toBlob), offline.
     A photo becomes WebP (or AVIF when this browser writes it and that is smaller); a picture with see-through parts or few colours
     (a logo, a screenshot, a drawing) stays PNG unless a lossless WebP is smaller; a GIF and an animated picture are not touched;
     an SVG only loses its comments, metadata and editor leftovers. The original stays whenever the new file is not smaller.
     The alt text, the credit and every reference are on the element and do not change: only the file's data does. */
  const pictureOptimiser = {
    MAX_LONG_SIDE: 2560,        // no picture is kept bigger than this on its long side
    DISPLAY_FACTOR: 2,          // a picture is kept at up to twice the size it is likely shown at
    MIN_BYTES: 16 * 1024,       // a smaller file is not worth the work
    QUALITY: 0.85,              // lossy WebP and AVIF
    FLAT_RATIO: 0.08,           // a picture whose sampled pixels hold fewer different colours than this share is flat (a logo, a screenshot)
    RASTER: /^image\/(png|jpeg|webp|bmp|avif)$/,   // the pictures that may be written again (a GIF and anything else stay)

    /** The longest side a picture is kept at: twice the size it is likely shown at (its `displayLong`, in px), never over 2560. */
    longSideLimit(displayLong) {
      const shown = Number(displayLong) > 0 ? Number(displayLong) : this.MAX_LONG_SIDE / this.DISPLAY_FACTOR;
      return Math.max(1, Math.min(this.MAX_LONG_SIDE, Math.round(shown * this.DISPLAY_FACTOR)));
    },
    /** The size a w x h picture is kept at for this limit on its long side: { w, h, resized }; a picture is never made bigger. */
    targetSize(w, h, limit) {
      const long = Math.max(w, h);
      if (!(long > limit)) return { w, h, resized: false };
      const scale = limit / long;
      return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)), resized: true };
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
    /** What to do with a picture: { action: 'skip' | 'svg' | 'encode', candidates: [{ type, quality }] }. `info`: { mime, animated, alpha, flat, avif (this browser writes AVIF), bytes }. */
    plan(info) {
      if (info.mime === 'image/svg+xml') return { action: 'svg', candidates: [] };
      if (!this.RASTER.test(info.mime || '') || info.animated || !(info.bytes >= this.MIN_BYTES)) return { action: 'skip', candidates: [] };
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
    /** An SVG's text without its XML line, comments, metadata and the leftovers of editors (Inkscape, Sodipodi); a file with a script is left as it is. */
    svgCleaned(text) {
      let out = String(text);
      if (/<script[\s>]/i.test(out)) return out;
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
      else body = encodeURIComponent(cleaned).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%22/g, "'");   // (readable, and still a valid data: URL)
      const made = head + body;
      return made.length < dataUrl.length ? made : dataUrl;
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
    /** The picture saved small: { dataUrl (the new file, or the original when that is not smaller), changed, from, to } ({ w, h } in px, from the picture's own size). `options.displayLong`: the longest side it is likely shown at (default: the slide's); `options.maxLong`: a hard limit on the long side. */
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
      if (blob.size < this.MIN_BYTES || mediaShrink.isAnimated(new Uint8Array(await blob.arrayBuffer()), mime)) return unchanged;
      let picture = null;
      try { picture = await createImageBitmap(blob); } catch (error) { picture = new Image(); picture.src = dataUrl; await picture.decode(); }
      const from = { w: picture.width, h: picture.height };
      const slide = Math.max(CONFIG.stage.width, CONFIG.stage.height);
      let limit = this.longSideLimit(settings.displayLong || slide);
      if (settings.maxLong > 0) limit = Math.min(limit, settings.maxLong);
      const to = this.targetSize(from.w, from.h, limit);
      const canvas = document.createElement('canvas');
      canvas.width = to.w; canvas.height = to.h;
      const context = canvas.getContext('2d');
      context.drawImage(picture, 0, 0, to.w, to.h);
      if (picture.close) picture.close();
      const pixels = context.getImageData(0, 0, to.w, to.h).data;
      const plan = this.plan({ mime, animated: false, alpha: this.hasAlphaIn(pixels), flat: this.isFlat(pixels), avif: await this.canWriteAvif(), bytes: blob.size });
      const made = [];
      for (const candidate of plan.candidates) {
        const out = await new Promise(resolve => canvas.toBlob(resolve, candidate.type, candidate.quality)).catch(() => null);
        if (out && out.type === candidate.type) made.push({ type: candidate.type, size: out.size, blob: out });
      }
      const best = this.smallest(blob.size, made);
      if (!best) return Object.assign(unchanged, { from, to: { w: to.w, h: to.h } });
      return { dataUrl: await blobToDataUrl(best.blob), changed: true, from, to: { w: to.w, h: to.h } };
    },
  };
