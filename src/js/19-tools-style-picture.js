//@ Section 19: editorTools methods for a picture's fit, focus, adjustments, frame and zoom, and marking example texts.
//@ inside: const editorTools = { ... } (from 19-tools-style)
//@ uses: escapeHtml, ui, editor, IMAGE_FOCUS, IMAGE_ZOOMS, IMAGE_LOOKS, duotone, lookParts, editorCanvas, editorControls, pictureThumbnail, ADJUSTS, viewBoxSides, clamp, deck (from 03-helpers, 04-texts, 17-editor-core-editor, 19-tools-animations, 13-themes, 18-editor-canvas, 18-canvas-controls, 20-editor-gallery, 02-state)
//@ where: editor-only
    /** Image fit (Element tab, Image). */
    imageFitHtml(image) {
      const fit = image.style.objectFit || '';
      const option = (value, label) => '<option value="' + value + '"' + (value === fit ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>';
      // the focus: which part of the image stays in view when it is cut (cover) or where it sits (contain); plain object-position
      const focus = image.style.objectPosition || '';
      const focusOption = ([value, label]) => '<option value="' + escapeHtml(value) + '"' + (value === focus ? ' selected' : '') + '>' + escapeHtml(/^editor\./.test(label) ? ui(label) : label) + '</option>';
      const focusChoices = IMAGE_FOCUS.concat(focus && !IMAGE_FOCUS.some(([value]) => value === focus) ? [[focus, focus]] : []);   // written by hand
      const zoom = this.imageZoomOf(image);
      const zoomChoices = IMAGE_ZOOMS.concat(zoom && !IMAGE_ZOOMS.includes(zoom) ? [zoom] : []);   // written by hand
      const zoomOption = value => '<option value="' + value + '"' + (value === zoom ? ' selected' : '') + '>' + escapeHtml(value === 'custom' ? ui('editor.zoomCustom') : value ? value + '%' : ui('editor.zoomWhole')) + '</option>';
      return editor.field('editor.imageFit', '<select data-tool-field="objectFit">' + option('', 'editor.fitDefault') + option('contain', 'editor.fitContain') + option('cover', 'editor.fitCover') + option('fill', 'editor.fitFill') + '</select>', ui('editor.imageFitNote')) +
        editor.field('editor.imageZoom', '<select data-tool-field="imageZoom">' + zoomChoices.map(zoomOption).join('') + '</select>', ui('editor.imageZoomNote')) +
        this.frameFieldHtml(image) +
        editor.field('editor.imageLook', '<select data-tool-field="imageLook">' + IMAGE_LOOKS
          // a duotone is an SVG filter, and Chrome cannot animate a filter list with one in it: not for an image that blurs or glows on its own click
          .filter(([value]) => !(value.startsWith('url(') && value !== lookParts(image).preset && image.matches('[data-reveal-effect="blur"], [data-reveal-effect="glow"]')))
          .map(([value, label]) => '<option value="' + escapeHtml(value) + '"' + (value === lookParts(image).preset ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>',
          lookParts(image).preset.startsWith('url(') ? ui('editor.imageLookDuotoneNote') : '') +
        this.adjustFieldsHtml(image) +
        (image.parentElement && image.parentElement !== editorCanvas.scene && getComputedStyle(image.parentElement).overflow === 'hidden' && !image.hasAttribute('data-animation') && !image.closest('.screenshot') ?   // (not the screenshot switcher: it moves and zooms its own pictures)   // in a frame that cuts it: room to zoom
          editor.field('editor.kenBurns', '<select data-tool-field="kenBurns">' + [['off', 'editor.kenBurnsOff'], ['', 'editor.kenBurnsIn'], ['out', 'editor.kenBurnsOut'], ['left', 'editor.kenBurnsLeft'], ['right', 'editor.kenBurnsRight']]
            .map(([value, label]) => '<option value="' + value + '"' + ((image.hasAttribute('data-ken-burns') ? (['out', 'left', 'right'].includes(image.getAttribute('data-ken-burns')) ? image.getAttribute('data-ken-burns') : '') : 'off') === value ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>') : '') +
        (fit === 'fill' && !zoom ? '' : editor.field('editor.imageFocus', '<select data-tool-field="objectPosition">' + focusChoices.map(focusOption).join('') + '</select>', ui('editor.imageFocusNote')) + this.focusPadHtml(image, focus));
    },
    /** The focus pad (a small copy of the picture and a dot; editorControls.focusPad takes the drag): where the focus is now. */
    focusPadHtml(image, focus) {
      const [x, y] = (/^([\d.]+)% ([\d.]+)%$/.exec(focus) || ['', 50, 50]).slice(1);   // ('' = the middle; a hand-written value: the dot stays in the middle)
      return '<div class="focus-pad" aria-hidden="true" style="aspect-ratio: ' + image.naturalWidth + ' / ' + image.naturalHeight + '; background-image: url(' + pictureThumbnail(image) + ')"><i style="left: ' + x + '%; top: ' + y + '%"></i></div>';
    },
    /** Brightness, Contrast and Colour sliders (Image section) and, when one is moved, a button that puts all three back. */
    adjustFieldsHtml(image) {
      const { adjust } = lookParts(image);
      return '<div class="editor-adjust">' + ADJUSTS.map(([name, label, min, max], index) =>
        editor.field(label, '<input type="range" data-tool-field="adjust-' + name + '" min="' + min + '" max="' + max + '" step="5" value="' + Math.round(adjust[index] * 100) + '"><output>' + Math.round(adjust[index] * 100) + '%</output>')).join('') + '</div>' +
        (adjust.every(part => part === 1) ? '' : '<div class="editor-buttons"><button data-action="adjust-reset" data-ui="editor.adjustReset"></button></div>');
    },
    /** Frame (Image, Video): a browser window, a phone or a polaroid around a picture or video in its frame (data-frame, css/05). */
    frameFieldHtml(media) {
      const frame = media.parentElement && media.parentElement.matches('.image-frame, .video-frame') ? media.parentElement : null;
      if (!frame) return '';
      const current = frame.getAttribute('data-frame') || '';
      return editor.field('editor.imageFrame', '<select data-tool-field="imageFrame">' +
        [['', 'editor.frameNone'], ['browser', 'editor.frameBrowser'], ['phone', 'editor.framePhone'], ['polaroid', 'editor.framePolaroid']].map(([value, label]) => '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>') +
        (current === 'polaroid' ? editor.field('editor.frameCaption', '<input data-tool-field="frameCaption" maxlength="60" value="' + escapeHtml(frame.getAttribute('data-caption') || '') + '">', ui('editor.frameCaptionNote')) : '');
    },
    /** A polaroid's caption, handwritten on its wide bottom edge. The frame cuts what is inside it, so the caption
        cannot be an element in it: it is a picture of the text (an SVG in --caption, css/05). data-caption keeps the
        text itself, for this field. */
    setFrameCaption(frame, text) {
      const caption = String(text || '').trim().slice(0, 60);
      if (!caption) { frame.removeAttribute('data-caption'); frame.style.removeProperty('--caption'); return; }
      const xml = caption.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const fonts = 'Segoe Print, Bradley Hand, Comic Sans MS, cursive';
      // as wide as the text (measured with the same fonts) plus a margin: in a narrow polaroid the whole caption gets smaller
      const measure = (this.captionCanvas || (this.captionCanvas = document.createElement('canvas'))).getContext('2d');
      measure.font = '26px ' + fonts.split(', ').map(font => (/ /.test(font) ? '"' + font + '"' : font)).join(', ');
      const width = Math.ceil(measure.measureText(caption).width) + 48;
      const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + width + " 62' preserveAspectRatio='xMidYMid meet'><text x='" + width / 2 + "' y='41' text-anchor='middle' " +
        "font-family='" + fonts + "' font-size='26' fill='#3b3a36'>" + xml + '</text></svg>';
      frame.setAttribute('data-caption', caption);
      frame.style.setProperty('--caption', 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")');
    },
    /** The image's zoom in % read back from its view box (--view-box: inset(top right bottom left), js 02); '' = none,
        'custom' = one this field did not write (other units, not the same cut both ways, another function). */
    imageZoomOf(image) {
      const written = /(?:^|;)\s*(?:--view-box|object-view-box)\s*:\s*([^;]*)/.exec(image.getAttribute('style') || '');
      if (!written || written[1].trim() === 'none') return '';
      if (image.hasAttribute('data-crop')) return 'custom';   // ✂ Crop made it: not a Zoom
      const match = written[1].trim().match(/^inset\(([^)]*)\)$/);
      const parts = match ? match[1].trim().split(/\s+/) : [];
      if (!parts.length || parts.length > 4 || parts.some(part => !/^[\d.]+%$|^0$/.test(part))) return 'custom';
      const [top, right, bottom, left] = viewBoxSides(image);   // (written short, as CSS does: inset(25%) = all four sides)
      if (Math.abs((top + bottom) - (right + left)) > 0.1) return 'custom';   // a crop, not a zoom
      const shown = 1 - (right + left) / 100;   // the part of the width (and height) still in view
      return shown > 0 && shown < 1 ? String(Math.round(100 / shown)) : '';
    },
    /** Writes the zoom: the part shown is 1/zoom of the width and height, placed by the focus (object-position). */
    setImageView(image, zoom) {
      const factor = parseFloat(zoom) / 100;
      image.style.removeProperty('object-view-box');   // (an older file's)
      if (!(factor > 1)) { image.style.removeProperty('--view-box'); return; }
      const [x, y] = (image.style.objectPosition || '50% 50%').split(/\s+/).map(part => clamp(parseFloat(part), 0, 100) / 100);
      const cut = (1 - 1 / factor) * 100;   // % of the image left out, per direction
      const percent = value => (Math.round(value * 100) / 100) + '%';
      const across = Number.isFinite(x) ? x : 0.5, down = Number.isFinite(y) ? y : 0.5;
      image.style.setProperty('--view-box', 'inset(' + [cut * down, cut * (1 - across), cut * (1 - down), cut * across].map(percent).join(' ') + ')');
    },

    /* ---- Slide tab: background and save as template ---- */
    /** ✓ Check the presentation: loose ends in the file, each [slide, element or null, text]. */
    /** Example text: what Insert and the layouts put in until you type over it ("Topic", "How it works", "Point 3").
        The canvas underlines it (dotted) and Check the presentation lists it. A layout's text is an example only while it
        carries data-sample (set when the layout was added, gone once you type in it): the same words typed on purpose are
        yours. A slide is never matched by layout words (the shipped deck uses some of them on purpose). Insert's place-holders ("Point 3", "New heading") are examples by their words. */
    isSampleElement(element) {
      const text = element ? element.textContent.trim() : '';
      const scene = element.closest('section.scene');
      if (!text || (scene && text === scene.getAttribute('data-title'))) return false;   // (a heading that is the slide's own title, such as Agenda, is no example)
      if (element.closest('[data-sample]')) return true;
      const marked = Array.from(element.querySelectorAll('[data-sample]')).map(node => node.textContent).join('').replace(/\s+/g, '');
      if (marked && marked === text.replace(/\s+/g, '')) return true;   // (all its words are examples)
      // only marks and Insert's place-holders count: layout words typed on a slide without marks (the shipped deck) are real texts
      return this.isSampleText(text, true);
    },
    /** Whether a text is an example: one of Insert's place-holders, or (`patternsOnly` false) also a layout's words. */
    isSampleText(text, patternsOnly) {
      text = (text || '').trim();
      if (!text) return false;
      if (!this.samples || this.samples.model !== editor.model) {
        const layoutTexts = new Set();
        editor.templateScenes().forEach(scene => scene.querySelectorAll('*').forEach(element => {
          if (element.children.length || element.closest('.speaker-notes, svg, script, style, .quiz-correct')) return;   // (a quiz's ✓ Correct mark is no example text)
          const words = element.textContent.trim();
          if (words.length >= 3 && !/^[\d\s.,:%+-]+$/.test(words)) layoutTexts.add(words);   // (not a bare number: real numbers look like that)
        }));
        Object.entries(editor.sampleWords().words).forEach(([key, row]) => {   // the same examples in French or Dutch (+ New slide in a deck in that language)
          if (layoutTexts.has(key.split('|').pop()) && Array.isArray(row)) row.forEach(word => { if (typeof word === 'string' && word.trim().length >= 3) layoutTexts.add(word.trim()); });
        });
        this.samples = { model: editor.model, layoutTexts, patterns: this.placeholderPatterns() };
      }
      return (!patternsOnly && this.samples.layoutTexts.has(text)) || this.samples.patterns.some(pattern => pattern.test(text));
    },
    /** A number or a title that still is the layout's example one (markLayoutSamples keeps its words), and so are words beside it: with those typed over, it may be the author's own. */
    isUntouchedExample(element) {
      const holder = element.closest('[data-sample-was]');
      if (!holder || holder.getAttribute('data-sample-was') !== holder.textContent.trim()) return false;
      let item = holder;   // the number with its words: the nearest part with a word (a unit sign beside it is none)
      while (item.parentElement && !item.matches('section.scene') && (item.textContent.trim() === holder.textContent.trim() || !/\p{L}/u.test(item.textContent))) item = item.parentElement;
      return !!item.querySelector('[data-sample]');
    },
    /** A slide just made from a layout: each of its texts that is still the layout's example gets data-sample (`prompts`: a starter's texts, such as "Your name", examples too); never the slide's own title. */
    markLayoutSamples(scene, prompts) {
      let marked = false;
      scene.querySelectorAll('*').forEach(element => {
        if (element.children.length || element.closest('.speaker-notes, svg, script, style, .quiz-correct')) return;   // (a quiz's ✓ Correct mark is no example text)
        const text = element.textContent.trim();
        if (text === scene.getAttribute('data-title')) { if (this.isSampleText(text)) element.setAttribute('data-sample-was', text); return; }
        if (this.isSampleText(text) || (prompts && prompts.has(text))) { element.setAttribute('data-sample', ''); marked = true; }
        else if (/^[\d\s.,:%+-]+$/.test(text) || (text.length < 3 && element.closest('figure.chart, table'))) element.setAttribute('data-sample-was', text);   // (an example number, or above an example title: kept as it was, so typed words are never taken for it)
      });
      if (marked) scene.setAttribute('data-samples', '');   // (the slide knows it came with examples: what is typed in later is never matched by its words)
    },
    /** After a chart's numbers were all replaced: a line of text beside the chart (its subtitle) that still holds the layout's example words is an example again, so it is clear it needs new words. */
    remarkSamples(scene, chart) {
      if (!scene) return;
      let marked = false;
      scene.querySelectorAll('p, .lead, .subtitle, figcaption').forEach(element => {
        if (element.children.length || (chart && chart.contains(element) && !element.matches('figcaption')) || element.hasAttribute('data-sample') || element.closest('[data-sample], .speaker-notes, svg, script, style, .quiz-correct')) return;
        if (this.isSampleText(element.textContent)) { element.setAttribute('data-sample', ''); marked = true; }
      });
      if (marked) scene.setAttribute('data-samples', '');
    },
    /** Typed in: the text (and any text it is part of or holds) is no longer an example. */
    unmarkSample(element) {
      if (!element || element.nodeType !== Node.ELEMENT_NODE) return;
      [element, ...element.querySelectorAll('[data-sample], [data-sample-was], .is-sample-text')].filter(node => node.hasAttribute('data-sample') || node.hasAttribute('data-sample-was') || node.hasAttribute('data-editor-sample') || node.classList.contains('is-sample-text')).forEach(node => { node.removeAttribute('data-sample'); node.removeAttribute('data-sample-was'); node.classList.remove('is-sample-text'); node.removeAttribute('data-editor-sample'); });   // (the canvas marks too: the dotted line and the tooltip go at once)
      for (let node = element.parentElement; node && !node.matches('section.scene'); node = node.parentElement) node.removeAttribute('data-sample');
    },
    /** Whether Ready to present may remove an example text by itself: marked (data-sample), a plain place-holder such as "New heading", or a numbered one ("Row 1") inside a list or table that holds nothing but numbered place-holders 1..n; else the author decides (Check my slides still offers Remove). */
    isSampleSafe(element) {
      if (!element) return false;
      const text = element.textContent.trim();
      if (element.closest('[data-sample]') || element.querySelector('[data-sample]') || !/\d/.test(text)) return true;
      const list = element.closest('ul, ol, table');
      if (!list) return false;
      const texts = Array.from(list.querySelectorAll('*')).filter(node => !node.children.length && node.textContent.trim() && !node.closest('svg, script, style')).map(node => node.textContent.trim());
      this.isSampleText(text, true);   // (builds the patterns)
      return numberedPlaceholdersOnly(texts, this.samples.patterns);
    },
    /** Patterns of the example words new blocks get ("New heading", "Point 3"), as regular expressions. */
    placeholderPatterns() {
      return ['editor.newHeading', 'editor.newText', 'editor.newEyebrow', 'editor.newCardTitle', 'editor.newCardText', 'editor.newQuote', 'editor.newColumnText', 'editor.newStepText',
        'editor.newNumberLabel', 'editor.newAgendaNote', 'editor.newLabel', 'editor.newProgressLabel', 'editor.newCell', 'editor.newPoint', 'editor.newColumn', 'editor.newColumnTitle', 'editor.newStep', 'editor.newMilestone', 'editor.newRow']
        .map(key => new RegExp('^' + ui(key, { number: '\u0000' }).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('\u0000', '\\d+') + '$'));
    },
