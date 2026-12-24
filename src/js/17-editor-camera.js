//@ Section 17: editorCamera (the Slide tab's Camera in OBS: the talk's place, size, shape and frame, and this slide's own place; data-cam).
//@ uses: editor, ui, escapeHtml, cameraPlaceOf, CAMERA_PLACES, CAMERA_SIZES, CAMERA_SHAPES, CAMERA_FRAMES
//@ where: editor-only
  const editorCamera = {
    /** The fields: this slide's place (or as the whole talk), then the talk's place, size, shape and frame. */
    fieldHtml(scene) {
      const talk = editor.model.getElementById('deck').getAttribute('data-cam'), own = scene.getAttribute('data-cam') || '', now = cameraPlaceOf(talk);
      const select = (field, values, chosen, label, first) => editor.field(label, '<select data-slide-field="' + field + '">' + (first ? '<option value="">' + escapeHtml(ui(first)) + '</option>' : '') +
        values.map(value => '<option value="' + value + '"' + (value === chosen ? ' selected' : '') + '>' + escapeHtml(ui('obs.word.' + value)) + '</option>').join('') + '</select>');
      const places = [now.place, own].filter(Boolean), corner = places.some(place => /^(top|bottom)-/.test(place)), boxed = corner || places.some(place => place.startsWith('beside'));
      return '<details class="editor-more-text" data-more="slideCamera"' + (own ? ' open' : '') + '><summary>' + escapeHtml(ui('editor.camera')) + '</summary>' +
        select('camSlide', CAMERA_PLACES, own, 'editor.cameraSlide', 'editor.cameraAsTalk') +
        select('camTalk', CAMERA_PLACES, now.place, 'editor.cameraTalk') +
        (corner ? select('camSize', CAMERA_SIZES, now.size, 'editor.cameraSize') : '') +
        (boxed ? select('camShape', CAMERA_SHAPES, now.shape, 'editor.cameraShape') : '') +
        (boxed ? select('camFrame', CAMERA_FRAMES, now.frame, 'editor.cameraFrame') : '') +
        '<p class="editor-note">' + escapeHtml(ui('editor.cameraNote')) + '</p></details>' + this.zoomHtml(scene);
    },
    /** Zoom on each click: the talk's switch, and this slide left out (data-auto-zoom). */
    zoomHtml(scene) {
      const on = editor.model.getElementById('deck').getAttribute('data-auto-zoom') === 'on', off = scene.getAttribute('data-auto-zoom') === 'off';
      const select = (field, label, choices, chosen) => editor.field(label, '<select data-slide-field="' + field + '">' +
        choices.map(([value, key]) => '<option value="' + value + '"' + (value === chosen ? ' selected' : '') + '>' + escapeHtml(ui(key)) + '</option>').join('') + '</select>');
      return '<details class="editor-more-text" data-more="slideZoom"' + (on ? ' open' : '') + '><summary>' + escapeHtml(ui('editor.autoZoom')) + '</summary>' +
        select('zoomTalk', 'editor.autoZoomTalk', [['', 'editor.autoZoomOff'], ['on', 'editor.autoZoomOn']], on ? 'on' : '') +
        select('zoomSlide', 'editor.autoZoomSlide', [['', 'editor.cameraAsTalk'], ['off', 'editor.autoZoomOff']], off ? 'off' : '') +
        '<p class="editor-note">' + escapeHtml(ui('editor.autoZoomNote')) + '</p></details>';
    },
    /** A changed field: one undo step. */
    assign(scene, field, value) {
      const deck = editor.model.getElementById('deck');
      editor.edit(() => {
        if (field === 'zoomTalk' || field === 'zoomSlide') {
          const node = field === 'zoomTalk' ? deck : scene;
          if (value) node.setAttribute('data-auto-zoom', value); else node.removeAttribute('data-auto-zoom');
          return;
        }
        if (field === 'camSlide') {
          if (CAMERA_PLACES.includes(value)) scene.setAttribute('data-cam', value); else scene.removeAttribute('data-cam');
          return;
        }
        const now = cameraPlaceOf(deck.getAttribute('data-cam'));
        now[{ camTalk: 'place', camSize: 'size', camShape: 'shape', camFrame: 'frame' }[field]] = value;
        deck.setAttribute('data-cam', now.place + ' ' + now.size + ' ' + now.shape + (now.frame === CAMERA_FRAMES[0] ? '' : ' ' + now.frame));
      }, field === 'camSlide' || field === 'zoomSlide' ? { node: scene } : undefined);
    },
  };
