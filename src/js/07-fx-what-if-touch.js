//@ Effects: what-if under a finger and the keys: the finger's drag along the slider (whatIfFinger), its magnet to the presets (whatIfMagnet), the preset's name in a bubble over the finger (whatIfBubble), a preset's pop (whatIfPop), the focus given back (whatIfLetGo) and the controls' keys kept from the slides (whatIfKeys).
//@ uses: clamp, motion, deck, isTouchScreen (from 03-helpers, 02-state, 05-sync)
//@ where: shared
  /* ---- fx-what-if under a finger (round 246: its own part; the effect itself is 07-fx-what-if) ----
     A finger on the slider is pulled to a preset close by (a magnet: about 12 screen px, at least half a place and at most one place, so the place beside a preset
     stays in reach) and is let go only a little further out (no flicker at the edge); while it holds, the preset's name shows in a bubble over the finger. Only the finger
     that took the slider moves it: a second finger elsewhere does nothing. A mouse and the keys keep the slider's own way, place by place. */
  const WHAT_IF_MAGNET_PX = 12;   // a finger's slider is pulled to a preset within this many screen px of it (between half a place and one place)
  const WHAT_IF_MAGNET_HOLD_PX = 4;   // once held, the finger goes this much further before the preset lets go (at least a fifth of a place, never past 1.2 places: the place beside a preset keeps a few px of its own)
  /** The magnet of a finger's slider: `position` is the finger's place (in places, not rounded), `presets` their places (-1 for a preset with none), `held` the preset that
      holds the slider now (or null), `placePx` the screen px of one place. Gives { index, held }: the place the slider stands at and the preset that holds it (or null). */
  function whatIfMagnet(position, presets, held, placePx) {
    const per = placePx > 0 ? placePx : 1;
    const reach = Math.min(1, Math.max(0.5, WHAT_IF_MAGNET_PX / per)), keep = Math.min(1.2, reach + Math.max(0.2, WHAT_IF_MAGNET_HOLD_PX / per));
    const room = place => { const gap = Math.min(...presets.filter(other => other >= 0 && other !== place).map(other => Math.abs(other - place))); return gap <= 1 ? 0.5 : gap / 2 - 0.25; };   // (round 247: two presets close together leave the place between them a quarter place each way of its own; side by side, each has its half)
    if (held !== null && held !== undefined && held >= 0 && presets.includes(held) && Math.abs(position - held) <= Math.min(keep, room(held) + 0.1)) return { index: held, held };
    let best = null;
    presets.forEach(place => { if (place >= 0 && Math.abs(place - position) <= Math.min(reach, room(place)) && (best === null || Math.abs(place - position) < Math.abs(best - position))) best = place; });
    return best === null ? { index: Math.round(position), held: null } : { index: best, held: best };
  }
  /** A short pop of a preset's button as a finger lands on it (none with reduced motion). */
  function whatIfPop(button) {
    if (!button || motion.reduced) return;
    button.classList.remove('is-snap');
    void button.offsetWidth;
    button.classList.add('is-snap');
    setTimeout(() => button.classList.remove('is-snap'), 300);
  }
  /** The name `name` of the preset that holds a finger's slider `range`, in a small bubble over the finger `touch` (screen px; on a slide turned a quarter, turned with it and
      beside the finger on the slide's own up); `name` '' or no `touch` hides it. Run-time, never saved, hidden from a screen reader (the slider says its value itself). */
  function whatIfBubble(wi, range, touch, name) {
    let bubble = wi.bubble;
    if (!touch || !name) { if (bubble) bubble.hidden = true; return; }
    const host = range.closest('[aria-modal="true"]') || deck;
    if (!bubble || bubble.parentNode !== host) {
      if (bubble) bubble.remove();
      bubble = wi.bubble = document.createElement('div');
      bubble.className = 'wi-bubble';
      bubble.setAttribute('aria-hidden', 'true');
      bubble.setAttribute('data-fx-runtime', '');
      host.appendChild(bubble);
    }
    const turned = !!range.closest('.phone-slide-view.is-turned'), box = host.getBoundingClientRect(), language = range.closest('[lang]');
    bubble.lang = language ? language.lang : '';   // (the preset's name is the slides' words)
    bubble.textContent = name;
    bubble.hidden = false;
    bubble.classList.toggle('is-turned', turned);
    const half = (turned ? bubble.offsetHeight : bubble.offsetWidth) / 2 + 8, along = turned ? touch.clientY : touch.clientX, room = turned ? innerHeight : innerWidth;
    const kept = clamp(along, half, Math.max(half, room - half));   // (along the slider it stays on the screen; across, it sits 56 px from the finger, clear of it)
    bubble.style.left = (turned ? touch.clientX + 56 : kept) - box.left + 'px';
    bubble.style.top = (turned ? kept : touch.clientY - 56) - box.top + 'px';
  }

  /** Takes the focus off a control of the what-if `el` (a click gives the keys back to the slides): inside a modal layer (the phone's full-screen slide) the layer keeps it, never the page behind. */
  function whatIfLetGo(el) {
    const active = document.activeElement;
    if (!active || active === el || !el.contains(active)) return;
    const layer = el.closest('[aria-modal="true"]');
    if (layer && layer.hasAttribute('tabindex')) layer.focus({ preventScroll: true, focusVisible: false });
    if (document.activeElement === active && active.blur) active.blur();
  }
  const WHAT_IF_THUMB_PX = 30;   // the slider's knob, as wide as css effects-sankey-whatif makes it: its middle reaches only from half a knob in at each end
  const WHAT_IF_LIVE_THUMB_PX = 28;   // the knob of the phone's full-screen slide in screen px at the least (css phone-view.css --psv-thumb)
  /** Where along a slider a finger is, 0 to 1: `offset` px from its start on a track `length` px long whose knob is `thumb` px wide (the knob's middle is the value). */
  function whatIfTrackShare(offset, length, thumb) { return length > thumb ? clamp((offset - thumb / 2) / (length - thumb), 0, 1) : 0; }
  /** A finger on the slider `range` of what-if `wi` (round 245): the slider follows it along its own line, a turned slide's down the screen too (the browser's own drag does
      not follow a turned slider), snapped to a preset close by while it moves (so the preset ticks as the finger reaches it; round 246: a magnet, whatIfMagnet, with the
      preset's name over the finger); only the finger that took it moves it (round 246: a second finger elsewhere does nothing); `move(index)` shows each place (the slider
      already stands there), `done()` ends it. A mouse and the keys keep the slider's own way, place by place. */
  function whatIfFinger(wi, range, move, done) {
    const placeAt = touch => {
      const box = range.getBoundingClientRect(), down = box.height > box.width, length = down ? box.height : box.width;
      const thumb = Math.max(length * WHAT_IF_THUMB_PX / (range.offsetWidth || length), range.closest('.phone-slide-view.is-live') || isTouchScreen() ? WHAT_IF_LIVE_THUMB_PX : 0);   // (the knob scales with the slide; on a finger screen it is a finger's at the least, round 247: on every slide, css effects-sankey-whatif)
      const part = whatIfTrackShare(down ? touch.clientY - box.top : touch.clientX - box.left, length, thumb);
      return wi.snap(clamp(part, 0, 1) * wi.slider.count, length);
    };
    const own = list => Array.from(list).find(touch => touch.identifier === wi.finger);   // (the finger that took the slider)
    const follow = event => {
      if (event.type === 'touchstart') {
        if (wi.touch || event.touches.length !== 1) { if (!wi.touch && event.cancelable) event.preventDefault(); return; }   // (round 247: a finger of a pinch on the slider leaves it to the pinch: the browser's own drag does not move it either)
        wi.touch = true; wi.finger = event.touches[0].identifier; wi.landed = wi.index; wi.held = null;
      } else if (!wi.touch) return;
      const touch = own(event.touches);
      if (!touch) return;
      if (event.cancelable) event.preventDefault();   // (the finger is the slider's: no pan, no click after it)
      const index = placeAt(touch);
      whatIfBubble(wi, range, touch, wi.held === null ? '' : wi.presetName(wi.held));
      if (index === wi.index && event.type === 'touchmove') return;
      range.value = index;
      move(index);
    };
    range.addEventListener('touchstart', follow, { passive: false });
    range.addEventListener('touchmove', follow, { passive: false });
    ['touchend', 'touchcancel'].forEach(type => range.addEventListener(type, event => {
      if (!wi.touch || own(event.touches)) return;   // (another finger lifted: this one still holds the slider)
      wi.touch = false; wi.held = null;
      whatIfBubble(wi, range, null, '');
      done(); whatIfLetGo(range.closest('.fx-what-if'));   // (in the full-screen layer the layer keeps the focus)
    }));
  }
  /** Keeps the clicks and the keys of the slider and the buttons in `boxes` from moving the slides (PageDown, PageUp and the others still go to the slides). */
  function whatIfKeys(boxes, range) {
    boxes.forEach(box => {
      ['pointerdown', 'mousedown', 'dblclick'].forEach(type => box.addEventListener(type, event => event.stopPropagation()));   // (a drag here is no click of the slide)
      box.addEventListener('keydown', event => {
        const onSlider = event.target === range && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key);
        const onButton = event.target.tagName === 'BUTTON' && (event.key === ' ' || event.key === 'Enter');
        if (onSlider || onButton) event.stopPropagation();   // (these keys are the control's; PageDown, PageUp and the others still go to the slides)
        else if (event.key === 'Escape') whatIfLetGo(box.closest('.fx-what-if'));
      });
    });
  }
