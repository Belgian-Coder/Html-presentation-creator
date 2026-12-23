//@ Section 18: editorEffects, the Effect fields of the Element tab (an effect's declared settings).
//@ uses: ui, effects, runSafely, escapeHtml, clamp, editorGrid, editor, layoutPreview, stage, uiIcon, editorControls, editorCanvas, scaleThumbnailsNow, editorTools, deck, showToast (from 04-texts, 07-effects-registry, 03-helpers, 19c-grid, 17-editor-core-editor, 17-editor-layouts, 02-state, 03b-icons, 18-canvas-controls, 18-editor-canvas, 19-tools-animations-2, 03c-interface)
//@ where: editor-only
  /* ---- Effect settings (Element tab › Effect): the fields an effect declares in `settings` (section 7, EFFECT SETTINGS) ----
     Shown when the selected element is an effect, is inside one, or holds one as a direct child (a poll's list). A change
     runs the setting's write on the canvas in one undo step; the slide is then drawn again from the file. */
  /** The short explanation (ui key, shown behind the ⓘ) of a field that has no note of its own, by its key. */
  const FX_NOTES = { value: 'fx.note.value', clicks: 'fx.note.clicks', weeks: 'fx.note.weeks', zoom: 'fx.note.zoom', stagger: 'fx.note.stagger', best: 'fx.note.best', kind: 'fx.note.kind', chart: 'fx.note.chart', prefix: 'fx.note.affix', suffix: 'fx.note.affix', unit: 'fx.note.affix' };
  const editorEffects = {
    /** The effect with settings and its element for `element`: itself or the nearest one around it, else a direct child.
        `element` may be on the canvas or on a slide copy of the form view (section 20g): the slide is the section around it. */
    /** True when the element is an effect with a list that opens as a grid (its numbers: a double-click, the right-click menu and the touch bar's Numbers button open it). */
    hasGrid(element) {
      const found = this.find(element);
      return !!found && found.element.contains(element) && found.effect.settings.some(setting => setting.type === 'list' && setting.grid && !(setting.fromTable && this.linkedTable(found.element)));
    },
    /** The effect with settings for `element` and its element, or null. */
    find(element) {
      const scene = element && element.closest && element.closest('section.scene');
      if (!scene) return null;
      const withSettings = effects.filter(effect => effect.settings && effect.settings.length);
      for (let node = element; node && node !== scene; node = node.parentElement) {
        const effect = withSettings.find(item => node.matches(item.selector));
        if (effect) return { effect, element: node };
      }
      for (const child of element.children) {
        const effect = withSettings.find(item => child.matches(item.selector));
        if (effect) return { effect, element: child };
      }
      return null;
    },
    /** The Effect section of the Element tab ('' when the selection is no effect with settings): a Preview, then the fields in two groups
        (Content: texts and lists; Options: numbers, clicks, choices), each headed when both exist. The form view (`inForm`) has no Preview. */
    sectionHtml(element, inForm) {
      const found = this.find(element);
      if (!found) return '';
      const { effect, element: host } = found;
      const linked = this.linkedTable(host);   // (the table the numbers of this element come from: '' for none)
      let said = false;
      const groups = { content: '', options: '' };
      effect.settings.forEach(setting => {
        const value = runSafely('effect ' + effect.name + ' (setting ' + setting.key + ')', () => setting.read(host), null);
        if (value === null || value === undefined) return;
        const fed = !!(linked && setting.fromTable);   // (written from the table: shown, not typed)
        const attributes = ' data-fx-setting="' + escapeHtml(setting.key) + '"' + (fed ? ' readonly aria-readonly="true"' : '');
        let input;
        if (setting.type === 'list') {
          const grid = setting.grid && Object.assign({ min: setting.min, max: setting.max }, typeof setting.grid === 'function' ? setting.grid(host) : setting.grid);   // (the cells of a row; rows() reads it)
          input = '<textarea rows="' + clamp(value.length + 1, 3, 10) + '" spellcheck="false"' + attributes + ' data-fx-min="' + setting.min + '" data-fx-max="' + setting.max + '"' + (grid ? ' data-grid="' + escapeHtml(JSON.stringify(grid)) + '"' : '') + '>' + escapeHtml(value.join('\n')) + '</textarea>' +
            (grid && !fed ? editorGrid.buttonHtml(grid) : '');   // (Edit data…)
        } else if (setting.type === 'code') {   // (round 290: a box to paste code into: its lines and indents kept, never cut into rows)
          input = '<textarea class="fx-code-input" rows="4" spellcheck="false" wrap="off" placeholder="' + escapeHtml(ui('fx.set.codeReplacePlaceholder')) + '"' + attributes + '>' + escapeHtml(String(value)) + '</textarea>';
        } else if (setting.type === 'choice') {
          input = '<select' + attributes + '>' + setting.options(host).map(([optionValue, text]) =>
            '<option value="' + escapeHtml(optionValue) + '"' + (optionValue === String(value) ? ' selected' : '') + '>' + escapeHtml(text) + '</option>').join('') + '</select>';
        } else if (setting.type === 'number' || setting.type === 'clicks') {
          const step = setting.step || 1, slides = setting.type === 'number' && (setting.max - setting.min) / step <= 200;   // (a short range: a slider; else a stepper)
          input = '<input type="number" min="' + setting.min + '" max="' + setting.max + '" step="' + step + '" value="' + escapeHtml(String(value)) + '"' + attributes +
            (slides ? ' data-slider="' + setting.min + ',' + setting.max + ',' + setting.min + '"' : ' data-step-by="' + step + '"') + '>';
        } else {
          input = '<input type="text" value="' + escapeHtml(String(value)) + '"' + attributes + '>';
        }
        const note = setting.note || FX_NOTES[setting.key];
        let html = editor.field(setting.label, input, note ? ui(note) : '');
        if (fed && !said) {   // from table X, read-only, with Unlink (in the form view: its own button)
          said = true;
          html += '<p class="editor-note">' + escapeHtml(ui('data.linkedField', { name: linked })) + '</p><div class="editor-buttons"><button type="button" ' + (inForm ? 'data-form="unlink-table"' : 'data-action="data-unlink"') + ' data-ui="data.unlink"></button></div>';
        }
        // what the effect cannot use of the values (a negative slice of a donut): said under the field, never silently dropped
        const problems = setting.problems ? runSafely('effect ' + effect.name + ' (setting ' + setting.key + ')', () => setting.problems(host), []) : [];
        (problems || []).forEach(text => { html += '<p class="editor-note is-warning" data-fx-problem>' + escapeHtml(text) + '</p>'; });
        groups[['list', 'text', 'code'].includes(setting.type) ? 'content' : 'options'] += html;
      });
      const head = key => '<h5 class="editor-subhead">' + escapeHtml(ui(key)) + '</h5>';
      const both = groups.content && groups.options;
      return '<h4 data-ui="fx.set.section"></h4>' + (effect.hint ? '<p class="editor-note is-tip">' + escapeHtml(ui(effect.hint)) + '</p>' : '') + (inForm ? '' : this.previewHtml()) +
        (both ? head('fx.group.content') : '') + groups.content + (both ? head('fx.group.options') : '') + groups.options +
        (effect.actions && !inForm ? '<div class="editor-buttons">' + effect.actions.map(([action, label, tip]) => '<button data-action="' + escapeHtml(action) + '" data-ui="' + escapeHtml(label) + '"' + (tip ? ' data-ui-title="' + escapeHtml(tip) + '"' : '') + '></button>').join('') + '</div>' : '');   // (an effect's own buttons: the device's Screen picture or video…)
    },
    /** The Preview field: the Play effect button and, while it plays, the slide in a small box (layoutPreview, section 17, plays it). */
    previewHtml() {
      const on = this.playing;
      return '<div class="editor-field fx-preview"><span>' + escapeHtml(ui('fx.previewLabel')) + '</span>' +
        '<div class="fx-preview-box"' + (on ? '' : ' hidden') + '><div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div></div>' +
        '<button type="button" class="fx-play" data-action="fx-play" aria-pressed="' + on + '">' + uiIcon('play') + '<span class="fx-when-off">' + escapeHtml(ui('fx.play')) + '</span>' + uiIcon('stop') + '<span class="fx-when-on">' + escapeHtml(ui('fx.stop')) + '</span></button>' +
        '<small>' + escapeHtml(ui('fx.previewNote')) + '</small></div>';
    },
    playing: false,   // the Preview is on: it starts again after every redraw of the panel, so it follows the changes made
    /** After the panel (or the form view's effect fields) is drawn (editorControls.upgrade): the Preview goes on or ends, and each list field becomes rows. */
    upgrade(body) {
      const preview = body.querySelector('.fx-preview');
      if (preview && this.playing) this.startPreview(preview);
      else if (!body.closest('.editor-form')) this.endPreview();   // (the form has no Preview: the one of the panel goes on)
      body.querySelectorAll('textarea[data-fx-setting]:not(.fx-code-input)').forEach(area => this.rows(area));
    },
    /** The Play effect button: the slide plays in the box (pressed again: stops). */
    togglePlay(button) {
      this.playing = !this.playing;
      if (this.playing) this.startPreview(button.closest('.fx-preview')); else this.endPreview();
    },
    /** Plays the selected slide (as edited so far) in the Preview box: its effects and its clicks, round after round. */
    startPreview(preview) {
      const box = preview.querySelector('.fx-preview-box'), stage = box.querySelector('.editor-thumb-stage');
      layoutPreview.stop();
      box.hidden = false;
      stage.replaceChildren(editorCanvas.stillCopyOf(editor.selected, editor.modelAssets()));
      scaleThumbnailsNow(box);
      layoutPreview.remember(box, editor.selected);
      layoutPreview.start(box);
      preview.querySelector('.fx-play').setAttribute('aria-pressed', 'true');
    },
    /** The Preview stops and its box closes (nothing runs any more). */
    endPreview() {
      this.playing = false;
      const box = layoutPreview.button;
      if (!box || !box.classList.contains('fx-preview-box')) return;
      layoutPreview.stop();
      box.hidden = true;
      const play = box.parentElement.querySelector('.fx-play');
      if (play) play.setAttribute('aria-pressed', 'false');
    },
    /** A list field as rows: a grip (drag, or Alt+↑ ↓ in a row), the line, a remove button, and Add row under them. A list with a shape
        (data-grid: label and value, name | note | place, ...) shows each row as separate cells, a number cell as a number field.
        The textarea stays, hidden: it holds the lines and takes the change, so undo, the grid window and the limits work as before. */
    rows(area) {
      const field = area.closest('.editor-field'), name = field.firstElementChild.textContent, lines = area.value.split('\n');
      const spec = area.dataset.grid ? JSON.parse(area.dataset.grid) : null;
      const cells = lines.map(line => (spec ? editorGrid.split(line, spec).cells : [line])), columns = spec ? editorGrid.columnsOf(spec, cells.map(row => row.length)) : 1;
      const locked = area.readOnly, min = Number(area.dataset.fxMin), max = Number(area.dataset.fxMax);
      const headOf = column => (spec ? editorGrid.headOf(spec, column) : '');
      const cell = (value, at, column) => {   // (a number cell only while it holds a plain number: "12%" stays text, nothing is lost)
        const number = spec && (spec.numbers || []).includes(column) && /^(-?\d+(\.\d+)?)?$/.test(value), head = headOf(column);
        const choices = spec && spec.choices && spec.choices[column];   // (a cell picked from a list: [value, text] pairs; a value not in it is kept as its own choice)
        if (choices) {
          const list = choices.some(([option]) => option === value) ? choices : choices.concat([[value, value]]);
          return '<select data-fx-row="' + at + '" data-fx-cell="' + column + '" aria-label="' + escapeHtml(head ? ui('fx.row.cell', { name, n: at + 1, head }) : ui('fx.row.label', { name, n: at + 1 })) + '"' + (locked ? ' disabled' : '') + '>' +
            list.map(([option, text]) => '<option value="' + escapeHtml(option) + '"' + (option === value ? ' selected' : '') + '>' + escapeHtml(text) + '</option>').join('') + '</select>';
        }
        return '<input type="' + (number ? 'number" step="any" inputmode="decimal' : 'text" spellcheck="false') + '" data-fx-row="' + at + '" data-fx-cell="' + column + '" value="' + escapeHtml(value) + '"' + (head ? ' placeholder="' + escapeHtml(head) + '"' : '') +
          ' aria-label="' + escapeHtml(head ? ui('fx.row.cell', { name, n: at + 1, head }) : ui('fx.row.label', { name, n: at + 1 })) + '"' + (locked ? ' readonly' : '') + '>';
      };
      const widths = columns > 1 ? 'minmax(0, 1.6fr) repeat(' + (columns - 1) + ', minmax(0, 1fr))' : 'minmax(0, 1fr)';
      const names = columns > 1 ? Array.from({ length: columns }, (x, column) => headOf(column)) : [];   // (the column names, once above the rows)
      const heads = names.some(Boolean) ? '<div class="fx-heads" aria-hidden="true">' + (locked ? '' : '<span class="fx-grip" style="visibility: hidden"></span>') + '<span class="fx-cells" style="grid-template-columns: ' + widths + '">' + names.map(head => '<span>' + escapeHtml(head) + '</span>').join('') + '</span>' +
        (locked ? '' : '<button type="button" class="is-icon" tabindex="-1" disabled style="visibility: hidden"></button>') + '</div>' : '';
      const row = (line, at) => '<div class="fx-row" role="listitem">' + (locked ? '' : '<span class="fx-grip" title="' + escapeHtml(ui('editor.dragReorder')) + '">' + uiIcon('grip') + '</span>') +
        '<span class="fx-cells" style="grid-template-columns: ' + widths + '">' + Array.from({ length: columns }, (x, column) => cell(line[column] || '', at, column)).join('') + '</span>' +
        (locked ? '' : '<button type="button" class="is-icon" data-fx-remove="' + at + '" aria-label="' + escapeHtml(ui('fx.row.remove', { n: at + 1 })) + '" title="' + escapeHtml(ui('fx.row.removeTip')) + '"' + (lines.length <= min ? ' disabled' : '') + '>' + uiIcon('close') + '</button>') + '</div>';
      const box = document.createElement('div');
      box.className = 'fx-rows';
      box.setAttribute('role', 'list');
      box.setAttribute('aria-label', name);
      box.innerHTML = heads + cells.map(row).join('') + (locked ? '' : '<button type="button" class="fx-add"' + (lines.length >= max ? ' disabled' : '') + '>' + uiIcon('plus') + '<span>' + escapeHtml(ui('fx.row.add')) + '</span></button>');
      area.hidden = true;
      area.after(box);
      const values = () => Array.from(box.querySelectorAll('.fx-row')).map(item => {   // (the lines the rows make: the same text format as before)
        const inputs = Array.from(item.querySelectorAll('input, select')).map(input => input.value);
        return spec ? editorGrid.join({ cells: inputs }, spec) : inputs[0];
      });
      const commit = list => { area.value = list.join('\n'); area.dispatchEvent(new Event('change', { bubbles: true })); };
      const move = (from, to) => { const list = values(); list.splice(to, 0, list.splice(from, 1)[0]); commit(list); };
      box.addEventListener('input', event => { area.value = values().join('\n'); event.stopPropagation(); });
      box.addEventListener('change', event => { event.stopPropagation(); commit(values()); });
      box.addEventListener('mousedown', event => { if (event.target.closest('[data-fx-remove], .fx-add')) event.preventDefault(); });   // (a typed field keeps the focus, so the panel is not drawn again under this click)
      box.addEventListener('click', event => {
        const remove = event.target.closest('[data-fx-remove]');
        if (remove) commit(values().filter((value, at) => at !== Number(remove.dataset.fxRemove)));
        else if (event.target.closest('.fx-add')) { const list = values(); commit(list.concat(list[list.length - 1])); }   // (a copy of the last line: it shows how a line is written)
      });
      box.addEventListener('keydown', event => {
        const at = Number(event.target.dataset.fxRow);
        if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key) || Number.isNaN(at)) return;
        event.preventDefault();
        const to = at + (event.key === 'ArrowUp' ? -1 : 1);
        if (to >= 0 && to < lines.length) move(at, to);
      });
      box.addEventListener('pointerdown', event => {   // the grip: the row lifts and drops where the line shows (editorTools.dragRow, one helper for every list row)
        const grip = event.target.closest('.fx-grip');
        if (!grip || event.button !== 0) return;
        event.preventDefault();
        editorTools.dragRow(event, grip.closest('.fx-row'), Array.from(box.querySelectorAll('.fx-row')), move);
      });
    },
    /** The name of the data table whose numbers the effect's element shows ('' when it is not linked). */
    linkedTable(host) {
      const linked = host && host.closest ? host.closest('[data-from-table]') : null;
      return linked ? linked.getAttribute('data-from-table') : '';
    },
    /** A field changed: the value is checked, then written by its setting (one undo step) and the slide drawn again.
        `element`: the effect's element on the canvas (the form view, section 20g); else the selection's. */
    apply(input, element) {
      const found = this.find(element || editorCanvas.selected);
      const setting = found && found.effect.settings.find(item => item.key === input.dataset.fxSetting);
      const paste = input.dataset.gridPaste ? JSON.parse(input.dataset.gridPaste) : null;   // (a grid paste: its header names go with the rows, in the same undo step)
      delete input.dataset.gridPaste;
      const decimal = input.dataset.gridDecimal || '';   // (a grid's Write numbers as 1.234,5: the deck setting, in the same undo step)
      delete input.dataset.gridDecimal;
      if (!setting) return;
      if (setting.fromTable && this.linkedTable(found.element)) { showToast(ui('data.linkedField', { name: this.linkedTable(found.element) })); editor.renderPanel(); return; }   // (the table writes these lines)
      let value = input.value;
      if (setting.type === 'number' || setting.type === 'clicks') {
        const number = parseFloat(value);
        if (!Number.isFinite(number)) { showToast(editorCanvas.badNumberText()); editor.renderPanel(); return; }
        value = clamp((setting.step || 1) < 1 ? Math.round(number * 100) / 100 : Math.round(number), setting.min, setting.max);
      } else if (setting.type === 'list') {
        value = String(value).split('\n').map(line => line.trim()).filter(Boolean);
        if (value.length < setting.min) { showToast(ui('fx.set.tooFew', { min: setting.min })); editor.renderPanel(); return; }
        if (value.length > setting.max) { showToast(ui('fx.set.tooMany', { max: setting.max })); value = value.slice(0, setting.max); }
      } else if (setting.type === 'code') {
        value = String(value).replace(/\r\n?/g, '\n').replace(/\s+$/, '');   // (the indent of the first line stays)
      } else {
        value = String(value).trim();
      }
      const before = runSafely('effect ' + found.effect.name + ' (setting ' + setting.key + ')', () => setting.read(found.element), null);
      if (!paste && !decimal && JSON.stringify(before) === JSON.stringify(value)) { editor.renderPanel(); return; }   // nothing changed: no undo step
      editorCanvas.change(() => runSafely('effect ' + found.effect.name + ' (setting ' + setting.key + ')', () => { setting.write(found.element, value); if (decimal) editor.model.getElementById('deck').setAttribute('data-decimal', decimal); if (paste && setting.afterPaste) setting.afterPaste(found.element, paste); }), { rerender: true });
    },
  };
