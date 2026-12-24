//@ Section 17: thumbnailMaker (File › Share and export… › Images › YouTube thumbnail): three 16:9 proposals from the title slide, thumbnailFit and thumbnailBoxes.
//@ uses: editor, editorCanvas, exportScope, slidePictures, canvasToBlob, root, editorTitle, exportStem, downloadFile, showToast, fontsOrCap, CONFIG (from 17-editor-core-editor, 18-editor-canvas, 17-editor-export, 17-editor-outline-pictures-2, 17-editor-core, 02-state, 13-files-import, 03c-interface, 07-cover-title, 01-config)
//@ where: editor-only
  /* ---- YouTube thumbnails ----
     Three proposals drawn on canvases from the title slide: a few large words in the theme's colours and fonts, and room for a photo of the
     presenter (chosen from this computer; it stays here). Saved at 3840 x 2160 (YouTube's recommended size) as a JPEG of at most 2 MB (its mobile limit). */
  const THUMBNAIL_LIMIT = 2000000;
  const THUMBNAIL_LAYOUTS = ['right', 'left', 'slide'];   // (where the photo goes; 'slide': the title slide behind the words)

  /** The first few words of a title (6 at most, so they stay readable in a video list). */
  function thumbnailWords(title) { return String(title || '').trim().split(/\s+/).slice(0, 6).join(' '); }

  /** Where the words and the photo go on a 1280 x 720 picture. */
  function thumbnailBoxes(layout) {
    if (layout === 'left') return { photo: { x: 0, y: 0, width: 480, height: 720 }, words: { x: 544, y: 80, width: 672, height: 560 } };
    if (layout === 'right') return { photo: { x: 800, y: 0, width: 480, height: 720 }, words: { x: 64, y: 80, width: 672, height: 560 } };
    return { photo: { x: 880, y: 320, width: 360, height: 360 }, words: { x: 64, y: 80, width: 752, height: 560 } };
  }

  /** The largest size (220 down to 56) at which the words fit `box` in at most 3 lines; measure(text, size) gives a line's width. */
  function thumbnailFit(words, box, measure) {
    const list = String(words).trim().split(/\s+/).filter(Boolean);
    for (let size = 220; ; size -= 4) {
      const lines = [];
      list.forEach(word => {
        const last = lines.length - 1;
        if (last >= 0 && measure(lines[last] + ' ' + word, size) <= box.width) lines[last] += ' ' + word;
        else lines.push(word);
      });
      const fits = lines.length <= 3 && lines.length * size * 1.08 <= box.height && lines.every(line => measure(line, size) <= box.width);
      if (fits || size <= 56) return { size, lines: lines.slice(0, 3) };
    }
  }

  const thumbnailMaker = {
    photo: null,   // the chosen photo (an ImageBitmap): kept while the page is open, never stored or sent

    /** The window: the words, a photo, three proposals to choose from, Save. */
    async open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('thumb.title'), { icon: 'image' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p><div class="picture-options">' +
        '<label class="editor-field"><span class="thumb-words-label"></span><input type="text" class="thumb-words" maxlength="80"></label>' +
        '<label class="editor-field"><span class="thumb-photo-label"></span><input type="file" class="thumb-photo" accept="image/*"></label></div>' +
        '<div class="thumb-list" role="radiogroup"></div>' +
        '<div class="editor-buttons"><button type="button" class="is-primary thumb-go" disabled></button></div></div>';
      const box = grid.querySelector('.reading-box'), words = box.querySelector('.thumb-words'), list = box.querySelector('.thumb-list'), go = box.querySelector('.thumb-go');
      box.querySelector('.editor-note').textContent = ui('thumb.intro');
      box.querySelector('.thumb-words-label').textContent = ui('thumb.words');
      box.querySelector('.thumb-photo-label').textContent = ui('thumb.photo');
      list.setAttribute('aria-label', ui('thumb.proposals'));
      go.textContent = ui('thumb.save');
      words.value = thumbnailWords(editorTitle());
      let chosen = 0, backdrop = null;
      const canvases = THUMBNAIL_LAYOUTS.map((layout, at) => {
        const label = document.createElement('label'), radio = document.createElement('input'), canvas = document.createElement('canvas');
        label.className = 'thumb-choice';
        radio.type = 'radio';
        radio.name = 'thumb-layout';
        radio.checked = !at;
        radio.setAttribute('aria-label', ui('thumb.proposal', { number: at + 1 }));
        radio.addEventListener('change', () => { chosen = at; });
        canvas.width = 640;
        canvas.height = 360;
        label.append(radio, canvas);
        list.append(label);
        return canvas;
      });
      const redraw = () => canvases.forEach((canvas, at) => this.paint(canvas, THUMBNAIL_LAYOUTS[at], words.value, backdrop, true));
      words.addEventListener('input', redraw);
      box.querySelector('.thumb-photo').addEventListener('change', async event => {
        const file = event.target.files[0];
        try { this.photo = file ? await createImageBitmap(file) : null; }
        catch (error) { this.photo = null; showToast(ui('thumb.badPhoto')); }
        redraw();
      });
      go.addEventListener('click', async () => {
        go.disabled = true;
        try {
          await this.save(THUMBNAIL_LAYOUTS[chosen], words.value, backdrop);
          showToast(ui('thumb.saved'));
        } catch (error) { console.error(error); showToast(ui('pictures.notDrawn')); }
        go.disabled = false;
      });
      const style = getComputedStyle(root);
      await fontsOrCap(document.fonts.load('800 100px ' + style.getPropertyValue('--font-display').trim(), words.value || 'A'), CONFIG.fontWaitMs);
      redraw();
      try {
        const first = exportScope.scenesFor('', false).filter(scene => !scene.hasAttribute('data-skip'))[0];
        if (first) backdrop = await createImageBitmap(await slidePictures.draw(first, { width: 1280, height: 720 }));
      } catch (error) { console.error(error); }   // (no slide picture: the third proposal keeps the plain background)
      redraw();
      go.disabled = false;
    },

    /** One proposal on `canvas` (any 16:9 size); `preview` marks the room for a photo that is not chosen yet. */
    paint(canvas, layout, words, backdrop, preview) {
      const style = getComputedStyle(root), value = name => style.getPropertyValue(name).trim();
      const background = value('--color-background') || '#000', text = value('--color-text') || '#fff', accent = value('--color-accent') || text;
      const context = canvas.getContext('2d'), scale = canvas.width / 1280, { photo, words: area } = thumbnailBoxes(layout);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.imageSmoothingQuality = 'high';
      context.fillStyle = background;
      context.fillRect(0, 0, 1280, 720);
      if (layout === 'slide' && backdrop) {
        context.filter = 'blur(' + 28 * scale + 'px)';   // (a filter counts canvas pixels, not the scaled ones)
        context.drawImage(backdrop, -60, -34, 1400, 788);
        context.filter = 'none';
        context.globalAlpha = 0.72;
        context.fillRect(0, 0, 1280, 720);
        context.globalAlpha = 1;
      }
      if (this.photo) {
        const fit = Math.max(photo.width / this.photo.width, photo.height / this.photo.height);
        const width = photo.width / fit, height = photo.height / fit;
        context.drawImage(this.photo, (this.photo.width - width) / 2, (this.photo.height - height) * 0.25, width, height, photo.x, photo.y, photo.width, photo.height);
      } else if (preview) {
        context.strokeStyle = accent;
        context.lineWidth = 4;
        context.setLineDash([16, 12]);
        context.strokeRect(photo.x + 24, photo.y + 24, photo.width - 48, photo.height - 48);
        context.setLineDash([]);
        context.fillStyle = accent;
        context.font = '600 40px ' + (value('--font-body') || 'sans-serif');
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(ui('thumb.here'), photo.x + photo.width / 2, photo.y + photo.height / 2, photo.width - 64);
      }
      const font = size => '800 ' + size + 'px ' + (value('--font-display') || 'sans-serif');
      const fitted = thumbnailFit(words, area, (line, size) => { context.font = font(size); return context.measureText(line).width; });
      const height = fitted.lines.length * fitted.size * 1.08, top = area.y + (area.height - height) / 2;
      context.font = font(fitted.size);
      context.textAlign = 'left';
      context.textBaseline = 'middle';
      fitted.lines.forEach((line, at) => {
        context.fillStyle = at === fitted.lines.length - 1 && fitted.lines.length > 1 ? accent : text;
        context.fillText(line, area.x, top + (at + 0.5) * fitted.size * 1.08, area.width);
      });
      context.fillStyle = accent;
      context.fillRect(area.x, top + height + 24, 160, 12);
    },

    /** Downloads the chosen proposal as a JPEG, its quality lowered until it is under YouTube's limit. */
    async save(layout, words, backdrop) {
      const canvas = document.createElement('canvas');
      canvas.width = 3840;
      canvas.height = 2160;
      this.paint(canvas, layout, words, backdrop, false);
      let blob = null;
      for (let quality = 0.92; quality > 0.3; quality -= 0.08) {
        blob = await canvasToBlob(canvas, 'image/jpeg', quality);
        if (blob.size <= THUMBNAIL_LIMIT) break;
      }
      canvas.width = canvas.height = 0;
      downloadFile(exportStem() + '-thumbnail.jpg', blob, 'image/jpeg');
    },
  };
