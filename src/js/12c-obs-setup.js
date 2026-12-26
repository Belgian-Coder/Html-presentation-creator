//@ Section 12c: obsSetup, Set up OBS in Link with OBS: a new scene with the slides window, the colour key and the camera; and its pure crop, fit, place, name and colour helpers.
//@ uses: DECK_ID, ui, obsLink, postToWindow
//@ where: presenter-only
  /* ---- Set up OBS ----
     One press makes a new scene "Talk slides" (a second press "Talk slides 2") with a capture of the OBS window and, for an opening,
     the camera under it with a colour key. Nothing that was in OBS before is changed or removed; a failed step removes only what the
     press made. The OBS window shows cyan corner marks for a moment: where they are in OBS's picture of it is the crop. */

  const OBS_MARK = [0, 254, 254];   // (the corner marks' colour, .obs-mark)

  /** The crop that leaves the window's inside only, from the corner marks in OBS's screenshot of it (RGBA `data`, `width` x `height`);
      `want`: the inside's size in real pixels and `ratio`, the window's pixels per CSS px. null: the four marks are not there. */
  function obsFindMarks(data, width, height, want) {
    const rows = new Int32Array(height), columns = new Int32Array(width);
    const marked = (x, y) => { const at = (y * width + x) * 4; return Math.abs(data[at] - OBS_MARK[0]) < 17 && Math.abs(data[at + 1] - OBS_MARK[1]) < 17 && Math.abs(data[at + 2] - OBS_MARK[2]) < 17; };
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (marked(x, y)) { rows[y]++; columns[x]++; }
    const full = count => count >= 4;
    const left = columns.findIndex(full), top = rows.findIndex(full);
    let right = width - 1, bottom = height - 1;
    while (right >= 0 && !full(columns[right])) right--;
    while (bottom >= 0 && !full(rows[bottom])) bottom--;
    if (left < 0 || top < 0 || Math.abs(right - left + 1 - want.width) > 4 || Math.abs(bottom - top + 1 - want.height) > 4) return null;
    const at = want.ratio < 1 ? Math.max(1, Math.floor(6 * want.ratio)) : 6;   // (zoomed out, a mark is smaller)
    if (![[left + at, top + at], [right - at, top + at], [left + at, bottom - at], [right - at, bottom - at]].every(([x, y]) => marked(x, y))) return null;
    return { cropLeft: left, cropTop: top, cropRight: width - 1 - right, cropBottom: height - 1 - bottom, width: right - left + 1, height: bottom - top + 1 };
  }

  /** Where the slides and the camera go on OBS's `canvas`. `inside`: the cropped window's size in its own pixels; `report`: the OBS
      window's { width, height, box } in CSS px (box null: no camera). The camera covers its opening and is cut to it. */
  function obsPlaces(canvas, inside, report) {
    const slides = { positionX: canvas.width / 2, positionY: canvas.height / 2, alignment: 0, boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsAlignment: 0, boundsWidth: canvas.width, boundsHeight: canvas.height };
    const box = report.box;
    if (!box) return { slides, camera: null };
    const scale = Math.min(canvas.width / inside.width, canvas.height / inside.height);
    const x = scale * inside.width / report.width, y = scale * inside.height / report.height;   // (canvas px per CSS px of the window)
    return { slides, camera: {
      positionX: (canvas.width - inside.width * scale) / 2 + box.x * x, positionY: (canvas.height - inside.height * scale) / 2 + box.y * y, alignment: 5,
      boundsType: 'OBS_BOUNDS_SCALE_OUTER', boundsAlignment: 0, cropToBounds: true, boundsWidth: box.width * x, boundsHeight: box.height * y,
    } };
  }

  /** OBS's number for a colour "#rrggbb": blue, green, red. */
  function obsKeyValue(hex) { return parseInt(hex.slice(5, 7) + hex.slice(3, 5) + hex.slice(1, 3), 16); }

  /** `name`, or "name 2", "name 3"…: the first one not in `taken`. */
  function obsFreeName(name, taken) {
    let free = name;
    for (let number = 2; taken.has(free); number++) free = name + ' ' + number;
    return free;
  }

  /** The cameras of a video capture source's list; OBS's own output (its virtual camera) is none. */
  function obsCameras(items) {
    return (items || []).filter(item => item.itemValue && item.itemEnabled !== false && !/^OBS Virtual Camera/i.test(item.itemName));
  }

  /** Where a camera box is, without its shape: one camera in one place needs no move. */
  function obsSpot(box) { return JSON.stringify({ x: box.x, y: box.y, width: box.width, height: box.height }); }

  /** What of the OBS window's answer a set up stands on: C, Y, a new size or, for an opening, B changes it. */
  function obsShape(report) { return JSON.stringify([report.way, report.box, report.more, report.width, report.height, report.ratio, report.placedCamera, report.way === 'opening' && !!report.box && report.key]); }

  const obsSetup = {
    CAMERA_KEY: DECK_ID + '-deck.obsCamera',
    SCENE: 'Talk slides',
    busy: false,
    heard: null,       // the OBS window's last answer
    cameras: null,     // several cameras to pick from, after a press that found them
    note: '',          // what the last press did, in words
    chosen: '',        // the camera picked here (also when storage is blocked)
    target: null,      // the camera of the last press, on top of the others: { scene, name, item, source, moves, canvas, crop, width, height, at }
    owners: new WeakMap(),   // a different link must also confirm the scene UUID in its scene list
    TARGET_KEY: DECK_ID + '-deck.obsCameraItem',
    moving: false,     // the pending slide move, or false
    latest: null,      // the OBS window's last word about its camera

    /** Keeps the camera Set up OBS made (also over a reload of this window; null: forgets it). */
    keepTarget(target) {
      this.target = target;
      try { if (target) sessionStorage.setItem(this.TARGET_KEY, JSON.stringify(target)); else sessionStorage.removeItem(this.TARGET_KEY); } catch (error) { /* storage blocked: kept until a reload */ }
    },
    /** The camera of the last press, also after a reload of this window; null: none. */
    kept() {
      if (!this.target) try { this.target = JSON.parse(sessionStorage.getItem(this.TARGET_KEY)); } catch (error) { /* none */ }
      return this.target;
    },
    /** A request nobody may wait on for good: OBS's answer, or null when it refused, did not answer in time or the link went. */
    tell(type, data) {
      return new Promise(done => {
        const timer = setTimeout(() => done(null), 10000);
        obsLink.request(type, data, () => {}).then(answer => { clearTimeout(timer); done(answer); });   // (someone waits: a link that goes must answer too)
      });
    },
    /** Checks the item afresh. A scene UUID addresses the same scene across links, a name alone cannot. */
    async cameraState(target, socket) {
      if (!socket || obsLink.socket !== socket || !obsLink.linked) return 'unknown';
      const sameLink = this.owners.get(target) === socket;
      if (!sameLink && target.scene.sceneUuid) {
        const scenes = await this.tell('GetSceneList');
        if (obsLink.socket !== socket || !scenes || !scenes.scenes) return 'unknown';
        if (!scenes.scenes.some(scene => scene.sceneUuid === target.scene.sceneUuid)) return 'gone';
      }
      const list = await this.tell('GetSceneItemList', target.scene);
      if (obsLink.socket !== socket || !list || !list.sceneItems) return 'unknown';
      const item = list.sceneItems.find(item => item.sceneItemId === target.item);
      if (!item || (target.source && item.sourceName !== target.source)) return 'gone';
      if (!target.source || !target.scene.sceneUuid) return 'unverified';
      return 'owned';
    },
    /** Moves the camera on top to `at` only on the link that checked it, and during setup only on the press's link. */
    async move(target, at, required = false) {
      const socket = this.busy ? this.socket : obsLink.socket;
      const state = await this.cameraState(target, socket);
      if (obsLink.socket !== socket) return null;
      if (state === 'unverified' && (target.scene.sceneName || target.name)) {
        const note = ui('obslink.setup.still', { scene: target.scene.sceneName || target.name });
        if (required) throw new Error(note);
        if (!this.busy) this.say(note);
      }
      if (state !== 'owned') return null;
      const { camera } = obsPlaces(target.canvas, target.crop, { box: JSON.parse(at), width: target.width, height: target.height });
      const data = Object.assign({ sceneItemId: target.item, sceneItemTransform: camera }, target.scene);
      const answer = required ? await this.ask('SetSceneItemTransform', data) : await this.tell('SetSceneItemTransform', data);
      return obsLink.socket === socket ? answer : null;
    },
    /** Gives the earlier camera one retry, both on the way home and on rollback. */
    async returnCamera(target, at) {
      return await this.move(target, at) || this.move(target, at);
    },
    /** An opening with a copy needs the top camera out of its way, back at home. */
    destination(target, word) {
      if (!word || word.way !== 'opening' || word.width !== target.width || word.height !== target.height) return null;
      if (!word.box) return target.at;   // (this slide has no opening)
      const shown = obsSpot(word.box);
      return (target.copies || []).includes(shown) ? target.home : shown;
    },
    /** Follows the latest slide. A press waits for the pending move and takes over any later words. */
    async follow(word) {
      this.latest = word;
      if (this.moving || this.busy || !obsLink.linked) return;
      const target = this.kept(), at = target && this.destination(target, word);
      if (!at || at === target.at) return;
      this.keepTarget(Object.assign(target, { at: '' }));   // (until OBS answers, where it is stays unknown: the next word sends again)
      this.moving = this.move(target, at);
      try {
        if (!await this.moving) return;
        this.keepTarget(Object.assign(target, { at }));
      } finally { this.moving = false; }
      if (!this.busy && this.latest !== word) return this.follow(this.latest);
    },

    pause(ms) { return new Promise(done => setTimeout(done, ms)); },
    /** The OBS window answered. */
    onReport(payload) { this.heard = payload || null; },
    say(text) { this.note = text; obsLink.show(); },
    camera() { if (this.chosen) return this.chosen; try { return localStorage.getItem(this.CAMERA_KEY) || ''; } catch (error) { return ''; } },
    chooseCamera(value) { this.chosen = value; try { localStorage.setItem(this.CAMERA_KEY, value); } catch (error) { /* storage blocked: kept here until a reload */ } },

    /** A request to OBS that fails loudly, with OBS's words. */
    ask(type, data) {
      return new Promise((done, fail) => {
        if (obsLink.socket !== this.socket) { fail(new Error(ui('obslink.closed'))); return; }   // (linked again, maybe to another OBS: this press asks it nothing)
        let why = '';
        const timer = setTimeout(() => fail(Object.assign(new Error(ui('obslink.setup.noAnswer')), { late: true })), 10000);
        obsLink.request(type, data, comment => { why = comment; }).then(answer => {
          clearTimeout(timer);
          if (answer) done(answer); else fail(new Error(why || ui('obslink.closed')));
        });
      });
    },
    /** A request that makes something: with no answer in time OBS may still make it, so `note` it for the clean-up. */
    making(type, data, note) { return this.ask(type, data).catch(error => { if (error.late) note(); throw error; }); },
    async idle() {
      const record = await this.ask('GetRecordStatus'), stream = await this.ask('GetStreamStatus');
      return !record.outputActive && !stream.outputActive;
    },
    /** Asks the OBS window for its way, camera place, key colour and size (`marks`: with its corner marks) until two answers agree. */
    async windowReport(win, marks) {
      let last = '';
      for (let tries = 0; tries < 40; tries++) {
        this.heard = null;
        if (obsLink.socket !== this.socket || !obsLink.linked) throw new Error(ui('obslink.closed'));
        if (win.closed) break;
        postToWindow(win, 'obs', { cmd: 'setup', marks, press: this.press });
        await this.pause(300);
        const report = this.heard;
        if (!report) continue;
        const now = JSON.stringify([report.width, report.height, report.ratio, report.way, report.box, report.more, report.key, report.placedCamera]);
        if (now === last) return report;
        last = now;
      }
      throw new Error(ui('obslink.setup.noWindow'));
    },
    /** Points the new window capture at the one window whose name holds the OBS window's title (priority 1: the title must match). */
    async pickWindow(inputName, title) {
      for (let tries = 0; ; tries++) {
        const list = await this.ask('GetInputPropertiesListPropertyItems', { inputName, propertyName: 'window' });
        const found = list.propertyItems.filter(item => title && item.itemValue && item.itemName.includes(title));
        if (found.length > 1) throw new Error(ui('obslink.setup.twice'));
        if (found.length === 1) return this.ask('SetInputSettings', { inputName, inputSettings: { window: found[0].itemValue, priority: 1 } });
        if (tries === 10) throw new Error(ui('obslink.setup.notListed'));
        await this.pause(300);   // (a window just opened is not listed at once)
      }
    },
    /** Puts the camera in the new scene: { id } of its item, { list } when the person has to pick, null when OBS sees none. */
    async addCamera(sceneName, free, made) {
      const own = (await this.ask('GetInputList', { inputKind: 'dshow_input' })).inputs.map(input => input.inputName);
      let inputName = own[0], item = null;
      const create = async inputSettings => {
        inputName = free(sceneName + ' camera');
        item = await this.making('CreateInput', { sceneName, inputName, inputKind: 'dshow_input', inputSettings }, () => made.inputs.push(inputName));
        made.inputs.push(inputName);
        made.ids[inputName] = item.inputUuid;
      };
      if (!inputName) await create({});   // (only a source can list the cameras)
      const cameras = obsCameras((await this.ask('GetInputPropertiesListPropertyItems', { inputName, propertyName: 'video_device_id' })).propertyItems);
      if (!cameras.length) return null;
      const chosen = cameras.find(camera => camera.itemValue === this.camera()) || (cameras.length === 1 ? cameras[0] : null);
      if (cameras.length > 1) this.cameras = cameras;   // (the list stays, so another one can be picked)
      if (!chosen) return { list: cameras };
      const settings = { video_device_id: chosen.itemValue };
      for (const sourceName of own) {   // (a source of that camera is used again: two on one camera can leave one black)
        const has = await this.ask('GetInputSettings', { inputName: sourceName });
        if (has.inputSettings.video_device_id === chosen.itemValue) return { id: (await this.ask('CreateSceneItem', { sceneName, sourceName })).sceneItemId, source: sourceName };
      }
      if (item) await this.ask('SetInputSettings', { inputName, inputSettings: settings });
      else await create(settings);
      return { id: item.sceneItemId, source: inputName };
    },
    /** The pixels of OBS's screenshot (a data: address). */
    async pixels(url) {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height);
    },
    /** Where the window's inside is in OBS's picture of the source `sourceName`: the OBS window shows its marks meanwhile. */
    async measure(win, sourceName) {
      try {
        const report = await this.windowReport(win, true);
        const want = { width: Math.round(report.width * report.ratio), height: Math.round(report.height * report.ratio), ratio: report.ratio };
        for (let tries = 0; tries < 20; tries++) {
          await this.pause(250);
          if (win.closed) throw new Error(ui('obslink.setup.noWindow'));
          postToWindow(win, 'obs', { cmd: 'marks', on: true });   // (slow screenshots outlast the marks' own 15 s)
          const shot = await this.ask('GetSourceScreenshot', { sourceName, imageFormat: 'png' }).catch(error => {
            if (error.late || obsLink.socket !== this.socket || !obsLink.linked) throw error;   // (no answer or no link is not a mark that is missing)
            return null;   // (no frame yet: OBS cannot draw it)
          });
          if (!shot) continue;
          const image = await this.pixels(shot.imageData).catch(() => null);   // (an empty picture: not drawn yet)
          if (!image) continue;
          const crop = obsFindMarks(image.data, image.width, image.height, want);
          if (crop) return { report, crop };
        }
        throw new Error(ui('obslink.setup.noMarks'));
      } finally { postToWindow(win, 'obs', { cmd: 'marks' }); }
    },
    /** Checks the scene on air by UUID when OBS supplied one at creation. */
    showing(made, program) {
      const id = made.ids[made.scene];
      return id ? (program.currentProgramSceneUuid || program.sceneUuid) === id : program.currentProgramSceneName === made.scene;
    },
    /** Takes out what this press made; OBS shows the scene from before again, unless another one was picked meanwhile. */
    async undo(made) {
      const quietly = (type, data) => this.ask(type, data).catch(() => {});
      const now = made.back ? await quietly('GetCurrentProgramScene') : null;
      if (now && this.showing(made, now)) await quietly('SetCurrentProgramScene', { sceneName: made.back });
      // (by its id where OBS gives one: a name may belong to another scene by now)
      for (const inputName of made.inputs) await quietly('RemoveInput', made.ids[inputName] ? { inputUuid: made.ids[inputName] } : { inputName });
      if (made.scene) await quietly('RemoveScene', made.ids[made.scene] ? { sceneUuid: made.ids[made.scene] } : { sceneName: made.scene });
    },
    /** A press that made nothing: the OBS window takes its key colour from before again. */
    giveKeyBack(win) { if (!win.closed) postToWindow(win, 'obs', { cmd: 'revert', press: this.press }); },   // (always: its answer may not have come; only its own press counts)
    /** Set up OBS. `win`: the OBS window, opened by the press (null: the browser blocked it). */
    async run(win) {
      if (this.busy || !obsLink.linked) return;
      if (!win) { this.say(ui('obslink.setup.blocked')); return; }
      this.busy = true;
      this.socket = obsLink.socket;
      this.cameras = null;
      this.say(ui('obslink.setup.working'));
      const made = { scene: '', inputs: [], back: '', ids: {} };
      this.press = Date.now();
      let step = ui('obslink.setup.step.check'), restore = null;
      try {
        if (this.moving) await this.moving;
        if (!await this.idle()) { this.say(ui('obslink.setup.recording')); return; }
        step = ui('obslink.setup.step.window');
        const first = await this.windowReport(win, false);
        if (first.placedCamera) { this.say(ui('obslink.setup.placedCamera')); return; }
        step = ui('obslink.setup.step.scene');
        const scenes = await this.ask('GetSceneList'), inputs = await this.ask('GetInputList'), groups = await this.ask('GetGroupList');
        const taken = new Set(scenes.scenes.map(scene => scene.sceneName).concat(inputs.inputs.map(input => input.inputName), groups.groups));   // (OBS keeps scenes, sources and groups in one list of names)
        const free = name => { const found = obsFreeName(name, taken); taken.add(found); return found; };
        const sceneName = free(this.SCENE);
        made.ids[sceneName] = (await this.making('CreateScene', { sceneName }, () => { made.scene = sceneName; })).sceneUuid;
        made.scene = sceneName;
        step = ui('obslink.setup.step.slides');
        const inputName = free(sceneName + ' window');
        const slides = await this.making('CreateInput', { sceneName, inputName, inputKind: 'window_capture', inputSettings: { cursor: false, client_area: true } }, () => made.inputs.push(inputName));
        made.inputs.push(inputName);
        made.ids[inputName] = slides.inputUuid;
        await this.pickWindow(inputName, first.title);
        let camera = null;
        if (first.way === 'opening' && first.box) {
          step = ui('obslink.setup.step.camera');
          camera = await this.addCamera(sceneName, free, made);
          if (!camera) throw new Error(ui('obslink.setup.noCamera'));
          if (camera.list) {
            await this.undo(made);
            this.giveKeyBack(win);
            this.cameras = camera.list;
            this.say(ui('obslink.setup.pick'));
            return;
          }
        }
        step = ui('obslink.setup.step.show');   // (OBS captures a window only while its scene shows: the crop comes after)
        if (!await this.idle()) throw new Error(ui('obslink.setup.recording'));   // (started while this press ran)
        made.back = (await this.ask('GetCurrentProgramScene')).currentProgramSceneName;   // (read now; set before the switch, so one that answers too late is undone too)
        await this.ask('SetCurrentProgramScene', { sceneName });
        step = ui('obslink.setup.step.crop');
        const { report, crop } = await this.measure(win, inputName);
        if (report.placedCamera) throw new Error(ui('obslink.setup.placedCamera'));
        if (report.way !== first.way || !report.box !== !first.box) throw new Error(ui('obslink.setup.changed'));   // (C or Y pressed in the OBS window meanwhile)
        step = ui('obslink.setup.step.fit');
        const video = await this.ask('GetVideoSettings');
        const places = obsPlaces({ width: video.baseWidth, height: video.baseHeight }, crop, camera ? report : {});
        const { cropLeft, cropTop, cropRight, cropBottom } = crop;
        await this.ask('SetSceneItemTransform', { sceneName, sceneItemId: slides.sceneItemId, sceneItemTransform: Object.assign({ cropLeft, cropTop, cropRight, cropBottom }, places.slides) });
        if (camera) {
          step = ui('obslink.setup.step.camera');
          await this.ask('CreateSourceFilter', { sourceName: inputName, filterName: 'Key', filterKind: 'color_key_filter_v2',
            filterSettings: { key_color_type: 'custom', key_color: obsKeyValue(report.key), similarity: 230, smoothness: 60 } });
          await this.ask('SetSceneItemTransform', { sceneName, sceneItemId: camera.id, sceneItemTransform: places.camera });
          await this.ask('SetSceneItemIndex', { sceneName, sceneItemId: camera.id, sceneItemIndex: 0 });
          for (const box of report.more || []) {   // (slides with the camera elsewhere: the same camera under each such opening)
            const sceneItemId = (await this.ask('CreateSceneItem', { sceneName, sourceName: camera.source })).sceneItemId;
            await this.ask('SetSceneItemTransform', { sceneName, sceneItemId, sceneItemTransform: obsPlaces({ width: video.baseWidth, height: video.baseHeight }, crop, Object.assign({}, report, { box })).camera });
            await this.ask('SetSceneItemIndex', { sceneName, sceneItemId, sceneItemIndex: 0 });
          }
        }
        const canvas = { width: video.baseWidth, height: video.baseHeight };
        step = ui('obslink.setup.step.sound');
        const sound = await this.ask('GetSpecialInputs');
        const old = this.kept();
        // Look in the list from before CreateScene: the new scene may have taken a deleted scene's name.
        const previous = old && scenes.scenes.find(scene => old.scene.sceneUuid ? scene.sceneUuid === old.scene.sceneUuid : scene.sceneName === old.scene.sceneName);
        let stuck = false;
        if (previous && old.at !== old.home) {
          // Keep the old position until the press succeeds. Never move a camera we could not put back.
          stuck = !old.at || !await this.returnCamera(old, old.home);
          if (!stuck) restore = old;
        }
        if (obsShape(await this.windowReport(win, false)) !== obsShape(report)) throw new Error(ui('obslink.setup.changed'));   // (C, B or Y pressed while OBS was asked; it also says when the window closed)
        const earlier = previous && (stuck || old.moves) && await this.cameraState(old, this.socket);
        let target = null;
        if (camera) {
          const home = obsSpot(report.box);
          target = { home, copies: (report.more || []).map(obsSpot), scene: made.ids[sceneName] ? { sceneUuid: made.ids[sceneName] } : { sceneName },
            item: camera.id, source: camera.source, name: sceneName, moves: !!report.overlap, canvas, crop, width: report.width, height: report.height, at: home };
          this.owners.set(target, this.socket);
        }
        // A slide can change during a move or either final check. Confirm the position for the latest slide.
        for (;;) {
          if (target) {
            step = ui('obslink.setup.step.camera');
            if (this.latest || target.moves) {
              const at = this.destination(target, this.latest);
              if (!at) throw new Error(ui(this.latest ? 'obslink.setup.changed' : 'obslink.setup.noWindow'));
              if (at !== target.at) {
                if (!await this.move(target, at, true)) throw new Error(ui('obslink.setup.noAnswer'));
                target.at = at;
                continue;
              }
            }
            const state = await this.cameraState(target, this.socket);
            if (state === 'unknown') throw new Error(ui('obslink.setup.noAnswer'));
            if (state === 'gone') throw new Error(ui('obslink.setup.noCamera'));
          }
          step = ui('obslink.setup.step.show');
          if (!this.showing(made, await this.ask('GetCurrentProgramScene'))) throw new Error(ui('captions.tryAgain'));
          if (!target || !this.latest || this.destination(target, this.latest) === target.at) break;
        }
        if (win.closed) throw new Error(ui('obslink.setup.noWindow'));
        if (obsLink.socket !== this.socket || !obsLink.linked) throw new Error(ui('obslink.closed'));
        this.keepTarget(target);
        const todo = [ui('obslink.setup.done', { scene: sceneName })];
        if (earlier === 'unknown') todo.push(ui('obslink.setup.noAnswer'));
        if ((earlier === 'owned' || earlier === 'unverified') && previous.sceneName) {
          if (stuck) todo.push(ui('obslink.setup.stuck', { scene: previous.sceneName }));
          if (old.moves && (!stuck || earlier === 'owned')) todo.push(ui('obslink.setup.still', { scene: previous.sceneName }));
        }
        if (video.outputWidth < 1920 || video.outputHeight < 1080) todo.push(ui('obslink.setup.small', { size: video.outputWidth + ' × ' + video.outputHeight }));
        if (!['mic1', 'mic2', 'mic3', 'mic4'].some(key => sound[key])) todo.push(ui('obslink.setup.noMic'));
        if (camera && report.clash) todo.push(ui('obslink.setup.clash'));
        if (camera && report.overlap) todo.push(target.scene.sceneUuid ? ui('obslink.setup.moves') : ui('obslink.setup.still', { scene: sceneName }));
        todo.push(ui('obslink.setup.cue', { scene: sceneName }));
        this.say(todo.join('\n'));   // (one line each: the ready line, then what is left to do)
      } catch (error) {
        // Put it back before showing the earlier scene. If OBS cannot confirm that, the next slide report must retry.
        if (restore && !await this.returnCamera(restore, restore.at)) this.keepTarget(Object.assign(restore, { at: '' }));
        await this.undo(made);
        this.giveKeyBack(win);
        const lost = !obsLink.linked || obsLink.socket !== this.socket;
        this.say(ui(lost ? 'obslink.setup.lost' : 'obslink.setup.failed', { step, why: error.message }));
      } finally {
        this.busy = false;
        obsLink.show();
      }
    },
  };
