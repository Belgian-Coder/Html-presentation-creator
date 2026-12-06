//@ Section 16c: phoneView, a phone held upright: the slide full width at the top, its words below in large text, a slim bar (round 166).
//@ uses: deck, stage, state, sync, stepsOf, escapeHtml, ui, readingText, currentScene, touchView, CONFIG (from 02-state, 03-helpers, 04-texts, 05-sync, 08-navigation, 09-controls-input, 16c-reading-text, 01-config, 09-controls-touch)
//@ where: shared
  /* ==== Phone view (round 166) ====
     A phone held upright (a finger, narrow, taller than wide) shows the 16:9 slide full width at the top, never reflowed, and the
     slide's words below it in large text (readingText, the reading view's text: what the clicks so far show), with a slim bar of
     back, a dot per slide and next. Lying down, the phone keeps the full-screen slide. Not in the editor, the presenter view,
     an extra or audience window, a narrated or review copy (they have their own screens), nor in print (css/phone-view.css). */

  /** True when the phone view applies: a finger, at most 600 px wide, upright, and a plain viewing window. */
  function phoneViewApplies(view) {
    return !!view.coarse && view.width <= 600 && view.height > view.width && !view.follows && !view.presenter && !view.narrated && !view.review;
  }

  const phoneView = {
    box: null,        // the words under the slide (div.phone-text), made the first time
    on: false,
    drawnKey: '',

    /** Turns the phone view on or off for this window's size (fitStageToWindow calls it), and keeps the slide's height for the css. */
    check() {
      const on = phoneViewApplies({ coarse: matchMedia('(pointer: coarse)').matches, width: innerWidth, height: innerHeight, follows: sync.kind.follows || sync.isAudience,
        presenter: stage.parentElement !== deck, narrated: deck.hasAttribute('data-narrated'), review: deck.hasAttribute('data-review') });
      deck.classList.toggle('is-phone-view', on);
      deck.style.setProperty('--phone-slide-height', on ? CONFIG.stage.height * innerWidth / CONFIG.stage.width + 'px' : '');
      if (on === this.on) return;
      this.on = on;
      if (!on) return;
      this.drawnKey = '';
      this.update();
      setTimeout(() => touchView.hintTurn(), 1500);   // (once: "turn your phone for a bigger slide")
    },
    /** The slide or click changed: draws the words again, a moment later so the slide's own marks are in place. */
    update() {
      if (!this.on || state.currentIndex < 0) return;
      const key = state.currentIndex + ':' + state.step;
      if (key === this.drawnKey) return;
      this.drawnKey = key;
      clearTimeout(this.drawTimer);
      this.drawTimer = setTimeout(() => this.draw(), 30);
    },
    /** The words of the live slide: its title, then its text (charts and polls as tables); a note when a click brings more. */
    draw() {
      const scene = currentScene();
      if (!this.on || !scene) return;
      if (!this.box) {
        this.box = document.createElement('div');
        this.box.className = 'phone-text';
        this.box.setAttribute('role', 'region');
        this.box.setAttribute('aria-label', ui('phone.words'));
        deck.appendChild(this.box);
      }
      const reading = readingText.read(scene, true);
      const more = state.step < stepsOf(scene);   // (a click still to come; a part a click took away is not "more")
      this.box.innerHTML = (reading.title ? '<h2>' + escapeHtml(reading.title) + '</h2>' : '') + reading.html +
        (more ? '<p class="phone-more">' + escapeHtml(ui('readview.moreComes')) + '</p>' : '');
      const eyebrow = scene.querySelector('.eyebrow'), line = this.box.querySelector('h2 + p');   // (the small line over the slide's heading stays over it)
      if (eyebrow && line && line.textContent.trim() === readingText.text(eyebrow)) { line.className = 'phone-eyebrow'; this.box.prepend(line); }
      if (this.box.dataset.slide !== scene.dataset.name) this.box.scrollTop = 0;
      this.box.dataset.slide = scene.dataset.name;
    },
  };
