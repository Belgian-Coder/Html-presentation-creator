//@ Section 19e: editorFormula, the Formula window (Insert › Formula, double-click a formula): LaTeX typed, a live preview, the formula written as MathML.
//@ uses: latexToMathml, editor, editorCanvas, editorLayers, editorTouch, escapeHtml, ui (from 19e-formula-latex, 17-editor-core-editor, 18-editor-canvas, 20-editor-extras, 03-helpers, 04-texts, 20f-editor-touch-start)
//@ where: editor-only
  /* ===========================================================================
     19e. FORMULA WINDOW (Insert › Formula…)
       The source is kept on the element, so the formula can be changed again:
         <div class="formula is-free" data-formula="\frac{a}{b}" data-no-edit
              style="--x; --y; --w; --formula-size: 64px"><math display="block">…</math></div>
       The MathML is plain markup in the slide: the browser draws it (no script at run time), in the
       theme's colour and font (css/05). No aria-label: a screen reader reads the MathML itself, in the listener's
       language (English words from latexToMathml would be wrong in a Dutch or French deck).
       data-no-edit: no typing on the slide, no translation, no find and replace in it.
     =========================================================================== */
  const editorFormula = {
    SIZES: [['editor.formulaSizeSmall', 40], ['editor.formulaSizeMedium', 64], ['editor.formulaSizeLarge', 96], ['editor.formulaSizeHuge', 140]],
    EXAMPLES: [['a/b', '\\frac{a}{b}'], ['x²', 'x^{2}'], ['xᵢ', 'x_{i}'], ['√x', '\\sqrt{x}'], ['ⁿ√x', '\\sqrt[n]{x}'], ['∑', '\\sum_{i=1}^{n}'], ['∫', '\\int_{a}^{b}'],
      ['( )', '\\left( \\right)'], ['[ ]', '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'], ['α', '\\alpha'], ['π', '\\pi'], ['±', '\\pm'], ['×', '\\times'], ['≤', '\\leq'], ['≠', '\\neq'], ['∞', '\\infty'], ['abc', '\\text{}']],
    START: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    pending: null,   // the formula to insert: { source, size } (editorTools.freeBlockHtml asks for its element)
    target: null,    // the formula being changed (null: a new one)

    /** Opens the window: a new formula (no element) or the given formula, its source ready to change. */
    open(element) {
      editorCanvas.finishTyping();
      this.target = element && element.matches('.formula') ? element : null;
      const source = this.target ? this.target.getAttribute('data-formula') || '' : this.START;
      const size = this.target ? this.sizeOf(this.target) : 64;
      const dialog = editor.openDialog(ui(this.target ? 'editor.formulaEditTitle' : 'editor.formulaTitle'), { icon: 'text' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="formula-box">' +
        '<label class="editor-field"><span>' + escapeHtml(ui('editor.formulaSource')) + '</span><textarea class="formula-source" rows="3" spellcheck="false" autocomplete="off" aria-describedby="formulaHelp"></textarea></label>' +
        '<p class="editor-note is-tip" id="formulaHelp">' + escapeHtml(ui('editor.formulaHelp')) + '</p>' +
        '<div class="formula-examples" role="group" aria-label="' + escapeHtml(ui('editor.formulaExamples')) + '">' +
          this.EXAMPLES.map(([label, code]) => '<button type="button" data-formula-snippet="' + escapeHtml(code) + '" title="' + escapeHtml(code) + '">' + escapeHtml(label) + '</button>').join('') + '</div>' +
        '<div class="formula-preview" aria-live="polite"></div><ul class="formula-errors" role="status"></ul>' +
        '<div class="editor-row">' + editor.field('editor.formulaSize', '<select class="formula-size">' + this.sizeOptions(size) + '</select>') + '</div>' +
        '<div class="editor-buttons"><button type="button" class="is-primary formula-ok">' + escapeHtml(ui(this.target ? 'editor.formulaApply' : 'editor.formulaInsert')) + '</button></div></div>';
      editor.markFieldRows(grid);   // (the size row is a row of fields: it wraps in a narrow window)
      const field = grid.querySelector('.formula-source');
      field.value = source;
      const preview = () => this.showPreview(grid, field.value);
      field.addEventListener('input', preview);
      field.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); this.finish(field.value, Number(grid.querySelector('.formula-size').value)); } });
      grid.querySelector('.formula-examples').addEventListener('click', event => {
        const button = event.target.closest('[data-formula-snippet]');
        if (button) { this.putAtCursor(field, button.getAttribute('data-formula-snippet')); preview(); }
      });
      grid.querySelector('.formula-ok').addEventListener('click', () => this.finish(field.value, Number(grid.querySelector('.formula-size').value)));
      preview();
      if (!editorTouch.on) setTimeout(() => { field.focus(); field.select(); }, 0);   // (after the window's own first focus)
    },
    /** The size choices, the current one selected (a size set otherwise is kept as its own choice). */
    sizeOptions(current) {
      const sizes = this.SIZES.some(([, px]) => px === current) ? this.SIZES : this.SIZES.concat([[null, current]]);
      return sizes.map(([label, px]) => '<option value="' + px + '"' + (px === current ? ' selected' : '') + '>' + escapeHtml(label ? ui(label) : px + ' px') + '</option>').join('');
    },
    /** A formula's size in slide pixels (64 when none is set). */
    sizeOf(element) { return Math.round(parseFloat(element.style.getPropertyValue('--formula-size')) || 64); },
    /** Puts a piece of LaTeX where the cursor is (in place of the selected text) and selects its first empty or example part. */
    putAtCursor(field, code) {
      const start = field.selectionStart, end = field.selectionEnd;
      field.setRangeText(code, start, end, 'end');
      const inside = code.indexOf('{}');   // (\text{}: the cursor goes between the braces)
      if (inside >= 0) field.setSelectionRange(start + inside + 1, start + inside + 1);
      field.focus();
    },
    /** Draws the preview and lists what could not be read. */
    showPreview(grid, source) {
      const result = latexToMathml(source);
      grid.querySelector('.formula-preview').innerHTML = result.html;
      grid.querySelector('.formula-errors').innerHTML = result.errors.map(error => '<li>' + escapeHtml(ui('editor.formulaError.' + error.code, { text: error.text })) + '</li>').join('');
      grid.querySelector('.formula-ok').disabled = !source.trim();
    },
    /** OK: writes the formula into the element it came from, or inserts a new one (one undo step). */
    finish(source, size) {
      if (!source.trim()) return;
      const element = this.target;
      this.target = null;
      editor.closeDialog();
      if (element) {
        if (element.isConnected && !editorLayers.refuses([element])) editorCanvas.change(() => { this.write(element, source); this.setSize(element, size); });
        return;
      }
      this.pending = { source, size };
      editorCanvas.insertBlock('formula');
      this.pending = null;
    },
    /** The new element for a formula (editorTools.freeBlockHtml asks; the place comes from it). */
    blockHtml(position) {
      if (!this.pending) return '';
      const holder = document.createElement('div');
      holder.className = 'formula is-free';
      holder.setAttribute('style', position);
      this.write(holder, this.pending.source);
      this.setSize(holder, this.pending.size);
      return holder.outerHTML;
    },
    /** Writes the source and the MathML into a formula element (a screen reader reads the MathML: no English label over it). */
    write(element, source) {
      const result = latexToMathml(source);
      element.setAttribute('data-formula', source);
      element.removeAttribute('role');   // (role="math" with an aria-label hid the MathML from a screen reader)
      element.removeAttribute('aria-label');
      element.setAttribute('data-no-edit', '');
      element.innerHTML = result.html;
    },
    /** The formula's size (its --formula-size; 64 px is the default and is not written). */
    setSize(element, size) {
      if (size > 0 && size !== 64) element.style.setProperty('--formula-size', size + 'px');
      else element.style.removeProperty('--formula-size');
    },
    /** The Element tab part of a formula: Change the formula…, and its size. */
    panelHtml(element) {
      return '<div class="editor-buttons"><button data-action="edit-formula" data-ui="editor.formulaEdit"></button></div>' +
        editor.field('editor.formulaSize', '<select data-tool-field="formulaSize">' + this.sizeOptions(this.sizeOf(element)) + '</select>');
    },
  };
