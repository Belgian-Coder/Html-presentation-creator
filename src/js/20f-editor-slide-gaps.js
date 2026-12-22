//@ Section 20f: slideGaps, the + between slides (round 253): in the slide list, the upright tablet's slide row and the Overview a round + shows at the gap the pointer is near (on a touch screen: at the gap after the open slide, always); a click opens + New slide for that gap, Alt+click adds a slide of the layout above at once; and the slide list's ⋯ of the slide under the pointer (its menu). Pure helpers slideGapsOf, slideGapNear, slideGapLabel, layoutNameFor.
//@ uses: editor, editorTouch, ui, uiIcon, escapeHtml, isTouchScreen, runSafely, slideChapters (from 17-editor-core-editor, 20f-editor-touch-start, 03c-interface, 03-helpers)
//@ where: editor-only
  /* ---- + between slides (round 253) ----
     One round + a surface (never one per slide: the lists stay calm), placed in the gap the pointer comes near; outside the slide list's listbox, so the list's
     options hold no buttons. Its name says the gap ("New slide between 4 and 5"). The keyboard has Insert or Ctrl+M (after the focused slide) and Shift+Ctrl+M (before it).
     A click opens + New slide for that gap: the new slide joins the chapter above (insertSlide); Alt+click adds a slide of the layout above at once. One undo step, "New slide". */
  /** The gaps of a list of slide boxes `boxes` ({ left, top, right, bottom }, in the slides' order) laid out along `axis` ('y': one under the other; 'x': side by side, a grid
      wraps them in rows): gap k (k slides before it) at { index, x, y } with the zone { left, top, right, bottom } a pointer finds it in (`reach` px around it). A box may give
      `index` (its slide's index; `last`: the last slide it stands for, a folded chapter) and `pictureTop` / `pictureBottom` (its picture: the zone never reaches onto a picture, round 254). */
  function slideGapsOf(boxes, axis, reach) {
    return boxes.map((box, at) => {
      const next = boxes[at + 1], sameRow = !!next && Math.abs(next.top - box.top) < (box.bottom - box.top) / 2, index = (box.last >= 0 ? box.last : box.index >= 0 ? box.index : at) + 1;
      if (axis === 'y') {
        const y = next ? (box.bottom + next.top) / 2 : box.bottom + reach / 2;
        const top = Math.max(y - reach, box.pictureBottom === undefined ? -Infinity : box.pictureBottom), bottom = Math.min(y + reach, next && next.pictureTop !== undefined ? next.pictureTop : Infinity);
        return { index, x: (box.left + box.right) / 2, y, zone: { left: box.left, right: box.right, top, bottom } };
      }
      const x = sameRow ? (box.right + next.left) / 2 : box.right + reach / 2;
      return { index, x, y: (box.top + box.bottom) / 2, zone: { left: x - reach, right: x + reach, top: box.top, bottom: box.bottom } };
    });
  }
  /** The gap among `gaps` (slideGapsOf) whose zone holds the point (`x`, `y`), the nearest when two do; null when none. */
  function slideGapNear(gaps, x, y) {
    let best = null, bestDistance = Infinity;
    gaps.forEach(gap => {
      if (gap.zone.top > gap.zone.bottom || x < gap.zone.left || x > gap.zone.right || y < gap.zone.top || y > gap.zone.bottom) return;
      const distance = Math.hypot(gap.x - x, gap.y - y);
      if (distance < bestDistance) { best = gap; bestDistance = distance; }
    });
    return best;
  }
  /** The interface text of the + at gap `index` (the slides before it) of `count` slides: { key, params } ("New slide between 4 and 5"). */
  function slideGapLabel(index, count) {
    if (index <= 0) return { key: 'editor.gapBefore', params: { number: 1 } };
    if (index >= count) return { key: 'editor.gapAfter', params: { number: count } };
    return { key: 'editor.gapBetween', params: { before: index, after: index + 1 } };
  }
  /** The layout a slide was made from, by its name ("title-bullets-3" was made from "template-title-bullets"): the longest start of the name that is a layout in `layoutNames`; '' when none. */
  function layoutNameFor(slideName, layoutNames) {
    const names = new Set(layoutNames);
    let base = String(slideName || '').toLowerCase().replace(/-\d+$/, '');
    while (base) {
      if (names.has('template-' + base)) return 'template-' + base;
      const shorter = base.replace(/-[^-]*$/, '');
      if (shorter === base) break;
      base = shorter;
    }
    return '';
  }
  const slideGaps = {
    surfaces: [],   // { container, host, axis, itemSelector, button, gap }: the lists that have a + (slide list, slide row, Overview)
    /** Gives the slide boxes in `container` (found by `itemSelector`, in the slides' order) a + at their gaps, drawn in `host` (a part that holds the container and is no list itself); `axis` 'y' or 'x'. Once a container. */
    attach(container, host, axis, itemSelector) {
      if (!container || !host || container.slideGaps) return container && container.slideGaps;
      if (getComputedStyle(host).position === 'static') host.classList.add('slide-gaps-host');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'slide-gap-add';
      button.tabIndex = -1;   // (the keyboard's way: Insert or Ctrl+M on a slide)
      button.hidden = true;
      button.innerHTML = uiIcon('plus');
      host.appendChild(button);
      const surface = { container, host, axis, itemSelector, button, gap: -1, at: null };
      container.slideGaps = surface;
      this.surfaces.push(surface);
      host.addEventListener('pointermove', event => {   // (the host: a gap after the last tile of a row lies past the grid's edge; once a frame: a long list measures its lines once)
        if (event.pointerType === 'touch' || button.contains(event.target)) return;
        const first = !surface.at;
        surface.at = [event.clientX, event.clientY];
        if (first) requestAnimationFrame(() => { const point = surface.at; surface.at = null; if (point) this.follow(surface, point[0], point[1]); });
      });
      host.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') { surface.at = null; this.settle(surface); } });
      container.addEventListener('scroll', () => this.settle(surface), { passive: true });
      button.addEventListener('pointerdown', event => event.stopPropagation());   // (not a press on the slide row under it: no drag, no slide opened)
      button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); const gap = surface.gap; runSafely('new slide in a gap', () => this.add(gap, event.altKey, event.shiftKey)); });   // (Alt: the layout above at once; Shift: a new chapter, round 254)
      return surface;
    },
    /** The boxes of the slides of `surface` in view (and one on each side), in screen pixels, each with its `index` in the list: a long list measures only its rows on show (round 253, the speed rule). */
    boxesOf(surface) {
      const all = surface.container.querySelectorAll(surface.itemSelector), frame = surface.container.getBoundingClientRect(), margin = 40;
      const shownAt = Array.from(all.length ? all.keys() : []).filter(at => !all[at].classList.contains('is-folded-away')), items = shownAt.map(at => all[at]);   // (round 255: folded-away rows have no box: the halves search the rows on show)
      const view = { top: Math.max(frame.top, 0) - margin, bottom: Math.min(frame.bottom, window.innerHeight) + margin, left: Math.max(frame.left, 0) - margin, right: Math.min(frame.right, window.innerWidth) + margin };
      const before = box => box.bottom < view.top || (box.right < view.left && box.bottom <= view.bottom), after = box => box.top > view.bottom || box.left > view.right;
      let low = 0, high = items.length;   // (the rows are in order: the first one not before the view, by halves)
      while (low < high) { const mid = (low + high) >> 1, box = items[mid].getBoundingClientRect(); if ((box.width || box.height) && before(box)) low = mid + 1; else high = mid; }
      const boxes = [];
      let past = 0;
      for (let at = Math.max(0, low - 1); at < items.length && past < 2; at++) {
        const box = items[at].getBoundingClientRect(), index = shownAt[at];
        if (!box.width && !box.height) continue;   // (a row not shown)
        const picture = surface.axis === 'y' && items[at].querySelector(':scope > .editor-thumb'), shown = picture && picture.getBoundingClientRect();
        const last = items[at].classList.contains('is-folded') ? slideChapters.runScenes(index).length - 1 + index : -1;   // (a folded chapter: its gap after is after its last slide)
        boxes.push(Object.assign({ index, last, left: box.left, right: box.right, top: box.top, bottom: box.bottom }, shown && shown.height ? { pictureTop: shown.top, pictureBottom: shown.bottom } : {}));
        if (after(box)) past++;   // (two past the view: the gap after the last row on show has its next row, and the list's own end gap stays only at its end)
      }
      return boxes;
    },
    /** The pointer at (`x`, `y`) over the slides: the + at the gap it is near, else none (a touch screen keeps its + after the open slide). */
    follow(surface, x, y) {
      const reach = surface.axis === 'y' ? (editor.element.classList.contains('is-thin-list') ? 6 : 12) : 16;   // (round 254: a thin list's gaps are near its pictures: a shorter reach, never on a picture)
      const gap = slideGapNear(slideGapsOf(this.boxesOf(surface), surface.axis, reach), x, y);
      if (gap) this.show(surface, gap); else this.settle(surface);
    },
    /** The + where it rests: on a touch screen after the open slide, else hidden. */
    settle(surface) {
      if (!surface || !surface.container.isConnected) return;
      if (!isTouchScreen()) { this.watch(surface, []); surface.button.hidden = true; surface.gap = -1; return; }
      const items = Array.from(surface.container.querySelectorAll(surface.itemSelector)), at = items.findIndex(item => item.matches('.is-selected'));
      if (at < 0 || !items[at].getClientRects().length) { this.watch(surface, []); surface.button.hidden = true; surface.gap = -1; return; }
      const shown = items.filter(item => !item.classList.contains('is-folded-away')), open = shown.indexOf(items[at]);
      this.watch(surface, shown.slice(Math.max(0, open - 12), open + 2));   // (the slides above move it too; more of them are never on show at once)
      const gaps = slideGapsOf(this.boxesOf(surface), surface.axis, 16);
      const after = items[at].classList.contains('is-folded') ? at + slideChapters.runScenes(at).length : at + 1;   // (round 255: the open slide heads a folded chapter: its + is after the chapter's last slide)
      const gap = gaps.find(each => each.index === after);
      if (gap) this.show(surface, gap); else surface.button.hidden = true;
    },
    /** A touch screen: the + follows when one of `rows` (the open slide and those near it) gets another height (a list out of view, a phone's closed drawer, has only estimated heights); no rows: it stops looking. */
    watch(surface, rows) {
      const before = surface.watched || [];
      if ((rows.length === before.length && rows.every((row, at) => row === before[at])) || typeof ResizeObserver !== 'function') return;
      if (surface.sizes) surface.sizes.disconnect();
      surface.watched = rows;
      surface.sizes = rows.length ? new ResizeObserver(() => runSafely('slide gaps', () => this.settle(surface))) : null;
      rows.forEach(row => surface.sizes.observe(row));
    },
    /** Puts the + of `surface` at `gap` (screen pixels), named after it. */
    show(surface, gap) {
      const host = surface.host, box = host.getBoundingClientRect();
      const { key, params } = slideGapLabel(gap.index, editor.modelScenes().length), name = ui(key, params);
      surface.gap = gap.index;
      surface.button.style.left = Math.round(gap.x - box.left - host.clientLeft + host.scrollLeft) + 'px';
      surface.button.style.top = Math.round(gap.y - box.top - host.clientTop + host.scrollTop) + 'px';
      if (surface.button.getAttribute('aria-label') !== name) { surface.button.setAttribute('aria-label', name); surface.button.title = name + ' (' + ui('editor.gapAltTip') + ')'; }
      surface.button.hidden = false;
    },
    /** After the slides were drawn again: each + where it rests (surfaces of an editor that was closed are let go). */
    refresh() { this.surfaces = this.surfaces.filter(surface => surface.container.isConnected || this.watch(surface, [])); this.surfaces.forEach(surface => this.settle(surface)); },
    /** A new slide at gap `index` (the slides before it): + New slide for that gap, or (`copyLayout`, Alt+click) a slide of the layout of the slide above at once; `newChapter` (Shift+click): it starts a chapter of its own. */
    add(index, copyLayout, newChapter) {
      const scenes = editor.modelScenes();
      if (index < 0 || index > scenes.length) return;
      const above = scenes[index - 1] || null;
      if (copyLayout && above) {
        const layouts = editor.templateScenes(), name = layoutNameFor(above.getAttribute('data-name'), layouts.map(layout => layout.getAttribute('data-name')));
        const layout = name && layouts.find(each => each.getAttribute('data-name') === name);
        if (layout) {
          if (editor.overviewOpen()) editor.closeDialog();
          editor.addGap = { after: above, newChapter: !!newChapter };
          editor.withCommandLabel('add-slide', () => editor.addSlide(layout));
          return;
        }
      }
      editor.openTemplateDialog();
      editor.addGap = { after: above, newChapter: !!newChapter };   // (after the window opened: opening it ends an older gap)
    },
    /** Insert or Ctrl+M on a slide of a list (Shift: before it): + New slide for that gap; true when the key was one of them. */
    onKey(event, index) {
      const ctrl = event.ctrlKey || event.metaKey;
      if (event.altKey || !((event.key === 'Insert' && !ctrl) || (ctrl && String(event.key).toLowerCase() === 'm'))) return false;
      event.preventDefault();
      event.stopPropagation();
      this.add(event.shiftKey ? index : index + 1, false);
      return true;
    },
    /** The slide list's ⋯ (round 253): one button in the list's dock, at the corner of the slide the pointer is over; it opens that slide's menu. */
    attachMore(list, host) {
      if (!list || !host || list.slideMore) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'slide-row-more';
      button.tabIndex = -1;   // (the keyboard's way: Shift+F10 or the menu key on a slide)
      button.hidden = true;
      button.innerHTML = uiIcon('more');
      button.setAttribute('aria-label', ui('editor.slideActionsGroup'));
      button.title = ui('editor.slideMoreTooltip');
      host.appendChild(button);
      list.slideMore = button;
      let over = null, frame = 0;
      list.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch') return;
        const item = event.target.closest && event.target.closest('li[data-index]');
        if (!item || !item.querySelector('.editor-thumb') || (item === over && !button.hidden)) return;   // (round 255: the same line: nothing measured again)
        over = item;
        if (!frame) frame = requestAnimationFrame(() => {   // (once a frame: read the boxes, then write the place)
          frame = 0;
          const thumb = over && over.isConnected && over.querySelector('.editor-thumb');
          if (!thumb) return;
          const box = thumb.getBoundingClientRect(), hostBox = host.getBoundingClientRect();
          button.style.left = Math.round(box.right - hostBox.left - host.clientLeft - 4) + 'px';
          button.style.top = Math.round(box.top - hostBox.top - host.clientTop + 4) + 'px';
          button.hidden = false;
        });
      });
      host.addEventListener('pointerleave', () => { button.hidden = true; over = null; });
      list.addEventListener('scroll', () => { button.hidden = true; }, { passive: true });
      new MutationObserver(() => { if (!over || !over.isConnected || !list.contains(over)) { button.hidden = true; over = null; } }).observe(list, { childList: true });   // (round 296: its slide deleted or the list drawn again: no ⋯ left over an empty place)
      button.addEventListener('pointerdown', event => event.stopPropagation());
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        if (!over || !over.isConnected) return;
        const box = button.getBoundingClientRect();
        editorTouch.openSlideMenu(over, box.left, box.bottom + 2);
      });
    },
  };
