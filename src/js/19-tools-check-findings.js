//@ Section 19: editorTools methods for Check my slides, part 2: contrast, findings, rows, Fix, example texts.
//@ inside: const editorTools = { ... } (from 19-tools-check-fit)
//@ uses: editor, countText, wcagContrast, editorCanvas, escapeHtml, scenes, deck, showToast, editorLayers, stage (from 17-editor-core, 13-themes, 18-editor-canvas, 03-helpers, 02-state, 03c-interface, 20-editor-extras)
//@ where: editor-only
    /** A CSS colour as [r, g, b, alpha] (any form the browser knows: hex, rgb(), color(srgb …), oklch …), or null. */
    rgbaOf(css) {
      if (!css) return null;
      const cache = this.colourCache || (this.colourCache = new Map());
      if (cache.has(css)) return cache.get(css);
      const canvas = this.colourCanvas || (this.colourCanvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }));
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = 'rgba(1, 2, 3, 0.25)';
      const unknown = context.fillStyle;
      context.fillStyle = css;
      let value = null;
      if (context.fillStyle !== unknown) {   // (a value the canvas does not take leaves the one before)
        context.fillRect(0, 0, 1, 1);
        const data = context.getImageData(0, 0, 1, 1).data;
        value = [data[0], data[1], data[2], data[3] / 255];
      }
      cache.set(css, value);
      return value;
    },
    /** A colour over another (alpha blended); the result is opaque. */
    blendColours(top, bottom) {
      const alpha = top[3];
      return [0, 1, 2].map(index => top[index] * alpha + bottom[index] * (1 - alpha)).concat(1);
    },
    /** The colours that can be behind an element's text: its own background and the ones under it, down to the slide
        and the theme's background. A gradient counts with each of its colour stops (and the colour under it, where it
        is see-through or does not reach), so a card with a soft gradient is measured at its worst point. Null when a
        real picture (a url() background) is behind it: then nobody can tell, and the text is to check by eye. */
    backgroundsBehind(element, scene) {
      const levels = [];   // top first: each level is the colours one layer can show there
      for (let node = element; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        const image = style.backgroundImage;
        if (image && image !== 'none') {
          const stops = this.gradientStopsOf(style, node);
          if (!stops) return null;
          if (stops.length) levels.push(stops.concat([[0, 0, 0, 0]]));   // (where it is see-through or ends: what is under it)
        }
        const colour = this.rgbaOf(style.backgroundColor);
        if (colour && colour[3] > 0) levels.push([colour]);
        if (colour && colour[3] >= 1) break;
        if (node === scene) {
          const page = this.rgbaOf(style.getPropertyValue('--color-background').trim());
          if (!page) return null;
          levels.push([[page[0], page[1], page[2], 1]]);
          break;
        }
      }
      if (!levels.length) return null;
      let under = null;
      for (let index = levels.length - 1; index >= 0; index--) {
        const next = new Map();
        levels[index].forEach(layer => (under || [null]).forEach(below => {
          const colour = below ? this.blendColours(layer, below) : [layer[0], layer[1], layer[2], 1];
          next.set(colour.map(Math.round).join(','), colour);
        }));
        under = Array.from(next.values()).slice(0, 64);   // (a few layers of a few stops each: never more to measure)
      }
      return under;
    },
    /** The colour stops of a node's gradient backgrounds, as [r, g, b, alpha]; null when a picture (url()) is one of
        them. A gradient smaller than half the box (a strike or underline line, a marker bar) is a decoration: left out. */
    gradientStopsOf(style, node) {
      const layers = this.cssLayers(style.backgroundImage), sizes = this.cssLayers(style.backgroundSize);
      const width = node.offsetWidth || 0, height = node.offsetHeight || 0;
      const stops = [];
      for (let index = 0; index < layers.length; index++) {
        const layer = layers[index];
        if (/url\(|image-set\(|image\(|element\(|cross-fade\(|paint\(/i.test(layer)) return null;
        if (!/gradient\(/i.test(layer)) continue;
        const size = (sizes[index % sizes.length] || 'auto').trim().split(/\s+/);
        const length = (token, whole) => (!token || token === 'auto' || token === 'cover' || token === 'contain' ? whole : token.endsWith('%') ? parseFloat(token) / 100 * whole : parseFloat(token) || whole);
        if (length(size[0], width) < width / 2 || length(size[1] || 'auto', height) < height / 2) continue;
        const colours = layer.match(/(?:rgba?|hsla?|color|oklch|oklab|lab|lch|hwb)\([^()]*\)|#[0-9a-f]{3,8}\b|\btransparent\b/gi) || [];
        colours.forEach(css => { const colour = this.rgbaOf(css); if (colour) stops.push(colour); });
      }
      return stops;
    },
    /** A computed list value (background-image, background-size) cut into its layers at the commas outside brackets. */
    cssLayers(value) {
      const layers = [];
      let depth = 0, start = 0;
      for (let index = 0; index < value.length; index++) {
        if (value[index] === '(') depth++;
        else if (value[index] === ')') depth--;
        else if (value[index] === ',' && depth === 0) { layers.push(value.slice(start, index)); start = index + 1; }
      }
      layers.push(value.slice(start));
      return layers.map(layer => layer.trim()).filter(Boolean);
    },
    /** The need of a text: 3:1 for large text (24 px, or 18.66 px bold, on the 1600 × 900 slide), else 4.5:1 (WCAG AA). */
    contrastNeedOf(style) {
      const px = parseFloat(style.fontSize) || 16, bold = (parseInt(style.fontWeight, 10) || 400) >= 700;
      return px >= 24 || (bold && px >= 18.66) ? 3 : 4.5;
    },
    /** The contrast of an element's own text colour with what is behind it, or null when that cannot be told. */
    contrastOf(element, scene) {
      const style = getComputedStyle(element);
      if (style.visibility === 'hidden' || parseFloat(style.opacity) === 0 || /text/.test(style.backgroundClip || '') || /text/.test(style.webkitBackgroundClip || '')) return null;
      const fill = this.rgbaOf(style.webkitTextFillColor || style.color);
      if (!fill || fill[3] === 0) return null;   // (a text fill: its letters show a gradient)
      const backs = this.backgroundsBehind(element, scene);
      if (!backs) return null;
      // the worst of the colours that can be behind it (one for a plain background; each stop of a gradient)
      let worst = null;
      backs.forEach(back => {
        const ratio = wcagContrast(this.blendColours(fill, back), back);
        if (!worst || ratio < worst.ratio) worst = { ratio, back };
      });
      return { ratio: worst.ratio, need: this.contrastNeedOf(style), back: worst.back };
    },
    /** The texts of a slide that are hard to read, by the element whose own colour makes them so (its Fix changes
        that one): Map element → { element (the text), ratio, need }. Parts marked data-check-quiet are left out.
        `overImagery` (an array, optional) gets the texts over a picture or a video, which cannot be measured (a
        gradient is measured at each of its colours: backgroundsBehind). */
    contrastProblems(scene, overImagery) {
      const found = new Map(), pictures = this.picturesOf(scene);
      scene.querySelectorAll('*').forEach(element => {
        if (element.closest('.sr-only, .fx-bar-race > table')) return;   // (words for screen readers only: not on the screen)
        // (data-check-quiet: a part of a mock screen that is faded on purpose, as an app name or a time; its contrast is left alone)
        if (element.closest('.speaker-notes, svg, script, style, template, .qr-code, [aria-hidden="true"], [data-check-quiet]')) return;
        if (!Array.from(element.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim()) || !element.getClientRects().length) return;
        // (what is behind it cannot be told: no contrast finding, so no Fix that could make it worse; to check by eye)
        if (this.overPicture(element, pictures)) { if (overImagery && this.textShows(element)) overImagery.push(element); return; }
        const measured = this.contrastOf(element, scene);
        if (!measured && overImagery && this.textShows(element) && !this.backgroundsBehind(element, scene)) overImagery.push(element);
        if (!measured || measured.ratio >= measured.need) return;
        let target = element;
        for (let node = element; node && node !== scene; node = node.parentElement) if (node.style && node.style.color) { target = node; break; }
        if (!found.has(target)) found.set(target, { element, ratio: measured.ratio, need: measured.need });
      });
      return found;
    },
    /** Projector check (section 13): the texts of a slide's copy with their size in slide px, the contrast they need,
        and their worst contrast as written and after `adjust` (a colour as a washed-out projector shows it; null over
        a picture, where it cannot be measured). Same choice of texts and backgrounds as contrastProblems. */
    readingOf(scene, adjust) {
      const pictures = this.picturesOf(scene), texts = [];
      scene.querySelectorAll('*').forEach(element => {
        if (element.closest('.sr-only, .fx-bar-race > table')) return;   // (words for screen readers only: not on the screen)
        const left = element.closest('.speaker-notes, svg, script, style, template, .qr-code, [aria-hidden="true"], [data-check-quiet]');
        if (left && left !== scene && scene.contains(left)) return;   // (a still copy is aria-hidden itself: only its parts count)
        if (!Array.from(element.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim()) || !element.getClientRects().length || !this.textShows(element)) return;
        const style = getComputedStyle(element);
        const text = { element, px: parseFloat(style.fontSize) || 16, need: this.contrastNeedOf(style), chars: this.textOf(element).length, ratio: null, projected: null };
        const backs = this.overPicture(element, pictures) ? null : this.backgroundsBehind(element, scene);
        const fill = this.rgbaOf(style.webkitTextFillColor || style.color);
        (backs || []).forEach(back => {
          const front = this.blendColours(fill, back);
          const projected = wcagContrast(adjust(front), adjust(back));
          if (text.projected === null || projected < text.projected) { text.projected = projected; text.ratio = wcagContrast(front, back); }
        });
        texts.push(text);
      });
      return texts;
    },
    /** Projector check: readingOf on the slide as written (named `name`), drawn off screen the way Check my slides draws
        it (the editor's model, or the file as opened when the editor was not open yet), so a state the slide reached
        while presenting does not count. Null when there is no such slide. */
    readingOfSlide(name, adjust) {
      const model = editor.model || this.authoredModel || (this.authoredModel = new DOMParser().parseFromString(originalHtml(), 'text/html'));
      const modelScene = Array.from(model.querySelectorAll('#stage > section.scene')).find(scene => scene.getAttribute('data-name') === name);
      if (!modelScene) return null;
      const box = document.createElement('div');
      box.className = 'editor-thumb still-slide';
      box.style.cssText = 'position: fixed; left: -20000px; top: 0; width: 1600px; height: 900px; --thumb-scale: 1; visibility: hidden;';
      box.innerHTML = '<div class="editor-thumb-stage"></div>';
      (editor.element || deck).appendChild(box);
      try {
        const copy = editorCanvas.stillCopyOf(modelScene, readAssetsOf(model));
        box.firstChild.replaceChildren(copy);
        fitHeroTitles(copy);
        return this.readingOf(copy, adjust);
      } finally { box.remove(); }
    },
    /** True when an element's own text shows in a plain colour (not hidden, not see-through, not a gradient fill). */
    textShows(element) {
      const style = getComputedStyle(element);
      if (style.visibility === 'hidden' || parseFloat(style.opacity) === 0 || /text/.test(style.backgroundClip || '') || /text/.test(style.webkitBackgroundClip || '')) return false;
      const fill = this.rgbaOf(style.webkitTextFillColor || style.color);
      return !!fill && fill[3] > 0;
    },
    /** The pictures and videos of a slide with their boxes (a text over one: its background cannot be told). A line
        drawing (svg: a frame, arrows, a chart's lines) does not count: the text is measured against what is under it;
        an svg counts only when it holds a picture (<image>, <foreignObject>). */
    picturesOf(scene) {
      return Array.from(scene.querySelectorAll('img, video, canvas, .image-frame, .video-frame, svg:has(image, foreignObject)'))
        .filter(picture => !picture.closest('.speaker-notes') && picture.getClientRects().length)
        .map(picture => [picture, picture.getBoundingClientRect()]);
    },
    /** True when one of `pictures` (picturesOf) lies under the middle of the element and is not inside it. */
    overPicture(element, pictures) {
      const box = element.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2;
      return pictures.some(([picture, rect]) => !element.contains(picture) && rect.width > 0 && rect.height > 0 && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom);
    },
    /** Use text colour (Check my slides): the selected text in the theme's text colour, or in its background colour when
        that reads better on the box behind it (a light box in a dark theme). One undo step. True when it reads well
        then; `quiet`: no message (Text colour for all says it once for all). */
    fixContrast(quiet) {
      const element = editorCanvas.selected, scene = editorCanvas.scene;
      if (!element || !scene) return false;
      if (editorLayers.refuses([element])) return false;
      const before = element.style.color;
      const ratioWith = colour => { element.style.color = colour; const measured = this.contrastOf(element, scene); return measured ? measured.ratio : 21; };
      const withText = ratioWith('var(--color-text)'), withBackground = ratioWith('var(--color-background)');
      element.style.color = before;
      const need = this.contrastNeedOf(getComputedStyle(element));
      const colour = withText < need && withBackground > withText ? 'var(--color-background)' : 'var(--color-text)';
      editor.nextLabel = ui('editor.checkFixColour');
      try { editorCanvas.change(() => { element.style.color = colour; }); } finally { editor.nextLabel = null; }
      if (!quiet) showToast(ui(colour === 'var(--color-text)' ? 'editor.contrastFixed' : 'editor.contrastFixedOther'));
      const after = element.isConnected ? this.contrastOf(element, scene) : null;
      return !after || after.ratio >= after.need;
    },
    /** The biggest list of a slide (Split slide for a slide with too many words), or null. */
    biggestListOf(scene) {
      const lists = Array.from(scene.querySelectorAll('ul, ol')).filter(list => this.splitListOf(list) === list);
      return lists.sort((a, b) => b.children.length - a.children.length)[0] || null;
    },
    /** One short line for a talk version of the group row: its name and the slides it names that are not there (and "no slide to present" for an empty one). */
    routeLine(entry) {
      const missing = entry.missing.length ? ui('editor.checkRouteLine', { name: entry.route.name, slides: entry.missing.join(', ') }) : '"' + entry.route.name + '"';
      return entry.empty ? missing + (entry.missing.length ? '; ' : ': ') + ui('editor.checkRouteLineEmpty') : missing;
    },
    deckFindings() {
      const scenes = editor.modelScenes(), names = new Set(scenes.map(scene => scene.getAttribute('data-name')));
      const findings = [], assets = editor.modelAssets();
      const measured = this.measureScenes(scenes);
      // the talk length (minutes, in the check): the planned times of the slides that are presented
      const deckElement = editor.model.getElementById('deck'), target = parseFloat(deckElement && deckElement.getAttribute('data-talk-minutes')) || 0;
      const planned = scenes.filter(scene => !scene.hasAttribute('data-skip') && !scene.hasAttribute('data-backup')).reduce((sum, scene) => sum + (parseInt(scene.getAttribute('data-estimate'), 10) || 0), 0);
      if (target > 0 && planned > target * 60) findings.push([null, null, ui('editor.checkTime', { time: formatMinutesSeconds(planned), target: formatMinutesSeconds(target * 60) }), [], 'time']);
      editorRoutes.problems().forEach(entry => findings.push([null, null, entry.empty ? ui('editor.checkRouteEmpty', { name: entry.route.name }) : ui('editor.checkRoute', { name: entry.route.name, slides: entry.missing.join(', ') }), [], 'route', this.routeLine(entry)]));   // (talk versions with slides that are not there)
      scenes.forEach(scene => {
        (measured.get(scene) || []).forEach(([element, text, fixes, kind]) => findings.push([scene, element, text, fixes, kind]));
        if (!(scene.getAttribute('data-title') || '').trim()) findings.push([scene, null, ui('editor.checkNoTitle'), [], 'title']);
        const words = wordCount(scene);
        if (words > this.CHECK_MAX_WORDS) { const list = this.biggestListOf(scene); findings.push([scene, list, ui('editor.checkWords', { count: words }), list ? ['split'] : [], 'words']); }
        scene.querySelectorAll('[data-editor-note]:not([data-editor-note-done])').forEach(element => findings.push([scene, element, ui('editor.checkNote', { note: element.getAttribute('data-editor-note') }), [], 'note']));
        scene.querySelectorAll('[data-goto]').forEach(element => { if (!names.has(element.getAttribute('data-goto'))) findings.push([scene, element, ui('editor.checkLink', { name: element.getAttribute('data-goto') }), [], 'link']); });
        scene.querySelectorAll('[data-qr]').forEach(element => { const text = element.getAttribute('data-qr').trim(); if (!this.qrIsLink(text)) findings.push([scene, element, ui('editor.checkQr', { text }), [], 'qr']); });   // (a QR code still holding "Your link": a scan gives nothing)
        scene.querySelectorAll('.fx-waterfall').forEach(chart => { const total = waterfallTotal(chart); if (total && total.differs) findings.push([scene, total.item, ui('editor.checkWaterfallTotal', { label: total.label, written: formatChartNumber(total.written), sum: formatChartNumber(total.sum) }), [], 'total']); });   // (the printed total is not what the bars add up to)
        this.negativePartsOf(scene).forEach(([element, label]) => findings.push([scene, element, ui('editor.checkNegative', { label }), [], 'negative']));   // (a negative number in a ring, funnel or waffle is left out of the drawing)
        scene.querySelectorAll('video.slide-video, audio.slide-audio').forEach(media => {   // a video or sound without captions (quiet; Add captions… is its fix)
          if (!(media.getAttribute('data-asset') || '').trim()) { if (media.matches('video')) findings.push([scene, media.closest('.video-frame') || media, ui('editor.checkNoVideo'), ['video'], 'video']); return; }   // (an empty video: Choose a video… is its fix)
          if (media.querySelector(':scope > track[data-asset]')) return;
          findings.push([scene, media.closest('.video-frame, .sound-badge') || media, ui(media.matches('video') ? 'editor.checkNoCaptionsVideo' : 'editor.checkNoCaptionsSound'), ['captions'], 'captions']);
        });
        scene.querySelectorAll('img[data-asset]').forEach(image => { const file = assets[image.getAttribute('data-asset')] || ''; if (file.length > CONFIG.editor.largePictureBytes && /^data:image\/(png|jpeg|webp)/.test(file)) findings.push([scene, image.closest('.image-frame') || image, ui('editor.checkBig', { size: mediaInventory.megabytes(file.length) }), ['big'], 'big']); });   // (a picture that makes the file big: Make smaller…)
        scene.querySelectorAll('img').forEach(image => { const alt = (image.getAttribute('alt') || '').trim(); if ((!alt || alt === ui('editor.newImageAlt')) && !image.closest('.logo')) findings.push([scene, image.closest('.image-frame') || image, ui('editor.checkAlt'), ['alt'], 'alt']); });
        scene.querySelectorAll('*').forEach(element => {   // every text with nothing inside it but words
          if (element.children.length || element.closest('.speaker-notes, svg, script, style')) return;
          if (this.isSampleElement(element)) findings.push([scene, element, ui('editor.checkPlaceholder', { text: element.textContent.trim() }), ['remove'], 'sample']);   // (Insert's and the layouts' example texts)
        });
        this.emptyTextsOf(scene).forEach(element => findings.push([scene, element, ui('editor.checkEmptyOne'), [this.emptyGoneOf(element) ? 'drop' : 'stay'], 'empty']));   // ('stay': nothing can go, said in the row instead of a button)   // (texts emptied and never typed in: they show as nothing)
      });
      runSafely('translations', () => editorLanguages.findings().forEach(finding => findings.push(finding)));   // texts without a translation, in one quiet row (round 25A)
      // slides without narration, in one quiet row, only when at least one slide has narration (round 24B)
      if (scenes.some(scene => scene.hasAttribute('data-narration'))) {
        const silent = scenes.filter(scene => !scene.hasAttribute('data-narration') && !scene.hasAttribute('data-skip') && !scene.hasAttribute('data-backup'));
        const titles = silent.map(scene => (scene.getAttribute('data-title') || '').trim() || scene.getAttribute('data-name'));
        if (silent.length) findings.push([null, null, ui('editor.checkNoNarration', { count: silent.length, names: titles.slice(0, 4).join(', ') + (titles.length > 4 ? ', …' : '') }), [], 'narration', silent.length]);
      }
      return findings;
    },
    /** The negative numbers in the part-to-whole charts of a slide (pie, ring, funnel, waffle), which cannot show them: [[element, label]]. */
    negativePartsOf(scene) {
      const found = [], add = (element, label, text) => { if (element && parseWrittenNumber(text).value < 0) found.push([element, label]); };
      scene.querySelectorAll('.chart[data-chart="pie"]').forEach(figure => chartRowsOf(figure).forEach(row => { if (row.value < 0) found.push([figure, row.label]); }));
      scene.querySelectorAll('.chart[data-stack="percent"]').forEach(figure => { const rows = chartRowsOf(figure), series = chartSeriesOf(figure, rows); rows.forEach(row => row.values.forEach((value, s) => { if (value.value < 0) found.push([figure, row.label + ' \u00b7 ' + (series[s] ? series[s].name : '')]); })); });
      scene.querySelectorAll('.fx-donut .fx-donut-data > li, .fx-funnel > ol > li').forEach(item => { const number = item.querySelector('span'), label = item.querySelector('b'); add(number && item, label ? label.textContent.trim() : '', number ? number.textContent : ''); });
      scene.querySelectorAll('.fx-waffle .fx-waffle-big b').forEach(number => add(number, number.closest('.fx-waffle').querySelector('.fx-waffle-label') ? number.closest('.fx-waffle').querySelector('.fx-waffle-label').textContent.trim() : '', number.textContent));
      return found;
    },
    CHECK_MAX_WORDS: 70,
    CHECK_FIXES: { shrink: 'editor.checkFixShrink', split: 'editor.checkFixSplit', colour: 'editor.checkFixColour', alt: 'editor.checkFixAlt', remove: 'editor.checkFixRemove', drop: 'editor.checkFixRemove', captions: 'editor.checkFixCaptions', video: 'editor.checkFixVideo', big: 'editor.checkFixBig' },
    // a row with more than one finding: its Fix button for all of them (with the count); Split slide is for one list only
    CHECK_FIXES_ALL: { shrink: 'editor.checkFixShrinkAll', colour: 'editor.checkFixColourAll', alt: 'editor.checkFixAlt', remove: 'editor.checkFixRemoveAll', drop: 'editor.checkFixRemoveAll', big: 'editor.checkFixBig' },
    // the kinds in the order of the list (real problems first, then comments, then example texts) and a row's text for several
    CHECK_KINDS: { time: '', route: 'editor.checkGroupRoute', negative: 'editor.checkGroupNegative', total: 'editor.checkGroupTotal', fit: 'editor.checkGroupFit', contrast: 'editor.checkGroupContrast', alt: 'editor.checkGroupAlt', big: 'editor.checkGroupBig', words: '', link: 'editor.checkGroupLink', qr: 'editor.checkGroupQr', note: 'editor.checkGroupNote', title: '', eye: 'editor.checkGroupEye', captions: 'editor.checkGroupCaptions', video: 'editor.checkGroupVideo', narration: '', translation: '', empty: 'editor.checkGroupEmpty', sample: 'editor.checkGroupSample' },
    /** True when a QR code's text is a link or an address a phone can open (https://…, www.site.be, mailto:, tel:, WIFI:, an e-mail address); deck.py validate has the same rule. */
    qrIsLink(text) {
      return /^(?:wifi:.+|[a-z][a-z0-9+.-]*:\S+|[^\s@]+@[^\s@]+\.[a-z]{2,}|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/:?#]\S*)?)$/i.test(text);
    },
    /** The findings as rows: one per slide and kind, { scene, kind, items }, real problems first and example texts last. */
    checkGroups(findings) {
      const groups = [], byKey = new Map(), kinds = Object.keys(this.CHECK_KINDS);
      findings.forEach(finding => {
        const [scene, , , , kind] = finding;
        const key = (scene ? scene.getAttribute('data-name') : '') + ' ' + kind;
        if (!byKey.has(key)) { byKey.set(key, { scene, kind, items: [] }); groups.push(byKey.get(key)); }
        byKey.get(key).items.push(finding);
      });
      return groups.map((group, order) => [group, order]).sort((a, b) => kinds.indexOf(a[0].kind) - kinds.indexOf(b[0].kind) || a[1] - b[1]).map(pair => pair[0]);
    },
    /** The line at the top: "4 problems, 1 comment, 2 slides without a title, 23 slides with example texts" (a missing
        title and example texts are shown quiet, so they are not counted as problems). */
    checkSummary(groups) {
      const count = kinds => groups.filter(group => kinds.includes(group.kind)).reduce((sum, group) => sum + group.items.length, 0);
      const problems = count(['time', 'route', 'negative', 'total', 'fit', 'contrast', 'alt', 'big', 'words', 'link', 'video']), notes = count(['note']), untitled = count(['title']);
      const samples = groups.filter(group => group.kind === 'sample').length, empty = count(['empty']), eye = count(['eye']), captionless = count(['captions']), unspoken = groups.filter(group => group.kind === 'narration').reduce((sum, group) => sum + (group.items[0][5] || 0), 0);
      const part = (number, one, many) => countText(number, one, many);
      const untranslated = groups.filter(group => group.kind === 'translation').reduce((sum, group) => sum + (group.items[0][5] || 0), 0);   // (texts not translated yet, round 25A)
      return [problems ? part(problems, 'editor.checkSummaryProblem', 'editor.checkSummaryProblems') : ui('editor.checkSummaryNoProblems'),
        notes ? part(notes, 'editor.checkSummaryComment', 'editor.checkSummaryComments') : '',
        untitled ? part(untitled, 'editor.checkSummaryNoTitle', 'editor.checkSummaryNoTitles') : '',
        empty ? part(empty, 'editor.checkEmptyOne', 'editor.checkGroupEmpty') : '',
        eye ? part(eye, 'editor.checkSummaryEye', 'editor.checkSummaryEyes') : '',
        captionless ? part(captionless, 'editor.checkSummaryCaption', 'editor.checkSummaryCaptions') : '',
        unspoken ? part(unspoken, 'editor.checkSummaryNarration', 'editor.checkSummaryNarrations') : '',
        untranslated ? part(untranslated, 'editor.checkSummaryTranslation', 'editor.checkSummaryTranslations') : '',
        samples ? part(samples, 'editor.checkSummarySample', 'editor.checkSummarySamples') : ''].filter(Boolean).join(', ');
    },
    /** A row's Fix buttons as [fix, its findings], from all of the row's findings (not only the first). With several,
        only fixes that work on all at once; Split slide only when one finding has it. */
    groupFixes(group) {
      const byFix = new Map();
      group.items.forEach(item => (item[3] || []).forEach(fix => { if (!byFix.has(fix)) byFix.set(fix, []); byFix.get(fix).push(item); }));
      return Array.from(byFix.entries()).filter(([fix, items]) => !['minimum', 'stay'].includes(fix) && (items.length === 1 || this.CHECK_FIXES_ALL[fix]));
    },
    /** A row's text: the finding's own text for one, else the count (example texts: the count and the first two texts). */
    checkGroupText(group) {
      const items = group.items;
      if (items.length === 1 || !this.CHECK_KINDS[group.kind]) return items[0][2];
      if (group.kind !== 'sample') return ui(this.CHECK_KINDS[group.kind], { count: items.length });
      const texts = Array.from(new Set(items.map(item => item[1].textContent.trim())));
      const shown = texts.slice(0, 2).map(text => '"' + (text.length > 28 ? text.slice(0, 26) + '…' : text) + '"').join(', ') + (texts.length > 2 ? ', …' : '');
      return ui('editor.checkGroupSample', { count: items.length, texts: shown });
    },
    /** Measures the slides 8 at a time in idle moments (typing and clicks stay quick), shows "Checking n of N", then draws the panel. */
    measureInSteps(pending) {
      const run = this.checkRun = {};
      let done = 0;
      const step = () => {
        if (this.checkRun !== run || !this.checkOpen || !editor.isOpen()) return;
        this.measureScenes(pending.slice(done, done + 8));
        done += 8;
        const note = editor.element.querySelector('[data-check-progress]');
        if (done < pending.length) { if (note) note.textContent = ui('editor.checkProgress', { done, total: pending.length }); whenIdle(step); return; }
        this.checkReady = true;
        editor.renderPanel();
        this.showCheckResult();
      };
      whenIdle(step);
    },
    /** Scrolls the check's heading and result into view and puts the keyboard on the summary (once the results are drawn; also after the panel opens). */
    showCheckResult() {
      const show = () => {
        const body = editor.element && editor.element.querySelector('.editor-panel-body');
        const target = body && (body.querySelector('.editor-check-summary') || body.querySelector('[data-check-progress]') || body.querySelector('[data-action="check-deck"]'));
        if (!target) return;
        editor.unfoldAround(target);   // (in a folded section: it opens)
        target.scrollIntoView({ block: 'start' });
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      };
      show();
      requestAnimationFrame(show);   // (a panel that is just opening has its size a moment later)
    },
    checkHtml() {
      if (!this.checkOpen) return '<div class="editor-buttons"><button data-action="check-deck" data-ui="editor.checkDeck"></button></div>';
      if (!this.checkReady && !this.checkedOnce) {   // (the first run on a big deck: measured a few slides at a time, then drawn; later redraws measure at once)
        const pending = this.cachedMeasures(editor.modelScenes()).todo.map(([scene]) => scene);
        if (pending.length > 8) { this.measureInSteps(pending); return '<h4 data-ui="cmd.checkDeck"></h4><p class="editor-note" data-check-progress>' + escapeHtml(ui('editor.checkProgress', { done: 0, total: pending.length })) + '</p>'; }
      }
      this.checkReady = false;
      this.checkedOnce = true;
      const groups = this.checkGroups(this.deckFindings());
      this.checkTargets = groups;
      const deckElement = editor.model.getElementById('deck');
      const fixButton = ([fix, items], index) => {
        const label = items.length > 1 ? this.CHECK_FIXES_ALL[fix] : this.CHECK_FIXES[fix];
        const tooltip = { remove: 'editor.checkFixRemoveTooltip', drop: 'editor.checkFixDropTooltip' }[fix] || 'editor.checkFixTooltip';
        return '<button data-action="check-fix" data-fix="' + fix + '" data-index="' + index + '" title="' + escapeHtml(ui(tooltip)) + '">' + escapeHtml(ui(label, { count: items.length })) + '</button>';
      };
      const row = (group, index) => {
        const fixes = this.groupFixes(group);
        const firstSample = group.kind === 'sample' && (index === 0 || groups[index - 1].kind !== 'sample');
        const atHalf = group.kind === 'fit' && group.items.every(item => (item[3] || []).includes('minimum'));   // (all its texts are at half size: no Shrink button, this instead)
        return (firstSample ? '<p class="editor-check-heading">' + escapeHtml(ui('editor.checkSamplesHeading')) + '</p>' : '') +
          '<div class="editor-check-item is-' + group.kind + '"><p>' + (group.scene ? '<b>' + escapeHtml((group.scene.getAttribute('data-title') || '').trim() || group.scene.getAttribute('data-name')) + '</b> ' : '') + escapeHtml(this.checkGroupText(group)) + (group.kind === 'route' && group.items.length > 1 ? '<ul class="editor-check-lines">' + group.items.map(item => '<li>' + escapeHtml(item[5]) + '</li>').join('') + '</ul>' : '') +'</p>' +
          (atHalf ? '<p class="editor-note">' + escapeHtml(ui('editor.checkAtHalf')) + '</p>' : '') +
          (group.kind === 'empty' && group.items.every(item => (item[3] || []).includes('stay')) ? '<p class="editor-note">' + escapeHtml(countText(group.items.length, 'editor.checkEmptyStayOne', 'editor.checkEmptyStay')) + '</p>' : '') +
          (group.scene ? '<div class="editor-buttons"><button data-action="check-go" data-index="' + index + '" data-ui="editor.checkGo" aria-label="' + escapeHtml(ui('editor.checkGoLabel', { title: (group.scene.getAttribute('data-title') || '').trim() || group.scene.getAttribute('data-name') })) + '"></button>' + fixes.map(entry => fixButton(entry, index)).join('') + '</div>' : '') + '</div>';
      };
      return '<h4 data-ui="cmd.checkDeck"></h4>' +
        editor.field('editor.checkTalkMinutes', '<input type="number" min="0" max="600" step="1" data-tool-field="talkMinutes" value="' + escapeHtml((deckElement && deckElement.getAttribute('data-talk-minutes')) || '') + '">', ui('editor.checkTalkMinutesNote')) +
        (groups.length ? '<p class="editor-check-summary" tabindex="-1">' + escapeHtml(this.checkSummary(groups)) + '</p><div class="editor-check-list">' + groups.map(row).join('') + '</div>' : '<p class="editor-note">' + escapeHtml(ui('editor.checkAllGood')) + '</p>') +
        aiWriting.checkHtml() +   // proofreading with the on-device AI (round 60A; nothing when the browser cannot)
        '<div class="editor-buttons"><button data-action="check-deck" data-ui="editor.checkAgain"></button></div>';
    },
    /** The canvas twins of model elements of one slide: that slide shown, each found by a mark the model carries only
        for a moment (null for one not found). */
    canvasTwinsOf(scene, elements) {
      elements.forEach((element, number) => element.setAttribute('data-check-target', String(number)));
      try {
        editor.select(scene);
      } finally {
        elements.forEach(element => element.removeAttribute('data-check-target'));
      }
      const twins = elements.map((element, number) => (editorCanvas.scene && editorCanvas.scene.querySelector('[data-check-target="' + number + '"]')) || null);
      document.querySelectorAll('[data-check-target]').forEach(copy => copy.removeAttribute('data-check-target'));   // (the slide list's small copies have it too)
      return twins;
    },
    /** Go: that slide, the row's first element selected. */
    checkGo(index) {
      const group = this.checkTargets && this.checkTargets[index];
      if (group) this.goToFinding(group.items[0][0], group.items[0][1]);
    },
    /** A finding's slide shown and its element (a model element, or null) selected on the canvas. */
    goToFinding(scene, element) {
      if (!scene || !scene.isConnected || (element && !element.isConnected)) { editor.renderPanel(); return; }
      const [target] = this.canvasTwinsOf(scene, element ? [element] : []);
      if (target) editorCanvas.selectElement(target);
    },
    /** Fix (Check my slides): goes to the row, then repairs all its findings as its button says, as ONE undo step; back
        to the list, checked again. */
    checkFix(index, fix) {
      const group = this.checkTargets && this.checkTargets[index];
      if (!group || !group.scene || !group.scene.isConnected) { editor.renderPanel(); return; }
      const entry = this.groupFixes(group).find(([name]) => name === fix);
      const items = entry ? entry[1].filter(item => item[1] && item[1].isConnected) : [];
      if (!items.length) { editor.renderPanel(); return; }
      if (fix === 'big') { mediaInventory.open(); mediaShrink.open(); return; }   // (the tool shows every big picture)
      if (fix === 'alt' || fix === 'split' || fix === 'video' || items.length === 1) {   // one finding (or Describe it: the first)
        this.goToFinding(group.scene, items[0][1]);
        if (!editorCanvas.selected) return;
        if (fix === 'alt') { editorCommands.revealSetting('element', { attribute: 'data-element-field', value: 'alt', nth: 0 }); return; }   // (the words are yours to write)
        if (fix === 'video') { editorCanvas.runAction('replace-video'); return; }   // (the file is yours to choose)
        if (fix === 'captions') { editorCaptions.choose(editorCaptions.mediaOf(editorCanvas.selected)); return; }   // (the file is yours to choose)
        if (fix === 'shrink') this.shrinkToFit();
        else if (fix === 'split') this.splitSlide();
        else if (fix === 'colour') this.fixContrast();
        else if (fix === 'remove') { const done = this.removeSampleTexts([editorCanvas.selected], ui('editor.checkFixRemove')); if (done) showToast(this.sampleFixMessage(done)); }
        else if (fix === 'drop') { const done = this.dropEmptyTexts([editorCanvas.selected], ui('editor.checkFixRemove')); if (done) showToast(this.emptyFixMessage(done)); }
      } else {
        const targets = this.canvasTwinsOf(group.scene, items.map(item => item[1])).filter(Boolean);
        if (!targets.length) { editor.renderPanel(); return; }
        let message = '';
        editor.asOneStep(ui(this.CHECK_FIXES_ALL[fix], { count: targets.length }), () => {
          if (fix === 'remove') {
            const done = this.removeSampleTexts(targets);
            if (done) message = this.sampleFixMessage(done);
            return;
          }
          if (fix === 'drop') {
            const done = this.dropEmptyTexts(targets);
            if (done) message = this.emptyFixMessage(done);
            return;
          }
          let left = 0;   // (texts the fix could not repair: said honestly, as the single Fix does)
          targets.forEach(target => {   // (each fix changes the canvas in place, so the other targets stay where they are)
            editorCanvas.selected = target;
            const result = fix === 'shrink' ? this.shrinkToFit(true) : this.fixContrast(true);
            if (result !== 'done' && result !== 'fits' && result !== true) left++;
          });
          // (the words for what is left: one text alone, 1 of several, or several)
          const [alone, oneLeft, manyLeft] = fix === 'shrink' ? ['editor.checkShrinkLeftSingle', 'editor.checkShrinkLeftOne', 'editor.checkShrinkLeft']
            : ['editor.checkColourLeftSingle', 'editor.checkColourLeftOne', 'editor.checkColourLeft'];
          message = !left ? ui('editor.checkFixedAll', { count: targets.length })
            : targets.length === 1 ? ui(alone) : countText(left, oneLeft, manyLeft, { count: targets.length, left });
        });
        editorCanvas.selectElement(null);
        if (message) showToast(message);
      }
      this.backToCheck(index);
    },
    /** The list drawn again after a Fix (the panel keeps its scroll: js 17 deckScroll); the keyboard goes to the next row's first button, else to the summary. */
    backToCheck(index) {
      editor.panelTab = 'deck';
      editor.renderPanel();
      const rows = editor.element.querySelectorAll('.editor-check-item'), row = rows[Math.min(index, rows.length - 1)];
      (row ? row.querySelector('[data-action="check-fix"]') || row.querySelector('button') : editor.element.querySelector('.editor-check-summary')).focus();
    },
    /** Example texts away (Check my slides' Remove): a whole part of the layout (a heading, a line, a free text box) is
        removed; a text inside a structure (a card, a list, a table) is only emptied, so the layout keeps its shape and
        the empty text stays on the canvas, ready to type in. One change; { removed, emptied }, or null when refused. */
    removeSampleTexts(targets, label) {
      targets = Array.from(new Set(targets.map(target => this.soleLineOf(target) || target)));   // (a heading that is one highlighted phrase: the heading is emptied)
      const emptied = targets.filter(target => this.sampleKeepsPlace(target)), removed = targets.filter(target => !emptied.includes(target));
      if (editorLayers.refusesRemoval(removed) || (emptied.length && editorLayers.refuses(emptied))) return null;
      if (label) editor.nextLabel = label;
      try {
        editorCanvas.change(() => {
          emptied.forEach(target => { target.textContent = ''; target.setAttribute('data-empty-text', ''); });   // (the mark keeps it editable after a save; typing in it takes the mark away)
          removed.forEach(target => { if (this.isPhraseInLine(target)) this.tidyLineAround(target); target.remove(); });
        }, { rerender: true });
      } finally { if (label) editor.nextLabel = null; }
      return { removed: removed.length, emptied: emptied.length };
    },
    /** True for an example text that keeps its place when it goes: a table cell, the slide's heading or quote, or a text
        inside a part of the layout (a card's title, a list's point); not an optional line (an eyebrow, a note) or a
        freely placed box. */
    sampleKeepsPlace(element) {
      if (element.matches('td, th, h1, h2, blockquote')) return true;
      if (this.isPhraseInLine(element)) return false;   // (a highlighted phrase among other words: it goes, the line keeps the rest)
      if (editorCanvas.isFree(element)) return false;
      const block = this.fitBlockOf(element);
      return !!block && block !== element;
    },
    /** True for a phrase inside a line that has other words (the highlighted part of a heading, a bold word in a quote). */
    isPhraseInLine(element) {
      const line = element.parentElement;
      if (!line || !element.matches('span, b, strong, i, em, mark, u') || !line.matches('h1, h2, h3, h4, h5, h6, blockquote, p')) return false;
      return Array.from(line.childNodes).some(node => node !== element && (node.nodeType === Node.TEXT_NODE || node.nodeType === Node.ELEMENT_NODE) && node.textContent.trim());
    },
    /** The line (heading, quote, paragraph) when a phrase is all it holds: that line is what Remove empties, not the phrase. */
    soleLineOf(element) {
      const line = element.parentElement;
      return line && element.matches('span, b, strong, i, em, mark, u') && line.matches('h1, h2, h3, h4, h5, h6, blockquote, p') && !this.isPhraseInLine(element) ? line : null;
    },
    /** Before a phrase goes out of its line: the space it leaves behind goes too (at the end of the line, or at its start). */
    tidyLineAround(phrase) {
      const before = phrase.previousSibling, after = phrase.nextSibling;
      const textAfter = after && after.textContent.trim();
      if (before && before.nodeType === Node.TEXT_NODE && !textAfter) before.nodeValue = before.nodeValue.replace(/[\s\u00a0]+$/, '');
      else if (after && after.nodeType === Node.TEXT_NODE && !before) after.nodeValue = after.nodeValue.replace(/^[\s\u00a0]+/, '');
    },
    /** The texts of a slide that Check my slides emptied (data-empty-text) and nobody typed in since: they show as nothing. */
    emptyTextsOf(scene) {
      return Array.from(scene.querySelectorAll('[data-empty-text]')).filter(element => !element.textContent.trim() && !element.closest('.speaker-notes'));
    },
    /** The card or list point an emptied text sits in: the nearest element (inside the slide's block) among two or more
        siblings like it (the same tag and first class: cards, points, steps, agenda items); null when there is none. */
    emptyItemOf(element) {
      const block = this.fitBlockOf(element);
      if (!block) return null;
      for (let node = element; node; node = node.parentElement) {
        const parent = node.parentElement;
        if (!parent || node === block.parentElement) return null;
        const alike = parent && Array.from(parent.children).filter(child => child.tagName === node.tagName && child.classList[0] === node.classList[0]);
        if (!node.matches('td, th, tr, thead, tbody') && alike.length >= 2) return node;
        if (node === block) return null;
      }
      return null;
    },
    /** What Remove takes away for an empty text: its card or point when that holds no words at all, a table row with no
        words (never the last one), the text itself when it is an optional part (an eyebrow, a note, a phrase among words);
        null when it holds a place (a heading, a cell next to other words, a card with other words). */
    emptyGoneOf(target) {
      const item = this.emptyItemOf(target);
      if (item && !item.textContent.trim() && !item.querySelector('img, video, audio, canvas, .qr-code')) return item;
      const row = target.closest('tbody > tr');
      if (row) return row.parentElement.children.length >= 2 && !row.textContent.trim() ? row : null;
      return this.sampleKeepsPlace(target) ? null : target;
    },
    /** Remove for empty texts (Check my slides): a card or list point whose texts are all empty goes as a whole (a block
        left with nothing in it goes too); an empty optional line (an eyebrow, a note) goes; an empty text that holds a
        place (a heading, a table cell, a card that still has other words) stays. One change; { removed, left }, or null
        when refused. */
    dropEmptyTexts(targets, label) {
      const gone = new Set();
      let left = 0;
      targets.forEach(target => {
        const away = this.emptyGoneOf(target);
        if (away) gone.add(away); else left++;
      });
      const removed = Array.from(gone).filter(element => !Array.from(gone).some(other => other !== element && other.contains(element)));
      if (!removed.length) return { removed: 0, texts: 0, left };
      if (editorLayers.refusesRemoval(removed)) return null;
      const texts = targets.length - left;
      if (label) editor.nextLabel = label;
      try {
        editorCanvas.change(() => {
          const parents = new Set(removed.map(element => element.parentElement));
          removed.forEach(element => element.remove());
          // (a list or row of cards with nothing left, also when only its drawn frame is left)
          parents.forEach(parent => { if (parent && !parent.textContent.trim() && Array.from(parent.children).every(child => child.matches('svg.context-frame')) && !parent.matches('.content, section.scene')) parent.remove(); });
        }, { rerender: true });
      } finally { if (label) editor.nextLabel = null; }
      return { removed: removed.length, texts, left };
    },
    /** What Remove did with empty texts, in words. */
    emptyFixMessage(done) {
      if (!done.removed) return countText(done.left, 'editor.checkEmptyKeptOne', 'editor.checkEmptyKept');
      return done.left ? countText(done.left, 'editor.checkEmptySomeOne', 'editor.checkEmptySome', { count: done.texts, left: done.left }) : ui('editor.checkEmptyRemoved', { count: done.texts });
    },
    /** What Remove did, in words. */
    sampleFixMessage(done) {
      if (done.removed && done.emptied) return countText(done.emptied, 'editor.checkSampleBothOne', 'editor.checkSampleBoth', { removed: done.removed, emptied: done.emptied });
      return done.emptied ? countText(done.emptied, 'editor.checkSampleEmptiedOne', 'editor.checkSampleEmptied') : ui('editor.checkSampleRemoved', { count: done.removed });
    },
