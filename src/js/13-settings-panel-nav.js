//@ Section 13: the settings panel, middle part: the card heads, the section list, the state chips (the object continues in 13-settings-panel-search, then 13-settings-panel-reset with the reset buttons and Undo).
//@ inside: const settingsPanel = { ... } (from 13-settings-panel-open)
//@ uses: deck, hasPresenterView, byId, ui, SETTINGS_GROUPS, SETTINGS_ICONS, SETTINGS_STATES, SETTINGS_NOW, SETTINGS_TOGGLES, settingsQuick, state, runSafely, escapeHtml, uiIcon, controlShows, liveCaptions, onDeviceModels (from 02-state, 03-helpers, 04-texts, 13-settings-panel, 13-settings-quick, 03b-icons, 16-live-captions, 16-on-device-models)
//@ where: shared
    /** Each card's heading gets a small picture tile (SETTINGS_ICONS, by the heading's text key) and a place for its state (SETTINGS_STATES). */
    buildHeads() {
      this.element.querySelectorAll('#settingsSections section > h3').forEach(heading => {
        const head = document.createElement('div');
        head.className = 'settings-head';
        heading.before(head);
        head.insertAdjacentHTML('beforeend', uiIcon(SETTINGS_ICONS[heading.dataset.ui] || 'settings'));
        head.append(heading);
        const toggle = head.nextElementSibling;   // (a card that is one switch: the switch sits in the heading row, no state beside it)
        if (toggle && toggle.matches('.head-switch')) { head.append(toggle); return; }
        if (SETTINGS_STATES[heading.dataset.ui]) head.insertAdjacentHTML('beforeend', '<span class="settings-state" hidden></span>');
      });
    },
    /** The page list on the left (a tab strip on a phone): one button per page (SETTINGS_GROUPS); a press shows that page, the arrow keys move along the list. */
    buildNav() {
      const nav = byId('settingsNav');
      nav.setAttribute('role', 'tablist');   // (round 241: a tab list, each page its tab panel)
      nav.innerHTML = SETTINGS_GROUPS.map(([page, icon, key]) => '<button type="button" role="tab" aria-selected="false" id="settingsTab-' + page + '" aria-controls="settingsPage-' + page + '" data-page="' + page + '">' + uiIcon(icon) + '<span data-ui="' + key + '"></span><i class="settings-nav-dot" hidden></i></button>').join('');
      this.element.querySelectorAll('.settings-page').forEach(part => { part.id = 'settingsPage-' + part.dataset.page; part.setAttribute('role', 'tabpanel'); part.setAttribute('aria-labelledby', 'settingsTab-' + part.dataset.page); });
      this.pinClose();
      nav.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (byId('settingsSearch').value) this.search('');
        this.showPage(button.dataset.page);
      });
      nav.addEventListener('keydown', event => {   // (one Tab stop for the list: the arrows, Home and End move along it)
        const buttons = Array.from(nav.children).filter(button => !button.hidden), at = buttons.indexOf(document.activeElement);
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (at < 0 || (!step && event.key !== 'Home' && event.key !== 'End')) return;
        event.preventDefault();
        const next = buttons[event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (at + step + buttons.length) % buttons.length];
        buttons.forEach(button => { button.tabIndex = button === next ? 0 : -1; });
        next.focus();
        if (nav.scrollWidth > nav.clientWidth) next.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });   // (round 298: a strip that scrolls sideways keeps the tab the arrows reached in view, in the middle where the snap rests)
      });
      nav.addEventListener('scroll', () => this.markNavEdge(), { passive: true });
      addEventListener('resize', () => { if (!this.element.hidden) { this.fitNavStrip(); this.tabSemantics(byId('settingsSections').classList.contains('is-searching')); } });
      ['keydown', 'blur'].forEach(type => byId('settingsSearch').addEventListener(type, event => event.target.classList.remove('is-fresh')));   // (the thin ring of the first moment goes with the first key)
      byId('settingsSearch').addEventListener('keydown', event => {   // (a search is a command list: the arrows move through the results, Enter uses the one marked; the results stay)
        if (!event.target.value.trim() || !this.results.length) return;
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (step) { event.preventDefault(); this.markResult((this.activeResult + step + this.results.length) % this.results.length); }
        else if (event.key === 'Enter') { event.preventDefault(); this.useResult(this.results[this.activeResult]); }
      });
      byId('settingsSections').addEventListener('change', () => this.renderStates());
      byId('settingsSections').addEventListener('scroll', () => { this.compactHeader(); this.foldFind(false); }, { passive: true });
      byId('btnSettingsFind').addEventListener('click', () => {   // (a phone, the search folded away: back to the top with the keyboard in the search)
        this.compactHeader(true);
        this.element.firstElementChild.classList.add('is-finding');   // (a very low window: the search comes out from behind the magnifier)
        byId('settingsSections').scrollTo({ top: 0, behavior: 'instant' });
        byId('settingsSearch').focus();
      });
      byId('settingsSearchSuggest').addEventListener('click', event => {
        const button = event.target.closest('button[data-ui-head]');
        if (button) { this.search(''); this.reveal(this.headOf(button.dataset.uiHead)); }
      });
      byId('settingsSearch').addEventListener('focus', event => { if (!event.target.value.trim() && !event.target.classList.contains('is-fresh')) this.renderShortcuts(); });   // (a field the person went to, still empty: three places most talks start at)
      this.element.querySelector('.settings-now').addEventListener('click', event => {
        const chip = event.target.closest('button[data-jump]');
        if (chip && chip.dataset.toggle) {
          const box = byId(chip.dataset.toggle);
          this.spring = chip.dataset.toggle; this.keptChips.add(chip.dataset.jump); this.undoBefore.set(box, box.checked);   // (the chip stays while off; the value before, so the change gets its Undo message)
          box.click(); this.spring = '';
          const again = byId('settingsNow').querySelector('[data-toggle="' + box.id + '"]'); if (again) again.focus({ preventScroll: true });
          return;
        }   // (a switch's chip: the switch itself turns, its change handler, state and Undo message as in the card)
        if (chip) this.reveal(this.headOf(chip.dataset.jump));
      });
    },
    /** The switch chips pressed since the panel opened (they stay while their switch is off). */
    keptChips: new Set(),
    /** The page shown now (one of SETTINGS_GROUPS; Quick first, round 253). */
    page: 'quick',
    /** Shows the page `page` (the others hide) from its top. */
    showPage(page) {
      if (this.page !== page) this.dropUndoToasts();   // (the Undo of a change on another page is no longer beside what it changed)
      this.page = page;
      this.element.querySelectorAll('.settings-page').forEach(part => { part.hidden = part.dataset.page !== page; });
      this.compactHeader(true);
      if (!this.element.hidden) byId('settingsSections').scrollTop = 0;   // (a panel that opens starts at the top by itself: no layout forced before its first frame)
      if (page === 'talk' && this.rehearsalsStale) this.renderRehearsals();
      if (page === 'look' && this.lookStale) this.renderLook();
      if (page === 'voice') onDeviceModels.show(byId('modelsList'));   // (the On-device models card is open: its list is drawn with the page)
      this.renderNav();
      this.renderStates();   // (a card that showed itself meanwhile gets its state)
    },
    /** The heading row of the card whose heading has the text key `key`. */
    headOf(key) { const heading = this.element.querySelector('#settingsSections section > .settings-head > h3[data-ui="' + key + '"]'); return heading && heading.parentElement; },
    /** Shows the page of `target` (a card, its heading or a row), opens its folds, scrolls it into view, lights it up a moment and puts the keyboard on its first control. */
    reveal(target) {
      if (!target) return;
      const card = target.closest('section') || target, lit = target.matches('.settings-head') ? card : target;
      this.showPage(target.closest('.settings-page').dataset.page);
      if (target.closest('#rehearseSection')) this.drawRehearsals();   // (the place to go to is drawn first)
      for (let fold = target.closest('details'); fold; fold = fold.parentElement.closest('details')) fold.open = true;
      const tall = lit.offsetHeight > byId('settingsSections').clientHeight / 2;
      (tall ? card : lit).scrollIntoView({ block: tall ? 'start' : 'center', behavior: 'instant' });   // (a tall part, the rehearsal report: its card from the top)
      lit.classList.remove('is-flash');
      void lit.offsetWidth;   // (the light-up plays again on a second jump)
      lit.classList.add('is-flash');
      lit.addEventListener('animationend', () => lit.classList.remove('is-flash'), { once: true });
      const firstControl = part => part.querySelector('input:not([type=hidden], :disabled), select:not(:disabled), button:not([hidden], :disabled), summary');
      const control = target.matches('input, select, button') ? target : (lit !== card && firstControl(target)) || firstControl(card);
      if (control) control.focus({ preventScroll: true });
    },
    /** Opens the panel at the card that holds the element `id`, with the keyboard on it (Connect, Devices, See report). */
    openAt(id) {
      this.open();
      this.reveal(byId(id));
    },
    /** The list shows only the pages that have a card; the page shown is marked (aria-current); while searching, the pages with a match get a dot. Empty More folds and the models card without content hide. */
    renderNav() {
      const list = byId('settingsSections'), searching = list.classList.contains('is-searching');
      byId('modelsSection').hidden = !byId('settingsModels').childElementCount;   // (On-device models: shown once the list is drawn into it)
      list.querySelectorAll('.settings-more').forEach(more => { more.hidden = !more.querySelector('section:not([hidden], .is-filtered-out)'); });
      list.querySelectorAll('.settings-more').forEach(more => { const alone = !more.hidden && !Array.from(more.parentElement.children).some(card => card.matches('section:not([hidden], .is-filtered-out)')); more.classList.toggle('is-alone', alone); if (alone) more.open = true; });   // (a page whose cards all sit in its fold (a copy without the presenter view): the fold is open, with no More line)
      byId('settingsNav').classList.toggle('is-searching', searching);
      this.tabSemantics(searching);   // (one dot per page: the search's, not also the attention one)
      Array.from(byId('settingsNav').children).forEach(button => {
        // (a card inside an empty, hidden More fold does not count)
        const page = list.querySelector('.settings-page[data-page="' + button.dataset.page + '"]'), shown = Array.from(page.querySelectorAll('section:not([hidden])')).filter(card => !card.closest('.settings-more[hidden]')), current = !searching && button.dataset.page === this.page;
        button.hidden = (button.dataset.page !== 'quick' && !shown.length) || (!searching && !current && this.pagesFolded() && !['quick', 'look'].includes(button.dataset.page));   // (Quick has tiles, no cards; round 262: a phone's viewer copy shows the tabs an audience needs, All settings on Quick shows the rest)
        button.lastElementChild.hidden = !searching || !Array.from(shown).some(card => !card.classList.contains('is-filtered-out'));
        button.classList.toggle('is-current', current);
        button.setAttribute('aria-selected', String(current));
      });
      const buttons = Array.from(byId('settingsNav').children).filter(button => !button.hidden), stop = buttons.find(button => button.classList.contains('is-current')) || buttons[0];
      buttons.forEach(button => { button.tabIndex = button === stop ? 0 : -1; });   // (one Tab stop: the page shown)
      if (!this.element.hidden) this.fitNavStrip();   // (an opening panel measures it after its first layout: show)
    },
    /** True while a viewer's phone shows only the Quick and Look tabs: no presenter view, the phone view on, and All settings not pressed yet. */
    pagesFolded() { return !this.showAllPages && deck.classList.contains('is-phone-view') && !hasPresenterView(); },
    /** The tab list says its direction (a strip along the top on a phone, a list down the side otherwise); while a search shows all pages at once, the pages are plain regions, not tab panels of one selected tab. */
    tabSemantics(searching) {
      const nav = byId('settingsNav');
      nav.setAttribute('aria-orientation', getComputedStyle(nav).flexDirection === 'row' ? 'horizontal' : 'vertical');
      this.element.querySelectorAll('.settings-page').forEach(part => {
        if (searching) { part.removeAttribute('role'); part.removeAttribute('aria-labelledby'); }
        else { part.setAttribute('role', 'tabpanel'); part.setAttribute('aria-labelledby', 'settingsTab-' + part.dataset.page); }
      });
    },
    /** A low window whose card scrolls as a whole (a page zoomed to 200% or more): a small Close stays pinned in the corner once the header has scrolled away. */
    pinClose() {
      const card = this.element.firstElementChild, button = document.createElement('button');
      button.type = 'button';
      button.className = 'settings-pin-close close-x';
      button.title = ui('dialog.close');
      button.setAttribute('aria-label', button.title);
      button.addEventListener('click', () => byId('btnCloseSettings').click());
      card.prepend(button);
      card.addEventListener('scroll', () => card.classList.toggle('is-scrolled', card.scrollTop > 24), { passive: true });
    },
    /** A phone: once the page has scrolled, the title and the search fold away (is-compact, css 10; only the tabs stay), and come back at the top; `reset` unfolds at once. */
    compactHeader(reset) {
      const top = byId('settingsSections').scrollTop, card = this.element.firstElementChild, now = card.classList.contains('is-compact');
      const search = byId('settingsSearch'), typing = document.activeElement === search || !!search.value.trim();   // (never fold while the search has the focus or holds words: the field would vanish with the keyboard)
      const want = reset || typing || this.lowWindow() ? false : now ? top > 8 : top > 72;   // (two limits: the header that folds never shakes the list back and forth)
      if (want !== now) card.classList.toggle('is-compact', want);
    },
    /** A very low window: the empty search goes back behind the magnifier (Escape, or the sections scrolling; never when a press moves the focus, or a shortcut under it would jump away). True when it folded. */
    foldFind(escape) {
      const card = this.element.firstElementChild, search = byId('settingsSearch');
      if (!card.classList.contains('is-finding') || search.value.trim() || (!escape && byId('settingsSections').scrollTop < 24)) return false;
      card.classList.remove('is-finding');
      if (escape) byId('btnSettingsFind').focus();
      return true;
    },
    /** A phone's tab strip shows the page you are on, and fades at the edge while more pages are out of sight. */
    fitNavStrip() {
      const nav = byId('settingsNav'), current = nav.querySelector('.is-current');
      if (current && nav.scrollWidth > nav.clientWidth) {   // (the tab centred in the strip, clear of the fade at both edges)
        const tab = current.getBoundingClientRect(), strip = nav.getBoundingClientRect();
        nav.scrollLeft += tab.left + tab.width / 2 - (strip.left + strip.width / 2);
      }
      this.markNavEdge();
    },
    /** A narrow window's tab strip fades at an edge while more pages are out of sight there. */
    markNavEdge() {
      const nav = byId('settingsNav');
      nav.classList.toggle('has-more', nav.scrollWidth - nav.clientWidth - nav.scrollLeft > 4);
      nav.classList.toggle('has-less', nav.scrollLeft > 4);
      nav.parentElement.classList.toggle('has-more-tabs', nav.classList.contains('has-more') && getComputedStyle(nav).flexDirection === 'row');   // (round 295: the arrow at the strip's end, phone only)
    },
    /** Each card's state beside its heading, and the "What's on now" chips (the cards that are shown). */
    renderStates() {
      byId('btnResetLook').disabled = !this.lookChanged();
      const states = {};
      this.element.querySelectorAll('#settingsSections .settings-state').forEach(place => {
        const key = place.previousElementSibling.dataset.ui, card = place.closest('section');
        if (card.hidden) return;
        const [text, attention, neutral] = runSafely('settings state', () => SETTINGS_STATES[key]()) || [''];
        states[key] = [text, attention];
        place.classList.toggle('is-neutral', !!neutral);
        place.textContent = text;
        const shown = !!text && !controlShows(card, text);   // (a choice that already shows the same words: no badge repeating it; the chip at the top still says it)
        place.hidden = !shown;
        place.parentElement.classList.toggle('has-state', shown);   // (css: a narrow card puts the badge under the title)
        place.classList.toggle('is-attention', !!attention);
      });
      SETTINGS_NOW.forEach(([key]) => {   // (a card whose switch is in its heading has no state place: its chip still asks)
        const head = this.headOf(key);
        if (states[key] || !head || head.closest('section').hidden || !SETTINGS_STATES[key]) return;
        states[key] = runSafely('settings state', () => SETTINGS_STATES[key]()) || [''];
      });
      this.renderSource();   // (Kept in this browser: what is kept now)
      byId('btnResetEstimates').disabled = !this.talkChanged();
      byId('btnResetVoice').disabled = !Object.keys(liveCaptions.choices()).length && !this.extrasChanged('voice');
      byId('btnResetPrint').disabled = !this.extrasChanged('files');
      const chips = SETTINGS_NOW.filter(([key, , shows]) => states[key] && states[key][0] && (!shows || shows() || this.keptChips.has(key))).map(([key, label, , words]) => {
        const box = SETTINGS_TOGGLES[key] && byId(SETTINGS_TOGGLES[key]), toggles = !!box && !box.disabled && !states[key][1];   // (a switch's chip is the switch: on, off, in place; one that needs you (a download) still opens its card)
        return '<button type="button" class="settings-chip' + (states[key][1] ? ' is-attention' : '') + (toggles ? ' is-toggle' : '') + '" ' + (toggles ? 'role="switch" aria-checked="' + box.checked + '" data-toggle="' + box.id + '" data-jump="' + key + '" title="' + escapeHtml(ui('settings.chipToggle', { name: ui(label) })) + '"' : 'data-jump="' + key + '" title="' + escapeHtml(ui('settings.chipGo', { name: ui(label) })) + '"') + '><span>' +
        escapeHtml(ui(label)) + '</span> <b>' + escapeHtml(words ? words() : states[key][0]) + '</b></button>';
      }).join('');
      const now = byId('settingsNow');
      const held = this.page === 'quick';   // (round 255: the Quick tiles say the same states: no chips over them; round 291: the chips sit over the page only (css settings.css), so the page list never moves under the pointer)
      now.classList.toggle('is-held', held); now.inert = held;
      this.element.firstElementChild.classList.toggle('is-quick', held);   // (the page takes the chips' place on Quick)
      if (now.innerHTML !== chips) {
        const held = now.contains(document.activeElement) && document.activeElement.dataset ? document.activeElement.dataset.jump : '';   // (the chip with the keyboard is drawn again: the keyboard stays on it)
        now.innerHTML = chips;
        const same = held && now.querySelector('[data-jump="' + held + '"]');
        if (same) same.focus({ preventScroll: true });
      }
      if (this.spring) { const sprung = now.querySelector('[data-toggle="' + this.spring + '"]'); if (sprung) sprung.classList.add('is-sprung'); this.spring = ''; }   // (the chip just pressed springs once)
      byId('settingsNav').querySelector('[data-page="voice"]').classList.toggle('is-attention', !!(states['settings.captionsHeading'] || [])[1]);
      settingsQuick.render();   // (the Quick tiles say the same states)
    },

