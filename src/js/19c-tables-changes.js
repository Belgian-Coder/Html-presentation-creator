//@ Section 19c: editorTables continued: a change to a table as one undo step that every use follows (renames, lost rows), clean and unique names, the tables that come along with imported slides.
//@ inside: const editorTables = { ... } (from 19c-tables)
//@ uses: editorCanvas, editor, ui, showToast, hasOwn, editorBlocks, dataParse (from 18-editor-canvas, 17-editor-core-editor, 04-texts, 03c-interface, 03-helpers, 19c-blocks, 19c-grid-data)
//@ where: editor-only
    /* ---- Changes to a table: one undo step for the table and every slide that uses it ---- */
    /** One change to the table `name` ('' for none: a new table): `change(table, tables)` edits the copies and may return what it
        renamed or took out ({ columnRenames, rowRenames, removedColumns, removedRows, deleted, created }). The block and every linked
        element are written again inside ONE undo step. False when nothing changed. */
    edit(name, labelKey, vars, change, options) {
      editorCanvas.finishTyping();
      const tables = this.tables(), before = JSON.stringify(tables);
      const table = tables.find(other => other.name === name);
      const info = change(table, tables) || {};
      if (JSON.stringify(tables) === before) return false;
      info.was = name;
      info.table = info.created || (table ? table.name : name);
      const old = JSON.parse(before).find(other => other.name === name);
      if (old && table && !info.deleted && !info.created) this.addLost(info, old, table);   // (a pasted table, typed headers: what is gone is found by comparing)
      editor.nextLabel = ui(labelKey, vars);
      this.quiet = !!(options && options.quiet);
      let unlinked = 0;
      try { editor.edit(() => { this.save(tables); unlinked = this.follow(tables, info); }); } finally { editor.nextLabel = null; this.quiet = false; }
      if (unlinked) showToast(ui('data.unlinkedSome', { count: unlinked }));
      return true;
    },
    /** The linked elements follow a change of their table (renamed, columns or rows renamed or taken out, deleted), then take its numbers.
        The masters of reusable blocks that hold linked elements follow too. Gives how many elements of the slides were unlinked. */
    follow(tables, info) {
      let unlinked = 0;
      const table = tables.find(other => other.name === info.table);
      const mapped = (text, renames, removed) => (text.split('|').map(part => part.trim()).filter(Boolean)
        .map(part => (renames && hasOwn(renames, part) ? renames[part] : part)).filter(part => !(removed || []).includes(part)));
      // one linked element follows the change; false when it was unlinked
      const adjust = (element, onSlides) => {
        const unlink = () => { ['data-from-table', 'data-from-column', 'data-from-row'].forEach(attribute => element.removeAttribute(attribute)); if (onSlides) unlinked++; };
        if (info.deleted || !table) { unlink(); return false; }
        if (info.table !== info.was) element.setAttribute('data-from-table', info.table);
        if (element.hasAttribute('data-from-column')) {
          const names = mapped(element.getAttribute('data-from-column'), info.columnRenames, info.removedColumns);
          if (!names.length) { unlink(); return false; }
          element.setAttribute('data-from-column', names.join('|'));
        }
        if (element.hasAttribute('data-from-row')) {
          const label = element.getAttribute('data-from-row');
          if ((info.removedRows || []).includes(label)) { unlink(); return false; }
          if (info.rowRenames && hasOwn(info.rowRenames, label)) element.setAttribute('data-from-row', info.rowRenames[label]);
        }
        return true;
      };
      editor.modelStage().querySelectorAll('section.scene[data-office-table]').forEach(scene => {   // the slides an imported table came from
        if (scene.getAttribute('data-office-table') !== info.was || (!info.deleted && info.table === info.was)) return;
        if (info.deleted) scene.removeAttribute('data-office-table'); else scene.setAttribute('data-office-table', info.table);
        editor.changedNodes.add(scene);
      });
      const hosts = this.usersOf(info.was);
      hosts.forEach(element => {
        const scene = element.closest('section.scene');
        adjust(element, true);
        if (scene) editor.changedNodes.add(scene);
      });
      hosts.filter(element => element.hasAttribute('data-from-table')).forEach(element => this.apply(element, tables));
      const blocks = editorBlocks.list();
      let masters = false;
      blocks.forEach(entry => {
        if (!entry.html.includes('data-from-table')) return;
        entry.html = editorBlocks.markupEdit(entry.html, content => {
          const inside = Array.from(content.querySelectorAll('[data-from-table]')).filter(element => element.getAttribute('data-from-table') === info.was);
          if (!inside.length) return false;
          inside.filter(element => adjust(element, false)).forEach(element => this.apply(element, tables));
          masters = true;
          return true;
        });
      });
      if (masters) editorBlocks.save(blocks);
      return unlinked;
    },
    /** Adds to `info` the columns and rows of `old` that `now` does not have any more (and that were not renamed): their links go. */
    addLost(info, old, now) {
      const columns = (info.removedColumns || []).slice(), rows = (info.removedRows || []).slice();
      old.columns.slice(1).forEach(column => { if (!now.columns.slice(1).includes(column) && !hasOwn(info.columnRenames || {}, column) && !columns.includes(column)) columns.push(column); });
      old.rows.forEach(row => { if (row[0] && !now.rows.some(other => other[0] === row[0]) && !hasOwn(info.rowRenames || {}, row[0]) && !rows.includes(row[0])) rows.push(row[0]); });
      if (columns.length) info.removedColumns = columns;
      if (rows.length) info.removedRows = rows;
    },
    /** Which columns and row names got other names between two copies of a table (only when the number of columns or rows is the same). `moved`: many cells changed at once, so a name that is only in another place is no rename. */
    diffRenames(old, now, moved) {
      const renamed = (from, to, before, after) => from !== to && !(moved && (after.includes(from) || before.includes(to)));
      const oldRows = old.rows.map(row => row[0]), newRows = now.rows.map(row => row[0]);
      const info = {};
      if (old.columns.length === now.columns.length) {
        const renames = {};
        old.columns.forEach((column, at) => { if (at && old.columns.indexOf(column, 1) === at && renamed(column, now.columns[at], old.columns.slice(1), now.columns.slice(1))) renames[column] = now.columns[at]; });   // (a link reads the first data column of that name; the first column holds the row names)
        if (Object.keys(renames).length) info.columnRenames = renames;
      }
      if (old.rows.length === now.rows.length) {
        const renames = {};
        old.rows.forEach((row, at) => { if (row[0] && oldRows.indexOf(row[0]) === at && renamed(row[0], now.rows[at][0], oldRows, newRows)) renames[row[0]] = now.rows[at][0]; });
        if (Object.keys(renames).length) info.rowRenames = renames;
      }
      return info;
    },
    /** A table or column name: one line, no | (it separates columns in the file), at most 40 letters. */
    cleanName(text) { return String(text || '').replace(/[|\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); },
    /** A table name nobody has: `wanted`, then "wanted 2", "wanted 3" … */
    freshName(wanted, taken) {
      const base = this.cleanName(wanted) || ui('data.newName');
      let name = base;
      for (let n = 2; taken.some(other => other.toLowerCase() === name.toLowerCase()); n++) name = base + ' ' + n;
      return name;
    },
    /** Every column of the table has its own name (a second "Q1" becomes "Q1 2"), none is empty. */
    uniqueColumns(table) {
      const seen = [];
      table.columns = table.columns.map((column, at) => {
        const name = this.freshName(this.cleanName(column) || ui('data.columnName', { number: at + 1 }), seen);
        seen.push(name);
        return name;
      });
    },
    /** The cells of pasted or typed text as lines of cells (see dataParse, section 19c). */
    parseText(text) { return dataParse(text).rows; },
    /** Says so when `rows` rows or `columns` columns are more than a table holds: the rest is left out. */
    sayCut(rows, columns) {
      const said = [rows > this.MAX_ROWS ? ui('data.tooManyRows', { max: this.MAX_ROWS }) : '', columns > this.MAX_COLUMNS ? ui('data.tooManyColumns', { max: this.MAX_COLUMNS }) : ''].filter(Boolean);
      if (said.length) showToast(said.join(' '));
    },
    /** A table from lines of cells (the first line names the columns), cut to the sizes the window allows; null for nothing. */
    fromLines(lines) {
      const width = Math.min(this.MAX_COLUMNS, Math.max(0, ...lines.map(line => line.length)));
      if (!lines.length || !width) return null;
      this.sayCut(lines.length - 1, Math.max(...lines.map(line => line.length)));
      const table = { columns: lines[0].concat(new Array(width).fill('')).slice(0, width), rows: lines.slice(1, this.MAX_ROWS + 1).map(line => line.concat(new Array(width).fill('')).slice(0, width)) };
      this.uniqueColumns(table);
      return table;
    },

    /** Slides imported from another file (`other`, its document): the tables and reusable blocks they use come along (also the ones
        their blocks use). A name this file already has for other content gets a new name ("sales (imported)"); the slides and the
        imported masters follow (through the DOM: a name may hold $ or quotes). Inside the import's undo step. */
    bringAlong(slides, other, takeFiles, names) {
      if (!other) return;
      const holders = (nodes, attribute) => nodes.flatMap(node => [node].concat(Array.from(node.querySelectorAll('[' + attribute + ']')))).filter(node => node.hasAttribute && node.hasAttribute(attribute));
      const ours = this.tables(), theirs = this.tables(other);
      const kept = editorBlocks.list(), foreign = editorBlocks.list(other);
      const tableNames = new Map(), blockNames = new Map();   // the names in the other file -> what they are called here
      const officeTables = new Set(), cutOfficeTables = new Set(), officeHere = new Set();   // officeHere: the tables here that Office slides of this import follow
      other.querySelectorAll('#stage section.scene[data-office-table]').forEach(scene => {
        officeTables.add(scene.getAttribute('data-office-table'));
        if (!names.has(scene.getAttribute('data-name'))) cutOfficeTables.add(scene.getAttribute('data-office-table'));
      });
      // the table `name` of the other file: the same numbers here under any name, or its own name, or a new name; null when the other file has none.
      // An Office table keeps one of its own: a copy without its slides drops it, and no other slides' table may go with it.
      const tableHere = name => {
        if (tableNames.has(name)) return tableNames.get(name);
        if (cutOfficeTables.has(name)) return null;
        const source = theirs.find(table => table.name === name);
        if (!source) { tableNames.set(name, null); return null; }
        const same = table => JSON.stringify([table.columns, table.rows]) === JSON.stringify([source.columns, source.rows]);
        const office = officeTables.has(name), taken = office ? new Set(tableNames.values()) : officeHere;
        let target = ours.find(table => same(table) && !taken.has(table.name) && (!office || table.name === name)) || null;   // (the same numbers here already: use that)
        if (!target && !ours.some(table => table.name === name)) { target = Object.assign({}, source); ours.push(target); }
        if (!target) { target = Object.assign({}, source, { name: this.freshName(name + ' (' + ui('data.imported') + ')', ours.map(table => table.name)) }); ours.push(target); }
        tableNames.set(name, target.name);
        if (office) officeHere.add(target.name);
        return target.name;
      };
      const followTable = node => {
        const name = node.getAttribute('data-from-table'), target = tableHere(name);
        if (target !== null) node.setAttribute('data-from-table', target);
        else if (cutOfficeTables.has(name)) {
          ['data-from-table', 'data-from-column', 'data-from-row'].forEach(attr => node.removeAttribute(attr));
        }
      };
      // the block `name` of the other file: here under the same name (same master), its own name, or a new name; its master follows the names of here
      const blockHere = name => {
        if (blockNames.has(name)) return blockNames.get(name);
        const found = foreign.find(entry => entry.name === name), master = found ? editor.cleanForeignMaster(found.html) : '';   // (the other file is not trusted)
        const source = master ? Object.assign({}, found, { html: master }) : null;
        if (!source) { blockNames.set(name, null); return null; }
        blockNames.set(name, name);   // (a block that holds itself stops here)
        const markupFor = wanted => editorBlocks.markupEdit(source.html, content => {
          if (takeFiles) takeFiles(Array.from(content.children));   // (the master's pictures and animations follow the names of here, as the slides' do)
          holders(Array.from(content.children), 'data-from-table').forEach(followTable);
          holders(Array.from(content.children), 'data-block').forEach(node => {
            if (node === content.firstElementChild) { node.setAttribute('data-block', wanted); return; }
            const target = blockHere(node.getAttribute('data-block'));
            if (target !== null) node.setAttribute('data-block', target);
          });
          return true;
        });
        let target = kept.find(entry => entry.name === name && entry.html === markupFor(name));
        if (!target && !kept.some(entry => entry.name === name)) { target = Object.assign({}, source, { html: markupFor(name) }); kept.push(target); }
        if (!target) {
          const fresh = this.freshName(name + ' (' + ui('data.imported') + ')', kept.map(entry => entry.name));
          target = Object.assign({}, source, { name: fresh, html: markupFor(fresh) });
          kept.push(target);
        }
        blockNames.set(name, target.name);
        return target.name;
      };
      holders(slides, 'data-from-table').forEach(followTable);
      holders(slides, 'data-block').forEach(node => { const target = blockHere(node.getAttribute('data-block')); if (target !== null) node.setAttribute('data-block', target); });
      holders(slides, 'data-office-table').forEach(node => {   // (the table its rows came from, by its name here; no such table here: no mark)
        const target = tableHere(node.getAttribute('data-office-table'));   // (the table comes along, also when no chart uses it)
        if (target) node.setAttribute('data-office-table', target); else node.removeAttribute('data-office-table');
      });
      this.save(ours);
      editorBlocks.save(kept);
    },

    /* ---- The window ---- */
