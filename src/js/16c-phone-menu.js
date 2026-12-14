//@ Section 16c (part 1b): phoneView's ⋯ sheet (toggleMenu to closeMenu) and the answer strip of a screen lying down (paintStrip to turn).
//@ inside: const phoneView = { ... } (from 16c-phone-view)
//@ uses: phoneView, deck, stage, state, sync, scenes, byId, ui, uiIcon, escapeHtml, markInterface, dropToasts, showToast, hasEditor, hasPresenterView, audienceNotebook, slideJump, viewerKeys, phoneSlideView, chapterBarButtons, currentScene, isTouchScreen, answerStripApplies, narratedLesson, cueAccess, readingText (from 16c-phone-view and earlier parts)
//@ where: shared
    /** The ⋯ button: opens or closes a sheet with Settings, All slides, Edit (with the editor) and the presenter view (the bar's buttons it hides). */
    toggleMenu() {
      if (this.menu && !this.menu.hidden) { this.closeMenu(); return; }
      if (!this.menu) {
        const menu = this.menu = document.createElement('div');
        menu.className = 'phone-menu';
        markInterface(menu);   // (English whatever language the slides are in)
        menu.setAttribute('role', 'menu');
        menu.setAttribute('aria-labelledby', 'btnPhoneMore');   // (round 246: the menu has the name of its button, More)
        menu.addEventListener('click', event => {
          const item = event.target.closest('[data-opens], [data-do]');
          if (!item) return;
          const byKeys = item.matches(':focus-visible');   // (pressed with the keyboard: closing what it opens gives the keyboard back to ⋯)
          this.closeMenu();
          if (item.dataset.do) this.menuAction(item.dataset.do);
          else if (item.dataset.opens === 'slideCounter') slideJump.open(slideCounter, byKeys ? byId('btnPhoneMore') : null);   // (round 244: All slides closed with Esc goes back to ⋯, as Settings does)
          else byId(item.dataset.opens).click();
        });
        menu.addEventListener('keydown', event => {
          if (event.key === 'Escape') { event.stopPropagation(); this.closeMenu(); byId('btnPhoneMore').focus(); }
          else if (event.key === 'Tab') { this.closeMenu(); byId('btnPhoneMore').focus({ preventScroll: true }); }   // (round 246: Tab leaves the menu and closes it; the browser's Tab then goes on from ⋯, as from any menu button)
          else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {   // (the menu's items: the arrows go along them, round the ends)
            const items = [...menu.querySelectorAll('button')], at = items.indexOf(document.activeElement);
            event.preventDefault(); event.stopPropagation();
            items[event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (at + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
          }
        });
        document.addEventListener('pointerdown', event => { if (!this.menu.hidden && !event.target.closest('.phone-menu, #btnPhoneMore')) { event.stopPropagation(); if (event.cancelable) event.preventDefault(); const inside = menu.contains(document.activeElement); this.closeMenu(); this.swallow(); if (inside) byId('btnPhoneMore').focus({ preventScroll: true, focusVisible: false }); } }, true);   // (a touch elsewhere closes it, and does nothing else: round 246, its own press never reaches the progress bar or the slide under it either)
        deck.appendChild(menu);
      }
      const items = [['btnSettings', 'settings.title', 'settings'], ['slideCounter', 'phone.allSlides', 'grid'], ['do:fullScreen', 'phone.openSlideFull', 'fullscreen']];   // (the full-screen slide for keys, round 243: a finger taps the picture)
      if (hasEditor()) items.push(['btnEditor', 'phone.edit', 'edit']);
      this.notebookItems(items);
      items.push(['do:gestures', 'phone.gestures', 'info']);   // (a finger has no ? key: the gestures show as chips)
      if (hasPresenterView()) items.push(['btnPresenter', 'phone.presenter', 'present']);
      this.menu.innerHTML = items.map(([id, key, icon, badge]) => '<button type="button" role="menuitem" tabindex="-1" ' + (id.startsWith('do:') ? 'data-do="' + id.slice(3) : 'data-opens="' + id) + '">' + uiIcon(icon) + escapeHtml(ui(key)) + (badge ? '<b class="phone-menu-badge">' + escapeHtml(String(badge)) + '</b>' : '') + '</button>').join('');
      this.menu.hidden = false;
      dropToasts();   // (a tip just above the bar would cover the menu)
      byId('btnPhoneMore').setAttribute('aria-expanded', 'true');
      this.menu.querySelector('button').focus({ preventScroll: true });
    },
    /** The rest of the touch (or click) that closed the ⋯ sheet from outside it: its touches, presses and click reach nothing under it (as a scrim would), until the finger lifts and its click has passed. */
    swallow() {
      const types = ['touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'click'];
      const eat = event => { event.stopPropagation(); if (event.cancelable && event.type !== 'touchstart' && event.type !== 'touchmove') event.preventDefault(); if (event.type === 'click') stop(); };
      const stop = () => { clearTimeout(timer); types.forEach(type => window.removeEventListener(type, eat, true)); window.removeEventListener('pointerup', later, true); window.removeEventListener('pointercancel', later, true); };
      const later = () => { clearTimeout(timer); timer = setTimeout(stop, 400); };   // (a click comes right after the lift, if one comes at all)
      let timer = setTimeout(stop, 3000);   // (never longer than a slow press)
      types.forEach(type => window.addEventListener(type, eat, true));
      window.addEventListener('pointerup', later, true);
      window.addEventListener('pointercancel', later, true);
    },
    /** A viewer's copy adds My notes and Bookmark this slide to the ⋯ list (a finger has no N or R key); items are [id, text key, icon], an id "do:name" runs menuAction. */
    notebookItems(items) {
      if (!audienceNotebook.available()) return;
      const marked = audienceNotebook.isMarked(audienceNotebook.spot());
      items.push(['do:notes', 'readview.notebook', 'edit', audienceNotebook.items().length], ['do:bookmark', marked ? 'readview.bookmarked' : 'notebook.bookmark', 'star']);
    },
    /** The ⋯ list's own actions: open My notes, or bookmark (or unmark) this slide and click. */
    menuAction(name) {
      if (name === 'notes') audienceNotebook.open(false);
      else if (name === 'bookmark') audienceNotebook.toggleBookmark();
      else if (name === 'fullScreen') { byId('btnPhoneMore').focus({ preventScroll: true }); phoneSlideView.open(); }   // (closing it gives the focus back to ⋯)
      else if (name === 'gestures') { byId('btnPhoneMore').focus({ preventScroll: true }); viewerKeys.open(false); }   // (closing the sheet gives the focus back to ⋯)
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
      byId('btnPhoneMore').setAttribute('aria-expanded', 'false');
    },
    /** The answer strip of a screen lying down: a moment after a slide, click or turn (so the slide's own marks are in place) it is made again; the same key keeps it as it is. */
    paintStrip() {
      const scene = currentScene(), key = scene ? scene.dataset.name + ':' + state.step + ':' + innerWidth + 'x' + innerHeight + (deck.classList.contains('is-editing') ? 'e' : '') + ':' + (this.votes && this.votes.get(scene.dataset.name)) + ':' + (this.quizPicks && this.quizPicks.get(scene.dataset.name)) : '';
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
          if (rows.length) { list = this.pollList(rows.map(row => readingText.text(row.querySelector('.poll-label')))); this.paintVotes(list, scene); }
          else { list = this.quizList(quiz, quiz.cards.map((card, index) => String.fromCharCode(65 + index))); this.paintQuiz(list, scene, quiz); }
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
