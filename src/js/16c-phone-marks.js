//@ Section 16c (part 3): phoneView slide marks: markPairs to fadeEdges, the end of the object.
//@ inside: const phoneView = { ... } (from 16c-phone-play; the object ends here)
//@ uses: phoneView, bindNumber, ui, escapeHtml (from 16c-phone-view and earlier parts, 16c-phone-view, 04-texts, 03-helpers)
//@ where: shared
    /** A short bold name that opens a line ("Notes And a timer: press P.") stands over its words like every other pair: the reading text finds some pairs, a card still moving or a line of its own is left as it was. */
    markPairs(fresh) {
      this.box.querySelectorAll('p:not(.rv-pair, .rv-line)').forEach(p => {
        const lead = p.firstChild;
        if (lead && lead.nodeType === Node.ELEMENT_NODE && /^(B|STRONG)$/.test(lead.tagName) && lead.textContent.trim().length <= 40 && p.textContent.trim().length > lead.textContent.trim().length && p.textContent.length <= 160) p.classList.add('rv-pair');
      });
      this.box.querySelectorAll('p.rv-pair, p.rv-line').forEach(p => {   // (a number and its label: one row, the number large; it counts up when the slide has just come)
        const lead = p.firstElementChild, written = lead && lead.textContent.trim(), count = written && /^([+\u2212$\u20ac\u00a3]?)(0|[1-9]\d{0,5})(?:([.,])(\d{1,2}))?(%|k|M|\u00d7|x)?(?:\s\p{L}{1,12})?$/u.exec(written);
        if (!count) return;
        p.classList.add('phone-stat');
        if (!fresh || motion.reduced || !deck.classList.contains('is-phone-view') || lead.children.length) return;   // (a number with its unit in a small part ("3 days") is shown as it stands)
        const decimals = count[4] ? count[4].length : 0, to = Number(count[2] + (decimals ? '.' + count[4] : '')), tail = written.slice(count[1].length + count[2].length + (decimals ? 1 + decimals : 0));
        const shown = value => count[1] + (decimals ? value.toFixed(decimals).replace('.', count[3]) : String(Math.round(value))) + tail;
        let start = 0;
        const live = document.createElement('span'), said = document.createElement('span');   // (a screen reader hears the final figure, never the counter on its way)
        lead.dataset.statFinal = written;
        live.setAttribute('aria-hidden', 'true');
        said.className = 'sr-only';
        said.textContent = written;
        lead.textContent = '';
        lead.append(live, said);
        const step = now => { if (!start) start = now; const k = Math.min(1, (now - start) / 700); live.textContent = shown(to * (1 - Math.pow(1 - k, 3))); if (k < 1 && lead.isConnected) requestAnimationFrame(step); };
        live.textContent = shown(0);
        requestAnimationFrame(step);
      });
      this.measureStats();
    },
    /** The column of the stats' numbers: the widest number, in characters until measured, then in px (again after A− / A+ of the ⋯ sheet). */
    measureStats() {
      const stats = [...this.box.querySelectorAll('.phone-stat > b:first-child')];
      this.box.style.setProperty('--stat-n', stats.length ? String(Math.max(2, ...stats.map(lead => (lead.dataset.statFinal || lead.textContent).trim().length))) : '');   // (the width of the widest number, counted in characters: used until it is measured)
      const widest = Math.max(0, ...stats.map(lead => this.statWidth(lead)));
      this.box.style.setProperty('--stat-px', widest ? widest + 'px' : '');   // (and measured: every label starts in the same column, one that wraps stays beside its number, a number never breaks ("72" over "%"))
    },
    /** A card's number and its title ("01" / "See it") stand on one line, the words under them: a pair whose first part is a short step number and whose second is a name. */
    markNumbered() {
      this.box.querySelectorAll('p.rv-pair').forEach(p => {
        const lead = p.firstElementChild, name = lead && lead.nextElementSibling;
        if (lead && name && name.matches('b.rv-name') && /^\d{1,2}$/.test(lead.textContent.trim())) { p.classList.add('phone-numbered'); if (!name.nextElementSibling || name.nextElementSibling.localName !== 'br') name.after(document.createElement('br')); }   // (a real line break, so the words read "See it" then "layouts that move")
      });
    },
    /** The width in px the number of a stat needs in its final words ("72%" while it still counts from "0%"); 0 when the words are not on screen. */
    statWidth(lead) {
      const probe = lead.cloneNode(true);
      delete probe.dataset.statFinal;
      if (lead.dataset.statFinal) probe.textContent = lead.dataset.statFinal;   // (the end value of a number that is still counting)
      probe.style.cssText = 'position:absolute;visibility:hidden;width:auto;';
      lead.parentElement.prepend(probe);   // (first, so the stat's own rules style it)
      const width = probe.getBoundingClientRect().width;
      probe.remove();
      return width ? Math.ceil(width) + 2 : 0;
    },
    /** A list that comes line by line (coach ticks, a checklist, a showcase): a line already shown leads with a check, a line still to come is dimmed; the lines are matched by their words, so a line a click took away is simply not found. */
    markProgress(scene) {
      scene.querySelectorAll('ul, ol').forEach(list => {
        const items = Array.from(list.children).filter(item => item.matches('li[data-reveal-step]'));
        if (items.length < 2 || items.length !== list.children.length || list.querySelector('[data-verdict]')) return;
        const mine = Array.from(this.box.querySelectorAll('li')).filter(li => !li.closest('.phone-upcoming'));
        items.forEach(item => {
          const words = readingText.text(item).replace(/\s+/g, ' ').trim(), step = Number(item.getAttribute('data-reveal-step')) || 0;
          const line = words && mine.find(li => !li.classList.contains('phone-done') && !li.classList.contains('phone-todo') && li.textContent.replace(/\s+/g, ' ').trim() === words);
          if (line) line.classList.add(step <= state.step ? 'phone-done' : 'phone-todo');
        });
      });
    },
    /** A list of crossed-out myths and their facts: a struck line with a small Myth tag, a Fact tag on the answer (the words a screen reader says stay). */
    markVerdicts() {
      this.box.querySelectorAll('.sr-only[data-verdict]').forEach(said => {
        const item = said.closest('li'), myth = said.getAttribute('data-verdict') === 'strike';
        if (!item) return;
        item.classList.add(myth ? 'phone-myth' : 'phone-fact');
        const tag = document.createElement('span');
        tag.className = 'phone-tag';
        tag.setAttribute('aria-hidden', 'true');
        tag.textContent = ui(myth ? 'phone.myth' : 'phone.fact');
        markInterface(tag);
        said.after(tag);
        const words = document.createElement('span');
        words.className = 'phone-struck';
        while (tag.nextSibling) words.appendChild(tag.nextSibling);
        tag.after(words);
      });
    },
    /** A table of words in the phone panel gets a smaller font (down to .68 em) until all its columns fit the panel's width. */
    fitTable(wrap) {
      const table = wrap.querySelector('table');
      if (!table || !wrap.clientWidth) return;
      for (const size of [.9, .82, .74, .68]) {   // (smaller words until every column is in view; a table that still does not fit scrolls, with its edge fading)
        table.style.fontSize = size + 'em';
        table.classList.toggle('is-tight', size < .9);
        if (wrap.scrollWidth <= wrap.clientWidth + 1) break;
      }
      table.classList.toggle('is-wrapping', wrap.scrollWidth > wrap.clientWidth + 1);   // (still too wide at the smallest size: the cells may break their words)
      if (table.classList.contains('is-wrapping')) { table.style.fontSize = '.8em'; table.classList.toggle('is-breaking', wrap.scrollWidth > wrap.clientWidth + 1); }
    },
    /** The edges of a table that scrolls sideways: a soft fade where more columns are hidden. */
    fadeEdges(wrap) {
      const paint = () => {
        const room = wrap.scrollWidth - wrap.clientWidth;
        wrap.classList.toggle('has-more-right', room > 2 && wrap.scrollLeft < room - 2);
        wrap.classList.toggle('has-more-left', room > 2 && wrap.scrollLeft > 2);
      };
      wrap.addEventListener('scroll', paint, { passive: true });
      paint();
    },
  };
