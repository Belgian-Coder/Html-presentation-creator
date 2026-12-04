//@ Section 13: colorPicker, the colour picker of Settings (a square for saturation and brightness, a hue slider, a hex field and the theme's own colours).
//@ uses: byId, clamp, colorSettings, hexToHsv, hsvToHex, isHexColor (from 02-state, 03-helpers, 13-settings)
//@ where: shared
  /* ===========================================================================
     COLOUR PICKER: one pop-over (markup/settings.html #colorPopover, a browser "popover": it closes on Esc or a click outside) shared by the
     swatches of Settings and the accent of the palette suggestions. open(chip, hex, onInput) shows it under the chip; onInput(hex) gets every change.
     =========================================================================== */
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
      area.addEventListener('pointerdown', event => { area.setPointerCapture(event.pointerId); this.drag(event); });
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
      byId('colorPopover').addEventListener('keydown', event => { if (event.key !== 'Tab' && !event.ctrlKey && !event.metaKey && !['PageDown', 'PageUp', 'F5'].includes(event.key)) event.stopPropagation(); });   // (Esc closes the pop-over, not Settings; arrows move the picker, not the slides)
    },
  };
