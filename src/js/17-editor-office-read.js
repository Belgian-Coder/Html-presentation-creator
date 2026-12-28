//@ Section 17: zipReader (reads a zip in the browser: stored and deflated entries), xmlTree (a small XML reader) and officeOutline (a PowerPoint or Word file as slides: titles, points, pictures, notes; pure)
//@ uses: (none)
//@ where: editor-only
  /* ---- Reading PowerPoint (.pptx) and Word (.docx) files ----
     Both are zip packages of XML parts. zipReader finds the entries from the zip's central directory and unpacks one (stored,
     or deflated through the browser's own DecompressionStream). xmlTree turns a part into a small tree. officeOutline reads
     the slides of a PowerPoint file (in the order of presentation.xml) or the headings, lists and pictures of a Word file, as
     plain records: { title, subtitle, points: [{ text, level }], pictures: [{ path, alt }], notes, hidden, layout }; plan()
     turns those into the slides of the outline (outlineSlides.build) with a layout each. Nothing here touches the page. */
  const zipReader = {
    MAX_TOTAL: 600 * 1048576,   // a package that unpacks to more than this is refused (a zip bomb, or far too big to import)
    MAX_XML: 16 * 1048576,      // each text part, including relationships, before decoding and building its tree
    MAX_XML_TOTAL: 64 * 1048576,

    /** What kind of file the bytes are: 'zip', 'ole' (an old .ppt/.doc, or an Office file with a password), or 'unknown'. */
    kindOf(bytes) {
      if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 3 && bytes[3] === 4) return 'zip';
      if (bytes.length >= 8 && [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1].every((value, at) => bytes[at] === value)) return 'ole';
      return 'unknown';
    },
    /** True when an OLE file holds an "EncryptionInfo" stream: an Office file saved with a password (else it is the old binary format). */
    isEncrypted(bytes) {
      const name = Array.from('EncryptionInfo').map(letter => letter.charCodeAt(0));
      const limit = Math.min(bytes.length, 4 * 1048576) - name.length * 2;   // (the directory sits near the start of such a file)
      for (let at = 0; at < limit; at++) {
        if (bytes[at] !== name[0] || bytes[at + 1] !== 0) continue;
        let same = true;
        for (let k = 1; k < name.length && same; k++) same = bytes[at + k * 2] === name[k] && bytes[at + k * 2 + 1] === 0;
        if (same) return true;
      }
      return false;
    },
    /** The entries of a zip: Map name -> { method, flags, size, compressed, offset }, from the central directory (an error when there is none). */
    entries(bytes) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      let end = -1;
      for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - 22 - 65535); at--) if (view.getUint32(at, true) === 0x06054B50) { end = at; break; }
      if (end < 0) throw new Error('zip-broken');
      const count = view.getUint16(end + 10, true), start = view.getUint32(end + 16, true);
      if (start === 0xFFFFFFFF || count === 0xFFFF) throw new Error('zip-broken');   // (a zip64 package: far bigger than a slide file)
      const names = new TextDecoder(), list = new Map();
      let at = start, total = 0;
      for (let n = 0; n < count; n++) {
        if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014B50) throw new Error('zip-broken');
        const nameLength = view.getUint16(at + 28, true), extra = view.getUint16(at + 30, true), comment = view.getUint16(at + 32, true);
        const entry = { flags: view.getUint16(at + 8, true), method: view.getUint16(at + 10, true), compressed: view.getUint32(at + 20, true), size: view.getUint32(at + 24, true), offset: view.getUint32(at + 42, true) };
        total += entry.size;
        list.set(names.decode(bytes.subarray(at + 46, at + 46 + nameLength)).replace(/\\/g, '/').replace(/^\/+/, ''), entry);
        at += 46 + nameLength + extra + comment;
      }
      if (total > this.MAX_TOTAL) throw new Error('zip-too-big');
      return list;
    },
    /** The unpacked bytes of one entry: stored ones as they are, deflated ones through DecompressionStream('deflate-raw'). */
    async bytesOf(bytes, entry, limit = this.MAX_TOTAL) {
      if (entry.flags & 1) throw new Error('zip-encrypted');
      if (entry.size > limit || (entry.method === 0 && entry.compressed > entry.size)) throw new Error('zip-too-big');
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      if (entry.offset + 30 > bytes.length || view.getUint32(entry.offset, true) !== 0x04034B50) throw new Error('zip-broken');
      const from = entry.offset + 30 + view.getUint16(entry.offset + 26, true) + view.getUint16(entry.offset + 28, true);
      if (from + entry.compressed > bytes.length) throw new Error('zip-broken');
      const data = bytes.subarray(from, from + entry.compressed);
      if (entry.method === 0) return data;
      if (entry.method !== 8) throw new Error('zip-method');
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const reader = stream.getReader(), chunks = [];
      for (let total = 0; ;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > entry.size) { reader.cancel().catch(() => {}); throw new Error('zip-too-big'); }   // (more than the list says, which MAX_TOTAL counted)
        chunks.push(value);
      }
      return new Uint8Array(await new Blob(chunks).arrayBuffer());
    },
    /** A reader of the package: read(path) gives the text of a part (null when it is missing), read(path, true) its bytes. */
    open(bytes) {
      const list = this.entries(bytes), text = new TextDecoder();
      const folded = new Map(Array.from(list, ([name, entry]) => [name.toLowerCase(), entry]));
      const find = path => list.get(path) || folded.get(path.toLowerCase());
      let total = 0, xml = 0;
      const read = async (path, raw) => {
        const entry = find(path);
        if (!entry) return null;
        // Reserve before awaiting. bytesOf never returns more than the declared size.
        if (total + entry.size > this.MAX_TOTAL || (!raw && xml + entry.size > this.MAX_XML_TOTAL)) throw new Error('zip-too-big');
        total += entry.size;
        if (!raw) xml += entry.size;
        const data = await this.bytesOf(bytes, entry, raw ? this.MAX_TOTAL : this.MAX_XML);
        return raw ? data : text.decode(data);
      };
      read.has = path => !!find(path);
      read.names = () => Array.from(list.keys());
      return read;
    },
  };

  const xmlTree = {
    ENTITIES: { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" },
    /** The text with its entities (&amp; &#233; &#xE9;) written out. */
    decode(text) {
      return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
        if (name[0] !== '#') return Object.prototype.hasOwnProperty.call(this.ENTITIES, name) ? this.ENTITIES[name] : whole;
        const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        return code > 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : '';
      });
    },
    /** The XML text as a tree of { name, attrs, children } (children: elements and strings); forgiving with a missing end tag. */
    parse(text) {
      const root = { name: '#root', attrs: {}, children: [] }, stack = [root];
      const tokens = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<\/([^\s>]+)\s*>|<([^\s/<>!?]+)(?=[\s/>])([^<>"']*(?:(?:"[^"<]*"|'[^'<]*')[^<>"']*)*|[^<>]*)>|([^<]+)/g;   // (a ">" inside quotes is part of the value; no part runs past the next "<", so a broken file stays quick)
      let found;
      while ((found = tokens.exec(String(text || '')))) {
        const top = stack[stack.length - 1];
        if (found[1] !== undefined) top.children.push(found[1]);
        else if (found[2]) {
          const at = stack.map(node => node.name).lastIndexOf(found[2]);
          if (at > 0) stack.length = at;
        } else if (found[3]) {
          const node = { name: found[3], attrs: {}, children: [] };
          const attributes = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
          let pair;
          while ((pair = attributes.exec(found[4]))) node.attrs[pair[1]] = this.decode(pair[2] !== undefined ? pair[2] : pair[3]);
          top.children.push(node);
          if (!found[4].endsWith('/')) stack.push(node);
        } else if (found[5] !== undefined && found[5][0] !== '<') top.children.push(this.decode(found[5]));
      }
      return root;
    },
    /** The element's name without its prefix ("p:sp" -> "sp"). */
    local(node) { return node && node.name ? node.name.slice(node.name.indexOf(':') + 1) : ''; },
    /** An attribute by its name ("r:embed"); with another prefix for the same name too. */
    attr(node, name) {
      if (!node) return null;
      if (Object.prototype.hasOwnProperty.call(node.attrs, name)) return node.attrs[name];
      const bare = name.slice(name.indexOf(':') + 1), prefixed = name.includes(':');
      const key = Object.keys(node.attrs).find(item => item.slice(item.indexOf(':') + 1) === bare && item.includes(':') === prefixed);
      return key === undefined ? null : node.attrs[key];
    },
    /** The element children of a node, all or those of one local name. */
    kids(node, name) { return node ? node.children.filter(child => typeof child === 'object' && (!name || this.local(child) === name)) : []; },
    /** The first element (in document order, depth first) of one local name inside the node; null when none. */
    first(node, name) {
      for (const child of this.kids(node)) {
        if (this.local(child) === name) return child;
        const deeper = this.first(child, name);
        if (deeper) return deeper;
      }
      return null;
    },
    /** Every element of one local name inside the node, in document order (not inside a found one, nor inside an mc:Fallback copy). */
    all(node, name, list = []) {
      this.kids(node).forEach(child => {
        if (this.local(child) === name) list.push(child);
        else if (this.local(child) !== 'Fallback') this.all(child, name, list);
      });
      return list;
    },
  };

  const officeOutline = {
    MAX_POINTS: 8,   // a slide gets at most this many points; the rest go on a next slide with the same title
    LONG: 160,       // a Word paragraph (not a list item) longer than this is prose: it goes to the speaker notes
    TABLE_ROWS: 10,  // a table slide gets at most this many rows under its header row; the rest go on a next slide with the same header
    CHUNK: 6,        // a Word file without headings: at most this many paragraphs a slide (the first one gives the title)
    PICTURES: /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i,   // pictures a browser shows (EMF, WMF and TIFF are left out)

    /** The path of a relationship's target, from the part `from` ("ppt/slides/slide1.xml" + "../media/a.png" -> "ppt/media/a.png"). */
    resolve(from, target) {
      const path = String(target).replace(/\\/g, '/');
      const parts = path.startsWith('/') ? [] : from.split('/').slice(0, -1);   // (a target that starts with / counts from the top of the package)
      path.split('/').forEach(piece => { if (piece === '..') parts.pop(); else if (piece && piece !== '.') parts.push(piece); });
      return parts.map(piece => { try { return decodeURIComponent(piece); } catch (error) { return piece; } }).join('/');
    },
    /** The relationships part of a part ("ppt/slides/slide1.xml" -> "ppt/slides/_rels/slide1.xml.rels"). */
    relsPath(path) { const at = path.lastIndexOf('/'); return path.slice(0, at + 1) + '_rels/' + path.slice(at + 1) + '.rels'; },
    /** The relationships of a part: { id: { target (a full path), type (its last word, "slide", "image", "notesSlide"), external } }. */
    rels(xml, from) {
      const list = {};
      xmlTree.all(xmlTree.parse(xml), 'Relationship').forEach(node => {
        const external = xmlTree.attr(node, 'TargetMode') === 'External', target = xmlTree.attr(node, 'Target') || '';
        list[xmlTree.attr(node, 'Id')] = { target: external ? target : this.resolve(from, target), type: (xmlTree.attr(node, 'Type') || '').split('/').pop(), external };
      });
      return list;
    },
    /** The words of a paragraph: its text runs (a:t, w:t), breaks and tabs as spaces, nothing from a drawing or a text box inside it; spaces tidied. */
    words(node) {
      let text = '';
      const walk = parent => xmlTree.kids(parent).forEach(child => {
        const name = xmlTree.local(child);
        if (name === 't') text += child.children.filter(item => typeof item === 'string').join('');
        else if (name === 'br' || name === 'tab' || name === 'cr') text += ' ';
        else if (!['drawing', 'pict', 'txbxContent', 'Fallback', 'delText', 'instrText'].includes(name)) walk(child);
      });
      walk(node);
      return text.replace(/\s+/g, ' ').trim();
    },
    /** A table's rows as points: the words of its cells joined with " · " (empty rows left out). */
    tableRows(table) { return this.tableCells(table).map(cells => cells.filter(Boolean).join(' · ')).filter(Boolean); },
    /** A table's nonempty rows at the same width, with empty places for skipped and merged grid cells. */
    tableCells(table) {
      const lines = xmlTree.all(table, 'tr').map(row => {
        const props = xmlTree.kids(row, 'trPr')[0];
        const skipped = name => Math.max(0, Math.min(63, parseInt(xmlTree.attr(xmlTree.kids(props, name)[0], 'w:val'), 10) || 0));   // (Word allows 63 columns)
        const cells = Array(skipped('gridBefore')).fill('');
        xmlTree.all(row, 'tc').forEach(cell => {
          if (/^(1|true)$/.test(xmlTree.attr(cell, 'hMerge'))) return;   // PowerPoint already reserved this column.
          cells.push(xmlTree.all(cell, 'p').map(paragraph => this.words(paragraph)).filter(Boolean).join(' '));
          const span = xmlTree.kids(xmlTree.kids(cell, 'tcPr')[0], 'gridSpan')[0], wide = parseInt(xmlTree.attr(cell, 'gridSpan') || xmlTree.attr(span, 'w:val'), 10) || 1;
          for (let n = 1; n < Math.min(wide, span ? 63 : 75); n++) cells.push('');
        });
        cells.push(...Array(skipped('gridAfter')).fill(''));
        return cells;
      }).filter(cells => cells.some(Boolean));
      const width = Math.max(0, ...lines.map(cells => cells.length));
      return lines.map(cells => cells.concat(new Array(width - cells.length).fill('')));
    },
    /** A table as a record's table ({ rows }: the first row is the header) when it has two rows and two columns or more; null for a list-like one. */
    tableOf(table) {
      const rows = this.tableCells(table);
      return rows.length >= 2 && rows[0].length >= 2 ? { rows } : null;
    },
    /** A picture's record { path, alt } from its blip's relationship (a missing, linked or EMF/WMF picture: null); `alt` from its description. */
    picture(rels, id, alt) {
      const rel = id && rels[id];
      if (!rel || rel.external || !this.PICTURES.test(rel.target)) return null;
      return { path: rel.target, alt: String(alt || '').replace(/\s+/g, ' ').trim() };
    },

    /** The slides of a PowerPoint package, read through read(path): { kind: 'pptx', slides, skipped } in the order of presentation.xml; a slide's table is { rows }. */
    async pptx(read) {
      const main = await read('ppt/presentation.xml');
      if (!main) throw new Error('office-empty');
      const mainRels = this.rels(await read(this.relsPath('ppt/presentation.xml')) || '', 'ppt/presentation.xml');
      const presentation = xmlTree.first(xmlTree.parse(main), 'presentation');
      const order = xmlTree.kids(xmlTree.kids(presentation, 'sldIdLst')[0], 'sldId');   // (section lists also name slides)
      const slides = [], seen = new Set(), layouts = new Map(), notes = new Map();
      // Cache the small result of each shared part, including a missing one.
      const shared = async (rels, type, cache, parse) => {
        const rel = Object.values(rels).find(item => item.type === type && !item.external);
        if (!rel) return;
        const key = rel.target.toLowerCase();
        if (!cache.has(key)) cache.set(key, parse(await read(rel.target) || ''));
        return cache.get(key);
      };
      let skipped = 0;
      for (const node of order) {
        const rel = mainRels[xmlTree.attr(node, 'r:id')];
        if (!rel || rel.type !== 'slide' || rel.external || seen.has(rel.target.toLowerCase())) { skipped++; continue; }
        seen.add(rel.target.toLowerCase());
        const xml = await read(rel.target);
        if (!xml) { skipped++; continue; }
        const rels = this.rels(await read(this.relsPath(rel.target)) || '', rel.target);
        const slide = this.pptxSlide(xml, rels);
        slide.layout = await shared(rels, 'slideLayout', layouts, text => xmlTree.attr(xmlTree.first(xmlTree.parse(text), 'sldLayout'), 'type')) || '';
        slide.notes = await shared(rels, 'notesSlide', notes, text => this.pptxNotes(text)) || [];
        slides.push(slide);
      }
      return { kind: 'pptx', slides, skipped };
    },
    /** One slide's XML (with its relationships) as { title, subtitle, points, pictures, hidden, dropped } (dropped: pictures a browser cannot show). */
    pptxSlide(xml, rels) {
      const root = xmlTree.parse(xml), sld = xmlTree.first(root, 'sld');
      const slide = { title: '', subtitle: '', points: [], pictures: [], notes: [], hidden: !!sld && /^(0|false)$/.test(xmlTree.attr(sld, 'show')), layout: '', dropped: 0, graphics: 0, table: null };
      const tree = xmlTree.first(root, 'spTree');
      const walk = parent => xmlTree.kids(parent).forEach(node => {
        const name = xmlTree.local(node);
        if (name === 'grpSp' || name === 'AlternateContent' || name === 'Choice') walk(node);
        else if (name === 'sp') this.pptxShape(node, slide);
        else if (name === 'pic') {
          const blip = xmlTree.first(node, 'blip'), info = xmlTree.first(node, 'cNvPr');
          const found = this.picture(rels, blip && (xmlTree.attr(blip, 'r:embed') || xmlTree.attr(blip, 'r:link')), info && (xmlTree.attr(info, 'descr') || xmlTree.attr(info, 'title')));
          if (found) slide.pictures.push(found); else if (blip) slide.dropped++;
        } else if (name === 'graphicFrame') {
          const table = xmlTree.first(node, 'tbl');
          const found = table && !slide.table && this.tableOf(table);   // (the first real table is the slide's table; others are points)
          if (found) slide.table = found; else if (table) this.tableRows(table).forEach(text => slide.points.push({ text, level: 0 })); else slide.graphics++;   // (a chart, a diagram or an embedded object: said in the window)
        }
      });
      walk(tree);
      return slide;
    },
    /** One shape of a slide: its paragraphs become the title, the subtitle or points (with their level); date, footer and number placeholders are left out. */
    pptxShape(shape, slide) {
      const holder = xmlTree.first(xmlTree.first(shape, 'nvSpPr'), 'ph'), type = holder ? xmlTree.attr(holder, 'type') || 'body' : '';
      if (['dt', 'ftr', 'sldNum', 'hdr', 'sldImg'].includes(type)) return;
      const body = xmlTree.first(shape, 'txBody');
      const paragraphs = xmlTree.kids(body, 'p').map(paragraph => {
        const props = xmlTree.first(paragraph, 'pPr');
        return { text: this.words(paragraph), level: Math.max(0, Math.min(8, parseInt(props && xmlTree.attr(props, 'lvl'), 10) || 0)) };
      }).filter(item => item.text);
      if (!paragraphs.length) return;
      if ((type === 'title' || type === 'ctrTitle') && !slide.title) slide.title = paragraphs.map(item => item.text).join(' ');
      else if (type === 'subTitle' && !slide.subtitle) slide.subtitle = paragraphs.map(item => item.text).join(' ');
      else slide.points.push(...paragraphs);
    },
    /** The speaker notes of a notes slide: the paragraphs of its body placeholder. */
    pptxNotes(xml) {
      const notes = [];
      xmlTree.all(xmlTree.parse(xml), 'sp').forEach(shape => {
        const holder = xmlTree.first(xmlTree.first(shape, 'nvSpPr'), 'ph');
        if (!holder || (xmlTree.attr(holder, 'type') || 'body') !== 'body') return;
        xmlTree.all(xmlTree.first(shape, 'txBody'), 'p').forEach(paragraph => { const text = this.words(paragraph); if (text) notes.push(text); });
      });
      return notes;
    },

    /** The styles of a Word file: styleId -> { level (0 = Heading 1, from its outline level or its name; -1 none), title, subtitle } through their basedOn chain. */
    docxStyles(xml) {
      const raw = {};
      xmlTree.all(xmlTree.parse(xml || ''), 'style').forEach(node => {
        const id = xmlTree.attr(node, 'w:styleId'), name = (xmlTree.attr(xmlTree.first(node, 'name'), 'w:val') || '').toLowerCase();
        const outline = xmlTree.first(xmlTree.first(node, 'pPr'), 'outlineLvl'), basedOn = xmlTree.first(node, 'basedOn');
        const heading = /^heading (\d)$/.exec(name);
        raw[id] = { level: outline ? parseInt(xmlTree.attr(outline, 'w:val'), 10) : heading ? Number(heading[1]) - 1 : null, title: name === 'title', subtitle: name === 'subtitle', toc: /^toc (\d|heading)$/.test(name), basedOn: basedOn && xmlTree.attr(basedOn, 'w:val') };
      });
      const styles = {};
      Object.keys(raw).forEach(id => {
        let style = raw[id], level = style.level, seen = 0;
        while (level === null && style.basedOn && raw[style.basedOn] && seen++ < 10) { style = raw[style.basedOn]; level = style.level; }
        styles[id] = { level: level === null || !(level >= 0 && level < 9) ? -1 : level, title: raw[id].title, subtitle: raw[id].subtitle, toc: raw[id].toc };
      });
      return styles;
    },
    /** The blocks of a Word body in order: [{ type: 'para', text, style, level (heading level or -1), list (list level or -1), pictures }] and [{ type: 'table', rows (as points), table ({ rows } or null) }]. */
    docxBlocks(xml, styles, rels) {
      const blocks = [];
      blocks.lost = 0;   // (pictures a browser cannot show, linked ones and pictures in tables: said in the import window)
      const walk = parent => xmlTree.kids(parent).forEach(node => {
        const name = xmlTree.local(node);
        if (name === 'sdt' || name === 'sdtContent' || name === 'customXml' || name === 'ins' || name === 'moveTo' || name === 'smartTag') walk(node);
        else if (name === 'tbl') blocks.lost += xmlTree.all(node, 'blip').length + xmlTree.all(node, 'imagedata').length, blocks.push({ type: 'table', rows: this.tableRows(node), table: this.tableOf(node) });
        else if (name === 'p') {
          const props = xmlTree.kids(node, 'pPr')[0], styleNode = props && xmlTree.kids(props, 'pStyle')[0], numbering = props && xmlTree.kids(props, 'numPr')[0];
          const style = styles[styleNode && xmlTree.attr(styleNode, 'w:val')] || { level: -1 };
          if (style.toc) return;   // (a table of contents is no points)
          const outline = props && xmlTree.kids(props, 'outlineLvl')[0], own = outline ? parseInt(xmlTree.attr(outline, 'w:val'), 10) : NaN;
          const listLevel = numbering ? parseInt(xmlTree.attr(xmlTree.kids(numbering, 'ilvl')[0], 'w:val'), 10) || 0 : -1;
          const numId = numbering && xmlTree.attr(xmlTree.kids(numbering, 'numId')[0], 'w:val');
          const pictures = [], taken = new Set();
          xmlTree.all(node, 'inline').concat(xmlTree.all(node, 'anchor')).forEach(frame => {
            const blip = xmlTree.first(frame, 'blip'), info = xmlTree.first(frame, 'docPr');
            if (!blip || taken.has(blip)) return;   // (a text box holds a frame in a frame: a picture is taken once)
            taken.add(blip);
            const found = this.picture(rels, xmlTree.attr(blip, 'r:embed'), info && (xmlTree.attr(info, 'descr') || xmlTree.attr(info, 'title')));
            if (found) pictures.push(found);
          });
          blocks.lost += xmlTree.all(node, 'blip').length - pictures.length;   // (the rest of a group, and pictures a browser cannot show)
          xmlTree.all(node, 'imagedata').forEach(image => { const found = this.picture(rels, xmlTree.attr(image, 'r:id'), xmlTree.attr(image, 'o:title')); if (found) pictures.push(found); else blocks.lost++; });
          blocks.push({ type: 'para', text: this.words(node), level: own >= 0 && own < 9 ? own : style.level, title: !!style.title, subtitle: !!style.subtitle, list: numId === '0' ? -1 : listLevel, pictures });
        }
      });
      // Remove tracked deletions and move sources once, before reading text, tables or pictures.
      const keepCurrent = node => {
        if (typeof node === 'string') return true;
        const name = xmlTree.local(node);
        if (name === 'del' || name === 'moveFrom') return false;
        if (name === 'tr' && xmlTree.kids(xmlTree.kids(node, 'trPr')[0], 'del').length) return false;
        if (name === 'tc' && xmlTree.kids(xmlTree.kids(node, 'tcPr')[0], 'cellDel').length) return false;
        if (node.children.length) node.children = node.children.filter(keepCurrent);
        return true;
      };
      const body = xmlTree.first(xmlTree.parse(xml), 'body');
      if (body) keepCurrent(body);
      walk(body);
      return blocks;
    },
    /** The slides of a Word package, read through read(path): the title, chapters (the top heading level, when a lower one is used too), slides (the next level), points and pictures. */
    async docx(read) {
      const main = await read('word/document.xml');
      if (!main) throw new Error('office-empty');
      const rels = this.rels(await read('word/_rels/document.xml.rels') || '', 'word/document.xml');
      const blocks = this.docxBlocks(main, this.docxStyles(await read('word/styles.xml')), rels);
      return { kind: 'docx', slides: this.docxSlides(blocks), skipped: 0, dropped: blocks.lost };
    },
    /** Word blocks as slide records: Title starts the title slide, the top heading a chapter, the next heading a slide; lists and short paragraphs are points, long ones notes;
        a table is a slide's table (a slide of its own when the slide holds more). A file without headings is cut at empty lines and every CHUNK paragraphs (docxChunks). */
    docxSlides(blocks) {
      const levels = Array.from(new Set(blocks.filter(block => block.type === 'para' && block.level >= 0 && block.text).map(block => block.level))).sort((a, b) => a - b);
      const chapterLevel = levels.length > 1 ? levels[0] : -1, slideLevel = levels.length > 1 ? levels[1] : levels.length ? levels[0] : -1;
      if (slideLevel < 0) return this.docxChunks(blocks);
      const slides = [];
      let open = null, titled = null;   // (titled: the title slide, until a chapter or slide of its own comes)
      const start = (title, extra) => { open = Object.assign({ title, subtitle: '', points: [], pictures: [], notes: [], hidden: false, layout: '', dropped: 0, table: null }, extra); slides.push(open); return open; };
      const here = () => open || start('');
      blocks.forEach(block => {
        if (block.type === 'table') { this.addTable(block, here(), start); return; }
        const text = block.text;
        if (text && (block.title || block.level >= 0)) titled = null;
        if (block.title && text) { titled = start(text, { layout: 'title' }); }
        else if (block.subtitle && text) { if (titled && !titled.subtitle) titled.subtitle = text; else here().points.push({ text, level: 0 }); }
        else if (text && block.level >= 0 && block.level === chapterLevel) start(text, { layout: 'secHead' });
        else if (text && block.level >= 0 && block.level === slideLevel) start(text);
        else if (text && block.level > slideLevel && slideLevel >= 0) here().points.push({ text, level: 0 });
        else if (text && block.list >= 0) here().points.push({ text, level: Math.min(block.list, 8) });
        else if (text && text.length > this.LONG) here().notes.push(text);
        else if (text) here().points.push({ text, level: 0 });
        block.pictures.forEach(picture => {
          if (here().pictures.length || open.layout === 'secHead' || open.layout === 'title') start(open.title, { layout: open.layout === 'secHead' || open.layout === 'title' ? '' : open.layout });   // (one picture a slide: the next one, and one of a title or a chapter, gets a slide with the same title)
          open.pictures.push(picture);
        });
      });
      const used = slides.filter(slide => slide.title || slide.subtitle || slide.points.length || slide.pictures.length || slide.notes.length || slide.table);
      const [intro, next] = used;   // (a long introduction before the first heading is only notes: they go to the slide after it, not away)
      if (next && !intro.title && !intro.subtitle && !intro.points.length && !intro.pictures.length && !intro.table) { next.notes.unshift(...intro.notes); used.shift(); }
      return used;
    },
    /** A Word table into the open record `open`: its table when it holds no points, pictures or table yet (else a new record with the same title); a list-like table as points. */
    addTable(block, open, start) {
      if (!block.table) { block.rows.forEach(text => open.points.push({ text, level: 0 })); return; }
      const free = !open.points.length && !open.pictures.length && !open.table && open.layout !== 'title' && open.layout !== 'secHead';
      (free ? open : start(open.layout === 'title' || open.layout === 'secHead' ? '' : open.title, { layout: open.layout === 'chunk' ? 'chunk' : '' })).table = block.table;
    },
    /** The first sentence of a text, at most 90 letters (cut at a word, with …): the title of a part of a Word file without headings. */
    firstSentence(text) {
      const found = /^(.{8,}?[.!?…])(?=\s|$)/u.exec(String(text || '').trim()), sentence = (found ? found[1] : String(text || '').trim()).replace(/[.]$/, '');
      return sentence.length > 90 ? sentence.slice(0, 90).replace(/\s+\S*$/, '') + '…' : sentence;
    },
    /** A Word file without headings as records: a part ends at an empty paragraph, a table or after CHUNK paragraphs; its title is the first sentence of its
        first paragraph (the rest of that paragraph stays). A Title paragraph still makes the title slide; long paragraphs go to the notes with their first sentence as a point. */
    docxChunks(blocks) {
      const slides = [];
      let open = null, count = 0;
      const start = (title, extra) => { open = Object.assign({ title, subtitle: '', points: [], pictures: [], notes: [], hidden: false, layout: 'chunk', dropped: 0, table: null }, extra); slides.push(open); count = 0; return open; };
      const close = () => { open = null; count = 0; };
      const add = (text, list) => {
        if (!open || open.layout === 'title' || open.table || count >= this.CHUNK) {
          const title = this.firstSentence(text), rest = text.trim().slice(title.length).replace(/^[.!?…]?\s*/u, '');
          start(title);
          count = 1;
          if (!rest || title.endsWith('…')) { if (title.endsWith('…')) open.notes.push(text); return; }
          text = rest;
        }
        count++;
        if (list < 0 && text.length > this.LONG) { open.notes.push(text); open.points.push({ text: this.firstSentence(text), level: 0 }); }
        else open.points.push({ text, level: Math.max(0, Math.min(list, 8)) });
      };
      blocks.forEach(block => {
        if (block.type === 'table') { this.addTable(block, open || start(''), start); close(); return; }
        const text = block.text;
        if (block.title && text) { start(text, { layout: 'title' }); }
        else if (block.subtitle && text && open && open.layout === 'title' && !open.subtitle) open.subtitle = text;
        else if (text) add(text, block.list);
        else if (!block.pictures.length && open && open.layout !== 'title') close();   // (an empty line ends the part)
        block.pictures.forEach(picture => {
          if (!open || open.pictures.length || open.layout === 'title') start(open && open.layout !== 'title' ? open.title : (picture.alt || ''));
          open.pictures.push(picture);
        });
      });
      return slides.filter(slide => slide.title || slide.subtitle || slide.points.length || slide.pictures.length || slide.notes.length || slide.table);
    },

    /** Records as the outline's slides ({ kind, title, chapter, points, levels, numbers, notes, number, subtitle, picture, hidden, source, table }):
        a title slide, a chapter divider, a picture with its points, a table (kind 'table', table { header, rows, numbers }), else what outlineSlides.decide picks;
        a slide of many points or table rows goes on over more slides. `info` (optional) gets { empty: slides left out as empty, split: [{ title, parts }] }. */
    plan(records, decide, info) {
      const slides = [], report = info || {};
      report.empty = 0;
      report.split = [];
      let chapter = '', chapters = 0, chapterAt = -1;
      records.forEach((record, index) => {
        if (record.layout === 'secHead' && record.title) { chapter = record.title; chapterAt = index; }   // (also a chapter with an introduction or a picture of its own)
        const points = record.points.map(point => point.text), levels = record.points.map(point => point.level);
        const base = { title: record.title, chapter, points: [], levels: [], numbers: [], notes: record.notes.slice(), number: 0, subtitle: record.subtitle || '', picture: record.pictures[0] || null, hidden: !!record.hidden, source: index, table: null };
        if (chapter) base.chapterSource = chapterAt;
        const bare = !points.length && !record.pictures.length && !record.table;
        if (bare && record.title && (record.layout === 'title' || (index === 0 && (record.subtitle || record.layout === '')))) { slides.push(Object.assign(base, { kind: 'title' })); return; }
        if (bare && record.title && record.layout === 'secHead') {
          slides.push(Object.assign(base, { kind: 'chapter', chapter, number: ++chapters }));
          return;
        }
        if (record.subtitle) { points.unshift(record.subtitle); levels.unshift(0); }   // (only a title slide has a place of its own for it: elsewhere it is the first point)
        if (record.table) {   // (points first, on a slide of their own; then the table with the same title)
          const before = {};
          if (points.length || record.pictures.length) this.plan([Object.assign({}, record, { table: null, layout: '', subtitle: '', points: points.map((text, at) => ({ text, level: levels[at] })) })], decide, before).forEach(slide => slides.push(Object.assign(slide, { chapter, source: index }, chapter ? { chapterSource: chapterAt } : {})));
          report.split.push(...(before.split || []));
          this.tableSlides(record.table, Object.assign({}, base, { notes: points.length || record.pictures.length ? [] : base.notes, picture: null }), report).forEach(slide => slides.push(slide));
          return;
        }
        if (!points.length && !record.pictures.length && !record.title) { const before = record.notes.length && slides.slice().reverse().find(slide => !!slide.hidden === !!record.hidden); if (before) before.notes.push(...record.notes); else report.empty++; return; }   // (a hidden slide's notes never join a shown one)
        if (points.length > this.MAX_POINTS) report.split.push({ title: record.title || points[0], parts: Math.ceil(points.length / this.MAX_POINTS) });
        for (let from = 0; from === 0 || from < points.length; from += this.MAX_POINTS) {
          const part = Object.assign({}, base, { points: points.slice(from, from + this.MAX_POINTS), levels: levels.slice(from, from + this.MAX_POINTS), notes: from ? [] : base.notes, picture: from ? null : base.picture });
          if (from) part.title = (record.title || points[0] || '') + ' (' + (from / this.MAX_POINTS + 1) + ')';
          if (!part.title && part.points.length) { part.title = part.points.shift(); part.levels.shift(); }   // (no title: the first point is one)
          if (part.picture) part.kind = 'picture';
          else if (part.levels.some(level => level > 0)) part.kind = 'points';
          if (!part.kind) decide(part);
          if (part.kind === 'statement' && !part.title) continue;
          slides.push(part);
        }
      });
      return slides;
    },
    /** True when every cell after the first of each row (the header row left out) is a number ("1,284", "-7", "12%", "€ 3.5", "4k"), or empty; at least one is. */
    numericTable(rows) {
      const cells = rows.flatMap(row => row.slice(1)).filter(Boolean);
      return cells.length > 0 && cells.every(cell => /^[-+\u2212]?[$€£¥]?\s?\d[\d.,\s\u00a0\u202f']*\s?(%|[kKmMbB]|[$€£¥])?$/.test(cell.trim()));
    },
    /** The table slides of a record's table ({ rows }, the first row its header): TABLE_ROWS rows a slide, the header on each; a cut table is told in `report.split`. */
    tableSlides(table, base, report) {
      const header = table.rows[0], body = table.rows.slice(1), numbers = this.numericTable(body), parts = Math.max(1, Math.ceil(body.length / this.TABLE_ROWS)), slides = [];
      if (parts > 1) report.split.push({ title: base.title || header.filter(Boolean).join(' · '), parts });
      for (let part = 0; part < parts; part++) {
        const slide = Object.assign({}, base, { kind: 'table', notes: part ? [] : base.notes, table: { header, rows: body.slice(part * this.TABLE_ROWS, (part + 1) * this.TABLE_ROWS), numbers } });
        if (part) slide.title = (base.title || header[0] || '') + ' (' + (part + 1) + ')';
        slides.push(slide);
      }
      return slides;
    },
  };
