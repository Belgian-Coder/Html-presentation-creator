//@ Section 17: editorCues (the Slide tab's Production cues: a form of one row per cue, with the lines as text under Edit as text), cueFormRow and cueFormLine (a cue line to the form's fields and back).
//@ uses: editor, editorSpeakers, productionCues, escapeHtml, stepsOf, parseJsonOr (from 17-editor-core-editor, 17-editor-routes, 10-speakers-cues, 03-helpers)
//@ where: editor-only
  /* ---- Production cues in the editor (`productionCues` in section 10 says what the file means) ----
     Round 298: the Slide tab shows one row per cue (Kind, Text, When, Stand by); each change writes the same data-cues line
     ("Sound: intro music | at click 2 | stand by 1 slide before"), parts the form has no field for ("nl = Geluid: …") are kept as
     they are. Edit as text shows the lines themselves. The Role field gives the speaker of the slide a role for the broadcast
     overlay (data-speaker-roles on #deck, JSON name -> role). Each change is one undo step. */
  /** The kinds the form offers (another kind written by hand is offered too); '' is a cue without a kind. */
  const CUE_FORM_KINDS = ['Sound', 'Light', 'Video', 'Lower third', 'Overlay', 'Demo', 'Camera', 'Stage'];

  /** One cue line as the form's fields: { kind ('' none), text, when ('start', 'click' or 'end'), click, standN (0: no stand by), standUnit ('click' or 'slide'), extra: [parts kept as written] }. */
  function cueFormRow(line) {
    const parts = String(line || '').split('|').map(part => part.trim());
    const row = { kind: '', text: parts[0] || '', when: 'start', click: 1, standN: 1, standUnit: 'click', extra: [] };
    const first = /^([^:]{1,24}):\s*(.*)$/.exec(parts[0] || '');
    const clock = first && /\d$/.test(first[1]) && /^[0-5]\d(?![\d%])/.test((parts[0] || '').slice(first[1].length + 1));   // ("Break at 14:30")
    if (first && !clock && /\p{L}/u.test(first[1]) && !first[1].includes('//') && !first[2].startsWith('//')) { row.kind = first[1].trim(); row.text = first[2].trim(); }
    parts.slice(1).forEach(part => {
      let match;
      if (/^at\s+start$/i.test(part)) row.when = 'start';
      else if (/^at\s+end$/i.test(part)) row.when = 'end';
      else if ((match = /^at\s+click\s+(\d{1,3})$/i.exec(part))) { row.when = 'click'; row.click = Number(match[1]); }
      else if (/^no\s+stand[ -]?by$/i.test(part)) row.standN = 0;
      else if ((match = /^stand[ -]?by\s+(\d{1,2})\s+(slide|click|step)s?(?:\s+before)?$/i.exec(part))) { row.standN = Number(match[1]); row.standUnit = match[2].toLowerCase() === 'slide' ? 'slide' : 'click'; }
      else if (part) row.extra.push(part);   // (a translation "nl = …", or a part the form cannot show: written back as it was)
    });
    return row;
  }
  /** The cue line of the form's fields (cueFormRow's shape): "Kind: text | at click 2 | stand by 1 slide before", with the kept parts after it. */
  function cueFormLine(row) {
    const kind = String(row.kind || '').replace(/[|:\n]/g, ' ').replace(/\s+/g, ' ').trim(), text = String(row.text || '').replace(/[|\n]/g, ' ').replace(/\s+/g, ' ').trim();
    const click = Math.max(1, Math.min(999, Math.round(Number(row.click)) || 1)), stand = Math.max(0, Math.min(99, Math.round(Number(row.standN)) || 0));
    const when = row.when === 'end' ? 'at end' : row.when === 'click' ? 'at click ' + click : 'at start';
    const standBy = stand ? 'stand by ' + stand + ' ' + (row.standUnit === 'slide' ? 'slide' : 'click') + (stand === 1 ? '' : 's') + ' before' : 'no stand by';
    return [kind ? kind + ': ' + text : text, when, standBy].concat(row.extra || []).join(' | ');
  }

  /** The line after the form's fields (strings from the controls) were applied to `line`: a line the fields still describe is kept byte for byte; a changed When or Stand by drops the kept parts that said the old one. */
  function cueFormMerge(line, fields) {
    const old = cueFormRow(line), next = Object.assign({}, old, fields), number = value => Number(value) || 0;
    const sameWhen = next.when === old.when && (next.when !== 'click' || number(next.click) === number(old.click));
    const sameStand = number(next.standN) === number(old.standN) && (!number(next.standN) || next.standUnit === old.standUnit);
    if (line && sameWhen && sameStand && next.kind === old.kind && next.text === old.text) return line;
    if (!sameWhen) next.extra = next.extra.filter(part => !/^at\s/i.test(part));
    if (!sameStand) next.extra = next.extra.filter(part => !/^(no\s+)?stand/i.test(part));
    return cueFormLine(next);
  }

  const editorCues = {
    /** The Slide tab's fields: one row per cue, + Add a cue, a line that says whether every cue is understood, the lines as text, and the role of the speaker in force (none without one). */
    fieldHtml(scene) {
      const text = scene.getAttribute('data-cues') || '', lines = this.lines(text), cues = productionCues.parse(text), notes = [], steps = stepsOf(scene);
      cues.forEach((cue, at) => {
        cue.problems.forEach(problem => notes.push(ui('editor.slideCuesProblem', { line: at + 1, problem: ui(problem.key, { part: problem.part }) })));
        if (typeof cue.click === 'number' && cue.click > steps) notes.push(ui('editor.slideCuesClick', { line: at + 1, click: cue.click, steps }));
      });
      const name = scene.hasAttribute('data-backup') ? '' : editorSpeakers.inForce(scene);
      const status = !lines.length ? '' : notes.length ? '<p class="editor-note is-warning cue-form-status">' + notes.map(escapeHtml).join(' · ') + '</p>'
        : '<p class="editor-note cue-form-status is-ok">' + escapeHtml(ui(lines.length === 1 ? 'cues.formOkOne' : 'cues.formOk', { count: lines.length })) + '</p>';
      return '<div class="editor-field cue-form" role="group" aria-label="' + escapeHtml(ui('editor.slideCues')) + '"><span>' + escapeHtml(ui('editor.slideCues')) + '</span>' +
        lines.map((line, at) => this.rowHtml(cueFormRow(line), at, steps)).join('') +
        '<button type="button" class="cue-form-add" data-cue-add="1"' + (lines.length ? '' : ' data-cue-first="1"') + '>' + escapeHtml(ui('cues.formAdd')) + '</button>' + status +
        '<small>' + escapeHtml(ui('cues.formNote')) + '</small>' +
        '<details class="cue-form-text"' + (notes.length ? ' open' : '') + '><summary>' + escapeHtml(ui('cues.formAsText')) + '</summary>' +
        editor.field('cues.formTextLabel', '<textarea rows="4" spellcheck="false" data-slide-field="cues" placeholder="' + escapeHtml(ui('editor.slideCuesPlaceholder')) + '">' + escapeHtml(text) + '</textarea>', ui('editor.slideCuesNote')) + '</details></div>' +
        (name ? editor.field('editor.speakerRole', '<input data-slide-field="speakerRole" maxlength="80" autocomplete="off" value="' + escapeHtml(typeof this.rolesOf()[name] === 'string' ? this.rolesOf()[name] : '') + '" placeholder="' + escapeHtml(ui('editor.speakerRolePlaceholder')) + '">', ui('editor.speakerRoleNote', { name })) : '');
    },
    /** The cue lines of a data-cues text (blank lines left out). */
    lines(text) { return String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean); },
    /** One row of the form: Kind, Text, When (and the click), Stand by (and how many), and × to remove it. */
    rowHtml(row, at, steps) {
      const option = (value, label, chosen) => '<option value="' + escapeHtml(value) + '"' + (chosen ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const kinds = CUE_FORM_KINDS.concat(row.kind && !CUE_FORM_KINDS.some(kind => kind.toLowerCase() === row.kind.toLowerCase()) ? [row.kind] : []);
      const kindOf = kinds.find(kind => kind.toLowerCase() === row.kind.toLowerCase()) || '';
      const overlay = productionCues.LOWER_THIRD.test(kindOf), part = (name, label) => ' data-cue-part="' + name + '" aria-label="' + escapeHtml(ui(label)) + '"';
      const stand = row.standN ? row.standUnit : 'none';
      return '<div class="cue-form-row" data-cue-row="' + at + '">' +
        '<select' + part('kind', 'cues.formKind') + '>' + kinds.map(kind => option(kind, kind, kind === kindOf)).join('') + option('', ui('cues.formOther'), !kindOf) + '</select>' +
        '<input' + part('text', 'cues.formText') + (at === 0 ? ' data-cue-first="1"' : '') + ' maxlength="200" autocomplete="off" value="' + escapeHtml(row.text) + '" placeholder="' + escapeHtml(ui(overlay ? 'cues.formTextOverlay' : 'cues.formTextHint')) + '">' +
        '<select' + part('when', 'cues.formWhen') + '>' + option('start', ui('cues.formAtStart'), row.when === 'start') + option('click', ui('cues.formAtClick'), row.when === 'click') + option('end', ui('cues.formAtEnd'), row.when === 'end') + '</select>' +
        '<input type="number" min="1" max="' + Math.max(1, steps || 1) + '"' + part('click', 'cues.formClick') + ' value="' + row.click + '"' + (row.when === 'click' ? '' : ' hidden') + '>' +
        '<select' + part('stand', 'cues.formStand') + '>' + option('click', ui('cues.formStandClicks'), stand === 'click') + option('slide', ui('cues.formStandSlides'), stand === 'slide') + option('none', ui('cues.formStandNone'), stand === 'none') + '</select>' +
        '<input type="number" min="1" max="20"' + part('standN', 'cues.formStandN') + ' value="' + (row.standN || 1) + '"' + (row.standN ? '' : ' hidden') + '>' +
        '<button type="button" class="cue-form-remove" data-cue-remove="' + at + '" title="' + escapeHtml(ui('cues.formRemove')) + '" aria-label="' + escapeHtml(ui('cues.formRemove')) + '">×</button></div>';
    },
    /** A field of a row changed: that row's line is written again from its fields (a new row with no words yet waits), as ONE undo step. */
    fromForm(input, scene) {
      const element = input.closest('[data-cue-row]'), at = Number(element.getAttribute('data-cue-row')), lines = this.lines(scene.getAttribute('data-cues'));
      const value = name => { const control = element.querySelector('[data-cue-part="' + name + '"]'); return control ? control.value : ''; };
      const row = { kind: value('kind'), text: value('text'), when: value('when'), click: value('click'), standUnit: value('stand') === 'slide' ? 'slide' : 'click', standN: value('stand') === 'none' ? 0 : value('standN') };
      const show = (name, on) => { const control = element.querySelector('[data-cue-part="' + name + '"]'); if (control) control.hidden = !on; };
      show('click', row.when === 'click'); show('standN', !!row.standN);
      if (at >= lines.length && !row.text.trim() && !productionCues.LOWER_THIRD.test(row.kind) && !productionCues.DEMO.test(row.kind)) return;   // (a new row is written once it has words)
      lines[Math.min(at, lines.length)] = cueFormMerge(at < lines.length ? lines[at] : '', row);
      this.assign(scene, lines.join('\n'));
    },
    /** + Add a cue: a new row (written once it has words), the keyboard in its Text field. */
    addRow(button) {
      const form = button.closest('.cue-form'), at = form.querySelectorAll('[data-cue-row]').length, scene = editor.selected;
      if (form.querySelector('[data-cue-row="' + at + '"]') || !scene) return;
      button.insertAdjacentHTML('beforebegin', this.rowHtml(cueFormRow('Sound: '), at, stepsOf(scene)));
      const text = form.querySelector('[data-cue-row="' + at + '"] [data-cue-part="text"]');
      if (text) text.focus();
    },
    /** × on a row: that cue is taken off the slide, as ONE undo step. */
    removeRow(button, scene) {
      const at = Number(button.getAttribute('data-cue-remove')), lines = this.lines(scene.getAttribute('data-cues'));
      if (at >= lines.length) { button.closest('[data-cue-row]').remove(); return; }   // (a new row with no words: nothing was written)
      lines.splice(at, 1);
      this.assign(scene, lines.join('\n'));
    },
    /** The roles written on the editor's file: { name: role }. */
    rolesOf() {
      const roles = parseJsonOr(editor.model.getElementById('deck').getAttribute('data-speaker-roles'), null);
      return roles && typeof roles === 'object' && !Array.isArray(roles) ? roles : {};
    },
    /** Gives `scene` the cues in `text` (blank lines and doubled spaces tidied; '' takes them off), as ONE undo step. */
    assign(scene, text) {
      const value = String(text || '').split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 40).join('\n').slice(0, 4000);
      if (value === (scene.getAttribute('data-cues') || '')) { editor.renderPanel(); return; }
      editor.edit(() => { if (value) scene.setAttribute('data-cues', value); else scene.removeAttribute('data-cues'); }, { node: scene });
      editor.renderPanel();   // (what is wrong in the lines is noted again)
    },
    /** Gives the speaker in force on `scene` the role `text` ('' takes it off), as ONE undo step. */
    assignRole(scene, text) {
      const name = editorSpeakers.inForce(scene), role = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!name || role === (this.rolesOf()[name] || '')) { editor.renderPanel(); return; }
      editor.edit(() => {
        const roles = Object.assign({}, this.rolesOf());
        if (role) roles[name] = role; else delete roles[name];
        const deckElement = editor.model.getElementById('deck');
        if (Object.keys(roles).length) deckElement.setAttribute('data-speaker-roles', JSON.stringify(roles)); else deckElement.removeAttribute('data-speaker-roles');
      });
    },
  };
  /* The form's + Add a cue and × buttons (no data-action: Find an action lists the cues once, as Production cues…). */
  document.addEventListener('click', event => {
    const button = event.target.closest && event.target.closest('.cue-form [data-cue-add], .cue-form [data-cue-remove]');
    if (!button || !editor.selected) return;
    if (button.hasAttribute('data-cue-add')) editorCues.addRow(button); else editorCues.removeRow(button, editor.selected);
  });
