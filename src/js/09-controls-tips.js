//@ Section 9: controlTips, the quick tip over a button of the controls bar: its name and its key as a keycap ("Presenter view  P").
//@ uses: deck, KEYS, keyLabel, escapeHtml (from 02-state, 09-controls-input, 03-helpers)
//@ where: shared
  /* ---- Tips of the controls bar ----
     The pointer (a mouse, not a finger) resting on a bar button, or the keyboard on it, shows a small tip above it after a short
     wait: the button's name and the key that does the same. The button's own slow tooltip (title) waits meanwhile. Made at run
     time, never saved. */
  const controlTips = {
    WAIT_MS: 250,
    KEY_OF: { btnPrevious: 'back', btnNext: 'next', btnCaptions: 'mediaCaptions', btnPen: 'pen', btnPresenter: 'presenter', btnEditor: 'editor', btnSettings: 'settings', btnFullscreen: 'fullscreen' },
    element: null,
    button: null,
    timer: 0,
    overChapters: false,   // the pointer is on the chapter bar (its own card shows)

    /** The words of the tip of `button`: its name and its first key as a keycap (none for a button without a key); a name that ends in its key ("Settings (S)",
        "Draw (D; Shift+D: highlighter)") drops it there, as the keycap says it. */
    html(button) {
      const action = this.KEY_OF[button.id], key = action ? keyLabel(KEYS[action][0]) : '';
      let name = button.getAttribute('aria-label') || button.dataset.tipTitle || button.getAttribute('title') || button.textContent.trim();
      const tail = key && /^(.*?)\s*\(([^()]*)\)$/.exec(name);
      if (tail && tail[2] === key) name = tail[1];
      else if (tail && tail[2].startsWith(key + ';')) name = tail[1] + ' (' + tail[2].slice(key.length + 1).trim() + ')';
      return '<span>' + escapeHtml(name) + '</span>' + (key ? '<kbd>' + escapeHtml(key) + '</kbd>' : '');
    },
    /** Shows the tip over `button` (above it, kept inside the window). */
    show(button) {
      if (!button.isConnected || button.hidden || deck.classList.contains('is-booth') || !button.closest('.controls') || this.overChapters || document.querySelector('.viewer-keys:not([hidden])')) return;   // (a slide's card over the chapter bar is up: one tip at a time; the key list is up: a tip would cover its last row)
      if (!this.element) {
        this.element = document.createElement('div');
        this.element.className = 'control-tip';
        this.element.setAttribute('aria-hidden', 'true');   // (the button's own name is what a screen reader says)
        deck.appendChild(this.element);
      }
      this.button = button;
      if (button.hasAttribute('title')) { button.dataset.tipTitle = button.getAttribute('title'); button.removeAttribute('title'); }   // (no second, slow tip under it)
      this.element.innerHTML = this.html(button);
      this.element.classList.toggle('has-key', !!this.KEY_OF[button.id]);
      this.element.hidden = false;
      const box = button.getBoundingClientRect(), tip = this.element.getBoundingClientRect(), bar = button.closest('.controls').getBoundingClientRect(), dots = button.closest('.controls').querySelector('.chapter-bar');   // (above the whole bar and its dots: never over the chapter bar)
      this.element.style.left = Math.round(Math.max(6, Math.min(innerWidth - tip.width - 6, box.left + box.width / 2 - tip.width / 2))) + 'px';
      this.element.style.top = Math.round(Math.max(6, Math.min(box.top, bar.top, dots && dots.offsetParent ? dots.getBoundingClientRect().top : Infinity) - tip.height - 8)) + 'px';
    },
    /** Takes the tip away and gives the button its own title back. */
    hide() {
      clearTimeout(this.timer);
      if (this.button && this.button.dataset.tipTitle !== undefined) { this.button.setAttribute('title', this.button.dataset.tipTitle); delete this.button.dataset.tipTitle; }
      this.button = null;
      if (this.element) this.element.hidden = true;
    },
    /** Wires the bar: a mouse resting on a button or the keyboard on it shows the tip; leaving, a press or a key takes it away. */
    setUp() {
      const bar = document.querySelector('.controls');
      if (!bar) return;
      const later = button => { clearTimeout(this.timer); this.timer = setTimeout(() => this.show(button), this.WAIT_MS); };
      bar.addEventListener('pointerover', event => {
        const button = event.target.closest('.controls > button');
        if (!button || event.pointerType === 'touch' || button === this.button) return;
        this.hide();
        later(button);
      });
      bar.addEventListener('pointerout', event => { if (!bar.contains(event.relatedTarget) || !event.relatedTarget.closest('.controls > button')) this.hide(); });
      bar.addEventListener('focusin', event => { const button = event.target.closest('.controls > button'); if (button && button.matches(':focus-visible')) { this.hide(); later(button); } });
      bar.addEventListener('focusout', () => this.hide());
      const chapters = bar.querySelector('.chapter-bar');   // the pointer on the chapter bar shows a slide's card: the tip of the button with the keyboard steps aside meanwhile
      if (chapters) {
        chapters.addEventListener('pointerover', event => { if (event.pointerType !== 'touch') { this.overChapters = true; this.hide(); } });
        chapters.addEventListener('pointerleave', () => { this.overChapters = false; });
      }
      ['pointerdown', 'keydown'].forEach(type => document.addEventListener(type, () => { if (this.button || this.timer) this.hide(); }, true));
    },
  };
