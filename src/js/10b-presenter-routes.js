//@ Section 10b: the presenter view's talk version button and its popover (presenterRoutes): shown whenever the file has versions, usable at any time, nothing around it moves.
//@ uses: talkRoutes, presenter, ui, uiIcon, escapeHtml, runSafely, formatMinutesSeconds (from 10-talk-routes, 10b-presenter-open, 03c-interface, 03b-icons, 03-helpers, 10-timer)
//@ where: presenter-only
  /** The version button of the top bar and the small popover it opens (arrows, Home, End, Enter, Esc; 44 px rows on a touch screen): choosing goes through talkRoutes.choose, which also tells the audience window. */
  const presenterRoutes = {
    popOff: null,   // takes the outside-press listeners away
    /** The HTML of the top bar's button (hidden until the file has versions). */
    html() {
      return '<button type="button" class="presenter-route-button" aria-haspopup="menu" aria-expanded="false" aria-controls="presenterRoutePop" data-ui-title="route.buttonTip" hidden><span class="presenter-route-name"></span>' + uiIcon('chevron') + '</button>';
    },
    /** The popover's HTML (at the root of the panel, like the extra windows' panel, so nothing clips it). */
    popHtml() { return '<div class="presenter-route-pop" id="presenterRoutePop" role="menu" data-ui-aria-label="route.heading" hidden></div>'; },
    /** Shows the button with the version that plays (All slides without one) and keeps an open popover's marks current; the text is written only when it changed. */
    update(panel) {
      const button = panel.querySelector('.presenter-route-button');
      if (!button) return;
      const has = talkRoutes.list.length > 0;
      if (button.hidden === has) button.hidden = !has;
      const name = talkRoutes.active ? talkRoutes.active.name : ui('route.allSlides'), place = button.querySelector('.presenter-route-name');
      if (place.textContent !== name) { place.textContent = name; button.title = ui('route.buttonTip') + ': ' + name; }
      const pop = panel.querySelector('.presenter-route-pop');
      if (!has && !pop.hidden) this.toggle(panel, false);
      else if (!pop.hidden && this.fill(pop)) this.place(panel);   // (new rows may be wider: it is placed again)
    },
    /** Draws the rows (returns true when they changed): All slides and every version, each its name over its slides and time (as the editor's switcher), the one that plays with a check mark (round 305: a dot means a version's colour in the editor). */
    fill(pop) {
      const rows = [['', ui('route.allSlides'), this.words(null)]].concat(talkRoutes.list.map(route => [route.id, route.name, this.words(route)]));
      const current = talkRoutes.activeId(), html = rows.map(([id, name, size]) => '<button type="button" role="menuitemradio" class="presenter-route-row" data-route="' + escapeHtml(id) + '" aria-checked="' + (id === current) + '" tabindex="' + (id === current ? '0' : '-1') + '"><span class="presenter-route-tick" aria-hidden="true"></span><span class="presenter-route-text"><b>' + escapeHtml(name) + '</b><small>' + escapeHtml(size) + '</small></span></button>').join('');
      if (pop.innerHTML === html) return false;   // (unchanged: the row with the keyboard stays)
      const at = pop.contains(document.activeElement) ? Array.from(pop.children).indexOf(document.activeElement) : -1;
      pop.innerHTML = html;
      if (at >= 0 && pop.children[at]) pop.children[at].focus();
      return true;
    },
    /** "9 slides · 9:30" for a row. */
    words(route) {
      const { slides, seconds } = talkRoutes.summary(route);
      return ui(slides === 1 ? 'route.oneSlide' : 'route.slides', { count: slides }) + ' · ' + formatMinutesSeconds(seconds);
    },
    /** Opens or closes the popover (`open` true, false, or undefined to toggle): it opens beside the button in the top bar (round 305: clear of the clock and the Next line), under it when there is no room, so nothing moves. */
    toggle(panel, open) {
      const pop = panel.querySelector('.presenter-route-pop'), button = panel.querySelector('.presenter-route-button');
      if (!pop || !button) return;
      const show = open === undefined ? pop.hidden : open;
      if (pop.hidden === !show) return;
      if (show && !talkRoutes.list.length) return;
      if (this.popOff) { this.popOff(); this.popOff = null; }
      pop.hidden = !show;
      button.setAttribute('aria-expanded', String(show));
      if (!show) { if (pop.contains(document.activeElement)) button.focus(); return; }
      this.fill(pop);
      this.place(panel);
      const away = target => { if (!pop.contains(target) && !button.contains(target)) this.toggle(panel, false); };
      const press = event => away(event.target), leave = event => { if (event.relatedTarget) away(event.relatedTarget); };
      document.addEventListener('pointerdown', press, true);
      pop.addEventListener('focusout', leave);
      this.popOff = () => { document.removeEventListener('pointerdown', press, true); pop.removeEventListener('focusout', leave); };
      (pop.querySelector('[aria-checked="true"]') || pop.querySelector('button')).focus();
    },
    /** Places the open popover beside the button in the top bar's free room after it, else as a list under it. */
    place(panel) {
      const pop = panel.querySelector('.presenter-route-pop'), button = panel.querySelector('.presenter-route-button');
      const box = button.getBoundingClientRect(), head = button.closest('.presenter-head'), end = Array.from(head ? head.children : []).filter(other => other !== button && other.getClientRects().length && other.getBoundingClientRect().left > box.right).reduce((left, other) => Math.min(left, other.getBoundingClientRect().left), innerWidth);
      pop.classList.add('is-beside');   // (round 305: the rows side by side in the top bar's free room after the button, clear of the clock and the Next line; else a list under the button)
      const beside = end - box.right - 14 >= pop.offsetWidth;
      if (!beside) pop.classList.remove('is-beside');
      const top = beside ? Math.max(2, box.top + box.height / 2 - pop.offsetHeight / 2) : box.bottom + 6;
      pop.style.top = Math.round(top) + 'px';
      pop.style.maxHeight = beside ? '' : Math.max(120, Math.floor(innerHeight - top - 14)) + 'px';
      pop.style.left = Math.round(beside ? box.right + 6 : Math.max(8, Math.min(box.left, innerWidth - pop.offsetWidth - 8))) + 'px';
    },
    /** Wires the button and the popover once per presenter view. */
    setUp(panel) {
      const pop = panel.querySelector('.presenter-route-pop'), button = panel.querySelector('.presenter-route-button');
      if (!pop || !button) return;
      presenter.cleanups.push(() => { if (this.popOff) { this.popOff(); this.popOff = null; } });
      button.addEventListener('click', () => this.toggle(panel));
      button.addEventListener('keydown', event => { if (event.key === 'ArrowDown' && pop.hidden) { event.preventDefault(); event.stopPropagation(); this.toggle(panel, true); } });
      pop.addEventListener('click', event => {
        const row = event.target.closest('[data-route]');
        if (!row) return;
        this.toggle(panel, false);
        button.focus();
        runSafely('presenter version', () => talkRoutes.choose(row.dataset.route));
      });
      pop.addEventListener('keydown', event => {
        const rows = Array.from(pop.querySelectorAll('.presenter-route-row')), at = rows.indexOf(document.activeElement);
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.toggle(panel, false); button.focus(); return; }
        if (event.key === 'Tab') { this.toggle(panel, false); return; }
        if ((event.key === 'Enter' || event.key === ' ') && at >= 0) { event.preventDefault(); event.stopPropagation(); rows[at].click(); return; }   // (a press of its own: the keys never reach the slides)
        const move = { ArrowDown: at + 1, ArrowUp: at - 1, ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: rows.length - 1 }[event.key];   // (round 305: side by side in the top bar, the arrows across work too)
        if (move === undefined) { if (event.key.length === 1 || event.key === 'Enter' || event.key === ' ') event.stopPropagation(); return; }
        event.preventDefault();
        event.stopPropagation();
        rows[(move + rows.length) % rows.length].focus();
      });
    },
  };
