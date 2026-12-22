//@ Section 18: editorControls, the panel's modern controls: icon buttons for a few choices, colour swatches, number fields with a stepper or a slider, folded groups.
//@ uses: uiIcon, escapeHtml, clamp, editorCanvas, canPickScreenColour, pickScreenColour, ui, splitCountUpTyped, countUpText (from 03-helpers, 18-editor-canvas, 13-colour-picker, 03c-interface, 14-texts, 05c-count-ups); also used by the form view (20g) for an effect's fields
//@ where: editor-only
  /* ===========================================================================
     PANEL CONTROLS: the panel's HTML keeps plain selects and number fields (so "find an action", the keys and the
     undo steps work as before). After each drawing of any tab `upgrade` puts a nicer control next to some of them:
       - a select with a few icon choices (alignment, when it appears) shows a row of icon buttons;
       - the Colour select shows a row of swatches, the colour picker is the last one;
       - a number or time field with data-step-by (how much one press adds) gets a minus and a plus button;
       - a number field with data-slider="min,max,neutral" (and data-unit) gets a slider that follows it;
       - every slider moves the slide while it is dragged, all moves one undo step.
     A new control only sets the old field and fires its change event; the old field stays in the page, hidden.
     =========================================================================== */

  /** The selects shown as icon buttons: field name -> value -> icon (UI_ICONS). */
  const SEGMENT_ICONS = {
    textAlign: { left: 'alignLeft', center: 'alignCenter', right: 'alignRight' },
    alignContent: { start: 'edgeTop', center: 'edgeMiddle', end: 'edgeBottom' },
    appear: { always: 'eye', slide: 'play', click: 'pointer' },
    animTrigger: { slide: 'play', click: 'pointer' },
    kind: { line: 'lineChart', bar: 'chart' },   // (an Effect field, data-fx-setting)
  };

  const editorControls = {
    moreOpen: {},   // the "More …" groups opened by hand (by their data-more), kept for the next element
    /** The words of a text without the sign in front of it ("⇤ Left" -> "Left"): the name of an icon button. */
    plain(text) { return String(text || '').replace(/^[^\p{L}\p{N}]+/u, '').trim(); },
    /** The headings of drawn parts as small headings inside one section (Advanced holds Animation, Glide, Link, …). */
    subheads(html) { return html.replace(/<h4\b/g, '<h5 class="editor-subhead"').replace(/<\/h4>/g, '</h5>'); },
    /** After a tab is drawn: its controls get their modern look. */
    upgrade(body) {
      body.querySelectorAll('select').forEach(select => {
        const name = select.dataset.toolField || select.dataset.elementField;
        if (SEGMENT_ICONS[name]) this.segments(select, SEGMENT_ICONS[name]);
        else if (name === 'color') this.swatches(select);
        else if (select.dataset.slideField === 'transitionSpeed' || select.dataset.elementField === 'tableStyle') this.segments(select);   // (Slow, Normal, Fast: three buttons)
        else if (select.dataset.fxSetting && select.options.length <= 4) this.segments(select, SEGMENT_ICONS[select.dataset.fxSetting]);   // (an Effect choice: a few buttons, with words when it has no icons)
      });
      body.querySelectorAll('input[type="number"][min][max]').forEach(input => this.clampOnEnter(input));
      body.querySelectorAll('input[type="color"]').forEach(input => this.pipette(input));
      body.querySelectorAll('input[data-element-field="countUp"]').forEach(input => this.numberPreview(input));
      body.querySelectorAll('input[data-step-by]').forEach(input => this.stepper(input));
      body.querySelectorAll('input[type="number"][data-slider]').forEach(input => this.slider(input));
      body.querySelectorAll('input[type="range"][data-tool-field]').forEach(range => this.follow(range, range));
      body.querySelectorAll('.editor-adjust input[type="range"]').forEach(range => range.addEventListener('input', () => { range.nextElementSibling.textContent = range.value + '%'; }));   // (the value beside the slider)
      body.querySelectorAll('.focus-pad').forEach(pad => this.focusPad(pad));
      pictureTools.upgrade(body);   // (Make a colour transparent: the picture to click; js 19d)
      body.querySelectorAll('button.is-icon').forEach(button => ['title', 'aria-label'].forEach(name => { if (button.hasAttribute(name)) button.setAttribute(name, this.plain(button.getAttribute(name))); }));
      editorEffects.upgrade(body);   // (the Effect section: the Preview, lists as rows; js 18 editorEffects)
      body.querySelectorAll('details[data-more] > summary').forEach(summary => summary.addEventListener('click', () => { this.moreOpen[summary.parentElement.dataset.more] = !summary.parentElement.open; }));
    },
    /** Enter in a number field with limits: a value outside them becomes the nearest limit and is applied at once (not only when the field loses focus). */
    clampOnEnter(input) {
      input.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || event.isComposing || input.value === '') return;
        const value = Number(input.value), min = Number(input.min), max = Number(input.max);
        if (!Number.isFinite(value) || (value >= min && value <= max)) return;
        input.value = clamp(value, min, max);
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    },
    /** The Number field's preview ("Shown as 98.5%"): the typed number written as the slide will write it, with its unit and the words typed beside it, as you type. */
    numberPreview(input) {
      const element = editorCanvas.selected, number = element && (element.matches('.count-up') ? element : element.querySelector('.count-up')), note = input.parentElement.querySelector('[data-number-preview]');
      if (!number || !note) return;
      const show = () => {
        const parts = splitCountUpTyped(input.value);
        if (!parts) { note.textContent = ''; return; }
        const probe = number.cloneNode(false), unit = [parts.after.trim(), parts.before.trim()].find(word => /^[%$\u20ac\u00a3\u00a5]$/.test(word));
        probe.setAttribute('data-to', parts.value);
        probe.setAttribute('data-decimals', String((parts.value.split('.')[1] || '').length));
        if (unit) probe.setAttribute('data-unit', unit);
        const words = side => (side.trim() && side.trim() !== unit ? side.trim() : '');
        note.textContent = ui('editor.numberShown', { text: [words(parts.before), countUpText(probe, Number(parts.value)), words(parts.after)].filter(Boolean).join(' ') });
      };
      input.addEventListener('input', show);
      show();
    },
    /** The focus pad (Image › Focus): the dot is dragged to the part of the picture that stays in view; the picture on the slide
        follows, and the Focus field takes the value when the pointer is let go (one undo step). */
    focusPad(pad) {
      const select = pad.previousElementSibling.querySelector('select'), dot = pad.firstElementChild;
      pad.addEventListener('pointerdown', event => {
        const item = editorCanvas.selected, image = item && (item.matches('img') ? item : item.querySelector('img'));
        if (!image) return;
        event.preventDefault();
        pad.setPointerCapture(event.pointerId);
        const before = image.style.objectPosition, place = pad.getBoundingClientRect(), dotBefore = [dot.style.left, dot.style.top];
        let value = before;
        const move = pointer => {
          const x = Math.round(clamp((pointer.clientX - place.left) / place.width * 100, 0, 100)), y = Math.round(clamp((pointer.clientY - place.top) / place.height * 100, 0, 100));
          dot.style.left = x + '%';
          dot.style.top = y + '%';
          value = image.style.objectPosition = x + '% ' + y + '%';
        };
        const stop = () => {
          pad.removeEventListener('pointermove', move);
          pad.removeEventListener('pointerup', stop);
          pad.removeEventListener('pointercancel', cancel);
          image.style.objectPosition = before;   // (the Focus field makes the change, so undo knows the old one)
          if (value === before) return;
          if (!Array.from(select.options).some(option => option.value === value)) select.add(new Option(value, value));
          select.value = value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        };
        pad.addEventListener('pointermove', move);
        const cancel = () => { value = before; [dot.style.left, dot.style.top] = dotBefore; stop(); };   // (the browser took the gesture: as it was)
        pad.addEventListener('pointerup', stop);
        pad.addEventListener('pointercancel', cancel);
        move(event);
      });
    },
    /** The chosen option of a select, or null (nothing, or the "mixed" placeholder of several elements). */
    chosenOf(select) { return select.selectedOptions[0] && !select.selectedOptions[0].disabled ? select.value : null; },
    /** A choice made with a button: the select takes it and fires its change (one undo step). Again on the chosen one: back to "as it is". */
    choose(select, value, chosen, emptyHasButton) {   // (emptyHasButton: "as it is" is a button of its own, e.g. Normal; again on Fast keeps Fast)
      const reset = value === chosen && !emptyHasButton && Array.from(select.options).some(option => option.value === '' && !option.disabled);
      if (value === chosen && !reset) return false;
      select.value = reset ? '' : value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    /** A select with icons for its choices: a row of buttons; the chosen choice's words are written next to the field's name. */
    segments(select, icons) {
      const field = select.parentElement, name = field.firstElementChild;
      const options = Array.from(select.options).filter(option => !icons || icons[option.value]);   // (no icons: the buttons say the words)
      const group = document.createElement('div');
      group.className = 'ctl-seg';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', name.textContent);
      group.innerHTML = options.map(option => '<button type="button" data-value="' + escapeHtml(option.value) + '" title="' + escapeHtml(option.text) + '" aria-label="' + escapeHtml(option.text) + '"' + (select.disabled ? ' disabled' : '') + '>' + (icons ? uiIcon(icons[option.value]) : escapeHtml(option.text)) + '</button>').join('');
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
      if (icons) { name.after(caption); field.classList.add('has-current'); }
      group.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (button && this.choose(select, button.dataset.value, this.chosenOf(select), options.some(option => option.value === '')) && select.isConnected) show();
      });
    },
    /** The Colour select as a row of round swatches; the colour picker (.ctl-custom, drawn with the field) is the last one. */
    swatches(select) {
      const custom = select.parentElement.querySelector('.ctl-custom');
      let chosen = this.chosenOf(select);
      const row = document.createElement('div');
      row.className = 'ctl-swatches';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', select.parentElement.firstElementChild.textContent);
      row.innerHTML = Array.from(select.options).filter(option => !option.disabled && option.value !== 'custom').map(option =>
        '<button type="button" class="ctl-swatch' + (option.value ? '' : ' is-none') + '" data-value="' + escapeHtml(option.value) + '" style="--swatch: ' + escapeHtml(String(option.value || 'transparent').replace(/var\(--color-(accent-text|accent|text-muted|text|background|surface)\)/g, 'var(--deck-$1)')) + '" title="' + escapeHtml(option.text) + '" aria-label="' + escapeHtml(option.text) + '" aria-pressed="' + (option.value === chosen) + '"' + (select.disabled ? ' disabled' : '') + '></button>').join('');
      if (custom) { custom.classList.toggle('is-chosen', chosen === 'custom'); row.appendChild(custom); }
      select.hidden = true;
      select.after(row);
      row.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button || button.dataset.value === chosen) return;
        chosen = select.value = button.dataset.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        row.querySelectorAll('.ctl-swatch').forEach(other => other.setAttribute('aria-pressed', String(other === button)));   // (a panel that is not drawn again: the picked one shows)
      });
    },
    /** A colour field gets an eyedropper button after it (Chrome and Edge on a computer): a colour from anywhere on screen goes into the field as if picked there. */
    pipette(input) {
      if (!canPickScreenColour() || (input.nextElementSibling && input.nextElementSibling.classList.contains('ctl-pipette'))) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ctl-pipette';
      button.title = ui('editor.eyedropper');
      button.setAttribute('aria-label', ui('editor.eyedropper'));
      button.disabled = input.disabled;
      button.innerHTML = uiIcon('pipette');
      input.after(button);
      button.addEventListener('click', event => {
        event.stopPropagation();   // (in a row of swatches: not a swatch)
        pickScreenColour().then(hex => {
          if (!hex || !input.isConnected) return;
          input.value = hex;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        });
      });
    },
    /** A number or time field with a minus and a plus button (the input stays first in its label, so a click on the name focuses it, not a button).
        A press: the field takes the new value as if it was typed (its own change: one undo step, its limits kept). */
    stepper(input) {
      const asTime = input.type === 'text', wrap = document.createElement('span');
      const nameOf = input.parentElement.querySelector(':scope > span');
      const fieldName = nameOf ? nameOf.textContent.trim() : '';   // (round 307: "Less: Rotation", so the buttons of two fields do not sound alike)
      const button = (direction, icon, key, keyOf) => '<button type="button" data-step="' + direction + '" title="' + escapeHtml(ui(key)) + '" aria-label="' + escapeHtml(fieldName ? ui(keyOf, { name: fieldName }) : ui(key)) + '">' + uiIcon(icon) + '</button>';
      wrap.className = 'editor-stepper';
      if (nameOf && nameOf.textContent.length > 20) input.parentElement.classList.add('has-long-name');   // (a long name takes a line of its own over the stepper)
      input.parentElement.classList.add('has-stepper');   // (the style sheet has no :has(): that would check the whole page on every change)
      input.replaceWith(wrap);
      wrap.append(input);
      wrap.insertAdjacentHTML('beforeend', button(-1, 'minus', 'editor.stepLess', 'editor.stepLessOf') + button(1, 'plus', 'editor.stepMore', 'editor.stepMoreOf'));
      wrap.addEventListener('click', event => {
        const pressed = event.target.closest('[data-step]');
        if (!pressed) return;
        const now = asTime ? parseMinutesSeconds(input.value) : parseFloat(input.value);
        const next = (Number.isFinite(now) ? now : 0) + Number(pressed.dataset.step) * Number(input.dataset.stepBy || input.step || 1);
        const value = clamp(next, input.min === '' ? 0 : Number(input.min), input.max === '' ? Infinity : Number(input.max));
        input.value = asTime ? secondsToField(value) : value;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    },
    /** A number field with a slider under it (data-slider="min,max,neutral"). The number stays the field (typing, the scrubbing label, the undo step). */
    slider(input) {
      const [min, max, neutral] = input.dataset.slider.split(',').map(Number);
      const field = input.parentElement, slider = document.createElement('input'), unit = document.createElement('em');
      field.classList.add('ctl-range');
      unit.className = 'ctl-unit';
      unit.textContent = input.dataset.unit || '';
      Object.assign(slider, { type: 'range', className: 'ctl-slider', min, max, step: input.step || 1, disabled: input.disabled });
      slider.setAttribute('aria-label', field.firstElementChild.textContent);
      slider.dataset.sliderFor = input.dataset.toolField || input.dataset.fxSetting;   // (the keyboard comes back to it when the panel is drawn again: focusSignature)
      const show = () => { slider.value = input.value === '' ? neutral : input.value; slider.style.setProperty('--fill', (slider.value - min) / (max - min) * 100 + '%'); };
      show();
      input.after(unit, slider);
      input.addEventListener('input', show);
      slider.addEventListener('input', () => { input.value = slider.value; show(); });
      if (field.closest('.editor-form')) slider.addEventListener('change', () => input.dispatchEvent(new Event('change', { bubbles: true })));   // (the form view writes an Effect value when the slider is let go; the panel's slider also moves the slide)
      else this.follow(slider, input);
    },
    /** A slider moves its field while it is dragged: the slide follows at once (the panel keeps still), all the moves are ONE undo
        step, and the panel is drawn again on letting go. `range` is the slider, `field` the input whose change it makes (the number, or the slider itself). */
    follow(range, field) {
      let step = null, pointer = false;
      const apply = done => {
        const key = range.dataset.sliderFor, run = editor.sliderRun, last = () => editor.history[editor.history.length - 1];
        if (!step && !pointer && key && run && run.key === key && run.target === editorCanvas.selected && run.scene === editorCanvas.scene && Date.now() - run.at < 600 && run.last === last()) step = run.step;   // (arrow presses on one slider within 600 ms join the step before)
        step = step || { recorded: false };
        editor.oneStep = step;
        editor.keepPanel = !done;
        try { editor.onPanelChange({ target: field, type: 'change' }); } finally { editor.oneStep = null; editor.keepPanel = false; }
        if (done) { editor.sliderRun = key && !pointer && step.recorded ? { key, target: editorCanvas.selected, scene: editorCanvas.scene, at: Date.now(), step, last: last() } : null; step = null; pointer = false; }
      };
      range.addEventListener('pointerdown', () => { pointer = true; });
      range.addEventListener('pointercancel', () => setTimeout(() => { if (pointer) { step = null; pointer = false; } }, 0));   // (no change event may follow: the next drag is an undo step of its own)
      range.addEventListener('input', () => apply(false));
      range.addEventListener('change', event => { event.stopPropagation(); apply(true); });
    },
  };
