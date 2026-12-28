//@ Section 19: editorTools methods for Check my slides, part 2: contrast, reading order, pictures and the deck's findings.
//@ inside: const editorTools = { ... } (from 19-tools-check-fit)
//@ uses: wcagContrast, countText, editor, state, stage, deck, editorCanvas, readAssetsOf, fitHeroTitles, editorLayers, ui, showToast, scenes, plannedSeconds, formatMinutesSeconds, editorRoutes, wordCount, waterfallTotal, formatChartNumber, CONFIG, mediaInventory, runSafely, editorLanguages, parseWrittenNumber, chartRowsOf, chartSeriesOf, mediaCaptions (from 13-themes, 17-editor-core-editor, 17-editor-core, 02-state, 18-editor-canvas, 15-images, 07-cover-title, 20-editor-extras, 04-texts, 03c-interface, 03-helpers, 17-editor-routes, 07-fx-analysis, 07-chart-helpers, 01-config, 17-editor-links-media, 17-editor-languages, 05b-numbers, 07-components-charts, 20c-commands-menu-table, 07-components-media)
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
        if (!found.has(target)) found.set(target, { element, texts: [], ratio: measured.ratio, need: measured.need });
        found.get(target).texts.push(element);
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
    /** Use text colour (Check my slides): the selected element in the theme's text colour, or in its background colour when
        that reads better, judged on the texts that are hard to read because of it. One undo step; none when neither colour
        reads better. True when they read well then; `quiet`: no message (Text colour for all says it once for all). */
    fixContrast(quiet) {
      const element = editorCanvas.selected, scene = editorCanvas.scene;
      if (!element || !scene) return false;
      if (editorLayers.refuses([element])) return false;
      const problem = this.contrastProblems(scene).get(element), texts = problem ? problem.texts : [element];
      const before = element.style.color;
      // the worst text's contrast against its need (1 or more reads well), -1 when one cannot be measured
      const scoreWith = colour => {
        element.style.color = colour;
        return Math.min(...texts.map(text => { const measured = this.contrastOf(text, scene); return measured ? measured.ratio / measured.need : -1; }));
      };
      const now = scoreWith(before), withText = scoreWith('var(--color-text)'), withBackground = scoreWith('var(--color-background)');
      element.style.color = before;
      const colour = withText < 1 && withBackground > withText ? 'var(--color-background)' : 'var(--color-text)';
      if (Math.max(withText, withBackground) <= now || Math.max(withText, withBackground) < 0) {
        if (now >= 1) return true;
        if (!quiet) showToast(ui('editor.contrastNoBetter'));
        return false;
      }
      editor.nextLabel = ui('editor.checkFixColour');
      try { editorCanvas.change(() => { element.style.color = colour; }); } finally { editor.nextLabel = null; }
      const good = !element.isConnected || (!this.contrastProblems(scene).has(element) && (colour === 'var(--color-text)' ? withText : withBackground) >= 1);
      if (!quiet) showToast(ui(!good ? 'editor.checkColourLeftSingle' : colour === 'var(--color-text)' ? 'editor.contrastFixed' : 'editor.contrastFixedOther'));
      return good;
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
    /** The starter's tips still in the speaker notes (paragraphs marked as example text). */
    starterTips() { return editor.modelScenes().flatMap(scene => Array.from(scene.querySelectorAll('.speaker-notes [data-sample]'))); },
    /** Check my slides' Remove all for the starter's tips: out of every slide's notes, ONE undo step. */
    removeStarterTips() {
      const tips = this.starterTips();
      editor.settingsEdit(ui('editor.checkTipRemoved'), () => tips.forEach(tip => { editor.changedNodes.add(tip.closest('section.scene')); tip.remove(); }));
    },
    /** Everything Check my slides finds in the whole deck, as rows [slide, element, words, fixes, kind]. */
    deckFindings() {
      const scenes = editor.modelScenes(), names = new Set(scenes.map(scene => scene.getAttribute('data-name')));
      const findings = [], assets = editor.modelAssets(), assetsReadable = dataBlocks.readable('deckAssets', editor.model);   // (a broken ASSETS block: every picture would look missing)
      const measured = this.measureScenes(scenes);
      // the talk length (minutes, in the check): the planned times of the slides that are presented
      const deckElement = editor.model.getElementById('deck'), target = parseFloat(deckElement && deckElement.getAttribute('data-talk-minutes')) || 0;
      const presented = editor.presentedScenes(scenes), planned = presented.reduce((sum, scene) => sum + plannedSeconds(scene), 0);
      const longest = presented.slice().sort((a, b) => plannedSeconds(b) - plannedSeconds(a)).slice(0, 3).map(scene => ((scene.getAttribute('data-title') || '').trim() || scene.getAttribute('data-name')) + ' (' + formatMinutesSeconds(plannedSeconds(scene)) + ')').join(', ');
      const least = fitMinimum(editor.fitSlides(scenes));   // (timers plus 5 s a slide: a talk length below it cannot be reached)
      if (target > 0 && planned > target * 60) findings.push([null, null, least.shortest > target * 60 ? ui('editor.checkTimeTooShort', { timers: formatMinutesSeconds(least.timers), shortest: formatMinutesSeconds(least.shortest) }) : ui('editor.checkTime', { time: formatMinutesSeconds(planned), target: formatMinutesSeconds(target * 60), longest }), [], 'time']);
      const tips = this.starterTips().length;   // (a starter's tips still in the notes: one row, Remove all)
      if (tips) findings.push([null, null, countText(tips, 'editor.checkTipOne', 'editor.checkTips'), [], 'tip', tips]);
      editorRoutes.problems().forEach(entry => findings.push([null, null, entry.empty ? ui('editor.checkRouteEmpty', { name: entry.route.name }) : ui('editor.checkRoute', { name: entry.route.name, slides: entry.missing.join(', ') }), [], 'route', this.routeLine(entry)]));   // (talk versions with slides that are not there)
      const firstOf = new Map();
      scenes.forEach(scene => {
        (measured.get(scene) || []).forEach(([element, text, fixes, kind]) => findings.push([scene, element, text, fixes, kind]));
        if (!(scene.getAttribute('data-title') || '').trim()) findings.push([scene, null, ui('editor.checkNoTitle'), [], 'title']);
        const own = scene.getAttribute('data-name');
        if (own && firstOf.has(own)) findings.push([scene, scene, ui('editor.checkDuplicateName', { name: own, number: scenes.indexOf(firstOf.get(own)) + 1 }), ['rename'], 'dupname']);   // (#name, talk versions and links reach the first slide only)
        else if (own) firstOf.set(own, scene);
        scene.querySelectorAll('img[data-asset]').forEach(image => { const key = (image.getAttribute('data-asset') || '').trim(); if (key && !assets[key] && assetsReadable) findings.push([scene, image.closest('.image-frame') || image, ui('editor.checkMissingPicture', { file: key }), ['picture', 'delete'], 'missing']); });   // (the file is not in the presentation: a blank picture on the slide)
        const words = wordCount(scene);
        const advance = Number(scene.getAttribute('data-advance')), needed = this.advanceNeededOf(words);   // (a slide that moves on by itself before it can be read: WCAG 2.2.1; the viewer can pause it, but the slide should wait long enough)
        if (advance > 0 && advance < needed) findings.push([scene, scene, ui('editor.checkAdvance', { seconds: advance, needed }), ['advance'], 'advance']);
        if (words > this.CHECK_MAX_WORDS) { const list = this.biggestListOf(scene); findings.push([scene, list, ui('editor.checkWords', { count: words }), list ? ['split'] : [], 'words']); }
        scene.querySelectorAll('[data-editor-note]:not([data-editor-note-done])').forEach(element => findings.push([scene, element, ui('editor.checkNote', { note: element.getAttribute('data-editor-note') }), [], 'note']));
        scene.querySelectorAll('[data-goto]').forEach(element => { if (!names.has(element.getAttribute('data-goto'))) findings.push([scene, element, ui('editor.checkLink', { name: element.getAttribute('data-goto') }), [], 'link']); });
        scene.querySelectorAll('[data-qr]').forEach(element => { const text = element.getAttribute('data-qr').trim(); if (!this.qrIsLink(text)) findings.push([scene, element, ui('editor.checkQr', { text }), [], 'qr']); });   // (a QR code still holding "Your link": a scan gives nothing)
        scene.querySelectorAll('.fx-waterfall').forEach(chart => { const total = waterfallTotal(chart); if (total && total.differs) findings.push([scene, total.item, ui('editor.checkWaterfallTotal', { label: total.label, written: formatChartNumber(total.written), sum: formatChartNumber(total.sum) }), [], 'total']); });   // (the printed total is not what the bars add up to)
        this.negativePartsOf(scene).forEach(([element, label]) => findings.push([scene, element, ui('editor.checkNegative', { label }), [], 'negative']));   // (a negative number in a ring, funnel or waffle is left out of the drawing)
        scene.querySelectorAll('video.slide-video, audio.slide-audio').forEach(media => {   // a video or sound without captions (quiet; Add captions… is its fix)
          if (!(media.getAttribute('data-asset') || '').trim()) { if (media.matches('video')) findings.push([scene, media.closest('.video-frame') || media, ui('editor.checkNoVideo'), ['video'], 'video']); return; }   // (an empty video: Choose a video… is its fix)
          const track = media.querySelector(':scope > track[data-asset]');
          if (track && (!assetsReadable || mediaCaptions.cuesOfTrack(track, assets).length)) return;
          findings.push([scene, media.closest('.video-frame, .sound-badge') || media, ui(media.matches('video') ? 'editor.checkNoCaptionsVideo' : 'editor.checkNoCaptionsSound'), ['captions'], 'captions']);
        });
        scene.querySelectorAll('img[data-asset]').forEach(image => { const file = assets[image.getAttribute('data-asset')] || ''; if (file.length > CONFIG.editor.largePictureBytes && /^data:image\/(png|jpeg|webp)/.test(file)) findings.push([scene, image.closest('.image-frame') || image, ui('editor.checkBig', { size: mediaInventory.megabytes(file.length) }), ['big'], 'big']); });   // (a picture that makes the file big: Make smaller…)
        scene.querySelectorAll('img').forEach(image => { const alt = (image.getAttribute('alt') || '').trim(); if ((!alt || alt === ui('editor.newImageAlt') || editorCanvas.altIsFileName(image, scene)) && !image.closest('.logo')) findings.push([scene, image.closest('.image-frame') || image, ui(alt && alt !== ui('editor.newImageAlt') ? 'editor.checkAltFile' : 'editor.checkAlt', { alt }), ['alt'], 'alt']); });
        scene.querySelectorAll('*').forEach(element => {   // every text with nothing inside it but words, and every translation with example words
          if (element.closest('.speaker-notes, svg, script, style')) return;
          if (!element.children.length && this.isSampleElement(element)) { findings.push([scene, element, ui('editor.checkPlaceholder', { text: element.textContent.trim() }), ['remove'], 'sample']); return; }   // (Insert's and the layouts' example texts)
          const translated = !element.closest('[data-sample]') && !element.querySelector('[data-sample]') && this.sampleInTranslation(element);   // (an example only another language still has)
          if (translated) findings.push([scene, element, ui('editor.checkPlaceholder', { text: translated }), ['remove'], 'sample']);
        });
        this.emptyTextsOf(scene).forEach(element => findings.push([scene, element, ui('editor.checkEmptyOne'), [this.emptyGoneOf(element) ? 'drop' : 'stay'], 'empty']));   // ('stay': nothing can go, said in the row instead of a button)   // (texts emptied and never typed in: they show as nothing)
      });
      runSafely('translations', () => editorLanguages.findings().forEach(finding => findings.push(finding)));   // texts without a translation, in one quiet row
      // slides without narration, in one quiet row, only when at least one slide has narration
      if (scenes.some(scene => scene.hasAttribute('data-narration'))) {
        const silent = scenes.filter(scene => !scene.hasAttribute('data-narration') && !scene.hasAttribute('data-skip') && !scene.hasAttribute('data-backup'));
        const titles = silent.map(scene => (scene.getAttribute('data-title') || '').trim() || scene.getAttribute('data-name'));
        if (silent.length) findings.push([null, null, ui('editor.checkNoNarration', { count: silent.length, names: titles.slice(0, 4).join(', ') + (titles.length > 4 ? ', …' : '') }), [], 'narration', silent.length]);
      }
      return findings;
    },
    /** The seconds a slide with `words` words needs before it moves on by itself: about 3 words a second, and 4 s for the eye to settle (at most the longest wait). */
    advanceNeededOf(words) { return Math.min(CONFIG.selfRunningMaxSeconds, Math.max(5, Math.ceil(words / 3) + 4)); },
    /** Check my slides' Give it time: the slide waits as long as it takes to read it. One undo step. */
    fixAdvance(scene) {
      const needed = this.advanceNeededOf(wordCount(scene));
      editor.settingsEdit(ui('editor.checkFixAdvance'), () => { editor.changedNodes.add(scene); scene.setAttribute('data-advance', String(needed)); });
      showToast(ui('editor.checkAdvanceFixed', { seconds: needed }));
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
