//@ Section 18: editorControls, the Element tab's modern controls: icon buttons for a few choices, colour swatches, sliders with a live value, folded groups.
//@ uses: uiIcon, escapeHtml (from 03-helpers)
//@ where: editor-only
  /* ===========================================================================
     ELEMENT TAB CONTROLS: the panel's HTML keeps plain selects and number fields (so "find an action", the keys and the
     undo steps work as before). After each drawing `upgrade` puts a nicer control next to some of them:
       - a select with a few icon choices (alignment, when it appears) shows a row of icon buttons;
       - the Colour select shows a row of swatches, the colour picker is the last one;
       - a number field with data-slider="min,max,neutral" (and data-unit) gets a slider that follows it.
     A new control only sets the old field and fires its change event; the old field stays in the page, hidden.
     =========================================================================== */

  /** The selects shown as icon buttons: field name -> value -> icon (UI_ICONS). */
  const SEGMENT_ICONS = {
    textAlign: { left: 'alignLeft', center: 'alignCenter', right: 'alignRight' },
    alignContent: { start: 'edgeTop', center: 'edgeMiddle', end: 'edgeBottom' },
    appear: { always: 'eye', slide: 'play', click: 'pointer' },
    animTrigger: { slide: 'play', click: 'pointer' },
  };

  const editorControls = {
    moreOpen: {},   // the "More …" groups opened by hand (by their data-more), kept for the next element
    /** The words of a text without the sign in front of it ("⇤ Left" -> "Left"): the name of an icon button. */
    plain(text) { return String(text || '').replace(/^[^\p{L}\p{N}]+/u, '').trim(); },
    /** The headings of drawn parts as small headings inside one section (Advanced holds Animation, Glide, Link, …). */
    subheads(html) { return html.replace(/<h4\b/g, '<h5 class="editor-subhead"').replace(/<\/h4>/g, '</h5>'); },
    /** After the Element tab is drawn: its controls get their modern look. */
    upgrade(body) {
      body.querySelectorAll('select').forEach(select => {
        const name = select.dataset.toolField || select.dataset.elementField;
        if (SEGMENT_ICONS[name]) this.segments(select, SEGMENT_ICONS[name]);
        else if (name === 'color') this.swatches(select);
      });
      body.querySelectorAll('input[type="number"][data-slider]').forEach(input => this.slider(input));
      body.querySelectorAll('button.is-icon').forEach(button => ['title', 'aria-label'].forEach(name => { if (button.hasAttribute(name)) button.setAttribute(name, this.plain(button.getAttribute(name))); }));
      body.querySelectorAll('details[data-more] > summary').forEach(summary => summary.addEventListener('click', () => { this.moreOpen[summary.parentElement.dataset.more] = !summary.parentElement.open; }));
    },
    /** The chosen option of a select, or null (nothing, or the "mixed" placeholder of several elements). */
    chosenOf(select) { return select.selectedOptions[0] && !select.selectedOptions[0].disabled ? select.value : null; },
    /** A choice made with a button: the select takes it and fires its change (one undo step). Again on the chosen one: back to "as it is". */
    choose(select, value, chosen) {
      const reset = value === chosen && Array.from(select.options).some(option => option.value === '' && !option.disabled);
      if (value === chosen && !reset) return false;
      select.value = reset ? '' : value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    /** A select with icons for its choices: a row of buttons; the chosen choice's words are written next to the field's name. */
    segments(select, icons) {
      const field = select.parentElement, name = field.firstElementChild;
      const options = Array.from(select.options).filter(option => icons[option.value]);
      const group = document.createElement('div');
      group.className = 'ctl-seg';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', name.textContent);
      group.innerHTML = options.map(option => '<button type="button" data-value="' + escapeHtml(option.value) + '" title="' + escapeHtml(option.text) + '" aria-label="' + escapeHtml(option.text) + '"' + (select.disabled ? ' disabled' : '') + '>' + uiIcon(icons[option.value]) + '</button>').join('');
      const caption = document.createElement('em');
      caption.className = 'ctl-current';
      const show = () => {
        const chosen = this.chosenOf(select);
        group.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.value === chosen)));
        caption.textContent = select.selectedOptions[0] ? select.selectedOptions[0].text.replace(/\s*\(.*$/, '') : '';
      };
      show();
      select.hidden = true;
      select.after(group);
      name.after(caption);
      group.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (button && this.choose(select, button.dataset.value, this.chosenOf(select)) && select.isConnected) show();
      });
    },
    /** The Colour select as a row of round swatches; the colour picker (.ctl-custom, drawn with the field) is the last one. */
    swatches(select) {
      const custom = select.parentElement.querySelector('.ctl-custom'), chosen = this.chosenOf(select);
      const row = document.createElement('div');
      row.className = 'ctl-swatches';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', select.parentElement.firstElementChild.textContent);
      row.innerHTML = Array.from(select.options).filter(option => !option.disabled && option.value !== 'custom').map(option =>
        '<button type="button" class="ctl-swatch' + (option.value ? '' : ' is-none') + '" data-value="' + escapeHtml(option.value) + '" style="--swatch: ' + escapeHtml(option.value || 'transparent') + '" title="' + escapeHtml(option.text) + '" aria-label="' + escapeHtml(option.text) + '" aria-pressed="' + (option.value === chosen) + '"' + (select.disabled ? ' disabled' : '') + '></button>').join('');
      if (custom) { custom.classList.toggle('is-chosen', chosen === 'custom'); row.appendChild(custom); }
      select.hidden = true;
      select.after(row);
      row.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (button && button.dataset.value !== chosen) { select.value = button.dataset.value; select.dispatchEvent(new Event('change', { bubbles: true })); }
      });
    },
    /** A number field with a slider under it (data-slider="min,max,neutral"): the slider moves the number as it is dragged and
        gives the change once, when it is let go. The number stays the field (typing, the scrubbing label, the undo step). */
    slider(input) {
      const [min, max, neutral] = input.dataset.slider.split(',').map(Number);
      const field = input.parentElement, slider = document.createElement('input'), unit = document.createElement('em');
      field.classList.add('ctl-range');
      unit.className = 'ctl-unit';
      unit.textContent = input.dataset.unit || '';
      Object.assign(slider, { type: 'range', className: 'ctl-slider', min, max, step: input.step || 1, disabled: input.disabled });
      slider.setAttribute('aria-label', field.firstElementChild.textContent);
      slider.dataset.sliderFor = input.dataset.toolField;   // (the keyboard comes back to it when the panel is drawn again: focusSignature)
      const show = () => { slider.value = input.value === '' ? neutral : input.value; slider.style.setProperty('--fill', (slider.value - min) / (max - min) * 100 + '%'); };
      show();
      input.after(unit, slider);
      input.addEventListener('input', show);
      slider.addEventListener('input', () => { input.value = slider.value; show(); });
      slider.addEventListener('change', event => { event.stopPropagation(); input.value = slider.value; input.dispatchEvent(new Event('change', { bubbles: true })); });
    },
  };
