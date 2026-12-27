//@ Section 12c: obsWindow (?view=obs): a clean slide window for OBS with the camera drawn in it or a key-colour opening; data-cam places it.
//@ uses: titleOf, scenes, pageFileStem, fileStem, shownTitle, hexToRgb, slideNumberText, state, downloadFile, outputStem, showToast, sync, WINDOW_KINDS, deck, stage, currentScene, isBlank, audienceHold, moveStage, fitStageToWindow, sendToPeer, liveCamera, cameraBubble, cameraPlaceFor, obsLayout, shareWindowPlan, DECK_ID, ui, cueAccess, root
//@ where: presenter-only
  const OBS_KEYS = ['#00b140', '#0047bb', '#ff00ff'];   // (green, blue, magenta: the overlay window's key colours)
  /** True when a colour of the slides is so close to the key colour that a keyer would remove it too (the distance ffmpeg's colorkey uses, 0 to 1). */
  function obsKeyClash(colours, key) {
    const rgb = hexToRgb(key);
    return colours.some(colour => Math.sqrt(colour.reduce((sum, part, at) => sum + (part - rgb[at]) ** 2, 0) / 195075) < .3);
  }
  /** The cutout list as CSV. `rows`: [{ take, time (s since the mark), slide, box (CSS px, or null: no cutout) }]; the size in pixels is times `ratio`. */
  function obsCutoutCsv(rows, width, height, ratio) {
    const px = value => Math.round(value * ratio), part = value => value.toFixed(4);
    const changed = rows.some(row => row.size && String(row.size) !== String([width, height, ratio]));
    const head = '# window ' + px(width) + 'x' + px(height) + ' px, devicePixelRatio ' + ratio + '; time_s counts from the sync mark' +
      (changed ? '; the window changed size: each row\'s fractions are of the window at that time' : '') + '\n' +
      'take,time_s,slide,x_px,y_px,width_px,height_px,x,y,width,height,shape\n';
    const cut = row => JSON.stringify([row.take, row.slide, row.name, row.box, row.size]);   // (a row that only says the demo went on or off is no new cutout)
    return head + rows.filter((row, at) => !at || cut(row) !== cut(rows[at - 1])).map(({ take, time, slide, box, size }) => {
      const [wide, high, scale] = size || [width, height, ratio], at = value => Math.round(value * scale);
      return [take, time.toFixed(2), slide, ...(box ? [at(box.x), at(box.y), at(box.width), at(box.height),
        part(box.x / wide), part(box.y / high), part(box.width / wide), part(box.height / high), box.radius === '50%' ? 'circle' : 'rounded'] : [0, 0, 0, 0, 0, 0, 0, 0, 'none'])].join(',');
    }).join('\n') + '\n';
  }
  /** YouTube chapter lines ("00:00 Title") from the last take's rows [{ take, time (s since the mark), name }]; `end` (s): when they are copied. Slides with the same title are one chapter; the first is 00:00, each lasts 10 s as printed; '' under 3 chapters. */
  function youtubeChapters(rows, titleFor, end) {
    const last = rows.length ? rows[rows.length - 1].take : 0, list = [];
    const join = () => { for (let at = list.length - 1; at > 0; at--) if (list[at].title === list[at - 1].title) list.splice(at, 1); };
    rows.filter(row => row.take === last).forEach(row => list.push({ time: Math.floor(row.time), title: String(row.demo || titleFor(row.name)).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim() }));
    if (list.length) list[0].time = 0;
    join();
    for (;;) {
      const at = list.findIndex((chapter, i) => (i + 1 < list.length ? list[i + 1].time : Math.floor(end)) - chapter.time < 10);
      if (at < 0 || list.length < 2) break;
      if (at === 0) list[1].time = 0;
      list.splice(at, 1);
      join();
    }
    if (list.length < 3) return '';
    const two = value => String(value).padStart(2, '0');
    return list.map(({ time, title }) => (time >= 3600 ? Math.floor(time / 3600) + ':' : '') + two(Math.floor(time / 60) % 60) + ':' + two(time % 60) + ' ' + title).join('\n');
  }
  /** The video description: the title, the chapter lines (when there are any) and each link once, as "words: address" (the address alone when the words say the same). */
  function youtubeDescription(title, chapters, links) {
    const seen = new Set(), lines = [];
    links.forEach(({ text, href }) => {
      if (seen.has(href)) return;
      seen.add(href);
      const words = String(text || '').replace(/\s+/g, ' ').trim();
      lines.push(words && words !== href && words + '/' !== href ? words + ': ' + href : href);
    });
    return [String(title || '').replace(/\s+/g, ' ').trim(), chapters, lines.join('\n')].filter(Boolean).join('\n\n').replace(/[<>]/g, '') + '\n';
  }
  /** The end screen's free places for YouTube's "2 videos and subscribe" elements, in px: two 16:9 video places at the sides and a round subscribe place between them. */
  function obsEndLayout(width, height) {
    const w = Math.round(width * .34), h = Math.round(w * 9 / 16), y = Math.round(height * .54 - h / 2), side = Math.round(width * .05), d = Math.round(width * .14);
    return { videos: [{ x: side, y, w, h }, { x: width - side - w, y, w, h }], circle: { x: Math.round((width - d) / 2), y: Math.round(y + (h - d) / 2), d } };
  }
  /** YouTube mode: the layout in a window that keeps `band` px free at the bottom for subtitles; a camera of half or all the screen keeps its full height. */
  function obsBandLayout(cam, width, height, band) {
    const layout = obsLayout(cam, width, height - band);
    if (band && (cam.place === 'full' || cam.place === 'half')) layout.box.height = height;
    return layout;
  }
  const obsWindow = {
    KEY: DECK_ID + '-deck.obsWindow',
    way: 'window',     // 'window': the camera is drawn here; 'opening': a flat key colour, OBS puts its camera behind it; 'later': the same opening, the head is added in a video editor
    youtube: false,    // YouTube mode: an opening by default, room for subtitles, a countdown at the mark
    ytWay: 'opening',  // the camera way of YouTube mode (the normal one keeps `way`)
    counting: 0,       // the countdown's timer
    marked: 0,         // Set up OBS: the timer that takes the corner marks away
    ending: null,      // the end screen while it shows: { at (the slide it opened on), element }
    log: null,         // Add me later: { take, start (ms since 1970), rows, last }
    clashes: {},
    color: 0,
    test: false,
    stream: null,
    asking: null,
    failed: false,
    pane: null,
    box: null,
    sizeNote: null,    // beside the test picture: the window's own size, which OBS records
    last: '',
    beat: 0,

    /** The window's page: the stage in a pane, the camera box above it, and the look kept in this browser. */
    setUp() {
      root.classList.add('is-obs-window');
      try {
        const { way, ytWay, youtube, color } = JSON.parse(localStorage.getItem(this.KEY)) || {};
        this.way = way === 'opening' || way === 'later' ? way : 'window';
        this.ytWay = ytWay === 'window' || ytWay === 'later' ? ytWay : 'opening';
        this.youtube = youtube === true;
        this.color = Number.isInteger(color) && color >= 0 && color < OBS_KEYS.length ? color : 0;
      } catch (e) { /* storage blocked */ }
      try { this.log = JSON.parse(sessionStorage.getItem(this.KEY)); } catch (e) { /* storage blocked */ }
      this.pane = document.createElement('div');
      this.pane.className = 'obs-pane';
      deck.insertBefore(this.pane, stage);
      moveStage(this.pane);
      this.box = document.createElement('div');
      this.box.className = 'obs-cam';
      this.box.hidden = true;
      this.box.innerHTML = '<video muted playsinline></video><span></span>';
      deck.appendChild(this.box);
      this.sizeNote = document.createElement('p');
      this.sizeNote.className = 'obs-size';
      this.sizeNote.hidden = true;
      deck.appendChild(this.sizeNote);
      this.fitWindow();
      this.keep();   // (Check my slides then knows the camera's default place is in use)
      window.addEventListener('resize', () => { this.last = ''; this.update(); });
      window.addEventListener('pagehide', () => { this.stopFast(); this.release(); obsRecorder.stop(); });
      setInterval(() => this.update(), 200);   // (the slide, its clicks, black and hold change without one event)
      this.update();
    },
    /** The look, kept in this browser. */
    keep() { try { localStorage.setItem(this.KEY, JSON.stringify({ way: this.way, ytWay: this.ytWay, youtube: this.youtube, color: this.color })); } catch (e) { /* storage blocked: kept for this window */ } },
    /** The camera way of the mode that is on. */
    wayNow() { return this.youtube ? this.ytWay : this.way; },
    /** Sizes the window's inside to 16:9, as large as the screen allows (F11 then fills it). */
    fitWindow() {
      const region = { left: screen.availLeft || 0, top: screen.availTop || 0, width: screen.availWidth, height: screen.availHeight };
      const plan = shareWindowPlan(region, { width: Math.max(0, window.outerWidth - window.innerWidth), height: Math.max(0, window.outerHeight - window.innerHeight) }, window.devicePixelRatio);
      try { window.moveTo(plan.left, plan.top); window.resizeTo(plan.outerWidth, plan.outerHeight); } catch (e) { /* not allowed */ }
    },
    /** Keys C (camera in the window or an opening), B (key colour) and T (test picture); true when used. */
    onKey(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return false;
      const key = String(event.key || '').toLowerCase();
      if (key === 's') { this.startMark(true); return true; }
      if (key === 'r') { obsRecorder.toggle(); return true; }
      if (key === 'a') { sendToPeer('obs-again', {}); return true; }   // (nothing shows here: this window is being recorded)
      if (key === 'c' && obsRecorder.current) return true;   // (the camera is being recorded: the way stays)
      if (key === 'l' && this.wayNow() === 'later') { this.saveList(this.list()); return true; }
      if (key === 'y' && obsRecorder.current) return true;
      if (key === 'e') { if (this.youtube) this.showEnd(!this.ending); return this.youtube; }
      if (key === 'c' || key === 'y') this.stopCount();
      if (key === 'y') { this.youtube = !this.youtube; this.showEnd(false); this.showCheck(this.youtube && !this.log); }
      else if (key === 'c') this[this.youtube ? 'ytWay' : 'way'] = { window: 'opening', opening: 'later' }[this.wayNow()] || 'window';
      else if (key === 'b') this.color = (this.color + 1) % OBS_KEYS.length;
      else if (key === 't') this.test = !this.test;
      else return false;
      this.failed = false;
      this.keep();
      this.last = '';
      this.update();
      return true;
    },
    /** The sync mark; in YouTube mode after 3, 2, 1. `beep`: a key here (from the presenter view the beep sounds there). */
    startMark(beep) {
      if (this.counting) return;
      this.showCheck(false);
      if (!this.youtube) { this.mark(beep); return; }
      const count = document.createElement('div');
      count.className = 'obs-count';
      deck.appendChild(count);
      let left = 3;
      const tick = () => {
        count.textContent = left;
        this.counting = setTimeout(() => { if (--left) { tick(); return; } this.stopCount(); this.mark(beep); if (!beep) sendToPeer('obs-marked', {}); }, 1000);
      };
      tick();
    },
    /** YouTube mode: the talk's title over free places for the end-screen elements YouTube adds; a slide change closes it. */
    showEnd(on) {
      if (this.ending) this.ending.element.remove();
      this.ending = null;
      if (!on) return;
      this.showCheck(false);
      const element = document.createElement('div'), layout = obsEndLayout(window.innerWidth, window.innerHeight);
      element.className = 'obs-end';
      element.innerHTML = '<h2></h2>' + layout.videos.map(v => '<i style="left:' + v.x + 'px;top:' + v.y + 'px;width:' + v.w + 'px;height:' + v.h + 'px"></i>').join('') +
        '<i class="is-round" style="left:' + layout.circle.x + 'px;top:' + layout.circle.y + 'px;width:' + layout.circle.d + 'px;height:' + layout.circle.d + 'px"></i>';
      element.querySelector('h2').textContent = shownTitle();
      deck.appendChild(element);
      this.ending = { at: state.currentIndex, element };
    },
    /** YouTube mode switched on: a short list of what to do before the sync mark; the mark closes it. */
    showCheck(on) {
      deck.querySelectorAll('.obs-check').forEach(element => element.remove());
      if (!on) return;
      const card = document.createElement('div');
      card.className = 'obs-check';
      card.innerHTML = '<b></b><ul>' + '<li></li>'.repeat(4) + '</ul><button type="button"></button>';
      card.querySelector('b').textContent = ui('obs.check.title');
      card.querySelectorAll('li').forEach((item, at) => { item.textContent = ui('obs.check.' + (at + 1)); });
      const button = card.querySelector('button');
      button.textContent = ui('obs.check.close');
      button.addEventListener('click', () => this.showCheck(false));
      deck.appendChild(card);
    },
    stopCount() {
      clearTimeout(this.counting);
      this.counting = 0;
      deck.querySelectorAll('.obs-count').forEach(element => element.remove());
    },
    /** Starts a take: the chapter times and the cutout list count from here. In Add me later also a white flash and (after a key here) a beep; elsewhere the recording shows nothing. */
    mark(beep) {
      this.log = { take: this.log ? this.log.take + 1 : 1, start: Date.now(), rows: this.log ? this.log.rows : [], last: '' };
      this.stopFast();
      if (this.wayNow() === 'later') {
        const flash = document.createElement('div');
        flash.className = 'obs-flash';
        deck.appendChild(flash);
        setTimeout(() => flash.remove(), 120);
        if (beep) obsBeep();
        this.fast = setInterval(() => this.update(true), 33);   // (a row of the list within a frame of the change)
      }
      obsRecorder.mark();
      this.last = '';
      this.update();
    },
    /** Ends frame-by-frame sampling when the marked take or its window ends. */
    stopFast() { clearInterval(this.fast); this.fast = 0; },
    /** Adds a row when the cutout (or the slide) changed. */
    record(box) {
      if (!this.log) return;
      const slide = slideNumberText(state.currentIndex), demo = demoMode.shown ? demoMode.titleShown || ui('demo.chapter') : '';
      const now = JSON.stringify([slide, box, window.innerWidth, window.innerHeight, window.devicePixelRatio, !!demo]), rows = this.log.rows;
      let changed = now !== this.log.last;
      if (changed) {
        this.log.last = now;
        rows.push(Object.assign({ take: this.log.take, time: (Date.now() - this.log.start) / 1000, slide, name: currentScene().dataset.name, box, size: [window.innerWidth, window.innerHeight, window.devicePixelRatio] }, demo ? { demo } : null));
      }
      // (one demo is one chapter, named by its last title)
      for (let at = rows.length - 1; demo && at >= 0 && rows[at].demo && rows[at].take === this.log.take; at--) if (rows[at].demo !== demo) { rows[at].demo = demo; changed = true; }
      if (!changed) return;
      try { sessionStorage.setItem(this.KEY, JSON.stringify(this.log)); } catch (e) { /* kept in this window */ }
    },
    /** The cutout list as text, or '' before the first mark. */
    list() { return this.log && this.log.rows.length ? obsCutoutCsv(this.log.rows, window.innerWidth, window.innerHeight, window.devicePixelRatio) : ''; },
    saveList(text) {
      if (text) downloadFile(outputStem(pageFileStem() || fileStem(shownTitle()), 'cutout') + '.csv', text, 'text/csv');
      else showToast(ui('obs.noMark'));
    },
    /** A word from the presenter view: the sync mark, or the list to save there. Obeyed after the message that asked has been handled (B126): until then this window says nothing, so an answer would be dropped. */
    command(payload) { if (payload) setTimeout(() => this.obey(payload), 0); },
    obey(payload) {
      if (payload.cmd === 'mark') this.startMark(false);
      if (payload.cmd === 'youtube' && !obsRecorder.current) this.onKey({ key: 'y' });
      if (payload.cmd === 'rec') obsRecorder.toggle();
      if (payload.cmd === 'end') this.onKey({ key: 'e' });
      if (payload.cmd === 'list' && this.wayNow() === 'later') sendToPeer('obs-log', { text: this.list() });
      if (payload.cmd === 'setup') { this.marks(!!payload.marks); sendToPeer('obs-setup', this.setUpReport(payload.press)); }
      if (payload.cmd === 'revert' && this.before && this.before.press === payload.press) { this.color = this.before.color; this.before = null; this.keep(); this.last = ''; this.update(); }
      if (payload.cmd === 'marks') this.marks(!!payload.on);
    },
    /** What Set up OBS needs: the camera way, placed cameras it cannot key when the talk has none, the talk's camera place (CSS px, null: none; `more`: other places slides set, none overlapping),
        the key colour and the size. A key colour that is on the slides too gives way to a free one first; the test picture and the cards go. */
    setUpReport(press) {
      if (this.test || this.ending) { this.test = false; this.showEnd(false); this.last = ''; this.update(); }
      this.showCheck(false);
      const way = this.wayNow(), band = this.youtube ? Math.round(window.innerHeight * .14) : 0;
      const places = [];
      let overlap = false;
      const own = !scenes.length || scenes.some(scene => !scene.getAttribute('data-cam'));   // (the talk's own place, when a slide uses it)
      (own ? [cameraPlaceOf(deck.getAttribute('data-cam'))] : []).concat(scenes.map(scene => cameraPlaceFor(deck, scene))).forEach(cam => {
        const at = obsBandLayout(cam, window.innerWidth, window.innerHeight, band).box;
        if (!at) return;
        const under = places.find(other => at.x < other.x + other.width && other.x < at.x + at.width && at.y < other.y + other.height && other.y < at.y + at.height);
        if (!under) places.push(at);
        else if (at.x !== under.x || at.y !== under.y || at.width !== under.width || at.height !== under.height) overlap = true;   // (one camera cannot wait under both: it moves with the slides)
      });
      const [box = null, ...more] = places;
      if (box && scenes.some(scene => scene.querySelector('.fx-webcam'))) overlap = true;   // (a camera placed on a slide has no copy of its own: the one camera moves there)
      const placedCamera = way === 'opening' && !box && scenes.some(scene => scene.querySelector('.fx-webcam'));   // (the talk's own camera is off)
      if (way !== 'window' && box && this.clash()) {
        const from = this.color;
        if (!this.before || this.before.press !== press) this.before = { press, color: from };
        do this.color = (this.color + 1) % OBS_KEYS.length; while (this.color !== from && this.clash());
        this.keep();
        this.last = '';
        this.update();
      }
      return { title: document.title, way, box, ...(more.length ? { more } : {}), ...(overlap ? { overlap } : {}), width: window.innerWidth, height: window.innerHeight, ratio: window.devicePixelRatio,
        key: OBS_KEYS[this.color], clash: way !== 'window' && !!box && this.clash(),
        ...(placedCamera ? { placedCamera } : {}),
        ...(press && this.before && this.before.press === press ? { changed: true } : {}) };
    },
    /** The four cyan corner marks Set up OBS finds its crop by; they go by themselves when no word comes. */
    marks(on) {
      clearTimeout(this.marked);
      document.querySelectorAll('.obs-mark').forEach(element => element.remove());
      if (!on) return;
      ['left:0;top:0', 'right:0;top:0', 'left:0;bottom:0', 'right:0;bottom:0'].forEach(corner => {
        const mark = document.createElement('i');
        mark.className = 'obs-mark';
        mark.style.cssText = corner;
        document.body.appendChild(mark);
      });
      this.marked = setTimeout(() => this.marks(false), 15000);
    },
    /** Presenting window: the countdown ended and the mark is made. */
    onMarked() { if (this.peerLater) obsBeep(); showToast(ui('obs.marked')); },
    /** Presenting window: the OBS window's take, kept here (and over a reload). */
    onRows(payload) {
      if (!payload) return;
      this.peerLog = payload;
      obsMarkers.onTake(payload.start);
      try { sessionStorage.setItem(this.KEY + '-peer', JSON.stringify(payload)); } catch (e) { /* kept in this window */ }
    },
    peer() {
      if (!this.peerLog) { try { this.peerLog = JSON.parse(sessionStorage.getItem(this.KEY + '-peer')); } catch (e) { /* storage blocked */ } }
      return this.peerLog;
    },
    /** Presenting window: the chapter lines go to the clipboard, or into a file when it refuses. */
    copyChapters() {
      const log = this.peer();
      if (!log) return;
      const text = youtubeChapters(log.rows, name => titleOf(scenes.find(scene => scene.dataset.name === name) || currentScene()), (Date.now() - log.start) / 1000);
      if (!text) { showToast(ui('obs.fewChapters')); return; }
      const save = () => downloadFile(outputStem(pageFileStem() || fileStem(shownTitle()), 'chapters') + '.txt', text, 'text/plain');
      try { navigator.clipboard.writeText(text).then(() => showToast(ui('obs.chaptersCopied')), save); } catch (e) { save(); }
    },
    /** Presenting window: the video description of the last take, as a text file: title, chapters and the links of its slides. */
    saveDescription() {
      const log = this.peer();
      if (!log) return;
      const slideNamed = name => scenes.find(scene => scene.dataset.name === name), last = log.rows.length ? log.rows[log.rows.length - 1].take : 0;
      const chapters = youtubeChapters(log.rows, name => titleOf(slideNamed(name) || currentScene()), (Date.now() - log.start) / 1000);
      const links = [...new Set(log.rows.filter(row => row.take === last).map(row => row.name))].map(slideNamed).filter(Boolean)
        .flatMap(scene => [...scene.querySelectorAll('a[href]')].map(a => ({ text: a.textContent, href: a.getAttribute('href') })).filter(link => /^https?:/i.test(link.href)));
      downloadFile(outputStem(pageFileStem() || fileStem(shownTitle()), 'description') + '.txt', youtubeDescription(shownTitle(), chapters, links), 'text/plain');
    },
    /** Presenting window: the subtitles of the last take, timed from its sync mark. */
    saveSubtitles() {
      const log = this.peer();
      if (log) transcriptKeeper.saveFromMark(log.start, outputStem(pageFileStem() || fileStem(shownTitle()), 'subtitles'));
    },
    /** True when the key colour is also on a slide (worked out once per colour). */
    clash() {
      if (!(this.color in this.clashes)) this.clashes[this.color] = obsKeyClash(slideColours(), OBS_KEYS[this.color]);
      return this.clashes[this.color];
    },
    /** Fit the stage before measuring a slide's webcam, only when its pane changes. */
    fitPane(pane) {
      const css = pane ? 'left:' + pane.x + 'px;top:' + pane.y + 'px;width:' + pane.width + 'px;height:' + pane.height + 'px' : 'left:0;top:0;width:100%;height:100%;visibility:hidden';
      if (css === this.paneCss) return;
      this.paneCss = this.pane.style.cssText = css;
      fitStageToWindow();
    },
    /** Where the camera is now: the slide's own camera element (when it is on show), else data-cam. */
    place() {
      const scene = currentScene(), band = this.youtube ? Math.round(window.innerHeight * .14) : 0;
      const own = scene && Array.from(scene.querySelectorAll('.fx-webcam')).find(element => !cueAccess.hidden(element));
      if (own) {
        const pane = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight - band };
        this.fitPane(pane);
        const rect = own.getBoundingClientRect();
        return demoMode.camLayout({ pane,
          box: { x: rect.left, y: rect.top, width: rect.width, height: rect.height, radius: own.getAttribute('data-shape') === 'circle' ? '50%' : '4%' } }, pane);
      }
      let cam = cameraPlaceFor(deck, scene);
      if (demoMode.shown && /^(beside|half|full)/.test(cam.place)) cam = Object.assign({}, cam, { place: cam.place === 'beside-left' ? 'bottom-left' : 'bottom-right' });   // (a demo needs the whole window: the camera waits in a corner)
      return demoMode.camLayout(obsBandLayout(cam, window.innerWidth, window.innerHeight, band), { width: window.innerWidth, height: window.innerHeight - band });
    },
    /** True while the room sees nothing of the talk: then the camera is covered too. */
    covered() { return isBlank() || audienceHold.on || !!sync.waitingForSnapshot; },
    /** Draws the pane and the camera box when anything changed, asks for or lets go of the camera. */
    update(fast = false) {
      const way = this.wayNow();
      if (this.fast && way !== 'later') this.stopFast();
      const layout = this.place(), frame = cameraPlaceFor(deck, currentScene()).frame, covered = this.covered(), box = covered || layout.hidden ? null : layout.box;
      this.shownBox = layout.hidden ? null : layout.box;   // (also while covered: OBS's camera waits where the slide wants it)
      const want = way === 'window' && !!layout.box;
      if (want && !this.stream && !this.asking && !this.failed) this.acquire();
      if (!want && this.stream) this.release();   // (no camera on this slide: its light goes out)
      this.record(box);
      if (this.ending && this.ending.at !== state.currentIndex) this.showEnd(false);
      const look = JSON.stringify([layout, frame, covered, way, this.color, this.test, !!this.stream, this.failed]);
      if (look === this.last) {
        if (!fast && ++this.beat % 5 === 0) this.tellOwner();   // (once a second: a reloaded presenter, or one that missed the first word, learns it)
        return;
      }
      this.last = look;
      this.fitPane(layout.pane);
      this.box.classList.toggle('is-bordered', frame.startsWith('border'));
      this.box.classList.toggle('is-shadowed', frame.endsWith('shadow'));
      this.box.hidden = !box || (way === 'window' && !!this.asking && !this.test);   // (no black box while the camera starts)
      deck.classList.toggle('is-obs-test', this.test);
      this.sizeNote.hidden = !this.test;
      if (this.test) this.noteSize();
      if (box) {
        this.box.style.cssText = 'left:' + box.x + 'px;top:' + box.y + 'px;width:' + box.width + 'px;height:' + box.height + 'px;border-radius:' + box.radius +
          ';background:' + (way !== 'window' || this.test ? OBS_KEYS[this.color] : '#000');
        const video = this.box.querySelector('video');
        video.hidden = !(way === 'window' && this.stream && !this.test);
        if (!video.hidden && video.srcObject !== this.stream) { video.srcObject = this.stream; video.play().catch(() => {}); }
        const ratio = window.devicePixelRatio;
        this.box.querySelector('span').textContent = way === 'window' && this.failed ? ui('obs.cameraFailed') : this.test ? Math.round(box.width * ratio) + ' × ' + Math.round(box.height * ratio) + ' @ ' + Math.round(box.x * ratio) + ', ' + Math.round(box.y * ratio)
          : way === 'later' && !this.log && this.clash() ? ui('obs.keyClash') : '';   // (no words in the opening once a take runs: they would be keyed out too)
      }
      this.tellOwner();
    },
    /** The window's size in real pixels, with a warning below 1920 x 1080 (2 px of rounding allowed): OBS would record a cut or black edge. */
    noteSize() {
      const width = Math.round(window.innerWidth * window.devicePixelRatio), height = Math.round(window.innerHeight * window.devicePixelRatio), small = width < 1918 || height < 1078;
      this.sizeNote.classList.toggle('is-small', small);
      this.sizeNote.textContent = ui(small ? 'obs.sizeSmall' : 'obs.size', { size: width + ' × ' + height });
    },
    /** Tells the presenting window whether the camera is in use here (then it opens no second one). */
    tellOwner() {
      const way = this.wayNow();
      sendToPeer('obs-camera', { own: way === 'later' || (way === 'window' && !!(this.stream || this.asking)), later: way === 'later', youtube: this.youtube,
        way, box: this.shownBox || null, width: window.innerWidth, height: window.innerHeight });
      if (this.log) sendToPeer('obs-rows', { take: this.log.take, start: this.log.start, rows: this.log.rows });   // (the presenter view keeps them: Copy works after this window closed)
    },
    /** Asks the browser for the camera, large enough for half a screen. */
    acquire() {
      if (!cameraBubble.supported()) { this.failed = true; return; }
      this.asking = navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false })
        .then(stream => {
          if (this.wayNow() !== 'window' || !this.place().box) { cameraBubble.stop(stream); return; }
          this.stream = stream;
          stream.getVideoTracks()[0].addEventListener('ended', () => { this.stream = null; this.failed = true; this.last = ''; });   // (the camera was taken away)
        })
        .catch(() => { this.failed = true; })
        .finally(() => { this.asking = null; this.last = ''; this.update(); });
    },
    release() { cameraBubble.stop(this.stream); this.stream = null; },
  };
  /** The presenting window: the OBS window holds the camera (or gave it back); a camera running here or in the audience window stops. */
  obsWindow.onReply = payload => {
    const own = !!(payload && payload.own);
    obsWindow.peerLater = !!(payload && payload.later);
    obsWindow.peerYoutube = !!(payload && payload.youtube);
    if (own === liveCamera.inObs) return;
    if (own) liveCamera.stopAll(true);
    liveCamera.inObs = own;
    updatePresenterView();
  };
  /** A short beep, for lining up the camera's sound (only after a key or click in this window). */
  function obsBeep() {
    try {
      const audio = new AudioContext(), tone = audio.createOscillator(), loud = audio.createGain();
      tone.frequency.value = 1000;
      loud.gain.value = .5;
      tone.connect(loud).connect(audio.destination);
      tone.start();
      tone.stop(audio.currentTime + .15);
      tone.onended = () => audio.close();
    } catch (e) { /* no sound here */ }
  }
  /** The colours the slides are drawn in: [[r, g, b], …] of texts, boxes, shapes and gradients. */
  function slideColours() {
    const found = new Set();
    document.querySelectorAll('section.scene, section.scene *').forEach(element => {
      const style = getComputedStyle(element);
      (style.color + style.backgroundColor + style.backgroundImage + style.fill + style.stroke + (parseFloat(style.borderTopWidth) ? style.borderTopColor : ''))
        .replace(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/g, (all, r, g, b, alpha) => { if (alpha === undefined || Number(alpha) > .5) found.add(r + ',' + g + ',' + b); return all; });
    });
    return Array.from(found, colour => colour.split(',').map(Number));
  }
