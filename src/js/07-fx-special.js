//@ Effects: particles, parallax, cube, zoom detail, fireworks.
//@ uses: chartPart, glide, effects, clamp, fontsOrCap, CONFIG (from 03-helpers, 07-effects-registry, 07-chart-helpers, 07-cover-title, 01-config)
//@ where: shared
  /* ---- fx-particles: a headline of about 2000 particles that fly in, burst apart on a click and re-form as a second line ---- */
  const PARTICLE_COUNT = 2200;
  const PARTICLE_PAD = 240;   // (the canvas reaches this far past the box, so a burst can fly out)
  const PARTICLE_PUSH_RADIUS = 110;

  /** Splits a text into lines that fit `maxWidth` (the font is already set on the context), as even as the same number of lines allows (no last word alone). */
  function particlesWrap(context, text, maxWidth) {
    const words = text.split(/\s+/).filter(Boolean);
    const wrap = width => words.reduce((lines, word) => {
      const longer = lines.length ? lines[lines.length - 1] + ' ' + word : word;
      if (lines.length && context.measureText(longer).width <= width) lines[lines.length - 1] = longer;
      else lines.push(word);
      return lines;
    }, []);
    const greedy = wrap(maxWidth);
    if (greedy.length < 2) return greedy;
    const even = wrap(Math.min(maxWidth, context.measureText(words.join(' ')).width / greedy.length * 1.1));
    return even.length === greedy.length ? even : greedy;
  }

  /** Draws a text on a hidden canvas and returns PARTICLE_COUNT resting places inside its letters (canvas pixels), with `.draw(context)` for the solid text. */
  function particlesTargets(lineElement, width, height) {
    const style = getComputedStyle(lineElement);
    const text = style.textTransform === 'uppercase' ? lineElement.textContent.toUpperCase() : lineElement.textContent;
    const mask = document.createElement('canvas');
    mask.width = width;
    mask.height = height;
    const context = mask.getContext('2d', { willReadFrequently: true });
    let size = parseFloat(style.fontSize) || 140;
    let lines = [];
    for (let tries = 0; tries < 12; tries++) {   // smaller until the text fits the box
      context.font = style.fontWeight + ' ' + size + 'px ' + style.fontFamily;
      if ('letterSpacing' in context && style.letterSpacing !== 'normal') context.letterSpacing = style.letterSpacing;
      lines = particlesWrap(context, text, width * 0.94);
      if (lines.length * size * 1.05 <= height * 0.92) break;
      size *= 0.9;
    }
    context.fillStyle = '#000';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const lineHeight = size * 1.05;
    const firstY = height / 2 - lineHeight * (lines.length - 1) / 2;
    lines.forEach((line, index) => context.fillText(line, width / 2, firstY + index * lineHeight));
    const pixels = context.getImageData(0, 0, width, height).data;
    const inside = [];
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        if (pixels[(y * width + x) * 4 + 3] > 128) inside.push([x, y]);
      }
    }
    if (!inside.length) inside.push([width / 2, height / 2]);
    const targets = [];
    for (let index = 0; index < PARTICLE_COUNT; index++) {   // spread evenly over the letters
      const point = inside[Math.floor((index + Math.random()) * inside.length / PARTICLE_COUNT) % inside.length];
      targets.push([point[0] + PARTICLE_PAD + Math.random() * 2 - 1, point[1] + PARTICLE_PAD + Math.random() * 2 - 1]);
    }
    for (let index = targets.length - 1; index > 0; index--) {   // shuffle, so the particles cross each other's paths
      const other = Math.floor(Math.random() * (index + 1));
      const kept = targets[index];
      targets[index] = targets[other];
      targets[other] = kept;
    }
    const font = context.font;
    targets.draw = target => {   // the same text, solid, on the visible canvas (shifted by the padding)
      target.font = font;
      if ('letterSpacing' in target) target.letterSpacing = context.letterSpacing || '0px';
      target.textAlign = 'center';
      target.textBaseline = 'middle';
      lines.forEach((line, index) => target.fillText(line, width / 2 + PARTICLE_PAD, firstY + index * lineHeight + PARTICLE_PAD));
    };
    return targets;
  }

  /** Sizes the canvas, reads the colours, makes both sets of resting places and the particles, and starts the loop. */
  function particlesStart(el, jump) {
    const fx = el._fx;
    const lines = el.querySelectorAll('.fx-particles-line');
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    if (!lines.length || !width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    fx.cssWidth = width + PARTICLE_PAD * 2;
    fx.cssHeight = height + PARTICLE_PAD * 2;
    fx.canvas.width = Math.round(fx.cssWidth * ratio);
    fx.canvas.height = Math.round(fx.cssHeight * ratio);
    fx.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const style = getComputedStyle(el);
    fx.colors = [style.getPropertyValue('--color-accent').trim() || '#e8a33d', style.getPropertyValue('--color-text').trim() || '#ffffff'];
    fx.sets = [particlesTargets(lines[0], width, height), particlesTargets(lines[1] || lines[0], width, height)];
    fx.which = fx.wanted;
    fx.solid = jump ? 1 : 0;
    fx.shownAt = performance.now();
    const rest = fx.sets[fx.which];
    const now = performance.now();
    fx.particles = [];
    for (let index = 0; index < PARTICLE_COUNT; index++) {
      fx.particles.push({
        x: jump ? rest[index][0] : Math.random() * fx.cssWidth,
        y: jump ? rest[index][1] : Math.random() * fx.cssHeight,
        vx: 0,
        vy: 0,
        k: 0.035 + Math.random() * 0.04,
        wake: jump ? 0 : now + Math.random() * 600,
        tone: Math.random() < 0.18 ? 1 : 0,
        size: 2.6 + Math.random() * 1.4,
      });
    }
    fx.onMove = event => {   // the pointer in canvas pixels (the stage is scaled, so use the ratio)
      const box = fx.canvas.getBoundingClientRect();
      if (!box.width) return;
      fx.pointer = { x: (event.clientX - box.left) * fx.cssWidth / box.width, y: (event.clientY - box.top) * fx.cssHeight / box.height };
      particlesWake(el);
    };
    fx.onLeave = () => { fx.pointer = null; };
    el.addEventListener('pointermove', fx.onMove);
    el.addEventListener('pointerleave', fx.onLeave);
    fx.ready = true;
    fx.running = true;
    fx.last = now;
    fx.frame = requestAnimationFrame(time => particlesFrame(el, time));
  }

  /** Starts the loop again when it rested (the pointer came, or other words). */
  function particlesWake(el) {
    const fx = el._fx;
    if (!fx || !fx.running || fx.frame) return;
    fx.last = performance.now();
    fx.frame = requestAnimationFrame(time => particlesFrame(el, time));
  }

  /** One frame: every particle springs to its resting place, is pushed by the pointer, then all are drawn. */
  function particlesFrame(el, now) {
    const fx = el._fx;
    if (!fx || !fx.running) return;
    fx.frame = 0;
    const speed = Math.min(2.5, (now - fx.last) / 16.67 || 1);
    fx.last = now;
    const settle = Math.pow(0.87, speed);
    const glide = Math.pow(0.975, speed);
    const rest = fx.sets[fx.which];
    const pointer = fx.pointer;
    const context = fx.context;
    let moving = false;
    for (let index = 0; index < fx.particles.length; index++) {
      const particle = fx.particles[index];
      if (now < particle.wake || Math.abs(rest[index][0] - particle.x) > 1.5 || Math.abs(rest[index][1] - particle.y) > 1.5) moving = true;
      if (now >= particle.wake) {
        particle.vx += (rest[index][0] - particle.x) * particle.k * speed;
        particle.vy += (rest[index][1] - particle.y) * particle.k * speed;
        particle.vx *= settle;
        particle.vy *= settle;
      } else {
        particle.vx *= glide;
        particle.vy *= glide;
      }
      if (pointer) {
        const dx = particle.x - pointer.x;
        const dy = particle.y - pointer.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < PARTICLE_PUSH_RADIUS && distance > 0.1) {
          const push = (1 - distance / PARTICLE_PUSH_RADIUS) * 3 * speed;
          particle.vx += dx / distance * push;
          particle.vy += dy / distance * push;
        }
      }
      particle.x += particle.vx * speed;
      particle.y += particle.vy * speed;
    }
    fx.solid = clamp(fx.solid + (moving ? -0.12 : 0.05) * speed, 0, 1);   // once the particles rest the word fills in solid; a push or a burst melts it again
    context.clearRect(0, 0, fx.cssWidth, fx.cssHeight);
    const ghost = 0.24 * clamp((now - (fx.shownAt || 0)) / 1200, 0, 1) * (1 - fx.solid);   // (round 302: a faint solid copy of the words under the dust while it gathers, so the line reads from the back of the room)
    if (ghost > 0.01) { context.globalAlpha = ghost; context.fillStyle = fx.colors[fx.which]; fx.sets[fx.which].draw(context); }
    context.globalAlpha = 1 - fx.solid * 0.7;
    for (let tone = 0; tone < 2; tone++) {
      context.fillStyle = fx.colors[tone];
      fx.particles.forEach(particle => {
        if (particle.tone === tone) context.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
      });
    }
    if (fx.solid > 0) {
      context.globalAlpha = fx.solid;
      context.fillStyle = fx.colors[fx.which];   // (the first line in the accent, the second in the text colour, as written)
      fx.sets[fx.which].draw(context);
    }
    context.globalAlpha = 1;
    if (moving || fx.solid < 1 || fx.pointer) fx.frame = requestAnimationFrame(time => particlesFrame(el, time));   // (the words stand: no more frames until something moves them)
  }

  /** Sends the particles to the first (0) or second (1) text: a burst outward, then they gather again. */
  function particlesShow(el, which, jump) {
    const fx = el._fx;
    if (!fx || !fx.ready || fx.which === which) return;
    fx.which = which;
    const rest = fx.sets[which];
    const now = performance.now();
    fx.shownAt = now;
    const centerX = fx.cssWidth / 2;
    const centerY = fx.cssHeight / 2;
    if (jump) fx.solid = 1;
    fx.particles.forEach((particle, index) => {
      if (jump) {
        particle.x = rest[index][0];
        particle.y = rest[index][1];
        particle.vx = 0;
        particle.vy = 0;
        particle.wake = 0;
        return;
      }
      const angle = Math.atan2(particle.y - centerY, particle.x - centerX) + (Math.random() - 0.5) * 1.2;
      const force = 8 + Math.random() * 16;
      particle.vx = Math.cos(angle) * force;
      particle.vy = Math.sin(angle) * force;
      particle.wake = now + 380 + Math.random() * 420;
    });
    particlesWake(el);
  }

  /** Stops the loop and the pointer listeners, clears the canvas and the less-motion classes. */
  function particlesStop(el) {
    const fx = el._fx;
    if (!fx) return;
    fx.running = false;
    fx.ready = false;
    fx.token++;
    cancelAnimationFrame(fx.frame);
    if (fx.onMove) {
      el.removeEventListener('pointermove', fx.onMove);
      el.removeEventListener('pointerleave', fx.onLeave);
      fx.onMove = null;
    }
    fx.pointer = null;
    fx.particles = [];
    if (fx.context) fx.context.clearRect(0, 0, fx.cssWidth || 0, fx.cssHeight || 0);
    el.classList.remove('fx-static', 'is-second');
  }

  effects.push({
    name: 'particles',
    selector: '.fx-particles',
    /** Adds the canvas (a run-time part) and the state kept on the element. */
    build(el) {
      particlesStop(el);
      const canvas = chartPart('canvas', 'fx-particles-canvas');
      el.appendChild(canvas);
      el._fx = { canvas, context: canvas.getContext('2d'), token: 0, wanted: 0, which: 0, ready: false, running: false, frame: 0, particles: [], sets: [], pointer: null };
    },
    /** The slide comes on: the particles fly in once the fonts are ready (less motion: the plain text). */
    enter(el, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      particlesStop(el);
      fx.wanted = 0;
      if (info.reduced) {
        el.classList.add('fx-static');
        return;
      }
      const token = fx.token;
      const begin = () => {
        if (el._fx === fx && fx.token === token) particlesStart(el, info.showEndState);
      };
      if (document.fonts && document.fonts.ready) fontsOrCap(document.fonts.ready, CONFIG.fontWaitMs).then(begin);   // (round 300: a font that never comes does not keep the particles from starting)
      else begin();
    },
    /** Step 0 shows the headline, step 1 (the click) the second line. */
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx) return;
      const which = step >= 1 ? 1 : 0;
      fx.wanted = which;
      el.classList.toggle('is-second', which === 1);   // (also with the canvas: the reading view and the screen reader ask it, CUE_HELD_BACK)
      if (info.reduced) return;
      particlesShow(el, which, info.showEndState);
    },
    /** The slide goes: stop everything. */
    leave(el) {
      particlesStop(el);
    },
    /** A still copy before the click: the first headline as text (there is no canvas to draw it). */
    first(el) { el.classList.add('fx-live', 'fx-static'); },
    /** Settled once every particle has woken and rests on its place (the loop goes on for the pointer: render_check). */
    settled(el) {
      const fx = el._fx;
      if (!fx || !fx.running) return true;
      if (fx.which !== fx.wanted || fx.solid < 1) return false;
      const rest = fx.sets[fx.which], now = performance.now();
      return !!rest && fx.particles.every((particle, index) => now >= particle.wake && Math.abs(particle.x - rest[index][0]) < 1 && Math.abs(particle.y - rest[index][1]) < 1);
    },
  });

  /* ---- fx-parallax: the layers follow the mouse at different depths; click 1 is the dolly move ---- */

  /** Eases the position the layers use toward the pointer, and stops when it has arrived. */
  function parallaxFrame(el) {
    const fx = el._fx;
    if (!fx) return;
    fx.x += (fx.targetX - fx.x) * 0.08;
    fx.y += (fx.targetY - fx.y) * 0.08;
    el.style.setProperty('--mx', fx.x.toFixed(3));
    el.style.setProperty('--my', fx.y.toFixed(3));
    const moving = Math.abs(fx.targetX - fx.x) > 0.002 || Math.abs(fx.targetY - fx.y) > 0.002;
    fx.frame = moving ? requestAnimationFrame(() => parallaxFrame(el)) : 0;
  }

  /** Stops following the pointer and gives the layers back their resting position. */
  function parallaxStop(el) {
    const fx = el._fx;
    if (fx) {
      cancelAnimationFrame(fx.frame);
      el.removeEventListener('pointermove', fx.onMove);
      el.removeEventListener('pointerleave', fx.onLeave);
    }
    el._fx = null;
    el.style.removeProperty('--mx');
    el.style.removeProperty('--my');
    if (!el.getAttribute('style')) el.removeAttribute('style');
  }

  effects.push({
    name: 'parallax',
    selector: '.fx-parallax',
    /** The slide comes on: start following the pointer (not with less motion). */
    enter(el, scene, info) {
      parallaxStop(el);
      el.classList.remove('is-dolly');
      if (info.reduced) return;
      const fx = { x: 0, y: 0, targetX: 0, targetY: 0, frame: 0 };
      const follow = () => { if (!fx.frame) fx.frame = requestAnimationFrame(() => parallaxFrame(el)); };
      fx.onMove = event => {   // the pointer from -1 to 1 over the box (the stage is scaled, so use the ratio)
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height) return;
        fx.targetX = clamp((event.clientX - box.left) / box.width * 2 - 1, -1, 1);
        fx.targetY = clamp((event.clientY - box.top) / box.height * 2 - 1, -1, 1);
        follow();
      };
      fx.onLeave = () => {
        fx.targetX = 0;
        fx.targetY = 0;
        follow();
      };
      el.addEventListener('pointermove', fx.onMove);
      el.addEventListener('pointerleave', fx.onLeave);
      el._fx = fx;
    },
    /** Click 1 is the dolly move (Back undoes it); showing the end at once skips the movement. */
    step(el, step, scene, info) {
      const instant = info.showEndState || info.reduced;
      if (instant) el.classList.add('is-instant');
      el.classList.toggle('is-dolly', step >= 1);
      if (instant) {
        void el.offsetWidth;   // apply the new pose now, then allow the movement again
        el.classList.remove('is-instant');
      }
    },
    /** A still copy: nothing of the pointer following stays. */
    still(el) {
      parallaxStop(el);
      el.classList.remove('is-dolly', 'is-instant');
    },
    /** The slide goes: stop and go back to the start pose. */
    leave(el) {
      parallaxStop(el);
      el.classList.remove('is-dolly', 'is-instant');
    },
  });

  /* ---- fx-cube: registers the cube so it gets fx-live; the turning itself is CSS (the clicked markers set --face) ---- */
  effects.push({
    name: 'cube',
    selector: '.fx-cube',
    /** The presenter's words for click step: "turns the cube to Notes" (the title of the face it turns to). */
    clickCue(el, step) {
      const face = el.querySelectorAll('.fx-cube-face')[effectTriggers(el).filter(item => revealStepOf(item) <= step).length], title = face && (face.querySelector('b') || face).textContent.replace(/\s+/g, ' ').trim();
      return title ? ui('cue.turnsCube', { face: title }) : '';
    },
    /** A click: the words of the face it turned to (a screen reader hears the topic, not "Step 2 of 3"). */
    spoken(el, step) {
      const face = el.querySelectorAll('.fx-cube-face')[effectTriggers(el).filter(item => revealStepOf(item) <= step).length];
      return face ? spokenSentences(face) : '';
    },
  });

  /* ---- fx-zoom-detail: the zoom is the slide's own (data-zoom-in); the script only stops the pulsing rings when the slide goes ---- */
  effects.push({
    name: 'zoom-detail',
    selector: '.fx-zoom-detail',
    /** The slide comes on: the rings may pulse. */
    enter(el) {
      el.classList.remove('fx-paused');
    },
    /** A click: the last spot shown is the current one (its caption shows), and the summary shows every caption (classes, not :has(), for the CSS). */
    step(el) {
      const shown = Array.from(el.querySelectorAll('.zd-spot.is-revealed'));
      el.querySelectorAll('.zd-spot').forEach(spot => spot.classList.toggle('zd-latest', spot === shown[shown.length - 1]));
      el.classList.toggle('fx-zd-all', !!el.querySelector('.zd-summary.is-revealed'));
    },
    /** The slide goes: the rings stop. */
    leave(el) {
      el.classList.add('fx-paused');
    },
  });

  /* ---- fx-fireworks: rockets launch from the bottom on enter and on every click and burst into sparks ---- */
  const ROCKET_GRAVITY = 0.18;   // (round 297: a quicker climb, so the first burst comes while the slide is still new)
  const SPARK_GRAVITY = 0.06;
  const MAX_SPARKS = 1400;

  const FIREWORKS_CLEAR = 180;   // a burst's reach: its centre stays this far from every text
  /** How far a point is from the nearest text of the slide (eyebrow, headings, lines, the title, the QR code; below 0: on it): a burst behind words makes them hard to read, most of all in a light theme. */
  function fireworksClearance(fx, x, y) {
    return fx.avoid.reduce((least, box) => Math.min(least, Math.max(box.left - x, x - box.right, box.top - y, y - box.bottom)), Infinity);
  }

  /** How far a rocket's trail, a straight line from (x0, y0) up to (x1, y1), stays from the nearest text (below 0: it crosses one). */
  function fireworksPathClearance(fx, x0, y0, x1, y1) {
    let least = Infinity;
    for (let at = 0; at <= 12; at++) least = Math.min(least, fireworksClearance(fx, x0 + (x1 - x0) * at / 12, y0 + (y1 - y0) * at / 12));
    return least;
  }

  /** One rocket: starts at the bottom and flies so that it slows down at a height of its own, at the place clearest of the texts it tried
      (round 241: the burst between 10 and 90 % of the width, so its sparks are not cut at the edge, and its trail clear of the words too). */
  function fireworksLaunch(fx) {
    const width = fx.cssWidth;
    const height = fx.cssHeight;
    let aimX = width * 0.15;
    let aimY = height * 0.12;
    let startX = aimX;
    let best = -Infinity;
    const others = fx.rockets.map(rocket => [rocket.aimX, rocket.aimY]);   // (round 297: the rockets still in the air: a burst keeps 280 px from theirs, so a volley spreads over the free room instead of three in one corner)
    for (let tries = 0; tries < 200 && best < FIREWORKS_CLEAR; tries++) {
      const left = Math.random() < 0.5;
      const x = width * (left ? 0.1 + Math.random() * 0.22 : 0.68 + Math.random() * 0.22), y = height * (0.06 + Math.random() * 0.59);
      const from = x + (Math.random() - 0.5) * 120;
      const path = fireworksPathClearance(fx, from, height, x, y), clear = Math.min(fireworksClearance(fx, x, y), path < 0 ? path - FIREWORKS_CLEAR : path + FIREWORKS_CLEAR / 2);   // (a trail may pass a little nearer than a burst, never through words while another place is free)
      const near = others.reduce((least, [ox, oy]) => Math.min(least, Math.hypot(ox - x, oy - y)), Infinity);
      const score = clear > 0 ? clear - Math.max(0, 280 - near) : clear - 10000;   // (a clear place always wins over one on the words)
      if (score > best) { best = score; aimX = x; aimY = y; startX = from; }
    }
    const climb = Math.sqrt(2 * ROCKET_GRAVITY * (height - aimY));
    const frames = climb / ROCKET_GRAVITY;
    fx.rockets.push({ x: startX, y: height + 8, px: startX, py: height + 8, vx: (aimX - startX) / frames, vy: -climb, aimX, aimY });
  }

  /** A burst of sparks at a point in the theme's colours: in turn a full ball, a ball with a ring of the second colour round it, and (the finale) a ring
      whose sparks glitter as they fade (round 297). */
  function fireworksBurst(el, x, y, finale) {
    const fx = el._fx;
    const bright = fx.colors.slice(0, 4);   // the theme's colours (the last one, the text colour, is for the rocket)
    const kind = finale ? 2 : fx.bursts % 2;
    fx.bursts++;   // (each burst takes the next colour of the theme)
    const main = bright[fx.bursts % bright.length];
    const second = bright[(fx.bursts + 1 + Math.floor(Math.random() * 2)) % bright.length];
    fx.flashes.push({ x, y, color: main, born: performance.now() });   // a short bright flash at the centre
    const count = finale ? 260 : 160 + Math.floor(Math.random() * 70);
    for (let index = 0; index < count && fx.sparks.length < MAX_SPARKS; index++) {
      const angle = Math.random() * Math.PI * 2;
      const ring = kind === 2 ? index % 3 > 0 : kind === 1 && index % 4 === 0;   // (the ring's sparks all fly at one speed, so they stay a circle)
      const force = ring ? (kind === 2 ? 7.5 : 6.8) : 1.5 + Math.random() * 5.2;
      const life = (ring ? 80 : 65) + Math.random() * 40;
      fx.sparks.push({ x, y, px: x, py: y, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force, life, maxLife: life, color: ring && kind === 1 ? second : Math.random() < 0.25 ? second : main, glitter: kind === 2 && ring });
    }
    fireworksTitleGlow(el, fx, main);
  }

  /** The title answers every burst: the effect's own title flashes; the slide's heading (a thank-you slide) glows once in the burst's colour, nothing moves. */
  function fireworksTitleGlow(el, fx, color) {
    const own = el.querySelector('.fx-fireworks-title'), scene = el.closest('section.scene');
    const title = own || (scene && scene.querySelector('h1'));
    if (!title || !title.animate || (!own && document.documentElement.getAttribute('data-theme') === 'High contrast')) return;   // (High contrast: sharp letters, no glow)
    if (!own && getComputedStyle(title).webkitTextFillColor === 'rgba(0, 0, 0, 0)') return;   // (a gradient or clipped heading: a text shadow would wash it out)
    if (fx.flash && fx.flash.playState === 'running' && fx.flash.currentTime < (own ? 400 : 275)) return;   // (a burst close behind the last one: the glow still rising carries on, no strobe)
    if (fx.flash) fx.flash.cancel();
    fx.flash = own ? title.animate([{ filter: 'brightness(1)', transform: 'scale(1)' }, { filter: 'brightness(1.6)', transform: 'scale(1.025)' }, { filter: 'brightness(1)', transform: 'scale(1)' }], { duration: 800, easing: 'ease-out' })
      : title.animate([{ textShadow: '0 0 0 transparent' }, { textShadow: '0 0 .3em color-mix(in srgb, ' + color + ' 60%, transparent), 0 0 .9em color-mix(in srgb, ' + color + ' 28%, transparent)', offset: 0.25 }, { textShadow: '0 0 0 transparent' }], { duration: 1100, easing: 'ease-out' });
  }

  /** Draws the flashes of the bursts (a radial gradient fading in 150 ms) and drops the ones that are over. */
  function fireworksFlashes(fx, context, now) {
    for (let index = fx.flashes.length - 1; index >= 0; index--) {   // flashes: a radial gradient fading in 150 ms
      const flash = fx.flashes[index];
      const age = (now - flash.born) / 150;
      if (age >= 1) {
        fx.flashes.splice(index, 1);
        continue;
      }
      const radius = 70 + 110 * age;
      const gradient = context.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, radius);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
      gradient.addColorStop(0.3, flash.color);
      gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      context.globalAlpha = 1 - age;
      context.fillStyle = gradient;
      context.fillRect(flash.x - radius, flash.y - radius, radius * 2, radius * 2);
    }
    context.globalAlpha = 1;
  }
  /** Moves and draws the rockets; a rocket that reaches its height (or slows down) bursts. */
  function fireworksRockets(el, fx, context, speed) {
    for (let index = fx.rockets.length - 1; index >= 0; index--) {
      const rocket = fx.rockets[index];
      rocket.px = rocket.x;
      rocket.py = rocket.y;
      rocket.vy += ROCKET_GRAVITY * speed;
      rocket.x += rocket.vx * speed;
      rocket.y += rocket.vy * speed;
      context.globalAlpha = 1;
      context.strokeStyle = fx.colors[fx.colors.length - 1];
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(rocket.px, rocket.py);
      context.lineTo(rocket.x, rocket.y);
      context.stroke();
      if (rocket.vy >= -0.3 || rocket.y <= rocket.aimY) {
        fireworksBurst(el, rocket.x, rocket.y, rocket.finale);
        fx.rockets.splice(index, 1);
      }
    }
  }
  /** Moves, fades and draws the sparks (a faint wide glow and a thin bright core); a spark at the end of its life goes. */
  function fireworksSparks(fx, context, speed) {
    const drag = Math.pow(0.985, speed);
    for (let index = fx.sparks.length - 1; index >= 0; index--) {
      const spark = fx.sparks[index];
      spark.px = spark.x;
      spark.py = spark.y;
      spark.vx *= drag;
      spark.vy = spark.vy * drag + SPARK_GRAVITY * speed;
      spark.x += spark.vx * speed;
      spark.y += spark.vy * speed;
      spark.life -= speed;
      if (spark.life <= 0) {
        fx.sparks.splice(index, 1);
        continue;
      }
      const fade = Math.min(1, spark.life / 30) * (spark.glitter && spark.life < spark.maxLife * 0.55 && Math.random() < 0.45 ? 0.2 : 1);   // (the finale's ring glitters as it fades)
      const thick = 2 + 2 * (spark.life / spark.maxLife);
      context.strokeStyle = spark.color;
      context.beginPath();
      context.moveTo(spark.px, spark.py);
      context.lineTo(spark.x, spark.y);
      context.globalAlpha = fade * 0.18;   // a wider faint stroke is the glow
      context.lineWidth = thick * 2;
      context.stroke();
      context.globalAlpha = fade;   // a thin bright core
      context.lineWidth = thick;
      context.stroke();
    }
  }

  const FIREWORKS_TEXT_MARGIN = 14;   // (round 305: no spark or trail is ever drawn on a text of the slide: a solid margin round each text, then a soft edge)
  const FIREWORKS_TEXT_FEATHER = 34;
  /** The mask of the slide's texts (eyebrow, title, lines, the QR code and its caption), made at the first volley of a visit at the canvas's CSS size (drawImage scales it): each box with a margin, and a soft edge round it. */
  function fireworksTextMask(fx) {
    if (!fx.clear.length) return null;
    const mask = document.createElement('canvas');
    mask.width = Math.round(fx.cssWidth);
    mask.height = Math.round(fx.cssHeight);
    const context = mask.getContext('2d');
    context.fillStyle = '#000';
    context.shadowColor = '#000';
    context.shadowBlur = FIREWORKS_TEXT_FEATHER;
    fx.clear.forEach(box => context.fillRect(box.left - FIREWORKS_TEXT_MARGIN, box.top - FIREWORKS_TEXT_MARGIN, box.right - box.left + 2 * FIREWORKS_TEXT_MARGIN, box.bottom - box.top + 2 * FIREWORKS_TEXT_MARGIN));
    return mask;
  }
  /** Wipes the canvas over the slide's texts through their mask: sparks that fly that far fade out before the words, never over them. */
  function fireworksKeepTextClear(fx, context) {
    if (!fx.clearMask) return;
    context.globalCompositeOperation = 'destination-out';
    context.globalAlpha = 1;
    context.drawImage(fx.clearMask, 0, 0, fx.cssWidth, fx.cssHeight);
  }

  /** One frame: launch the rockets that are due, fade the old trails, move and draw rockets and sparks. */
  function fireworksFrame(el, now) {
    const fx = el._fx;
    if (!fx || !fx.running) return;
    fx.frame = requestAnimationFrame(time => fireworksFrame(el, time));
    const speed = Math.min(2.5, (now - fx.last) / 16.67 || 1);
    fx.last = now;
    while (fx.queue.length && fx.queue[0] <= now) {
      fx.queue.shift();
      fireworksLaunch(fx);
      if (fx.queue.length === 0 && fx.finale) { fx.finale = false; fx.rockets[fx.rockets.length - 1].finale = true; }   // (the last rocket of the volley is the finale)
    }
    const context = fx.context;
    context.globalCompositeOperation = 'destination-out';   // fade what is there, so the paths leave trails
    context.fillStyle = 'rgba(0, 0, 0, 0.16)';
    context.fillRect(0, 0, fx.cssWidth, fx.cssHeight);
    context.globalCompositeOperation = 'lighter';   // overlapping light adds up, so bursts glow
    context.lineCap = 'round';
    fireworksFlashes(fx, context, now);
    fireworksRockets(el, fx, context, speed);
    fireworksSparks(fx, context, speed);
    fireworksKeepTextClear(fx, context);
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
    if (!fx.rockets.length && !fx.sparks.length && !fx.queue.length && !fx.flashes.length) {   // all done: clear the last faint trails and rest
      context.clearRect(0, 0, fx.cssWidth, fx.cssHeight);
      fx.running = false;
      cancelAnimationFrame(fx.frame);
    }
  }

  /** Stops the loop, drops every rocket and spark and clears the canvas. */
  function fireworksStop(el) {
    const fx = el._fx;
    if (!fx) return;
    fx.running = false;
    clearTimeout(fx.prepare);
    cancelAnimationFrame(fx.frame);
    fx.rockets = [];
    fx.sparks = [];
    fx.queue = [];
    fx.flashes = [];
    fx.bursts = 0;
    fx.finale = false;
    if (fx.flash) fx.flash.cancel();
    fx.flash = null;
    fx.clearMask = null;
    if (fx.context) fx.context.clearRect(0, 0, fx.cssWidth || 0, fx.cssHeight || 0);
  }

  const FIREWORKS_PREPARE_MS = 700;   // (how long after the slide came on its canvas is sized: its entrance is over by then)
  /** Sizes the canvas to the slide, reads the theme's colours and the boxes of the texts to keep clear; then launches the volley that waited. */
  function fireworksPrepare(el) {
    const fx = el._fx;
    if (!fx || fx.ready || !el.isConnected) return;
    fx.cssWidth = fx.canvas.offsetWidth || 1600;
    fx.cssHeight = fx.canvas.offsetHeight || 900;
    const shown = fx.canvas.getBoundingClientRect().width / fx.cssWidth || 1;   // (the stage may be shown larger than its 1600 px: keep the canvas sharp, up to twice its size)
    const ratio = Math.max(1, Math.min(2, (window.devicePixelRatio || 1) * Math.max(1, shown)));
    fx.canvas.width = Math.round(fx.cssWidth * ratio);
    fx.canvas.height = Math.round(fx.cssHeight * ratio);
    fx.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const scene = el.closest('section.scene');   // the boxes of the texts, in canvas pixels
    const canvasBox = fx.canvas.getBoundingClientRect();
    const scale = canvasBox.width ? fx.cssWidth / canvasBox.width : 1;
    const texts = scene ? Array.from(scene.querySelectorAll('.eyebrow, h1, h2, h3, p, li, figure, .fx-fireworks-title, .thanks-qr')).filter(item => item.getClientRects().length) : [];
    const boxOf = item => {
      const box = item.getBoundingClientRect();
      return { left: (box.left - canvasBox.left) * scale, right: (box.right - canvasBox.left) * scale, top: (box.top - canvasBox.top) * scale, bottom: (box.bottom - canvasBox.top) * scale };
    };
    fx.avoid = texts.map(boxOf);
    fx.clear = texts.filter(item => !item.closest('.fx-fireworks')).map(boxOf);   // (the effect's own title and line keep their fireworks behind them)
    const style = getComputedStyle(el);
    const read = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
    fx.colors = [read('--color-accent', '#e8a33d'), read('--color-teal', '#2fb8a6'), read('--color-rose', '#e0527a'), read('--color-violet', '#8a6be0'), read('--color-text', '#ffffff')];
    fx.ready = true;
    if (fx.volley) { fx.volley = false; fireworksVolley(el, fx); }
  }
  /** Three rockets, one after the other (the last one the finale), and the loop that draws them; it stops by itself when the last spark is gone. */
  function fireworksVolley(el, fx) {
    if (!fx.clearMask) fx.clearMask = fireworksTextMask(fx);
    const now = performance.now();
    fx.queue.push(now + 60, now + 360, now + 720);
    fx.finale = true;
    if (!fx.running) {
      fx.running = true;
      fx.last = now;
      fx.frame = requestAnimationFrame(time => fireworksFrame(el, time));
    }
  }

  effects.push({
    name: 'fireworks',
    cue: 'cue.fx.fireworks',
    selector: '.fx-fireworks',
    /** Adds the canvas (a run-time part) and the state kept on the element. */
    build(el) {
      fireworksStop(el);
      const canvas = chartPart('canvas', 'fx-fireworks-canvas');
      el.appendChild(canvas);
      el._fx = { canvas, context: canvas.getContext('2d'), rockets: [], sparks: [], flashes: [], avoid: [], clear: [], clearMask: null, queue: [], colors: [], running: false, frame: 0, last: 0, flash: null, cssWidth: 1600, cssHeight: 900, ready: false, volley: false, prepare: 0, bursts: 0, finale: false };
    },
    /** The slide comes on: the canvas is sized and the theme's colours read a moment later (fireworksPrepare), once its entrance is over, so the entrance never waits on the canvas. */
    enter(el) {
      const fx = el._fx;
      if (!fx) return;
      fireworksStop(el);
      fx.ready = false;
      fx.volley = false;
      fx.prepare = setTimeout(() => fireworksPrepare(el), FIREWORKS_PREPARE_MS);
    },
    /** Every step (the first right after enter, then each click) launches a volley of three rockets. */
    step(el, step, scene, info) {
      const fx = el._fx;
      if (!fx || info.showEndState || info.reduced) return;
      if (!fx.ready) { fx.volley = true; return; }   // (the canvas is not made yet: the volley goes when it is, fireworksPrepare)
      fireworksVolley(el, fx);
    },
    /** The slide goes: stop the loop. */
    leave(el) {
      fireworksStop(el);
    },
  });
