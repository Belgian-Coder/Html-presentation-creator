//@ Section 8: picturePopout, a picture of the slide opened full screen while presenting (a click, or Enter when it has the keyboard; Esc, a click, Next or Back closes it), followed by the other windows (message popout).
//@ uses: uiIcon, stage, CONFIG, ui, motion, calmMotion, sync, sendToPeer, currentScene, cueAccess, editorIsOpen, ink, pointerTools, deck, updatePresenterView, isKey, runSafely, viewBoxSides, VIEW_BOX_WORKS (from 01-config, 02-state, 03-helpers, 04-texts, 05-sync, 06-behaviours, 09-controls-input, 10-presenter-bridges, 03b-icons, 09-controls-ink, 09-controls-pointer)
//@ where: shared
  /* ---- Picture pop-out ----
     While presenting, a click on a picture of the slide (or Enter when it has the keyboard) shows it over the whole slide: it
     grows from its place (a short fade with Calm motion, no movement with less motion). Esc, a click, Next or Back closes it,
     and so does another slide; Next does not go on while it is open. The other windows follow (message popout { slideName,
     index, open }: index is the picture's place among the slide's <img>), so the audience sees it and the presenter view too
     (its slide is the stage). Which pictures: data-popout="on" or "off" on the <img> decides. Without it, a photo opens and a
     logo, an icon or a small picture does not: an SVG file, "logo" or "icon" in its file name, description or class, a picture
     under 160 by 100 slide pixels, or one that already fills the slide. A picture in a link, a button, an effect or a quiz (they
     have clicks of their own) and one not shown yet (its click has not come) never opens. The layer is made at run time. */
  const picturePopout = {
    layer: null,     // the open layer (data-fx-runtime), or null
    source: null,    // the picture it shows
    returnFocus: false,
    /** True when a picture opens by default (no data-popout): a photo, not a logo, an icon, a small picture or one that fills the slide. */
    byDefault(image) {
      const name = (image.getAttribute('data-asset') || image.getAttribute('src') || '').toLowerCase();
      const words = [name, image.getAttribute('alt') || '', image.getAttribute('class') || ''].join(' ').toLowerCase();
      if (/\.svg(\?|#|$)|^data:image\/svg/.test(name) || /logo|icon|badge|avatar/.test(words)) return false;
      if (image.closest('.icon-art, .logo, .avatar, [class*="logo"]')) return false;
      const width = image.offsetWidth, height = image.offsetHeight;
      if (width < 160 || height < 100) return false;
      return !(width >= CONFIG.stage.width * 0.9 && height >= CONFIG.stage.height * 0.9);
    },
    /** True when the picture opens full screen when clicked: its own choice (data-popout), else the default. */
    opens(image) {
      const choice = image.getAttribute('data-popout');
      return choice === 'on' ? true : choice === 'off' ? false : this.byDefault(image);
    },
    /** True when a picture of the slide on screen may open now (not in the editor, a video being made, an extra window, while drawing or pointing). */
    canOpen(image) {
      if (!image || image.tagName !== 'IMG' || !(image.currentSrc || image.getAttribute('src'))) return false;
      const scene = image.closest('.scene');
      if (!scene || scene !== currentScene() || !stage.contains(scene) || scene.classList.contains('is-leaving')) return false;
      if (editorIsOpen() || deck.classList.contains('is-video-export') || sync.kind.follows || ink.mode || pointerTools.isOn()) return false;
      if (image.closest('a, button, [data-goto], [data-href], [data-fx-runtime], [class*="fx-"], .quiz, .agenda')) return false;   // (their own clicks)
      return !cueAccess.hidden(image) && this.opens(image);
    },
    /** Listens for clicks on the slide (call once at start-up). */
    start() {
      stage.addEventListener('click', event => this.onClick(event));
      stage.addEventListener('load', event => { const scene = event.target.tagName === 'IMG' && event.target.closest('.scene'); if (scene && scene === currentScene()) this.prepare(scene); }, true);   // (a picture that came in later: its size is known now)
    },
    /** A slide comes on: its pictures that open get the keyboard (Tab), a button's role and a tip; the others lose them. */
    prepare(scene) {
      if (!stage.contains(scene) || editorIsOpen()) return;
      scene.querySelectorAll('img').forEach(image => {
        const opens = !image.closest('a, button, [data-goto], [data-href], [class*="fx-"], .quiz, .agenda') && this.opens(image);
        if (opens === image.classList.contains('can-pop-out')) return;
        image.classList.toggle('can-pop-out', opens);
        if (opens) { image.tabIndex = 0; image.setAttribute('role', 'button'); image.setAttribute('aria-haspopup', 'dialog'); image.title = ui('popout.open'); }
        else ['tabindex', 'role', 'aria-haspopup', 'title'].forEach(name => image.removeAttribute(name));
      });
    },
    /** A click on the slide: on an open picture it closes, on a picture that opens it opens. */
    onClick(event) {
      if (this.layer) { event.preventDefault(); event.stopPropagation(); this.close(); return; }
      const image = event.target.closest && event.target.closest('img');
      if (!this.canOpen(image)) return;
      event.preventDefault();
      event.stopPropagation();
      this.open(image);
    },
    /** A tap at (x, y) that this takes (a picture that opens, or the open picture): the touch view then leaves it to the click. */
    takesTap(x, y) {
      if (this.layer) return true;
      const target = document.elementFromPoint(x, y);
      return !!target && this.canOpen(target.closest('img'));
    },
    /** Keys: Enter or Space on a picture that has the keyboard opens it; while open, Esc, Next and Back close it. True when it took the key. */
    onKey(event) {
      if (this.layer) {
        if (event.key !== 'Escape' && !isKey(event, 'next') && !isKey(event, 'back')) {   // (Tab and the one-letter shortcuts stay behind the open picture; F is full screen)
          if (!(event.key === 'Tab' || (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() !== 'f'))) return false;
          event.preventDefault();
          return true;
        }
        event.preventDefault();
        if (!event.repeat) this.close();
        return true;
      }
      const active = document.activeElement;
      if ((event.key !== 'Enter' && event.key !== ' ') || !active || !this.canOpen(active)) return false;
      event.preventDefault();
      this.returnFocus = true;
      this.open(active);
      return true;
    },
    /** The picture's box on the stage, in slide pixels. */
    boxOf(image) {
      const frame = stage.getBoundingClientRect(), box = image.getBoundingClientRect(), scale = frame.width / CONFIG.stage.width || 1;
      return { left: (box.left - frame.left) / scale, top: (box.top - frame.top) / scale, width: box.width / scale, height: box.height / scale };
    },
    /** Where the open picture sits: as large as the slide allows with a margin, in its own proportions. */
    fullBox(image) {
      const margin = 40, room = [CONFIG.stage.width - 2 * margin, CONFIG.stage.height - 2 * margin];
      const sides = VIEW_BOX_WORKS && viewBoxSides(image), [top, right, bottom, left] = sides || [0, 0, 0, 0];   // (a cropped picture has the shape of the part it keeps)
      const ratio = (image.naturalWidth || image.width || 4) * (100 - left - right) / ((image.naturalHeight || image.height || 3) * (100 - top - bottom));
      const width = Math.min(room[0], room[1] * ratio), height = width / ratio;
      return { left: (CONFIG.stage.width - width) / 2, top: (CONFIG.stage.height - height) / 2, width, height };
    },
    /** How it moves: 'zoom' (from its place), 'fade' (Calm motion) or '' (less motion: at once). */
    style() { return motion.reduced ? '' : calmMotion.isOn() ? 'fade' : 'zoom'; },
    /** Opens a picture over the slide and tells the other windows (quiet: this window follows one of them). */
    open(image, quiet) {
      if (this.layer) this.remove();
      const scene = image.closest('.scene'), index = Array.from(scene.querySelectorAll('img')).indexOf(image);
      const layer = this.layer = document.createElement('div');
      layer.className = 'picture-popout';
      layer.setAttribute('data-fx-runtime', '');
      layer.setAttribute('role', 'dialog');
      layer.setAttribute('aria-modal', 'true');
      layer.setAttribute('aria-label', image.getAttribute('alt') || ui('popout.label'));
      const big = document.createElement('img');
      big.className = 'picture-popout-image';
      big.src = image.currentSrc || image.src;
      big.alt = image.getAttribute('alt') || '';
      ['--view-box', 'object-view-box'].forEach(name => { const value = image.style.getPropertyValue(name); if (value) big.style.setProperty(name, value); });   // (the large copy is cropped like the slide's: never the cut-off part)
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'picture-popout-close';
      close.setAttribute('aria-label', ui('popout.close'));
      close.title = ui('popout.close');
      close.innerHTML = uiIcon('close');
      layer.append(big, close);
      const spoken = image.getAttribute('lang');   // (an untranslated description in a one-language copy is read in the original language; the button stays English)
      close.lang = 'en';   // (the interface is English only, also in a talk in another language)
      if (!image.getAttribute('alt')) layer.lang = 'en'; else if (spoken) layer.lang = big.lang = spoken;
      const credit = (image.getAttribute('data-credit') || '').trim();   // (a picture from the web keeps its credit when it is shown large)
      if (credit) { const caption = document.createElement('p'); caption.className = 'picture-popout-credit'; caption.textContent = credit; layer.append(caption); }
      const end = this.fullBox(image), from = this.boxOf(image);
      Object.assign(big.style, { left: end.left + 'px', top: end.top + 'px', width: end.width + 'px', height: end.height + 'px' });
      stage.appendChild(layer);
      this.source = image;
      const style = this.style(), place = box => ({ left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' });
      if (style) layer.animate([{ backgroundColor: 'rgba(0, 0, 0, 0)' }, {}], { duration: style === 'zoom' ? 320 : 180, easing: 'ease-out' });
      if (style === 'zoom') big.animate([place(from), place(end)], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      else if (style === 'fade') big.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      if (!quiet) close.focus({ preventScroll: true });   // (a window that follows another keeps its keyboard where it was)
      if (!quiet) sendToPeer('popout', { slideName: scene.dataset.name, index, open: true });
      runSafely('presenter view', () => updatePresenterView());
    },
    /** Closes the open picture (it goes back to its place) and tells the other windows; true when one was open. */
    close(quiet) {
      if (!this.layer) return false;
      const layer = this.layer, source = this.source, big = layer.querySelector('.picture-popout-image'), style = this.style();
      this.layer = null;
      this.source = null;
      layer.style.pointerEvents = 'none';
      const done = () => layer.remove();
      const onSlide = style === 'zoom' && source && source.isConnected && source.closest('.scene') === currentScene();
      if (!style) done();
      else {
        layer.animate([{}, { backgroundColor: 'rgba(0, 0, 0, 0)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
        const box = onSlide ? this.boxOf(source) : null;
        const leave = big.animate(box ? [{}, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' }] : [{}, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
        leave.onfinish = done;
        leave.oncancel = done;
      }
      if (this.returnFocus && source && source.isConnected) source.focus({ preventScroll: true });
      this.returnFocus = false;
      if (!quiet) sendToPeer('popout', { open: false });
      runSafely('presenter view', () => updatePresenterView());
      return true;
    },
    /** Takes the layer away at once (a new picture opens). */
    remove() {
      if (this.layer) this.layer.remove();
      this.layer = null;
      this.source = null;
    },
    /** The open picture as the message popout names it, for a window that joins later; null for none. */
    snapshot() {
      const scene = this.layer && this.source && this.source.closest('.scene');
      return scene ? { open: true, slideName: scene.dataset.name, index: Array.from(scene.querySelectorAll('img')).indexOf(this.source) } : null;
    },
    /** The other window opened or closed a picture: this one does the same. */
    apply(payload) {
      if (!payload.open) { this.close(true); return; }
      const scene = currentScene();
      if (!scene || scene.dataset.name !== payload.slideName) return;
      const image = scene.querySelectorAll('img')[payload.index];
      if (image && (image.currentSrc || image.getAttribute('src'))) this.open(image, true);
    },
  };
