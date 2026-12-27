//@ Section 20e: shorts, the vertical 9:16 take of Record a take: the pure helpers (boxes, crops, camera cover, slide range, the crops in the address) and shortsComposer, which draws each frame (camera above, the slide's words below) on a canvas that is recorded.
//@ uses: carouselCrop, carouselFit, editorRoutes, currentScene, stage, deck, root, ui (from 17-editor-carousel, 17-editor-routes, 02-state, 08-navigation, 04-texts)
//@ where: editor-only
  /* ---- Vertical take (YouTube Shorts) ----
     The take tab records itself as before (cut to the stage); the composer plays that share and the camera in two hidden videos and draws
     them on a 1080 x 1920 canvas: the camera above, the slide cut to its words and pictures below. Right of x 960 and under y 1440 only
     the theme's background: YouTube puts its buttons, title and captions there. The longest a Short may be: 3 minutes
     (support.google.com/youtube/answer/15424877). */
  const SHORTS = {
    size: [1080, 1920],
    camera: { x: 0, y: 0, width: 1080, height: 740 },
    slide: { x: 30, y: 760, width: 930, height: 680 },
    middle: { x: 30, y: 420, width: 930, height: 900 },   // (no camera)
    minCrop: 0.4,   // (a slide with one short word is not enlarged into a blur)
    maxMs: 180000,
    warnMs: 165000,
  };

  /** The part of the slide to show (parts 0 to 1) for its words and pictures `bounds`, in `area`: never narrower or lower than SHORTS.minCrop of the slide. */
  function shortsCrop(bounds, area) {
    const grow = (start, size) => (size >= SHORTS.minCrop ? [start, size] : [Math.min(1 - SHORTS.minCrop, Math.max(0, start + size / 2 - SHORTS.minCrop / 2)), SHORTS.minCrop]);
    const [x, width] = grow(bounds.x, bounds.width), [y, height] = grow(bounds.y, bounds.height);
    return carouselCrop({ x, y, width, height }, area);
  }
  /** The middle part of a `width` x `height` picture that fills `box` without stretching: { x, y, width, height } in the picture's pixels. */
  function shortsCover(width, height, box) {
    const scale = Math.max(box.width / width, box.height / height), w = box.width / scale, h = box.height / scale;
    return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
  }
  /** `list` from the item at `from` to the one at `to` (both kept; in either order). */
  function shortsRange(list, from, to) { return list.slice(Math.min(from, to), Math.max(from, to) + 1); }
  /** The chapters of `list` (slides in a row with the same title): [{ title, from, to }]. */
  function shortsChapters(list, key) {
    const chapters = [];
    list.forEach((item, at) => {
      const title = key(item), last = chapters[chapters.length - 1];
      if (last && last.title === title) last.to = at; else chapters.push({ title, from: at, to: at });
    });
    return chapters;
  }
  /** The crops' bounds as one address value ("name,x,y,w,h;…", in thousandths), and back. */
  function shortsEncode(bounds) {
    return encodeURIComponent(bounds.map(([name, part]) => [encodeURIComponent(name)].concat([part.x, part.y, part.width, part.height].map(value => Math.round(value * 1000))).join(',')).join(';'));
  }
  function shortsDecode(value) {
    const crops = new Map();
    const decode = text => { try { return decodeURIComponent(text); } catch (error) { return ''; } };
    decode(String(value || '')).split(';').forEach(entry => {
      const [encoded, ...numbers] = entry.split(','), name = decode(encoded);
      if (name && numbers.length === 4 && numbers.every(number => /^\d+$/.test(number))) crops.set(name, { x: numbers[0] / 1000, y: numbers[1] / 1000, width: numbers[2] / 1000, height: numbers[3] / 1000 });
    });
    return crops;
  }

  /** Draws one frame: the theme's plain background, the camera (cover) on top, the crop of the share's `source` rectangle below it. */
  function shortsDraw(context, { background, slide, source, crop, camera }) {
    const [width, height] = SHORTS.size;
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    const box = camera ? SHORTS.slide : SHORTS.middle;
    if (camera && camera.videoWidth) {
      const part = shortsCover(camera.videoWidth, camera.videoHeight, SHORTS.camera);
      context.drawImage(camera, part.x, part.y, part.width, part.height, SHORTS.camera.x, SHORTS.camera.y, SHORTS.camera.width, SHORTS.camera.height);
    }
    if (!slide) return;
    const place = carouselFit(crop, box);
    context.drawImage(slide, source.x + crop.x * source.width, source.y + crop.y * source.height, crop.width * source.width, crop.height * source.height, place.x, place.y, place.width, place.height);
  }

  /** A hidden video that plays `stream`. */
  function shortsVideo(stream) {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    video.className = 'take-source';
    video.setAttribute('aria-hidden', 'true');
    deck.appendChild(video);   // (a video off the page gets no frames of a shared tab in some browsers)
    video.play().catch(() => {});
    return video;
  }

  /** The newest picture of a video track: { read() (a VideoFrame, video or null), stop() }. Frames are read from the track itself: a video element gets none of a shared tab in some browsers. */
  function shortsFrames(track) {
    if (typeof window.MediaStreamTrackProcessor !== 'function') {
      const video = shortsVideo(new MediaStream([track]));
      return {
        read: () => video.readyState >= 2 ? video : null,
        stop() { video.pause(); video.srcObject = null; video.remove(); },
      };
    }
    const reader = new window.MediaStreamTrackProcessor({ track }).readable.getReader();
    let newest = null, stopped = false;
    const next = () => reader.read().then(({ value, done }) => {
      if (done || stopped) { if (value) value.close(); return; }
      if (newest) newest.close();
      newest = value;
      next();
    }).catch(() => {});
    next();
    return {
      read: () => newest,
      stop() { stopped = true; reader.cancel().catch(() => {}); if (newest) newest.close(); newest = null; },
    };
  }

  /** The camera of a vertical take: wide, as it fills the top of the picture. */
  function shortsCamera() { return navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false }); }
  /** What the recording tab's address says about a vertical take. */
  function shortsOptions(found) { return { shape: found.read('shape') === 'shorts' ? 'shorts' : '', crops: shortsDecode(found.read('crops')) }; }
  /** The recording bar and the tab's title say, at `ms`, when a Short gets too long (not on the page itself: that would be recorded). */
  function shortsBar(options, bar, ms) {
    if (!bar || options?.shape !== 'shorts') return;
    const label = ms >= SHORTS.maxMs ? 'take.shortsOver' : ms >= SHORTS.warnMs ? 'take.shortsNear' : 'take.recording';
    bar.classList.toggle('is-long', label !== 'take.recording');
    bar.querySelector('.take-label').textContent = ui(label);
    if (label !== 'take.recording') document.title = ui(label) + ' · ' + document.title;
  }

  /* Region Capture, not Element Capture: the composer got no frames from an element share. So the bar, over that region, hides until pointed at. */
  const shortsComposer = {
    /** A composer of `display` (the share of this tab; `mode` element, region or tab) and `camera` (a stream or null): { track, stop() }. `crops`: bounds per slide name. */
    start(display, camera, crops, mode) {
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = SHORTS.size;
      const context = canvas.getContext('2d'), frames = shortsFrames(display.getVideoTracks()[0]), face = camera ? shortsVideo(camera) : null;
      const area = camera ? SHORTS.slide : SHORTS.middle, background = getComputedStyle(root).getPropertyValue('--color-background').trim() || '#000';
      let name = '', since = 0, crop = null, target = null;
      const cropFor = sceneName => { const bounds = crops.get(sceneName); return bounds ? shortsCrop(bounds, area) : { x: 0, y: 0, width: 1, height: 1 }; };
      const pulse = document.createElement('i');   // (a shared element sends a picture only when it is painted again: this dot keeps a still slide coming)
      pulse.className = 'take-paint';
      pulse.setAttribute('aria-hidden', 'true');
      stage.appendChild(pulse);
      const draw = () => {
        pulse.classList.toggle('is-on');
        const scene = currentScene(), now = performance.now();
        if (scene && scene.dataset.name !== name) { name = scene.dataset.name; since = now; target = cropFor(name); }
        if (!crop) crop = target;
        else if (now - since > 200 && target) crop = { x: crop.x + (target.x - crop.x) * 0.25, y: crop.y + (target.y - crop.y) * 0.25, width: crop.width + (target.width - crop.width) * 0.25, height: crop.height + (target.height - crop.height) * 0.25 };   // (the old slide is still on screen at first)
        const slide = frames.read(), wide = slide ? slide.displayWidth || slide.videoWidth : 0, high = slide ? slide.displayHeight || slide.videoHeight : 0;
        let source = { x: 0, y: 0, width: wide, height: high };
        if (mode === 'tab') {   // (the whole tab: the stage is a part of it)
          const rect = stage.getBoundingClientRect(), sx = wide / window.innerWidth, sy = high / window.innerHeight;
          source = { x: rect.left * sx, y: rect.top * sy, width: rect.width * sx, height: rect.height * sy };
        }
        if (crop) shortsDraw(context, { background, slide, source, crop, camera: face });
      };
      const timer = setInterval(draw, 33);
      const output = canvas.captureStream(30), track = output.getVideoTracks()[0];
      return {
        track,
        snap() {
          const scene = currentScene();
          if (!scene) return;
          name = scene.dataset.name;
          since = 0;
          crop = target = cropFor(name);
          draw();
        },
        stop() {
          clearInterval(timer);
          track.stop();
          frames.stop();
          if (face) { face.srcObject = null; face.remove(); }
          pulse.remove();
        },
      };
    },
  };
