//@ outlineSlides continued: building the slides from the parsed outline (build, fill, insert).
//@ inside: const outlineSlides = { ... } (from 17-editor-outline-pictures; the object ends here)
//@ uses: editor, pastedTables, tableRunsOf, notesPrepass, outlineAutoKind, outlineVary, notesStart, officeImport, outlineLayouts, countText, editorTools, scenes, state, root, exportScope, deck, titleOf, slugOf, escapeHtml, uiIcon (from 17-editor-core-editor, 19c-table-text, 17-editor-core, 19-tools-animations-2, 02-state, 17-editor-export, 03-helpers, 03b-icons, 17-editor-outline-layouts, 17-editor-outline-notes, 17-editor-office-import)
//@ where: editor-only
    /** One slide made from its layout (a copy of the template, texts filled in), ready for editor.insertSlide. */
    build(slide) {
      if (slide.kind === 'title') { const cover = officeImport.buildTitle(slide); cover.setAttribute('data-estimate', String(this.SECONDS.title)); return cover; }
      const LAYOUT = { thanks: 'template-thanks', chapter: 'template-section', statement: 'template-quote', quote: 'template-quote', numbers: 'template-stats', cards: 'template-cards', points: 'template-title-bullets',
        bignumber: 'template-big-number', steps: 'template-process', timeline: 'template-roadmap', agenda: 'template-agenda', compare: 'template-compare', chart: 'template-chart', table: 'template-table' };
      const templates = editor.templateScenes();
      const template = templates.find(scene => scene.getAttribute('data-name') === LAYOUT[slide.kind]) || templates.find(scene => scene.getAttribute('data-name') === 'template-title-bullets');
      const scene = (template || editor.blankSlide()).cloneNode(true);
      const one = selector => scene.querySelector(selector);
      const setText = this.setText, refill = this.refill;
      const eyebrow = () => { const label = one('.eyebrow'); if (label && slide.chapter) label.textContent = slide.chapter; else if (label) label.remove(); };
      const kind = template && template.getAttribute('data-name') === LAYOUT[slide.kind] ? slide.kind : 'points';
      const heading = one('h1, h2');
      if (slide.table && pastedTables.fill(kind, scene, slide, { one, eyebrow, heading })) {   // (round 252: a chart or table from rows of cells, js 19c-table-text)
      } else if (outlineLayouts.fill(kind, scene, slide, { one, setText, eyebrow, refill, heading })) {   // the layouts a "layout:" line asks for (17-editor-ai-deck.js)
      } else if (kind === 'thanks') notesStart.fillThanks(scene, slide);   // (round 256)
      else if (kind === 'chapter') {
        setText(one('.section-number'), String(slide.number).padStart(2, '0'));
        setText(heading, slide.title);
        if (slide.subtitle && heading) heading.after(Object.assign(scene.ownerDocument.createElement('p'), { className: 'subtitle reveal', textContent: slide.subtitle, style: '--order:2' }));   // (a PowerPoint section header's second text)
      } else if (kind === 'quote' || kind === 'statement') {
        setText(one('blockquote'), kind === 'quote' ? slide.quote : slide.title);
        if (kind === 'quote' && slide.chapter && slide.title && slide.title !== slide.chapter && one('blockquote')) one('blockquote').before(Object.assign(scene.ownerDocument.createElement('div'), { className: 'eyebrow reveal', textContent: slide.title, style: '--order:0' }));   // (the chapter's name is the slide's title: its own heading would be nowhere)
        const source = one('.quote-source');
        if (source && kind === 'quote' && slide.source) source.textContent = slide.source; else if (source) source.remove();
      } else if (kind === 'numbers') {
        eyebrow();
        if (slide.title) setText(heading, slide.title); else if (heading) heading.remove();
        const stats = one('.stats'), model = stats && stats.querySelector('.stat');
        if (stats && model) {
          refill(stats, model, slide.numbers, (copy, number, index, models) => this.fillStat(copy, number, index, models));
          if (slide.numbers.length !== 3) stats.setAttribute('style', 'grid-template-columns: repeat(' + slide.numbers.length + ', minmax(0, 1fr))');
        }
      } else if (kind === 'cards') {
        eyebrow();
        setText(heading, slide.title);
        const cards = one('.cards'), model = cards && cards.querySelector('.card');
        if (cards && model) {
          refill(cards, model, slide.points, (copy, point, index, models) => this.fillCard(copy, point, index, models));
          cards.classList.remove('cols-4', 'cols-5');
          if (slide.points.length > 3) cards.classList.add('cols-' + slide.points.length);
        }
      } else this.fillPoints(scene, slide, heading);
      this.finishBuilt(scene, slide);
      return scene;
    },
    /** `container`'s items made again: a copy of its first item for each of `items` (from the matching item when the layout has more), filled by fill(copy, item, index, models), with the layout's spacing between them. */
    refill(container, model, items, fill) {
      const doc = container.ownerDocument;
      const space = model.previousSibling && model.previousSibling.nodeType === Node.TEXT_NODE ? model.previousSibling.nodeValue : '\n';
      const end = container.lastChild && container.lastChild.nodeType === Node.TEXT_NODE ? container.lastChild.nodeValue : '';
      const models = Array.from(container.children);
      container.replaceChildren();
      items.forEach((item, index) => {
        container.appendChild(doc.createTextNode(space));
        const copy = models[Math.min(index, models.length - 1)].cloneNode(true);
        fill(copy, item, index, models);
        container.appendChild(copy);
      });
      container.appendChild(doc.createTextNode(end));
    },
    /** A slide of points: its title, and a list item a point (an empty slide as layout gets a list of its own). */
    fillPoints(scene, slide, heading) {
      const doc = scene.ownerDocument, label = scene.querySelector('.eyebrow');
      if (label) label.remove();
      if (heading) heading.textContent = slide.title;
      let list = scene.querySelector('ul, ol');
      if (!list && slide.points.length) {
        list = doc.createElement('ul');
        list.className = 'big-list reveal';
        list.setAttribute('style', '--order:1');
        list.innerHTML = '<li><span></span></li>';
        (heading || scene).after(list);
      }
      if (list && list.querySelector('li')) {
        if (slide.points.length) this.refill(list, list.querySelector('li'), slide.points, (copy, point, index) => { copy.replaceChildren(); const words = doc.createElement('span'); words.textContent = point; copy.appendChild(words); if ((slide.levels || [])[index]) copy.setAttribute('data-level', '2'); else copy.removeAttribute('data-level'); });
        else list.remove();
      }
    },
    /** One figure of a numbers slide: a copy of the layout's first figure with the number counting up, its prefix, suffix and label. */
    fillStat(copy, number, index, models) {
      copy.className = index ? 'stat reveal' : models[0].className;   // (the first one, amber, is the key figure)
      copy.setAttribute('style', '--order:' + (index + 2));
      copy.innerHTML = models[0].innerHTML;
      const value = copy.querySelector('.stat-value');
      value.replaceChildren();
      if (number.prefix) value.appendChild(copy.ownerDocument.createTextNode(number.prefix));
      const counter = copy.ownerDocument.createElement('span');
      counter.className = 'count-up';
      counter.setAttribute('data-to', number.to);
      if (number.decimals) counter.setAttribute('data-decimals', String(number.decimals));
      if (number.group) counter.setAttribute('data-separator', number.group === '\u202f' ? ' ' : number.group);
      if (number.decimals && number.mark === ',') counter.setAttribute('data-decimal', ',');   // (a decimal comma stays one)
      counter.textContent = number.value;
      value.appendChild(counter);
      if (number.suffix) value.appendChild(copy.ownerDocument.createTextNode(number.suffix));
      this.setText(copy.querySelector('.stat-label'), number.label);
    },
    /** One card of a cards slide: its words split into a bold name and a line ("Name: what it does"); the icons take turns. */
    fillCard(copy, point, index, models) {
      copy.innerHTML = models[index % models.length].innerHTML;   // (the icons take turns)
      copy.setAttribute('style', '--order:' + (index + 2));
      const split = /^(.{2,40}?)\s*(?::| — | – | - )\s*(.+)$/.exec(point);
      this.setText(copy.querySelector('b'), split ? split[1] : point);
      const line = copy.querySelector('span');
      if (split) this.setText(line, split[2]); else if (line) line.remove();
    },
    /** The end of a made slide: no glides, the outline's speaker notes, a short data-name from the title, the title and the planned time. */
    finishBuilt(scene, slide) {
      scene.querySelectorAll('[data-morph]').forEach(element => element.removeAttribute('data-morph'));   // (no glide between the new slides)
      scene.querySelectorAll(':scope > .speaker-notes').forEach(notes => { if (notes.previousSibling && notes.previousSibling.nodeType === Node.TEXT_NODE) notes.previousSibling.remove(); notes.remove(); });
      writeSpeakerNotes(scene, slide.notes);
      const title = this.titleOf(slide);
      let name = slugOf(title);
      if (name.length > 32) { const cut = Array.from(name).slice(0, 32).join(''); name = cut.replace(/-[^-]*$/, '') || cut; }   // (a short name, cut at a word)
      scene.setAttribute('data-name', name.replace(/^(template-)+/, '') || 'slide');   // ("template-…" is a layout's name: insertSlide would take the notes away)
      scene.setAttribute('data-title', slide.chapter && slide.kind !== 'thanks' ? slide.chapter : title);   // (round 256: a chapter's slides share its title)
      scene.setAttribute('data-estimate', String(this.SECONDS[slide.kind] || 40));
    },
    /** Insert: the slides after the selected one, as one undo step; the first one is selected. */
    insert(slides) {
      const parsed = this.parse(this.text), rest = parsed.capped ? this.text.split('\n').slice(parsed.end).join('\n') : '';   // (the slides past MAX stay in the box for a next Insert)
      if (this.start) { const start = this.start; this.start = null; this.text = rest; editor.closeDialog(); notesStart.insertNew(slides, start); return; }   // (round 256: a new talk from notes)
      let first = null;
      const inserted = [], cover = notesStart.coverToFill(slides);   // (round 256: a title slide of example words is replaced)
      slides = cover.slides;
      editor.closeDialog();
      const samplesGone = cover.scene === editor.selected && cover.scene ? 0 : editor.clearSamplesFirst();   // (their own step first: Undo takes the new slides)
      pastedTables.pending = [];   // (the charts made now keep their rows as data tables: keepPending)
      editor.nextLabel = ui('editor.historyOutline');
      try {
        editor.edit(() => {
          let after = editor.selected;
          slides.forEach(slide => runSafely('outline slide', () => {
            const scene = editor.insertSlide(this.build(slide), after);
            after = scene;
            inserted.push(scene);
            if (!first) first = scene;
          }));
          if (cover.scene && inserted.length) { editor.detachSlide(cover.scene); editorRoutes.dropMissing([cover.scene.getAttribute('data-name')]); }
          editorTalkView.joinActive(inserted);
          runSafely('outline agenda', () => outlineLayouts.linkAgenda(inserted));   // (agenda lines go to the chapters of the same name)
          runSafely('outline tables', () => pastedTables.keepPending(inserted));   // (round 252: the rows of a chart become a data table of the file, linked to it)
        }, { render: false });
      } finally { editor.nextLabel = null; pastedTables.pending = null; }
      this.text = rest;
      if (first) editor.select(first); else editor.renderAll();
      editor.saySamplesGone(samplesGone);
      showToast(countText(inserted.length, 'editor.outlineInsertedOne', 'editor.outlineInserted') + (rest ? ' ' + ui('editor.outlineRestKept') : ''));
      notesStart.showNotes();
    },
  };
