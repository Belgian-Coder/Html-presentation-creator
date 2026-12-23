//@ Section 16c (part 1b): phoneView's ⋯ sheet (toggleMenu to closeMenu) and the answer strip of a screen lying down (paintStrip to turn).
//@ inside: const phoneView = { ... } (from 16c-phone-view-words)
//@ uses: phoneView, slideHeadingOf, deck, stage, state, sync, scenes, byId, ui, uiIcon, escapeHtml, markInterface, dropToasts, showToast, hasEditor, hasPresenterView, audienceNotebook, slideJump, viewerKeys, phoneSlideView, chapterBarButtons, currentScene, isTouchScreen, answerStripApplies, narratedLesson, cueAccess, readingText, colorSettings, themeLibrary, isDarkColor, storage, clamp, glide, root, announce, CONFIG, phoneTextScaleAfter, comfortTheme, speech, readAloud, viewerPlace, windowSize, talkRoutes (from 16c-phone-view and earlier parts, 16c-phone-view, 02-state, 05-sync, 04-texts, 03b-icons, 03-helpers, 03c-interface, 16c-notebook, 09-controls-modal, 21b-viewer-keys, 16c-phone-slide-view, 09-controls-bar, 16-lesson-paths, 06-behaviours, 16c-reading-text, 13-themes, 03-helpers, 03c-interface, 01-config, 16c-read-aloud)
//@ where: shared
    /** The ⋯ button: opens or closes a sheet with Settings, All slides, Edit (with the editor) and the presenter view (the bar's buttons it hides); `opener` 'btnComfort' (a phone lying down, round 250) opens only the colour choices. */
    toggleMenu(opener) {
      if (this.menu && !this.menu.hidden) { this.closeMenu(); return; }
      if (!this.menu) {
        const menu = this.menu = document.createElement('div');
        menu.className = 'phone-menu';
        markInterface(menu);   // (English whatever language the slides are in)
        menu.setAttribute('role', 'menu');
        menu.setAttribute('aria-label', ui('phone.more'));   // (round 265: the menu has a name)
        menu.addEventListener('click', event => {
          const comfort = event.target.closest('[data-comfort], [data-comfort-size]');
          if (comfort) { this.comfortPress(comfort, event); return; }   // (round 249: the Reading comfort row acts at once and the sheet stays open, so the change shows)
          const item = event.target.closest('[data-opens], [data-do]');
          if (!item) return;
          const byKeys = item.matches(':focus-visible');   // (pressed with the keyboard: closing what it opens gives the keyboard back to ⋯)
          this.closeMenu();
          if (item.dataset.do) this.menuAction(item.dataset.do);
          else if (item.dataset.opens === 'slideCounter') slideJump.open(slideCounter, byKeys ? byId('btnPhoneMore') : null);   // (round 244: All slides closed with Esc goes back to ⋯, as Settings does)
          else byId(item.dataset.opens).click();
        });
        menu.addEventListener('keydown', event => {
          if (event.key === 'Escape') { event.stopPropagation(); this.closeMenu(); this.openerButton().focus(); }
          else if (event.key === 'Tab') { event.preventDefault(); this.closeMenu(); this.openerButton().focus({ preventScroll: true }); }   // (round 271: Tab leaves the menu, closes it and keeps the keyboard on ⋯; ⋯ is the last stop, so a Tab on would drop it on the page)
          else if (['ArrowLeft', 'ArrowRight'].includes(event.key) && document.activeElement.closest('.phone-comfort')) {   // (round 249: the Reading comfort row is a row: left and right go along it too)
            const row = [...menu.querySelectorAll('.phone-comfort button')], at = row.indexOf(document.activeElement);
            event.preventDefault(); event.stopPropagation();
            row[(at + (event.key === 'ArrowRight' ? 1 : -1) + row.length) % row.length].focus();
          }
          else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {   // (the menu's items: the arrows go along them, round the ends)
            const items = [...menu.querySelectorAll('button')], at = items.indexOf(document.activeElement);
            event.preventDefault(); event.stopPropagation();
            items[event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (at + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
          }
        });
        const scrim = this.scrim = document.createElement('div');   // (round 247: a layer under the open menu takes every tap, drag and swipe outside it and only closes the menu: nothing under it, the progress bar or the slide, ever gets them)
        scrim.className = 'phone-scrim';
        scrim.setAttribute('aria-hidden', 'true');
        scrim.setAttribute('data-fx-runtime', '');
        scrim.hidden = true;
        const eat = event => { event.stopPropagation(); if (event.cancelable) event.preventDefault(); };   // (a prevented touchstart makes no click either)
        ['touchstart', 'touchmove', 'mousedown', 'mouseup', 'click', 'contextmenu', 'wheel'].forEach(type => scrim.addEventListener(type, eat, { passive: false }));
        ['pointerdown', 'pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach(type => scrim.addEventListener(type, event => { eat(event); if (event.type !== 'pointerdown' && !this.menu.hidden) this.leaveMenu(); }, { passive: false }));
        deck.appendChild(scrim);
        deck.appendChild(menu);
      }
      const kiosk = boothMode.kiosk;   // (?booth=: a visitor gets the slides only, never the settings, the editor or the notes)
      const items = [...(kiosk ? [] : [['btnSettings', 'settings.title', 'settings']]), ['slideCounter', 'phone.allSlides', 'grid'], ['do:fullScreen', 'phone.openSlideFull', 'fullscreen']];   // (the full-screen slide for keys, round 243: a finger taps the picture)
      if (hasEditor() && !kiosk) items.push(['btnEditor', 'phone.edit', 'edit']);
      this.notebookItems(items);
      if (currentScene()) items.push(['do:share', 'phone.shareSlide', 'link']);   // (round 258: the link to this slide, and the viewer's own note on it, for the clipboard)
      if (speech.supported()) items.push(['do:readAloud', readAloud.follow ? 'speech.stopReading' : 'speech.readAloud', readAloud.follow ? 'stop' : 'volume']);   // (round 251: the words read aloud, the word being said underlined)
      items.push(['do:gestures', 'phone.gestures', 'info']);   // (a finger has no ? key: the gestures show as chips)
      if (viewerPlace.kept()) items.push(['do:forgetPlace', 'place.forget', 'history']);   // (round 254: the place and the slides seen this browser keeps)
      if (hasPresenterView() && !kiosk) items.push(['btnPresenter', 'phone.presenter', 'present']);
      this.opener = opener === 'btnComfort' ? opener : 'btnPhoneMore';
      const lying = this.opener === 'btnComfort';   // (a phone lying down has no ⋯ and no words: its Colours button opens the colour choices only)
      this.menu.setAttribute('aria-labelledby', this.opener);   // (round 246: the menu has the name of its button, More or Colours)
      this.menu.classList.toggle('is-lying', lying);
      this.scrim.classList.toggle('is-lying', lying);
      this.menu.innerHTML = lying ? this.comfortHtml(true) : this.comfortHtml() + items.map(([id, key, icon, badge]) => '<button type="button" role="menuitem" tabindex="-1" ' + (id.startsWith('do:') ? 'data-do="' + id.slice(3) : 'data-opens="' + id) + '">' + uiIcon(icon) + escapeHtml(ui(key)) + (badge ? '<b class="phone-menu-badge">' + escapeHtml(String(badge)) + '</b>' : '') + '</button>').join('');
      this.menu.hidden = false;
      this.scrim.hidden = false;
      dropToasts();   // (a tip just above the bar would cover the menu)
      this.openerButton().setAttribute('aria-expanded', 'true');
      this.menu.querySelector('button').focus({ preventScroll: true });   // (the keyboard starts on the first item; round 289: the focus is a double ring and the chosen colour a filled pill with a check, so they never look alike)
    },
    /** The button the open menu belongs to: ⋯ (More), or Colours on a phone lying down. */
    openerButton() { return byId(this.opener || 'btnPhoneMore'); },
    /** The Reading comfort row at the top of the ⋯ sheet (round 249): Auto, Light or Dark for the colours, and A− / A+ for the size of the words under the slide; both kept in this browser. `lookOnly`: the colours alone (a phone lying down has no words). */
    comfortHtml(lookOnly) {
      const mode = this.comfortMode(), scale = this.textScale(), limits = CONFIG.phoneText;
      const look = [['auto', 'phone.comfortAuto', 'contrast'], ['light', 'phone.comfortLight', 'sun'], ['dark', 'phone.comfortDark', 'moon']].map(([name, key, icon]) =>
        '<button type="button" role="menuitemradio" tabindex="-1" data-comfort="' + name + '" aria-checked="' + (mode === name) + '">' + (icon ? uiIcon(icon) : '') + '<span>' + escapeHtml(ui(key)) + '</span></button>').join('');
      const size = (way, text, key, off) => '<button type="button" role="menuitem" tabindex="-1" data-comfort-size="' + way + '" aria-label="' + escapeHtml(ui(key)) + '"' + (off ? ' aria-disabled="true"' : '') + '><span aria-hidden="true">' + text + '</span></button>';
      if (lookOnly) return '<div class="phone-comfort" role="none"><div class="phone-comfort-look" role="group" aria-label="' + escapeHtml(ui('phone.comfortLook')) + '">' + look + '</div></div>';
      return '<div class="phone-comfort" role="none"><div class="phone-comfort-look" role="group" aria-label="' + escapeHtml(ui('phone.comfortLook')) + '">' + look + '</div>' +
        '<div class="phone-comfort-size" role="group" aria-label="' + escapeHtml(ui('phone.comfortSize')) + '">' + size(-1, 'A\u2212', 'phone.textSmaller', scale <= limits.minScale) + size(1, 'A+', 'phone.textBigger', scale >= limits.maxScale) + '</div></div>' +
        '<div class="phone-menu-rule" role="separator"></div>';
    },
    /** Which of Auto, Light or Dark the colours are now: Match the system on, else the kind of background on screen. */
    comfortMode() { return colorSettings.auto() ? 'auto' : isDarkColor(colorSettings.valueOf('--color-background')) ? 'dark' : 'light'; },
    /** The size of the words under the slide kept in this browser (1 = as made). */
    textScale() {
      const saved = Number(storage.read(CONFIG.storageKeys.phoneTextScale));
      return saved > 0 ? clamp(saved, CONFIG.phoneText.minScale, CONFIG.phoneText.maxScale) : 1;
    },
    /** Puts the kept size on the words under the slide (css phone-view: --phone-text-scale) and measures their stats' column again. */
    applyTextScale() {
      const scale = this.textScale();
      if (scale === 1) deck.style.removeProperty('--phone-text-scale'); else deck.style.setProperty('--phone-text-scale', String(scale));
      if (this.box && this.box.isConnected) this.measureStats();
    },
    /** One A− (`way` -1) or A+ (1) on the words under the slide: the new size is kept in this browser, put on and said (the ⋯ sheet, Settings › Quick). */
    stepTextScale(way) {
      const scale = phoneTextScaleAfter(this.textScale(), way, CONFIG.phoneText);
      storage.write(CONFIG.storageKeys.phoneTextScale, scale === 1 ? null : scale);
      this.applyTextScale();
      announce(ui('phone.textSizeNow', { n: Math.round(scale * 100) }), true);
    },
    /** A press in the comfort row: Auto, Light or Dark changes the colours (the new ones open as a circle from the press), A− / A+ make the words smaller or larger; the row then shows the new state. */
    comfortPress(button, event) {
      if (button.dataset.comfortSize) {
        if (button.getAttribute('aria-disabled') === 'true') return;
        this.stepTextScale(Number(button.dataset.comfortSize));
      } else if (button.dataset.comfort !== this.comfortMode()) {
        const box = button.getBoundingClientRect(), x = event.detail ? event.clientX : box.left + box.width / 2, y = event.detail ? event.clientY : box.top + box.height / 2;   // (a key's click has no place: the button's middle)
        this.comfortReveal(() => this.useComfort(button.dataset.comfort), x, y).then(() => this.paintComfort());   // (the change runs inside the fade's own moment: the row shows it after)
        return;
      }
      this.paintComfort();
    },
    /** Auto follows the device's light or dark mode (Match the system); Light or Dark puts one theme of that kind on (comfortTheme), and the theme it leaves is kept as the one to come back to for its kind (round 250: Editorial, Dark, Light gives Editorial again). */
    useComfort(want) {
      if (want === 'auto') { colorSettings.setAuto(true); return; }
      const dark = theme => colorSettings.isDarkTheme(theme), active = colorSettings.activeThemeName(), kept = Object.assign({}, storage.read(CONFIG.storageKeys.comfortReturn));
      if (active && !colorSettings.auto()) { kept[dark(active) ? 'dark' : 'light'] = active; storage.write(CONFIG.storageKeys.comfortReturn, kept); }
      const name = comfortTheme(want, { auto: colorSettings.auto(), active, usable: themeLibrary.usableNames(), dark, kept, file: themeLibrary.builtIn.active });
      if (name) colorSettings.useTheme(name);
    },
    /** Runs the colour change in glide()'s fade, shaped as a circle that opens from (x, y) (css phone-view-2: html.is-comfort-reveal); at once under reduced motion. Returns a promise that settles when the change is made. */
    comfortReveal(change, x, y) {
      root.style.setProperty('--reveal-x', Math.round(x) + 'px');
      root.style.setProperty('--reveal-y', Math.round(y) + 'px');
      root.classList.add('is-comfort-reveal');
      clearTimeout(this.revealTimer);
      return glide(change).then(() => { this.revealTimer = setTimeout(() => root.classList.remove('is-comfort-reveal'), 700); });   // (the circle runs 450 ms after the change: css)
    },
    /** The comfort row shows the state now: the checked colour choice, and A− / A+ off at the smallest and largest size. */
    paintComfort() {
      if (!this.menu) return;
      const mode = this.comfortMode(), scale = this.textScale();
      this.menu.querySelectorAll('[data-comfort]').forEach(button => button.setAttribute('aria-checked', String(button.dataset.comfort === mode)));
      this.menu.querySelectorAll('[data-comfort-size]').forEach(button => { const off = button.dataset.comfortSize === '1' ? scale >= CONFIG.phoneText.maxScale : scale <= CONFIG.phoneText.minScale; if (off) button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled'); });
    },
    /** A press outside the open ⋯ sheet (on its scrim) closes it; the focus, if it was in the menu, goes back to ⋯. */
    leaveMenu() {
      const inside = this.menu.contains(document.activeElement);
      this.closeMenu();
      if (inside) byId(this.opener || 'btnPhoneMore').focus({ preventScroll: true, focusVisible: false });
    },
    /** A viewer's copy adds My notes and Bookmark this slide to the ⋯ list (a finger has no N or R key); items are [id, text key, icon], an id "do:name" runs menuAction. */
    notebookItems(items) {
      if (!audienceNotebook.available()) return;
      const marked = audienceNotebook.isMarked(audienceNotebook.spot());
      items.push(['do:notes', 'readview.notebook', 'edit', audienceNotebook.items().length], ['do:bookmark', marked ? 'notebook.unbookmark' : 'notebook.bookmark', 'star']);
    },
    /** The ⋯ list's own actions: open My notes, or bookmark (or unmark) this slide and click. */
    menuAction(name) {
      if (name === 'notes') audienceNotebook.open(false);
      else if (name === 'bookmark') audienceNotebook.toggleBookmark();
      else if (name === 'share') this.shareSlide();
      else if (name === 'fullScreen') { byId('btnPhoneMore').focus({ preventScroll: true }); phoneSlideView.open(); }   // (closing it gives the focus back to ⋯)
      else if (name === 'readAloud') { byId('btnPhoneMore').focus({ preventScroll: true }); readAloud.toggleWords(); }
      else if (name === 'forgetPlace') { byId('btnPhoneMore').focus({ preventScroll: true }); viewerPlace.forget(); }
      else if (name === 'gestures') { byId('btnPhoneMore').focus({ preventScroll: true }); viewerKeys.open(false); }   // (closing the sheet gives the focus back to ⋯)
    },
    /** The address of a slide of this page: the page's own web address with #name (and the language and talk version), or, from a file, its file name only. */
    slideLink(name) {
      const webBase = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
      return phoneSlideAddress(webBase, new URLSearchParams(location.search).get('lang'), webBase ? '' : audienceNotebook.pageFile(), name, talkRoutes.activeId());   // (a file's link is its file name only: never a local folder or a user name)
    },
    /** Share this slide: the slide's title, its #link and (when asked for) the viewer's own note on it go to the share sheet of the phone, else the clipboard, else a small sheet with the text selected. */
    shareSlide() {
      const scene = currentScene();
      if (!scene) return;
      const name = scene.dataset.name, kept = audienceNotebook.available() ? audienceNotebook.items().filter(item => item.name === name && item.note).map(item => item.note).join('\n') : '';
      const note = kept && window.confirm(ui('phone.shareAddNote')) ? kept : '';   // (a private note goes along only when asked for; a blocked dialog answers no)
      const text = phoneShareText(titleOf(scene), this.slideLink(name), note, ui('phone.shareNote'));
      byId('btnPhoneMore').focus({ preventScroll: true });
      const done = () => showToast(ui(note ? 'phone.shareCopiedNote' : 'phone.shareCopied')), fail = () => this.shareSheet(text);
      if (navigator.share) { navigator.share({ title: titleOf(scene), text }).catch(error => { if (!error || error.name !== 'AbortError') this.shareClipboard(text, done, fail); }); return; }
      this.shareClipboard(text, done, fail);
    },
    /** The text to the clipboard; `fail` runs when the browser does not allow it. */
    shareClipboard(text, done, fail) {
      try { navigator.clipboard.writeText(text).then(done, fail); } catch (error) { fail(); }
    },
    /** The last way to share: a small sheet with the text in a read-only field, selected, for the viewer to copy by hand. */
    shareSheet(text) {
      if (!this.shareBox) {
        const box = this.shareBox = document.createElement('div');
        box.className = 'phone-share-sheet';
        box.hidden = true;
        box.setAttribute('aria-label', ui('phone.shareSlide'));
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        markInterface(box);
        const field = document.createElement('textarea'), close = document.createElement('button'), label = document.createElement('p');
        field.readOnly = true;
        field.rows = 4;
        field.setAttribute('aria-label', ui('phone.shareFieldLabel'));
        close.type = 'button';
        close.textContent = ui('phone.shareClose');
        label.textContent = ui('phone.shareByHand');
        box.append(label, field, close);
        const shut = () => modalWindow.hide(box);
        close.addEventListener('click', shut);
        modalWindow.wire(box, shut);
        deck.appendChild(box);
      }
      const field = this.shareBox.querySelector('textarea');
      field.value = text;
      modalWindow.show(this.shareBox, field);
      field.select();
    },
    /** A star over the progress bar's segment of every bookmarked slide (a viewer's copy; the bar is the phone's own, so only while the phone view is on). */
    paintMarks() {
      if (!this.on) return;
      const marked = new Set(audienceNotebook.available() ? audienceNotebook.items().filter(item => item.marked).map(item => item.name) : []);
      chapterBarButtons().forEach((button, index) => {
        const has = !!scenes[index] && marked.has(scenes[index].dataset.name), star = button.querySelector(':scope > .phone-star');
        if (has && !star) { const mark = document.createElement('i'); mark.className = 'phone-star'; mark.setAttribute('aria-hidden', 'true'); mark.textContent = '\u2605'; button.appendChild(mark); }
        else if (!has && star) star.remove();
      });
    },
    /** Closes the ⋯ sheet. */
    closeMenu() {
      if (!this.menu || this.menu.hidden) return;
      this.menu.hidden = true;
      this.scrim.hidden = true;
      this.openerButton().setAttribute('aria-expanded', 'false');
    },
    /** The answer strip of a screen lying down: a moment after a slide, click or turn (so the slide's own marks are in place) it is made again; the same key keeps it as it is. */
    paintStrip() {
      const scene = currentScene(), key = scene ? scene.dataset.name + ':' + state.step + ':' + windowSize().width + 'x' + windowSize().height + (deck.classList.contains('is-editing') ? 'e' : '') + ':' + (this.votes && this.votes.get(scene.dataset.name)) + ':' + (this.quizPicks && this.quizPicks.get(scene.dataset.name)) : '';
      if (key === this.stripKey) return;
      this.stripKey = key;
      clearTimeout(this.stripTimer);
      this.stripTimer = setTimeout(() => this.drawStrip(), 30);
    },
    /** The answers of the live quiz or poll slide as a strip of 44 px buttons over the foot of the screen (the words panel's buttons, one row); hidden when the slide holds neither, when an answer is still held back for its click, or when the screen is not a lying finger screen. */
    drawStrip() {
      const scene = currentScene();
      let list = null;
      if (scene && state.currentIndex >= 0 && answerStripApplies({ coarse: isTouchScreen(), width: innerWidth, height: innerHeight, follows: sync.kind.follows || sync.isAudience,
        presenter: stage.parentElement !== deck, narrated: deck.hasAttribute('data-narrated'), review: deck.hasAttribute('data-review'), editing: deck.classList.contains('is-editing') })) {
        const rows = [...scene.querySelectorAll('.fx-poll')], quiz = narratedLesson.quizOf(scene), parts = rows.length ? rows : quiz ? quiz.cards : [];
        if (parts.length && parts.every(part => !cueAccess.hidden(part))) {   // (an answer held back for its click is not offered early)
          if (rows.length) { list = this.pollList(rows.map(row => readingText.text(row.querySelector('.poll-label'))), slideHeadingOf(scene)); this.paintVotes(list, scene); }
          else { list = this.quizList(quiz, quiz.cards.map((card, index) => String.fromCharCode(65 + index)), slideHeadingOf(scene)); this.paintQuiz(list, scene, quiz); }
        }
      }
      deck.classList.toggle('has-answer-strip', !!list);   // (a phone lying down: the slide steps up and shrinks to leave the strip its room, as it does for the bar)
      if (!list) { if (this.strip) this.strip.hidden = true; return; }
      if (!this.strip) {
        this.strip = document.createElement('div');
        this.strip.className = 'phone-strip';
        this.strip.addEventListener('click', event => { const vote = event.target.closest('.phone-vote'), choice = event.target.closest('.phone-choice'); if (vote) this.vote(vote); else if (choice) this.choose(choice); });
        deck.appendChild(this.strip);
      }
      this.strip.replaceChildren(list);
      this.strip.hidden = false;
    },
    /** The "turn your screen" chip: in full screen the browser may lock the screen sideways; else the turning arrow shows the way. */
    turn(chip) {
      const lock = () => screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape') : Promise.reject();
      const nudge = () => { chip.classList.remove('is-nudging'); void chip.offsetWidth; chip.classList.add('is-nudging'); };
      const ask = document.fullscreenElement ? Promise.resolve() : document.documentElement.requestFullscreen ? document.documentElement.requestFullscreen().catch(() => {}) : Promise.resolve();
      Promise.resolve(ask).then(lock).catch(() => { nudge(); showToast(ui('phone.turnByHand'), 'phone'); });   // (the lock failed: the arrow turns and a line says to turn the phone by hand)
    },
