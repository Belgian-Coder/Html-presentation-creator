//@ Section 17: outlineLayouts, the extra layouts (steps, agenda, compare, chart, big number) that a "layout:" line of Slides from an outline asks for.
//@ uses: editor, outlineSlides, parseWrittenNumber (from 17-editor-core-editor, 17-editor-outline-pictures, 05b-numbers)
//@ where: editor-only
  /* ---- The layouts a "layout:" line of an outline asks for ----
     Slides from an outline makes chapters, points, cards, numbers and quotes by itself; a "layout: timeline" line under a slide's
     title asks for one of these (outlineSlides.fitLayout checks that what the slide holds fits). Points of the form
     "Label: text" give a step its name, a milestone its time, a comparison its column and a chart its row. */
  const outlineLayouts = {
    /** "Label: rest" (or "Label — rest") split at the first mark: [label, rest]; [text, ''] when there is none. */
    split(text, max) {
      const found = new RegExp('^(.{1,' + (max || 40) + '}?)\\s*(?::| — | – | - )\\s*(.+)$').exec(String(text).trim());
      return found ? [found[1].trim(), found[2].trim()] : [String(text).trim(), ''];
    },
    /** The points of a comparison in two columns: by their "Heading: item" labels when there are exactly two, else half and half. */
    columns(points) {
      const labelled = points.map(point => this.split(point, 30)), heads = [];
      labelled.forEach(([head, rest]) => { if (rest && !heads.includes(head)) heads.push(head); });
      if (heads.length === 2 && labelled.every(([head, rest]) => rest && heads.includes(head))) return heads.map(head => ({ heading: head, points: labelled.filter(item => item[0] === head).map(item => item[1]) }));
      const half = Math.ceil(points.length / 2);
      return [{ heading: '', points: points.slice(0, half) }, { heading: '', points: points.slice(half) }];
    },
    /** A chart row "Label: 34%" as { label, value (the number as the chart reads it), unit }; null when it is no row. */
    chartRow(point) {
      const found = /^(.+?):\s*([-−]?\d[\d.,]*)\s*(%?)$/.exec(String(point).trim());
      if (!found) return null;
      const number = parseWrittenNumber(found[2].replace('−', '-'));
      return number.ok ? { label: found[1].trim(), value: String(number.value), unit: found[3] } : null;
    },
    /** The parts of a number that counts up: its sign before, the counter, its unit after (as the outline's number cards make them). */
    numberParts(doc, number) {
      const parts = [];
      if (number.prefix) parts.push(doc.createTextNode(number.prefix));
      const counter = doc.createElement('span');
      counter.className = 'count-up';
      counter.setAttribute('data-to', number.to);
      if (number.decimals) counter.setAttribute('data-decimals', String(number.decimals));
      if (number.group) counter.setAttribute('data-separator', number.group === ' ' ? ' ' : number.group);
      if (number.decimals && number.mark === ',') counter.setAttribute('data-decimal', ',');
      counter.textContent = number.value;
      parts.push(counter);
      if (number.suffix) parts.push(doc.createTextNode(number.suffix));
      return parts;
    },
    /** Fills a copy of a layout for one of these kinds; false for the outline's own kinds (or a layout that lacks its parts). */
    fill(kind, scene, slide, tools) {
      if (kind === 'bignumber') return this.fillBigNumber(scene, slide, tools);
      if (kind === 'steps' || kind === 'timeline') return this.fillSteps(kind, slide, tools);
      if (kind === 'agenda') return this.fillAgenda(slide, tools);
      if (kind === 'compare') return this.fillCompare(scene, slide, tools);
      if (kind === 'chart') return this.fillChart(scene, slide, tools);
      return false;
    },
    /** The eyebrow of a filled layout, and the slide's title in its heading. */
    titled(slide, { eyebrow, setText, heading }) { eyebrow(); if (heading) setText(heading, slide.title); },
    /** A big number: the number, its label as the heading, the slide's title above it and its points under it. */
    fillBigNumber(scene, slide, { one, setText, heading }) {
      const label = one('.eyebrow'), big = one('.section-number'), line = one('p.subtitle'), number = slide.numbers[0];
      if (!big || !number) return false;
      if (label && slide.title) label.textContent = slide.title; else if (label) label.remove();
      big.replaceChildren(...this.numberParts(scene.ownerDocument, number));
      setText(heading, number.label);
      if (line && slide.points.length) line.textContent = slide.points.join(' '); else if (line) line.remove();
      return true;
    },
    /** Steps or a timeline: a step a point (a timeline's point starts with its time), each on its own click. */
    fillSteps(kind, slide, tools) {
      const { one, setText, refill } = tools;
      const list = one(kind === 'steps' ? '.process-steps' : '.roadmap'), model = list && list.querySelector('li');
      if (!model) return false;
      this.titled(slide, tools);
      refill(list, model, slide.points, (copy, point, index) => {
        copy.setAttribute('data-reveal-step', String(index + 1));
        copy.removeAttribute('data-confetti');
        let body = point;
        if (kind === 'timeline') {
          const [when, rest] = this.split(point, 20), time = copy.querySelector('time');
          if (rest) body = rest;
          if (time && rest) time.textContent = when; else if (time) time.remove();
        }
        const [name, detail] = this.split(body, 60);
        setText(copy.querySelector('b'), name);
        const line = copy.querySelector('span');
        if (line && detail) line.textContent = detail; else if (line) line.remove();
      });
      return true;
    },
    /** An agenda: a numbered line a point. */
    fillAgenda(slide, tools) {
      const { one, setText, refill } = tools;
      const box = one('.agenda'), model = box && box.querySelector('.agenda-item');
      if (!model) return false;
      this.titled(slide, tools);
      refill(box, model, slide.points, (copy, point, index) => {
        copy.setAttribute('style', '--order:' + (index + 2));
        copy.removeAttribute('data-goto');
        copy.removeAttribute('data-until');
        const [name, detail] = this.split(point, 60);
        setText(copy.querySelector('.agenda-number'), String(index + 1).padStart(2, '0'));
        setText(copy.querySelector('b'), name);
        const small = copy.querySelector('small');
        if (small && detail) small.textContent = detail; else if (small) small.remove();
      });
      return true;
    },
    /** Two columns compared: each column's heading and points. */
    fillCompare(scene, slide, tools) {
      const { refill } = tools;
      const boxes = Array.from(scene.querySelectorAll('.compare-column'));
      if (boxes.length < 2) return false;
      this.titled(slide, tools);
      this.columns(slide.points).forEach((column, index) => {
        const head = boxes[index].querySelector('h3'), list = boxes[index].querySelector('ul'), model = list && list.querySelector('li');
        if (head && column.heading) head.textContent = column.heading;
        if (model) refill(list, model, column.points, (copy, point) => { copy.textContent = point; });
      });
      return true;
    },
    /** A chart: a bar a point ("label: value"); all in % gives the chart a % unit. */
    fillChart(scene, slide, tools) {
      const { one, refill } = tools, doc = scene.ownerDocument;
      const figure = one('figure.chart'), table = figure && figure.querySelector('table'), rows = slide.points.map(point => this.chartRow(point)).filter(Boolean);
      const body = table && (table.querySelector('tbody') || table), model = body && body.querySelector('tr');
      if (!model || !rows.length) return false;
      this.titled(slide, tools);
      const caption = figure.querySelector('figcaption');
      if (caption) caption.remove();
      if (rows.every(row => row.unit === '%')) figure.setAttribute('data-unit', '%'); else figure.removeAttribute('data-unit');
      refill(body, model, rows, (copy, row) => {
        copy.removeAttribute('class');
        const name = doc.createElement('th'), value = doc.createElement('td');
        name.textContent = row.label;
        value.textContent = row.value;
        copy.replaceChildren(name, value);
      });
      return true;
    },
    /** The agenda lines of new slides go to the slide with the same title (a chapter divider first; new slides before the rest of the deck); a chapter runs to the next one's start. */
    linkAgenda(inserted) {
      const words = text => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
      const all = editor.modelScenes();
      inserted.forEach(agenda => {
        const items = Array.from(agenda.querySelectorAll('.agenda-item:not([data-goto])'));
        if (!items.length) return;
        const targets = items.map(item => {
          const name = words((item.querySelector('b') || item).textContent);
          const same = scene => scene !== agenda && words(scene.getAttribute('data-title')) === name, divider = scene => same(scene) && scene.querySelector('.section-number') && !scene.querySelector('.count-up');
          const found = inserted.find(divider) || inserted.find(same) || all.find(divider) || all.find(same);   // (a chapter divider of that name first)
          return found ? all.indexOf(found) : -1;
        });
        items.forEach((item, index) => {
          const at = targets[index];
          if (at < 0) return;
          const next = targets.filter(other => other > at).sort((a, b) => a - b)[0];
          item.setAttribute('data-goto', all[at].getAttribute('data-name'));
          const until = next !== undefined ? all[next - 1] : inserted.includes(all[at]) ? inserted[inserted.length - 1] : all[at];
          if (until && until !== all[at]) item.setAttribute('data-until', until.getAttribute('data-name'));
        });
      });
    },
  };
