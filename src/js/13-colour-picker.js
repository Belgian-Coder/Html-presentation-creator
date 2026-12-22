//@ Section 13: colorPicker, the colour picker of Settings (a square for saturation and brightness, a hue slider, a hex field, an eyedropper and the theme's own colours); pickScreenColour.
//@ uses: byId, clamp, colorSettings, hexToHsv, hsvToHex, isHexColor, uiIcon, trapTab (from 02-state, 03-helpers, 13-themes, 03b-icons, 03c-interface)
//@ where: shared
  /* ===========================================================================
     COLOUR PICKER: one pop-over (markup/settings.html #colorPopover, a browser "popover": it closes on Esc or a click outside) shared by the
     swatches of Settings and the accent of the palette suggestions. open(chip, hex, onInput) shows it under the chip; onInput(hex) gets every change.
     =========================================================================== */
  /** A colour the eyedropper gave ('#rrggbb', or 'rgb(r, g, b)' in some browsers) as '#rrggbb'; '' when it is not a colour. */
  function eyeDropperHex(value) {
    const text = String(value || '').trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(text)) return text;
    if (/^#[0-9a-f]{3}$/.test(text)) return '#' + text.slice(1).split('').map(digit => digit + digit).join('');
    const rgb = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/.exec(text);
    return rgb ? '#' + rgb.slice(1, 4).map(part => Math.min(255, Number(part)).toString(16).padStart(2, '0')).join('') : '';
  }
  /** True when this browser can pick a colour anywhere on screen (the EyeDropper of Chrome and Edge on a computer). */
  function canPickScreenColour() { return typeof window.EyeDropper === 'function'; }
  /** The person picks a colour anywhere on screen: '#rrggbb', or '' (Esc, or no eyedropper in this browser). */
  function pickScreenColour() {
    if (!canPickScreenColour()) return Promise.resolve('');
    try { return new window.EyeDropper().open().then(result => eyeDropperHex(result && result.sRGBHex)).catch(() => ''); } catch (e) { return Promise.resolve(''); }
  }

  const colorPicker = {
    hsv: [0, 1, 1],   // the colour being edited (the hue stays when the colour turns grey)
    onInput: null,

    /** Shows the picker under `chip`, holding `hex`. */
    open(chip, hex, onInput) {
      const popover = byId('colorPopover');
      this.onInput = onInput;
      this.hsv = hexToHsv(hex);
      byId('cpTheme').innerHTML = Array.from(new Set(Object.values(colorSettings.current()))).map(colour => '<button type="button" style="background: ' + colour + '" data-hex="' + colour + '" aria-label="' + colour + '"></button>').join('');
      this.paint();
      popover.showPopover();
      const box = chip.getBoundingClientRect(), below = box.bottom + 8;
      popover.style.left = clamp(box.left, 8, window.innerWidth - popover.offsetWidth - 8) + 'px';
      popover.style.top = Math.max(8, below + popover.offsetHeight > window.innerHeight - 8 ? box.top - popover.offsetHeight - 8 : below) + 'px';
      byId('cpArea').focus();
    },
    /** The picker shows this.hsv (the hex field is left alone while it is being typed in). */
    paint(keepHex) {
      const [hue, saturation, value] = this.hsv, hex = hsvToHex(hue, saturation, value);
      byId('colorPopover').style.setProperty('--cp-hue', hue);
      byId('cpArea').style.setProperty('--cp-colour', hex);
      byId('cpArea').firstElementChild.style.cssText = 'left: ' + saturation * 100 + '%; top: ' + (1 - value) * 100 + '%';
      byId('cpHue').value = Math.round(hue);
      if (!keepHex) byId('cpHex').value = hex;
    },
    /** A change from the square, the slider, the keys or the hex field: shown and given on. */
    change(hsv, keepHex) {
      this.hsv = hsv;
      this.paint(keepHex);
      this.onInput(hsvToHex(...hsv));
    },
    /** Moves saturation and brightness to the point of the pointer in the square. */
    drag(event) {
      const box = byId('cpArea').getBoundingClientRect();
      this.change([this.hsv[0], clamp((event.clientX - box.left) / box.width, 0, 1), 1 - clamp((event.clientY - box.top) / box.height, 0, 1)]);
    },
    /** Wires the pop-over once. */
    build() {
      const area = byId('cpArea');
      area.addEventListener('pointerdown', event => { if (event.isPrimary === false) return; area.setPointerCapture(event.pointerId); this.drag(event); });   // (one finger picks)
      area.addEventListener('pointermove', event => { if (area.hasPointerCapture(event.pointerId)) this.drag(event); });
      area.addEventListener('keydown', event => {
        const step = (event.shiftKey ? .1 : .02), move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[event.key];
        if (!move) return;
        event.preventDefault();
        this.change([this.hsv[0], clamp(this.hsv[1] + move[0], 0, 1), clamp(this.hsv[2] + move[1], 0, 1)]);
      });
      byId('cpHue').addEventListener('input', event => this.change([Number(event.target.value), this.hsv[1], this.hsv[2]]));
      byId('cpHex').addEventListener('input', event => {
        const typed = event.target.value.trim().replace(/^#?/, '#');
        if (isHexColor(typed)) this.change(hexToHsv(typed.toLowerCase()), true);
      });
      byId('cpTheme').addEventListener('click', event => {
        const chip = event.target.closest('[data-hex]');
        if (chip) this.change(hexToHsv(chip.dataset.hex));
      });
      const pick = byId('cpPick');   // (the eyedropper: any colour on screen, where the browser has one)
      pick.hidden = !canPickScreenColour();
      byId('colorPopover').classList.toggle('has-pick', !pick.hidden);
      pick.innerHTML = uiIcon('pipette');
      pick.addEventListener('click', () => {
        const onInput = this.onInput;   // (the colour asked for: closed or opened for another one since, the pick is dropped)
        pickScreenColour().then(hex => { if (hex && onInput && this.onInput === onInput && byId('colorPopover').matches(':popover-open')) this.change(hexToHsv(hex)); });
      });
      byId('colorPopover').addEventListener('keydown', event => { if (event.key === 'Tab') { trapTab(byId('colorPopover'), event); event.stopPropagation(); return; } if (event.key !== 'Tab' && !event.ctrlKey && !event.metaKey && !['PageDown', 'PageUp', 'F5'].includes(event.key)) event.stopPropagation(); });   // (Esc closes the pop-over, not Settings; arrows move the picker, not the slides)
    },
  };
