//@ Section 19: editorTools (clipboard, Animations tab lists, timing, Play the slide), the object continues in later parts.
//@ uses: editor, editorCanvas, escapeHtml, editorMotion, runSafely, effectLabel, duotone, revealStepOf, playStepOf, ELEMENT_ICONS, SHAPES, countOnClick (from 17-editor-core-editor, 18-editor-canvas, 03-helpers, 20b-editor-motion, 13-themes, 07-components-media, 19-tools-animations, 06-behaviours)
//@ where: editor-only
  const editorTools = {
    clipboard: null,      // the last copied element(s): { html, files, label } (the label ends in a unique "#id")
    copyCount: 0,
    group: [],
    keyPicks: [],         // round 302: elements kept with Ctrl+Space (the keyboard's Shift+click): Tab moves on, Ctrl+Space adds the next one
    copyToTicked: new Set(),   // Copy to other slides: the slides ticked (names)            // elements chosen with Shift+click (canvas copies), for align and spread
    playStep: -1,         // -1: the canvas is still; 0, 1, ...: the slide plays, this many clicks shown

    /* ---- Animations tab ---- */
    /** The animated elements of the canvas slide: { slide: [...], clicks: Map(step -> [...]) }. */
    animatedElements() {
      const scene = editorCanvas.scene;
      const definitions = editor.animations();
      const slide = [], clicks = new Map();
      if (!scene) return { slide, clicks };
      scene.querySelectorAll('.reveal, [data-reveal-step], [data-animation], [data-play-step]').forEach(element => {
        if (element.closest('svg, .speaker-notes')) return;
        const step = revealStepOf(element) || playStepOf(element);
        const animation = definitions[element.getAttribute('data-animation')];
        if (step > 0 && !(animation && animation.trigger === 'slide')) {
          if (!clicks.has(step)) clicks.set(step, []);
          clicks.get(step).push(element);
        } else {
          slide.push(element);
        }
      });
      const starts = new Map(slide.map(element => [element, this.timingOf(element, 'slide').start]));   // (the start its bar shows, at the slide's own pace)
      slide.sort((a, b) => starts.get(a) - starts.get(b));
      return { slide, clicks: new Map(Array.from(clicks.entries()).sort((a, b) => a[0] - b[0])) };
    },
    /** The elements that rise in with the slide and have no animation of their own, in order: the ones whose order can change. */
    reorderable() { return this.animatedElements().slide.filter(item => !item.hasAttribute('data-animation')); },
    /** ▲ / ▼ in the Animations tab: an element that comes in with the slide changes places with its neighbour in the order. */
    moveInOrder(path, direction) {
      const element = editorCanvas.elementAtPath(String(path).split('/').filter(Boolean).map(Number));
      if (!element) return;
      const list = this.reorderable();
      const index = list.indexOf(element), other = index + direction;
      if (index < 0 || other < 0 || other >= list.length) { showToast(ui(direction < 0 ? 'editor.alreadyFirst' : 'editor.alreadyLast')); return; }
      [list[index], list[other]] = [list[other], list[index]];
      this.writeOrder(list);
    },
    /** These elements in this order: their order numbers become 0, 1, 2, … in one undo step (▲ ▼ and the grip's drag). */
    writeOrder(list) {
      editor.nextLabel = ui('editor.historyOrder');
      editorCanvas.change(() => list.forEach((item, order) => item.style.setProperty('--order', order)), { rerender: true });
      editor.nextLabel = null;
    },
    /** A short name for an element in the list: its text, or what it is. */
    labelOf(element) {
      if (element.matches('audio') && element.closest('.sound-badge')) return this.labelOf(element.closest('.sound-badge'));   // (a sound: the badge it plays from)
      const name = editorLayers.cleanName(element.getAttribute('data-editor-name'));
      if (name) return '“' + name + '”';   // its name (Layers tab, section 20)
      if (element.matches('.quiz-answers')) return editorCanvas.partNameOf(element);   // ("Answers", not all their words)
      const code = this.codeNameOf(element);
      if (code) return code;
      const text = this.textOf(element);
      if (text) return text.length > 34 ? text.slice(0, 33) + '…' : text;
      if (element.matches('img, .image-frame')) return ui('editor.blockImage');
      if (element.matches('video, .video-frame')) return ui('editor.sectionVideo');
      if (element.matches('.shape')) { const kind = element.getAttribute('data-shape'); return (kind && SHAPES[kind] ? ui('editor.shapeKind_' + kind).replace(/^[^\p{L}\p{N}]+/u, '').trim() : '') || ui('editor.blockShape'); }   // (round 302: "Circle", "Rectangle": two shapes are not both "Shape")
      if (element.matches('.icon-art')) return ui('editor.iconArtName');
      const part = editorCanvas.partNameOf(element);   // (never the tag name: "div"; a QR code is a QR code)
      return part === editorCanvas.partNameOf(document.createElement('div')) && element.querySelector('svg') ? ui('editor.iconArtName') : part;
    },
    /** A code window or a part of one by what it is ("Code window, change 2", "Code window, line 3", "Terminal, line 2"): its words are code ("@@ loadSettings @@"); '' for anything else. */
    codeNameOf(element) {
      const box = element.closest('.fx-code-diff, .fx-code, .fx-terminal');
      if (!box) return '';
      const terminal = box.matches('.fx-terminal');
      if (element === box) return ui(terminal ? 'editor.terminalName' : 'editor.codeWindowName');
      const part = element.closest('.fx-hunk, .code-line, .fx-term-body > p');
      if (!part) return '';
      const peers = Array.from(box.querySelectorAll(part.matches('.fx-hunk') ? '.fx-hunk' : part.matches('.code-line') ? '.code-line' : '.fx-term-body > p'));
      return ui(part.matches('.fx-hunk') ? 'editor.codeHunkName' : terminal ? 'editor.terminalLineName' : 'editor.codeLineName', { n: peers.indexOf(part) + 1 });
    },
    /** The small picture before an element's name in the lists (Layers, the animation list, the timeline): what it is (the first selector that fits; a box when none does). */
    iconOf(element) {
      const kind = ELEMENT_ICONS.find(([selector]) => element.matches(selector));
      if (kind) return kind[1];
      return !element.children.length && this.textOf(element) ? 'text' : 'frame';   // (an empty square looks like a tick box)
    },
    /** Its text with a space between the texts of different elements ("49 stories delivered", not "49stories delivered"). */
    textOf(element) {
      if (element.closest('.formula')) return '';   // (a formula has no words to type or style: its window changes it, section 19e)
      let text = '', lastParent = null;
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const parent = walker.currentNode.parentElement;
        if (lastParent && parent !== lastParent) text += ' ';
        text += walker.currentNode.nodeValue;
        lastParent = parent;
      }
      return text.replace(/\s+/g, ' ').trim();
    },
    /** What the element does: "rises in", a click effect, or its animation's name. */
    actionOf(element) {
      if (element.hasAttribute('data-animation')) return '★ ' + animationLabel(element.getAttribute('data-animation'));
      if (element.matches(':is(video, audio)[data-play-step]')) return ui(element.matches('audio') ? 'cue.playsSound' : 'cue.playsVideo');
      const effect = element.getAttribute('data-reveal-effect');
      if (effect) return effectLabel(effect);
      return ui('editor.effectNone');
    },
    /** The Animations tab: the elements that appear with the slide and on each click, with their timing rows. */
    animationsPanelHtml() {
      this.makeTimingProbe();
      const { slide, clicks } = this.animatedElements();
      const row = (element, kind) => {
        const path = editorCanvas.pathOf(element).join('/');
        const value = kind === 'slide' ? (parseFloat(element.style.getPropertyValue('--order')) || 0) : (revealStepOf(element) || playStepOf(element));
        const editable = !(kind === 'slide' && element.hasAttribute('data-animation'));
        const timing = this.timingOf(element, kind);
        const total = kind === 'slide' ? slideTotal : clickTotal(revealStepOf(element) || playStepOf(element));
        const bar = 'left:' + (100 * timing.start / total).toFixed(1) + '%; width:' + Math.max(1.5, 100 * Math.min(timing.length, total - timing.start) / total).toFixed(1) + '%';
        // drag the bar: "with the slide" changes its order; its own animation (used only here) changes its delay
        const name = element.getAttribute('data-animation');
        const ownAnimation = !!name && editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length === 1;
        const drag = kind === 'slide' && !name ? 'order' : ownAnimation ? 'delay' : '';
        const dragData = drag ? ' data-drag="' + drag + '" data-path="' + path + '" data-total="' + Math.round(total) + '" data-start="' + Math.round(timing.start) + '"' +
          (drag === 'order' ? ' data-order="' + value + '" data-stagger="' + Math.round(stagger) + '"' : '') : '';
        return '<div class="anim-row' + (element === editorCanvas.selected ? ' is-selected' : '') + '" data-path="' + path + '" data-kind="' + editorMotion.kindOf(element) + '">' +
          (kind === 'slide' && editable ? '<span class="anim-grip" aria-hidden="true" title="' + escapeHtml(ui('editor.dragReorder')) + '">' + uiIcon('grip') + '</span>' : '') +   // (the ▲ ▼ buttons are the keyboard's way)
          '<button class="anim-label" data-action="select-path" data-path="' + path + '" title="' + escapeHtml(this.labelOf(element) + ' · ' + this.actionOf(element)) + '">' + uiIcon(this.iconOf(element)) + '<span>' + escapeHtml(this.labelOf(element)) + '</span></button>' +
          '<span class="anim-action">' + escapeHtml(this.actionOf(element)) + '</span>' +
          // (with the slide: ▲ comes in before the one above it, ▼ after the one below it, in one undo step)
          (kind === 'slide' && editable ? '<span class="anim-move"><button data-action="anim-earlier" data-path="' + path + '" title="' + escapeHtml(ui('editor.appearEarlier')) + '" aria-label="' + escapeHtml(ui('editor.appearEarlier')) + '">' + uiIcon('chevron', 'is-up') + '</button>' +
            '<button data-action="anim-later" data-path="' + path + '" title="' + escapeHtml(ui('editor.appearLater')) + '" aria-label="' + escapeHtml(ui('editor.appearLater')) + '">' + uiIcon('chevron', 'is-down') + '</button></span>' : '') +
          (editable ? '<label class="anim-num"><small>' + escapeHtml(ui(kind === 'slide' ? 'editor.orderShort' : 'editor.clickShort')) + '</small><input type="number" min="' + (kind === 'slide' ? 0 : 1) + '" max="40" data-tool-field="' + (kind === 'slide' ? 'order' : 'step') + '" data-path="' + path + '" value="' + value + '" title="' + escapeHtml(ui(kind === 'slide' ? 'editor.order' : 'editor.clickNumber')) + '" aria-label="' + escapeHtml(ui(kind === 'slide' ? 'editor.order' : 'editor.clickNumber') + ': ' + this.labelOf(element)) + '"></label>' : '<span></span>') +
          '<div class="anim-track' + (drag ? ' is-draggable' : '') + '"' + dragData + ' data-from="' + Math.round(timing.start) + '" data-length="' + (timing.length === Infinity ? '' : Math.round(timing.length)) + '" data-ktotal="' + Math.round(total) + '" title="' + escapeHtml(ui('editor.timing', { start: Math.round(timing.start), length: timing.length === Infinity ? '∞' : Math.round(timing.length) }) + (drag ? ' · ' + ui('editor.dragTiming') : '')) + '">' +
            '<span class="anim-bar' + (timing.length === Infinity ? ' is-loop' : '') + '" style="' + bar + '"></span>' + editorMotion.keysHtml(element, timing, total) + '</div>' +
        '</div>';
      };
      // the timeline under each row: one scale for "with the slide", one per click
      const endOf = elements => Math.max(1000, ...elements.map(element => { const t = this.timingOf(element, 'slide'); return t.start + (t.length === Infinity ? 1500 : t.length); }));
      const slideTotal = endOf(slide);
      const clickTotals = new Map(Array.from(clicks.entries()).map(([step, elements]) => [step, Math.max(1000, ...elements.map(element => { const t = this.timingOf(element, 'click'); return t.start + (t.length === Infinity ? 1500 : t.length); }))]));
      const clickTotal = step => clickTotals.get(step) || 1000;
      const stagger = this.staggerMs();
      let html = '<p class="editor-note is-tip">' + escapeHtml(ui('editor.animationsNote')) + '</p>' +
        '<div class="anim-transport">' + this.transportHtml() + '</div>';
      // each part of the show is a card: its heading with the number of items, then its rows
      const card = (kind, icon, heading, body, count) => '<section class="anim-card" data-card="' + kind + '"><h4>' + uiIcon(icon) + '<span>' + heading + '</span>' + (count ? '<b class="anim-count">' + count + '</b>' : '') + '</h4>' + body + '</section>';
      // (nothing on a click yet: its card comes first, so + Add on a click is in view however many items the slide has)
      if (!clicks.size) html += card('click', 'element', escapeHtml(ui('editor.clicksHeading')), '<p class="editor-note" data-ui="editor.noClicks"></p>' + this.addClickHtml(), 0);
      html += card('slide', 'slide', escapeHtml(ui('editor.withSlide')), editorMotion.rulerHtml(slideTotal) + (slide.length ? slide.map(element => row(element, 'slide')).join('') : clicks.size ? '<p class="editor-note" data-ui="editor.nothingHere"></p>' : emptyState('animations', 'editor.emptyAnimTitle', 'editor.emptyAnimNext')), slide.length);
      clicks.forEach((elements, step) => { html += card('click', 'element', escapeHtml(ui('editor.onClick', { number: step })), elements.map(element => row(element, 'click')).join(''), elements.length); });
      // (folded unless this slide has a pace of its own; the Animations tab has no folding headings)
      html += '<details class="anim-pace"' + (this.slidePace() || this.paceOpen ? ' open' : '') + '><summary data-ui="editor.paceHeading"></summary>' + this.timingPresetsHtml(slide) + '</details>';
      // (then the quick animations for the selected element: the slide's steps come first, as a beginner looks for them)
      html += '<h4 data-ui="editor.quickHeading"></h4>' + editorMotion.summaryHtml();
      return html;
    },

    /** The empty On a click card's buttons: "+ Add on a click" for the selected element, and One point per click for a list. */
    addClickHtml() {
      const list = editorCanvas.listOfPoint(editorCanvas.selected);
      return '<div class="editor-buttons anim-add-click"><button class="is-primary" data-action="anim-add-click" data-ui="editor.addClick"></button>' +
        (list ? '<button data-action="anim-list-clicks" data-ui="editor.listOnePerClick"></button>' : '') + '</div>';
    },

    /** The compact transport: Play slide, Next click, Pause / Resume and Stop (icons; the names are their labels). */
    transportHtml() {
      const idle = this.playStep < 0;
      const button = (action, icon, key, extra) => '<button data-action="' + action + '" data-ui-title="' + key + '" data-ui-aria-label="' + key + '"' + (extra || '') + '>' + uiIcon(icon) + '</button>';
      return '<button class="is-primary" data-action="play-slide" data-ui-aria-label="editor.playSlide">' + uiIcon('play') + '<span data-ui="editor.playSlide"></span></button>' +
        button('play-click', 'next', 'editor.playClick', idle || this.playStep >= stepsOf(editorCanvas.scene) ? ' disabled' : '') +
        button('play-pause', this.paused ? 'play' : 'pause', this.paused ? 'editor.playResume' : 'editor.playPause', (idle ? ' disabled' : '') + ' aria-pressed="' + !!this.paused + '"') +
        button('play-stop', 'stop', 'editor.playStopTooltip', idle ? ' disabled' : '');
    },
    /** Timing presets for this slide: its pace (time between items; the presentation's, calm, brisk, all at once, or a
        number) and the order (as you read it, or the other way round). The pace is the slide's own --reveal-stagger. */
    timingPresetsHtml(slide) {
      const own = this.slidePace();
      const chip = (value, label) => '<button data-action="slide-pace" data-pace="' + value + '"' + (own === value ? ' class="is-current"' : '') + '>' + escapeHtml(ui(label)) + '</button>';
      const ordered = slide.filter(element => !element.hasAttribute('data-animation')).length > 1;
      return '<div class="anim-quick anim-timing"><div class="anim-quick-group"><span>' + escapeHtml(ui('editor.pace')) + '</span>' +
        chip('', 'editor.paceDeck') + chip('240', 'editor.paceCalm') + chip('70', 'editor.paceBrisk') + chip('0', 'editor.paceTogether') +
        '<input type="number" min="0" max="2000" step="10" data-tool-field="slidePace" value="' + escapeHtml(own) + '" placeholder="' + Math.round(this.deckStaggerMs()) + '" title="' + escapeHtml(ui('editor.paceTooltip')) + '" aria-label="' + escapeHtml(ui('editor.paceTooltip')) + '"></div>' +
        (ordered ? '<div class="anim-quick-group"><span>' + escapeHtml(ui('editor.orderPresets')) + '</span>' +
          '<button data-action="slide-order" data-order="reading" title="' + escapeHtml(ui('editor.orderReadingTooltip')) + '">' + escapeHtml(ui('editor.orderReading')) + '</button>' +
          '<button data-action="slide-order" data-order="reverse" title="' + escapeHtml(ui('editor.orderReverseTooltip')) + '">' + escapeHtml(ui('editor.orderReverse')) + '</button></div>' : '') + '</div>';
    },
    /** This slide's own time between items in ms as text ('' = the presentation's). */
    slidePace() {
      const scene = editor.selected;
      const match = scene && (scene.getAttribute('style') || '').match(/--reveal-stagger:\s*(\d+)ms/);
      return match ? match[1] : '';
    },
    /** The presentation's time between items (Presentation tab), in ms. */
    deckStaggerMs() {
      const match = (editor.model.getElementById('deck').getAttribute('style') || '').match(/--reveal-stagger:\s*(\d+)ms/);
      if (match) return Number(match[1]);
      const value = getComputedStyle(root).getPropertyValue('--reveal-stagger').trim();
      return (/ms$/.test(value) ? parseFloat(value) : (parseFloat(value) || 0) * 1000) || 130;
    },
    /** The slide's pace: '' (the presentation's) or a number of ms. One undo step. */
    setSlidePace(value) {
      const scene = editor.selected;
      if (!scene) return;
      const ms = value === '' || value === null ? '' : String(clamp(Math.round(Number(value) || 0), 0, 2000));
      if (ms === this.slidePace()) return;
      editor.nextLabel = ui('editor.historyPace');
      editor.edit(() => {
        if (ms === '') scene.style.removeProperty('--reveal-stagger'); else scene.style.setProperty('--reveal-stagger', ms + 'ms');
        if (!scene.getAttribute('style')) scene.removeAttribute('style');
      }, { node: scene });
      editor.nextLabel = null;
      runSafely('pace preview', () => this.playSlide());   // you see the new pace at once
    },
    /** "With the slide" in reading order (top to bottom, left to right on a line) or the other way round: orders 0, 1, 2 … */
    setSlideOrder(how) {
      if (this.playStep >= 0 || editorMotion.playhead !== null) this.stopPlaying();   // measured on the still slide (not while items rise in)
      const all = this.animatedElements().slide.filter(element => !element.hasAttribute('data-animation'));
      const items = all.filter(element => element.getClientRects().length);   // (one that is not shown keeps its order; a locked one takes part: locking is about its place)
      if (items.length < 2) return;
      const taken = new Set(all.filter(element => !items.includes(element)).map(element => parseFloat(element.style.getPropertyValue('--order')) || 0));
      const place = new Map(items.map(element => [element, element.getBoundingClientRect()]));
      // lines first (by top: a new line where the next top is clearly lower), then each line left to right
      const gap = 24 * editorCanvas.scale, lines = [];
      items.slice().sort((a, b) => place.get(a).top - place.get(b).top).forEach(element => {
        const last = lines[lines.length - 1];
        if (last && place.get(element).top - place.get(last[last.length - 1]).top < gap) last.push(element); else lines.push([element]);
      });
      const sorted = lines.flatMap(line => line.sort((a, b) => place.get(a).left - place.get(b).left));
      if (how === 'reverse') sorted.reverse();
      const numbers = [];
      for (let n = 0; numbers.length < sorted.length; n++) if (!taken.has(n)) numbers.push(n);   // never the number of one left as it is
      editor.nextLabel = ui(how === 'reverse' ? 'editor.orderReverse' : 'editor.orderReading');
      editorCanvas.change(() => sorted.forEach((element, index) => element.style.setProperty('--order', numbers[index])), { rerender: true });
      editor.nextLabel = null;
      runSafely('order preview', () => this.playSlide());
    },

    /** When an element starts and how long it moves, in ms (from the slide's start, or from its click). */
    timingOf(element, kind) {
      const animation = editor.animations()[element.getAttribute('data-animation')];
      if (animation && typeof animation === 'object') {
        const repeat = animation.repeat === 'infinite' ? Infinity : Math.max(1, Number(animation.repeat) || 1);
        return { start: Math.max(0, Number(animation.delay) || 0), length: Math.max(1, Number(animation.duration) || 800) * repeat };
      }
      const real = this.realTiming(element, kind);   // the slide's own CSS (some slides have their own pace)
      if (real) return real;
      const token = name => { const value = getComputedStyle(root).getPropertyValue(name).trim(); return /ms$/.test(value) ? parseFloat(value) : (parseFloat(value) || 0) * 1000; };
      const deckStyle = editor.model.getElementById('deck').getAttribute('style') || '';
      const sceneStyle = (editor.selected && editor.selected.getAttribute('style')) || '';   // this slide's own pace comes first
      const deckMs = (name, fallback) => { const match = sceneStyle.match(new RegExp(name + ':\\s*(\\d+)ms')) || deckStyle.match(new RegExp(name + ':\\s*(\\d+)ms')); return match ? Number(match[1]) : fallback; };
      if (element.matches(':is(video, audio)[data-play-step]')) return { start: 0, length: Infinity };
      const speed = editorLayers.speedOf(element);   // Speed (section 20), e.g. "1.2s"
      const ownLength = speed ? (/ms$/.test(speed) ? parseFloat(speed) : parseFloat(speed) * 1000) || 0 : 0;
      if (kind === 'slide') {
        const order = parseFloat(element.style.getPropertyValue('--order')) || 0;
        return { start: order * deckMs('--reveal-stagger', token('--reveal-stagger') || 130) + deckMs('--scene-enter-delay', token('--scene-enter-delay') || 300), length: ownLength || token('--duration-slow') || 800 };
      }
      return { start: 0, length: ownLength || token('--duration-medium') || 450 };
    },

    /** The timing the slide's CSS gives an element, read from an invisible playing copy of the slide
        (made once per redraw of the panel). Null when the CSS gives it no animation or transition. */
    realTiming(element, kind) {
      const probe = this.timingProbe;
      if (!probe || probe.source !== editorCanvas.scene) return null;
      // with motion reduced in this browser, the CSS shortens everything: the designed timings are shown instead
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches && !root.classList.contains('force-motion')) return null;
      const copy = probe.scene && (() => { let node = probe.scene; for (const index of editorCanvas.pathOf(element)) node = node && node.children[index]; return node; })();
      if (!copy) return null;
      const style = getComputedStyle(copy);
      const list = value => String(value).split(',').map(part => { part = part.trim(); return /ms$/.test(part) ? parseFloat(part) : (parseFloat(part) || 0) * 1000; });
      // several properties (e.g. "Pops in": opacity .26s, transform .7s): from the first start to the last end
      const span = (delays, durations) => {
        const starts = durations.map((duration, i) => delays[i % delays.length] || 0);
        const start = Math.min(...starts);
        return { start, length: Math.max(1, Math.max(...durations.map((duration, i) => starts[i] + duration)) - start) };
      };
      if (kind === 'slide' && style.animationName && style.animationName !== 'none') return span(list(style.animationDelay), list(style.animationDuration));
      if (kind === 'click' && Math.max(...list(style.transitionDuration)) > 0) return span(list(style.transitionDelay), list(style.transitionDuration));
      return null;
    },
    /** Puts a hidden copy of the slide in place, from which the timeline reads the times of its animations. */
    makeTimingProbe() {
      if (this.timingProbe && this.timingProbe.holder) this.timingProbe.holder.remove();
      this.timingProbe = null;
      if (!editorCanvas.scene) return;
      const holder = document.createElement('div');
      holder.className = 'editor-timing-probe';
      holder.setAttribute('style', editor.model.getElementById('deck').getAttribute('style') || '');   // the pace set in the Presentation tab (not saved yet)
      holder.setAttribute('aria-hidden', 'true');
      const scene = editorCanvas.scene.cloneNode(true);
      scene.classList.add('is-visible');
      scene.querySelectorAll('.is-editor-selected').forEach(node => node.classList.remove('is-editor-selected'));
      scene.querySelectorAll('video, audio').forEach(video => { video.removeAttribute('autoplay'); video.removeAttribute('src'); });   // never plays (nor loads its file)
      scene.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      scene.inert = true;
      holder.appendChild(scene);
      editor.element.appendChild(holder);
      this.timingProbe = { holder, scene, source: editorCanvas.scene };
    },

    /* ---- Play the slide on the canvas ---- */
    playSlide() {
      if (editorForm.on) editorForm.setView(false);   // (the form view hides the slide: it plays where you can see it)
      if (editorMotion.drawing) editorMotion.setDrawing(false);   // no path drawn on the playing copy (section 20b)
      if (!editorMotion.scrubbing) editorMotion.stopScrub();   // playing is not paused: no playhead, no Record (section 20b)
      editorLayers.stopPreview();   // the whole slide plays now
      const holder = editorCanvas.stageElement;
      const scene = editorCanvas.scene;
      if (!scene) return;
      editorCanvas.finishTyping();
      this.applyModelAnimations();
      scene.querySelectorAll('[data-split]').forEach(element => runSafely('text by word', () => splitText(element)));   // as in the presentation
      scene.querySelectorAll(':is(.shape, .icon-art)[data-draw]').forEach(shape => runSafely('shape draw', () => measureShapeDraw(shape)));
      holder.classList.remove('still-slide');
      holder.classList.add('is-playing-preview');
      scene.querySelectorAll('[contenteditable]').forEach(element => element.setAttribute('contenteditable', 'false'));
      scene.querySelectorAll('.is-revealed').forEach(element => element.classList.remove('is-revealed'));
      scene.classList.remove('has-focus');   // Dim the rest on this click: not yet
      this.clearCanvasZoom();   // Zoom in on this click: not yet
      scene.classList.remove('is-visible');
      forceReflow(scene);
      scene.classList.add('is-visible');   // the entrance animations start, as on the real slide
      animateCountUps(scene, false);
      this.playStep = 0;
      this.setPaused(false);
      runSafely('video', () => updateVideos(scene, 0));
      editor.renderPanel();
      editorTimeline.followPlay();   // the timeline's red line glides with the time
    },
    /** Zoom in on this click, on the canvas (▶ Play): back to the whole slide at once (a new Play, the timeline, Record:
        their positions count on the slide as it is). */
    clearCanvasZoom() {
      const holder = editorCanvas.stageElement;
      if (!holder) return;
      clearTimeout(holder.stepZoomTimer);
      ['--step-zoom', '--step-zoom-shift'].forEach(name => holder.style.removeProperty(name));
      holder.removeAttribute('data-step-zoomed');
    },
    /** Play: the next click of the slide plays on the canvas. */
    playNextClick() {
      const scene = editorCanvas.scene;
      if (!scene || this.playStep < 0) return;
      this.playStep++;
      runSafely('notes pane', () => editorNotesPane.light());   // (round 250: the notes of this click light up under the slide)
      const { newlyShown } = applyCueState(scene, this.playStep, { access: false, effects: false });   // (the canvas runs no effects and keeps no cue marks; Dim the rest on this click is part of it)
      newlyShown.forEach(element => countOnClick(element, true, false));   // its numbers count on this click
      runSafely('confetti', () => celebrateOnStep(scene, newlyShown));   // 🎉 also in ▶ Play, as when presenting (section 6)
      runSafely('video', () => updateVideos(scene, this.playStep));
      editorCanvas.stageElement.dataset.talkZoom = editor.model.getElementById('deck').getAttribute('data-auto-zoom') || '';
      runSafely('zoom', () => zoomOnStep(scene, this.playStep, editorCanvas.stageElement));   // Zoom in on this click (css/13)
      editorCode.stepOnCanvas(this.playStep);   // ▶ with scripts: their onStep (section 20e)
      editor.renderPanel();
      const next = editor.element.querySelector('[data-action="play-click"]');
      if (next && next.disabled && document.activeElement === document.body) { const stop = editor.element.querySelector('[data-action="play-stop"]'); if (stop) stop.focus({ preventScroll: true }); }   // (Next click is off at the end: the keyboard goes to Stop)
    },
    /** Stops playing: the slide is drawn still again. */
    stopPlaying() {
      editorMotion.stopScrub();   // a still canvas again: no playhead, no Record
      if (this.playStep < 0) return;
      editorCanvas.render(editor.selected);   // render leaves play mode
      editor.renderPanel();
    },
    /** ❚❚ Pause / ▶ Resume while the slide plays on the canvas (the panel's button, or the timeline's Play button):
        every animation on the slide holds where it is, then goes on from there. */
    togglePause() {
      if (this.playStep < 0 || !editorCanvas.scene) return;
      this.setPaused(!this.paused);
      editorCanvas.scene.getAnimations({ subtree: true }).forEach(animation => {
        if (this.paused && animation.playState === 'running') animation.pause();
        else if (!this.paused && animation.playState === 'paused') animation.play();   // (a finished one stays finished)
      });
      editor.renderPanel();
    },
    /** Pauses or resumes the play, and the timeline's Play and Stop buttons follow. */
    setPaused(paused) {
      this.paused = paused;
      const head = editor.element && editor.element.querySelector('.timeline-head');   // the timeline's Play: Pause while it plays; Stop only while it does
      if (!head) return;
      const running = this.playStep >= 0 && !paused, play = head.querySelector('[data-tl="play"]'), key = this.playStep < 0 ? 'editor.playSlide' : paused ? 'editor.playResume' : 'editor.playPause';
      play.innerHTML = uiIcon(running ? 'pause' : 'play');
      play.setAttribute('title', ui(key));
      play.setAttribute('aria-label', ui(key));
      play.classList.toggle('is-playing', running);
      head.querySelector('[data-tl="stop"]').disabled = this.playStep < 0;
    },
    /** Back to the still canvas (called by every redraw of the canvas). */
    leavePlaying() {
      editorCode.stopOnCanvas();   // scripts that ran on the playing copy end with it (section 20e)
      this.playStep = -1;
      this.setPaused(false);
      runSafely('notes pane', () => editorNotesPane.light());
      const holder = editorCanvas.stageElement;
      if (holder) { holder.classList.add('still-slide'); holder.classList.remove('is-playing-preview'); }
      const style = byId('editorAnimationStyles');
      if (style) style.remove();
    },
    /** The animations as they are in the editor (not yet in the file), for playing them on the canvas. */
    applyModelAnimations() {
      let style = byId('editorAnimationStyles');
      if (!style) {
        style = document.createElement('style');
        style.id = 'editorAnimationStyles';
        document.body.appendChild(style);
      }
      style.textContent = animationCss(editor.animations());
    },

