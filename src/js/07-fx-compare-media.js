//@ Effects: before/after, balance, versus, plans, ranking, device, browser, chat, notifications, code diff, code, photo pile.
//@ uses: chartPart, effects, clamp, glide, CONFIG, seededRandom, revealStepOf, slideText (from 07-effects-registry, 03-helpers, 01-config, 07-chart-helpers, 04b-languages)
//@ where: shared
  /* ---- fx-balance: the beam tips with the weight (data-weight) of the items dropped on each pan ---- */
  effects.push({
    name: 'balance',
    selector: '.fx-balance',
    /** How far the beam leans (-4 to 4) with the items shown up to `step`: more weight on the cons tips it right. */
    leanAt(el, step) {
      let pros = 0;
      let cons = 0;
      el.querySelectorAll('.bal-item').forEach(item => {
        if (Number(item.dataset.revealStep) > step) return;
        const weight = Number(item.dataset.weight) || 1;
        if (item.closest('.bal-cons')) cons += weight; else pros += weight;
      });
      return clamp(Math.round(cons - pros), -4, 4);
    },
    LEANS: ['bal-lean-l4', 'bal-lean-l3', 'bal-lean-l2', 'bal-lean-l1', '', 'bal-lean-r1', 'bal-lean-r2', 'bal-lean-r3', 'bal-lean-r4'],
    /** Puts the lean for `step` on the element as a class (the CSS tips the beam by it; a class, not a :has() rule, so a change restyles only this effect). */
    setLean(el, step) {
      const lean = this.leanAt(el, step);
      this.LEANS.forEach((name, at) => { if (name) el.classList.toggle(name, at - 4 === lean); });
    },
    /** The slide comes on: coming back with Back or with less motion, the beam jumps to its place. */
    enter(el, scene, info) {
      el._fx = { fresh: !!info.showEndState };
      el.classList.toggle('fx-instant', !!info.showEndState || !!info.reduced);
    },
    /** A click: the beam tips toward the heavier side and settles with a small wobble. */
    step(el, step, scene, info) {
      const fx = el._fx || (el._fx = { fresh: false });
      if (fx.fresh) fx.fresh = false;
      else if (!info.reduced) el.classList.remove('fx-instant');
      this.setLean(el, step);
    },
    /** Back to the start: an empty, level scale. */
    leave(el) {
      el._fx = null;
      el.classList.remove('fx-instant');
      this.setLean(el, 0);
    },
    /** A still copy: the end state. */
    still(el) {
      this.setLean(el, Infinity);
    },
    /** A still copy before the first click: a level scale. */
    first(el) { this.setLean(el, 0); },
  });

  /* ---- fx-versus: the halves slide in and the VS settles in on click 1 (CSS plays it; the script only keeps Back instant) ---- */
  effects.push({
    name: 'versus',
    selector: '.fx-versus',
    /** The slide comes on: coming back with Back, everything is in place at once. */
    enter(el, scene, info) {
      el._fx = { fresh: !!info.showEndState };
      el.classList.toggle('fx-instant', !!info.showEndState);
    },
    /** After the first call the animations play normally again. */
    step(el) {
      const fx = el._fx || (el._fx = { fresh: false });
      if (fx.fresh) fx.fresh = false;
      else el.classList.remove('fx-instant');
    },
    /** Back to the start. */
    leave(el) {
      el._fx = null;
      el.classList.remove('fx-instant');
    },
  });

  /* ---- fx-plans: the recommended card lifts and glows on click 1 (CSS plays it; the script keeps Back instant and stops the glow) ---- */
  effects.push({
    name: 'plans',
    selector: '.fx-plans',
    /** The slide comes on: the glow may run; coming back with Back, the card is in place at once. */
    enter(el, scene, info) {
      el._fx = { fresh: !!info.showEndState };
      el.classList.remove('fx-paused');
      el.classList.toggle('fx-instant', !!info.showEndState);
    },
    /** After the first call the transitions play normally again. */
    step(el) {
      const fx = el._fx || (el._fx = { fresh: false });
      if (fx.fresh) fx.fresh = false;
      else el.classList.remove('fx-instant');
      el.classList.toggle('fx-chosen', !!el.querySelector('.plan-best.is-revealed'));   // (the CSS keeps the plans equal until the best one is chosen; a class, not :has())
    },
    /** The slide goes: the running glow stops (the chosen card stays lifted while the slide leaves; step sets it again on the next visit). */
    leave(el) {
      el._fx = null;
      el.classList.remove('fx-instant');
      el.classList.add('fx-paused');
    },
  });

  /* ---- fx-ranking: rows glide to their final place with the FLIP technique, their numbers count ---- */
  effects.push({
    name: 'ranking',
    selector: '.fx-ranking',
    /** The place (0 = top) of every row at click `step`: rows clicked so far sit in their final place, the rest fill the other places in their start order. */
    slotsAt(rows, step) {
      const waiting = rows.map((row, index) => index).filter(index => Number(rows[index].dataset.revealStep) > step);
      const freeSlots = waiting.slice();
      waiting.sort((a, b) => (Number(rows[a].dataset.start) || a + 1) - (Number(rows[b].dataset.start) || b + 1) || a - b);
      const slots = rows.map((row, index) => index);
      waiting.forEach((rowIndex, position) => { slots[rowIndex] = freeSlots[position]; });
      return slots;
    },
    /** Puts the rows in their places (CSS order); with `animate`, each row glides from where it was and its number counts. */
    place(el, slots, animate) {
      const fx = el._fx;
      const rows = Array.from(el.querySelectorAll('.rank-row'));
      const first = rows.map(row => row.getBoundingClientRect().top);
      fx.animations.forEach(animation => animation.cancel());
      fx.animations = [];
      rows.forEach((row, index) => {
        row.style.order = slots[index];
        const number = row.querySelector('.rank-num');
        if (number) number.style.setProperty('--rk-num', slots[index] + 1);
      });
      if (animate) {
        const scale = el.getBoundingClientRect().width / el.offsetWidth || 1;
        let moved = 0;
        rows.forEach((row, index) => {
          const shift = (first[index] - row.getBoundingClientRect().top) / scale;
          if (Math.abs(shift) < 1) return;
          const timing = { duration: 750, delay: moved * 70, easing: 'cubic-bezier(.3, 1.25, .5, 1)', fill: 'backwards' };
          moved += 1;
          fx.animations.push(row.animate([{ transform: 'translateY(' + shift + 'px)' }, { transform: 'none' }], timing));
          const number = row.querySelector('.rank-num');
          if (number) fx.animations.push(number.animate([{ '--rk-num': String(fx.slots[index] + 1) }, { '--rk-num': String(slots[index] + 1) }], timing));
        });
      }
      fx.slots = slots;
    },
    /** The slide comes on: nothing placed yet; the first step sets the start order at once. */
    enter(el) {
      this.leave(el);
      el._fx = { slots: null, animations: [] };
    },
    /** A still copy before the first click: the rows in their start places. */
    first(el) {
      this.enter(el);
      this.place(el, this.slotsAt(Array.from(el.querySelectorAll('.rank-row')), 0), false);
    },
    /** A click: rows up to this click glide to their final place. */
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      const rows = Array.from(el.querySelectorAll('.rank-row'));
      this.place(el, this.slotsAt(rows, step), !!fx.slots && !info.reduced);
    },
    /** Stops the animations and puts the rows back in their written order. */
    leave(el) {
      const fx = el._fx;
      if (fx) fx.animations.forEach(animation => animation.cancel());
      el._fx = null;
      el.querySelectorAll('.rank-row').forEach(row => {
        row.style.removeProperty('order');
        const number = row.querySelector('.rank-num');
        if (number) number.style.removeProperty('--rk-num');
      });
    },
  });

  /* ---- fx-device: a laptop and a phone with real screens ----
     A screen (.fx-screen) holds the drawn app (an SVG in the theme's colours), a tall screenshot (<img class="fx-page" data-asset>) or a
     clip (<video class="fx-page slide-video" data-asset muted loop>, played with the slide). On entry the devices tilt in with a short 3D
     turn (not with less motion, nor with Back). Without data-screen-stops the CSS scrolls the screens slowly up and down; with
     data-screen-stops="0, 40%, 80%" the screens rest at the first stop and each empty .fx-stop click item moves them to the next one
     (a still copy: the last stop). The phone comes forward at the click of .fx-click (CSS). */
  effects.push({
    name: 'device',
    selector: '.fx-device',
    /** The stops of data-screen-stops, each 0 to 1 of the screen's scroll ("40%", "40" and ".4" are the same); [] without them. */
    stops(el) {
      return String(el.getAttribute('data-screen-stops') || '').split(/[,;\s]+/).filter(Boolean).map(part => {
        const number = parseFloat(part);
        return Number.isFinite(number) ? clamp(/%$/.test(part) || number > 1 ? number / 100 : number, 0, 1) : NaN;
      }).filter(Number.isFinite);
    },
    /** The stop at click `step` (none: the end): the first, and one further for each .fx-stop whose click has come; null without stops. */
    at(el, step) {
      const stops = this.stops(el);
      if (!stops.length) return null;
      const passed = Array.from(el.querySelectorAll('.fx-stop[data-reveal-step]')).filter(item => step === undefined || revealStepOf(item) <= step).length;
      return stops[Math.min(stops.length - 1, passed)];
    },
    /** Moves the screens to a stop (--fx-at; css/5b glides there). */
    show(el, value) {
      if (value === null) el.style.removeProperty('--fx-at'); else el.style.setProperty('--fx-at', String(value));
    },
    build(el) { this.show(el, this.at(el)); },
    /** A click: what moved (the phone came forward, or the screens went on to their next stop). */
    spoken(el, step) {
      const phone = el.querySelector('.fx-click[data-reveal-step]');
      return slideText(phone && revealStepOf(phone) === step ? 'said.phoneForward' : 'said.screensOn');
    },
    /** The slide comes: the turn starts again (not with Back or less motion). */
    enter(el, scene, info) {
      el.classList.remove('is-tilting');
      if (info && (info.showEndState || info.reduced)) return;
      void el.offsetWidth;   // (the turn starts again on every visit)
      el.classList.add('is-tilting');
    },
    step(el, step) { this.show(el, this.at(el, step)); },
    leave(el) { el.classList.remove('is-tilting'); },
    first(el) { const stops = this.stops(el); this.show(el, stops.length ? stops[0] : null); },
    still(el) { this.show(el, this.at(el)); },
  });

  /* ---- fx-browser: types the address (a run-time copy of the text), adds a loading bar; click 1 starts the CSS sequence,
     and fx-done marks it finished (at once with Back or less motion, else when the sequence ends: the still copy's state) ---- */
  effects.push({
    name: 'browser',
    selector: '.fx-browser',
    /** Adds the typed-address copy and the loading bar after the authored parts. */
    build(el) {
      const url = el.querySelector('.fx-url');
      const text = url ? url.textContent.trim() : '';
      const typed = chartPart('span', 'fx-typed');
      typed.textContent = text;
      typed.style.setProperty('--n', Math.max(1, text.length));
      const loading = chartPart('span', 'fx-loading');
      el.appendChild(typed);
      el.appendChild(loading);
    },
    /** The slide comes on screen: wait for click 1. */
    enter(el, scene, info) {
      el.classList.remove('fx-done');
      el._fx = { fresh: true };
    },
    /** Click 1 plays the sequence; arriving already past it (Back, less motion) shows the finished page at once. */
    step(el, step, scene, info) {
      const state = el._fx || (el._fx = { fresh: true });
      if (step >= 1 && state.ran) return;   // (a later click: the page stays as it is, it does not load again)
      state.ran = step >= 1;
      const jump = state.fresh || info.showEndState || info.reduced;
      state.fresh = false;
      el.classList.toggle('fx-done', step >= 1 && jump);
      if (step >= 1 && !jump) this.finish(el, state); else state.run = null;
    },
    /** When the played sequence has run its course, marks the page finished (fx-done), the state a still copy shows. */
    finish(el, state) {
      const run = state.run = {};
      let playing = [];
      try { playing = el.getAnimations({ subtree: true }).filter(animation => /^fx-browser-/.test(animation.animationName || '')); } catch (error) { /* no getAnimations */ }
      Promise.all(playing.map(animation => animation.finished)).then(() => {
        if (el._fx === state && state.run === run) el.classList.add('fx-done');
      }, () => { /* cancelled: the slide or the click went */ });
    },
    /** The slide goes: back to the waiting state. */
    leave(el) {
      el.classList.remove('fx-done');
      el._fx = null;
    }
  });

  /* ---- fx-chat: one message per click, each after a short "typing..." bubble; the older ones glide up ---- */
  effects.push({
    name: 'chat',
    selector: '.fx-chat',
    /** Adds the "typing..." bubble as the last child. */
    build(el) {
      const typing = chartPart('div', 'fx-msg them fx-typing');
      typing.innerHTML = '<span class="fx-avatar"></span><span class="fx-bubble"><i></i><i></i><i></i></span>';
      el.appendChild(typing);
    },
    /** The slide comes on screen: no message yet. */
    enter(el) {
      this.stop(el);
      el._fx = { timer: 0, pending: null, anims: [], shown: 0, fresh: true };
      el.querySelectorAll('.fx-msg[data-reveal-step]').forEach(msg => msg.classList.remove('fx-in', 'fx-pop'));
    },
    /** Click n: typing, then message n; arriving at once (Back, less motion, first call) shows messages 1 to n. */
    step(el, step, scene, info) {
      const state = el._fx || (el._fx = { timer: 0, pending: null, anims: [], shown: 0, fresh: true });
      const messages = Array.from(el.querySelectorAll('.fx-msg[data-reveal-step]'));
      const numberOf = msg => Number(msg.getAttribute('data-reveal-step'));
      this.finishPending(el);
      const jump = state.fresh || info.showEndState || info.reduced || step !== state.shown + 1;
      state.fresh = false;
      state.shown = step;
      if (jump) {
        messages.forEach(msg => { msg.classList.toggle('fx-in', numberOf(msg) <= step); msg.classList.remove('fx-pop'); });
        this.waiting(el, step === 0 && !info.showEndState ? messages.find(msg => numberOf(msg) === 1) : null);
        return;
      }
      const next = messages.filter(msg => numberOf(msg) === step);
      if (!next.length) return;
      this.glide(el, () => this.waiting(el, next[0]));
      state.pending = next;
      state.timer = setTimeout(() => this.finishPending(el), CONFIG.stepMotionMs * .45);
    },
    /** The slide goes: stop everything and hide the messages again. */
    leave(el) {
      this.stop(el);
      el.querySelectorAll('.fx-msg[data-reveal-step]').forEach(msg => msg.classList.remove('fx-in', 'fx-pop'));
      el._fx = null;
    },
    /** A still copy before the first click: the "typing..." bubble of the first message, no message yet. */
    first(el) {
      el.classList.add('fx-live');
      el.querySelectorAll('.fx-msg[data-reveal-step]').forEach(msg => msg.classList.remove('fx-in', 'fx-pop'));
      this.waiting(el, el.querySelector('.fx-msg[data-reveal-step="1"]'));
    },
    /** The run-time "typing..." bubble of this chat. */
    typingBubble(el) { return el.querySelector('.fx-typing'); },
    /** The "typing..." bubble on the side of message `first`, with its avatar (round 305: also before the first click, so the panel is never an empty box); null hides it. */
    waiting(el, first) {
      const typing = this.typingBubble(el);
      typing.classList.toggle('fx-on', !!first);
      if (!first) return;
      typing.classList.toggle('me', first.classList.contains('me'));
      typing.classList.toggle('them', !first.classList.contains('me'));
      const from = first.querySelector('.fx-avatar'), to = typing.querySelector('.fx-avatar');
      if (to) to.textContent = from ? from.textContent : '';
    },
    /** Shows the waiting message now (the typing bubble goes). */
    finishPending(el) {
      const state = el._fx;
      if (!state || !state.pending) return;
      clearTimeout(state.timer);
      const messages = state.pending;
      state.pending = null;
      const typing = this.typingBubble(el);
      this.glide(el, () => {
        typing.classList.remove('fx-on');
        messages.forEach(msg => msg.classList.add('fx-in', 'fx-pop'));
      });
    },
    /** Runs `change` (which adds or removes something at the bottom) and slides the bubbles that were there to their new place. */
    glide(el, change) {
      const state = el._fx;
      const before = Array.from(el.children).filter(child => child.offsetParent).map(child => [child, child.offsetTop]);
      change();
      if (!state || motion.reduced) return;
      before.forEach(([child, top]) => {
        const delta = top - child.offsetTop;
        if (!delta || !child.offsetParent) return;
        state.anims.push(child.animate({ translate: ['0 ' + delta + 'px', '0 0'] }, { duration: CONFIG.stepMotionMs * .45, easing: 'cubic-bezier(.2,.75,.2,1)' }));
      });
    },
    /** Clears the timer and any running slide. */
    stop(el) {
      const state = el._fx;
      if (!state) return;
      clearTimeout(state.timer);
      state.anims.forEach(anim => anim.cancel());
      state.anims = [];
      state.pending = null;
      const typing = el.querySelector('.fx-typing');
      if (typing) typing.classList.remove('fx-on');
    }
  });

  /* ---- fx-notifications: only switches the effect on (the CSS stacks the notifications and buzzes at each click) ---- */
  effects.push({ name: 'notifications', selector: '.fx-notifications' });

  /* ---- fx-code-diff: only switches the effect on (the CSS applies one hunk per click) ---- */
  effects.push({
    name: 'code-diff',
    selector: '.fx-code-diff',
    /** A still copy (print, handout): every hunk applied (fx-live folds the red lines away, shows the green ones), as the talk ends. */
    still(el) { el.classList.add('fx-live'); },
  });

  /* ---- fx-code: a code window; its colours are written in the markup (tok-k keyword, tok-s string, tok-c comment, tok-n number), so a copy needs no script.
     A line with a click (data-reveal-step) lights up at that click and the other lines dim; the lit lines stay until a later click lights others. ---- */
  effects.push({
    name: 'code',
    selector: '.fx-code',
    /** A click: the lines of the latest click so far (at or before `step`) light up, the rest dims; before the first such click nothing dims. */
    step(el, step) {
      const lines = Array.from(el.querySelectorAll('.code-line'));
      const lit = lines.reduce((best, line) => { const at = revealStepOf(line); return at && at <= step && at > best ? at : best; }, 0);
      lines.forEach(line => line.classList.toggle('is-focus', !!lit && revealStepOf(line) === lit));
      el.classList.toggle('fx-code-focusing', !!lit);
    },
    /** The slide goes: nothing lit. */
    leave(el) { this.step(el, 0); },
    /** A still copy: as the talk ends, the last click's lines lit. */
    still(el) { this.step(el, Infinity); },
  });

  /* ---- fx-photo-pile: each click drops one photo onto the table (random but seeded angle, a bounce, a shadow that tightens) ---- */
  effects.push({
    name: 'photo-pile',
    selector: '.fx-photo-pile',
    /** The slide comes on screen: an empty table. */
    enter(el) {
      this.clear(el);
      el._fx = { anims: new Map(), shown: 0, fresh: true };
    },
    /** Click n: photo n drops; arriving at once (Back, less motion, first call) puts photos 1 to n down without animation. */
    step(el, step, scene, info) {
      const state = el._fx || (el._fx = { anims: new Map(), shown: 0, fresh: true });
      const jump = state.fresh || info.showEndState || info.reduced || step !== state.shown + 1;
      state.fresh = false;
      state.shown = step;
      el.querySelectorAll('.fx-photo').forEach(photo => {
        const number = Number(photo.getAttribute('data-reveal-step'));
        const playing = state.anims.get(photo);
        if (number > step) {
          if (playing) { playing.cancel(); state.anims.delete(photo); }
          return;
        }
        if (playing) return;
        state.anims.set(photo, this.drop(el, photo, number, !jump && number === step));
      });
    },
    /** The slide goes: the table is empty again. */
    leave(el) {
      this.clear(el);
      el._fx = null;
    },
    /** Stops and removes every photo animation of this pile. */
    clear(el) {
      if (el._fx) el._fx.anims.forEach(anim => anim.cancel());
      if (el._fx) el._fx.anims.clear();
    },
    /** Where photo `number` ends up: its slot from the CSS plus a seeded shift and angle (the same in both windows). */
    pose(photo, number) {
      const style = getComputedStyle(photo);
      const seed = photo.textContent.trim() + '|' + number;
      return {
        x: (parseFloat(style.getPropertyValue('--x')) || 0) + (seededRandom(seed + 'x') - .5) * 24,
        y: (parseFloat(style.getPropertyValue('--y')) || 0) + (seededRandom(seed + 'y') - .5) * 40,
        rot: (seededRandom(seed + 'r') - .5) * 12,
        side: seededRandom(seed + 's') - .5
      };
    },
    /** Puts the photo down; with `animate` it falls from above, lands, bounces twice and settles. */
    drop(el, photo, number, animate) {
      const pose = this.pose(photo, number);
      const at = (x, y, rot, scale) => 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg) scale(' + scale + ')';
      const near = '0 8px 16px rgb(0 0 0 / .4)';
      const landed = { transform: at(pose.x, pose.y, pose.rot, 1), boxShadow: near, opacity: 1 };
      if (!animate) return photo.animate([landed, landed], { duration: 0, fill: 'forwards' });
      const startY = -(el.clientHeight / 2 + 320);
      const frames = [
        { transform: at(pose.x + pose.side * 260, startY, pose.rot + pose.side * 24, 1.3), boxShadow: '0 110px 60px rgb(0 0 0 / .12)', opacity: 1, easing: 'cubic-bezier(.55,0,.9,.55)' },
        { offset: .5, transform: at(pose.x, pose.y, pose.rot, 1), boxShadow: near, opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { offset: .68, transform: at(pose.x, pose.y - 30, pose.rot - pose.side * 4, 1.03), boxShadow: '0 30px 28px rgb(0 0 0 / .2)', opacity: 1, easing: 'cubic-bezier(.6,0,.9,.5)' },
        { offset: .82, transform: at(pose.x, pose.y, pose.rot, 1), boxShadow: near, opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { offset: .91, transform: at(pose.x, pose.y - 8, pose.rot, 1), boxShadow: '0 14px 20px rgb(0 0 0 / .3)', opacity: 1, easing: 'cubic-bezier(.6,0,.9,.5)' },
        { offset: 1, ...landed }
      ];
      return photo.animate(frames, { duration: 1150, fill: 'forwards' });
    }
  });

