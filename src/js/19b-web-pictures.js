//@ Section 19b: Picture from the web (Openverse and Wikimedia Commons, opt-in): the window, the search, the download, and the pure helpers of results, licences and credits.
//@ uses: editor, editorCanvas, editorLayers, escapeHtml, ui, internetBadge, isOffline, fetchOnline, blobToDataUrl, pictureOptimiser, addAsset, writeAssetsOf, runSafely, clamp, emptyState, editorTouch (from 17-editor-core-editor, 18-editor-canvas, 20-editor-extras, 03-helpers, 04-texts, 03c-interface, 17-editor-picture-optimise, 15-images, 20-editor-gallery, 20f-editor-touch-start)
//@ where: editor-only
  /* ===========================================================================
     19b. PICTURE FROM THE WEB (Insert › Picture from the web…)
       ONE OF THE TWO NETWORK USES OF THE FILE (the other: the online icon search above). Only on the person's click (a button says
       what is sent): the search words go to api.openverse.org or commons.wikimedia.org, nothing else (no cookies, no referrer).
       Only free licences are shown: CC0, public domain, CC BY and CC BY-SA (never NC or ND); Openverse leaves out mature results.
       The picked picture is downloaded once (a smaller rendition when the large one fails), made smaller like Make smaller…,
       and stored in the ASSETS block: the file stays offline. The picture keeps its credit (title, author, licence, source)
       in data-credit, and optionally a visible line <small class="picture-credit">; the reading version, the printed handout
       and Pictures and media list the credits.
     =========================================================================== */
  const WEB_LICENCE_NAMES = { cc0: 'CC0', pdm: 'Public domain', by: 'CC BY', 'by-sa': 'CC BY-SA' };

  /** A licence code or name ("by-sa", "CC BY-SA 4.0", "Public domain") as 'cc0', 'pdm', 'by' or 'by-sa'; '' for any other licence (NC, ND, GFDL …). */
  function webPictureLicence(code) {
    const text = String(code || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
    if (/(^|-)n[cd](-|$)|noncommercial|noderiv/.test(text)) return '';
    if (/^(cc-?0|cc-zero)(-|$)/.test(text)) return 'cc0';
    if (/^(pdm|pd|public-domain)(-|$)/.test(text)) return 'pdm';
    if (/^(cc-)?by-sa(-|$)/.test(text)) return 'by-sa';
    if (/^(cc-)?by(-|$)/.test(text)) return 'by';
    return '';
  }
  /** Plain text of a bit of HTML from a picture service (tags dropped, common entities read, spaces joined, at most 160 characters). */
  function webPlainText(html) {
    const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
    return String(html || '').replace(/<[^>]*>/g, ' ').replace(/&(#\d+|[a-z]+);/gi, (whole, name) => (name[0] === '#' ? String.fromCharCode(Number(name.slice(1))) : entities[name.toLowerCase()] || whole))
      .replace(/\s+/g, ' ').trim().slice(0, 160);
  }
  /** Openverse search results as pictures: [{ source, id, title, author, licence, licenceName, licenceUrl, page, thumb, downloads, width, height }], free licences only. */
  function openverseResults(data) {
    return (data && Array.isArray(data.results) ? data.results : []).map(entry => {
      const licence = webPictureLicence(entry.license);
      if (!licence || entry.mature || !/^https:/.test(entry.thumbnail || '')) return null;
      const version = licence === 'pdm' || !entry.license_version ? '' : ' ' + entry.license_version;
      const downloads = [entry.url, entry.thumbnail + '?full_size=true', entry.thumbnail].filter(url => /^https:\/\//.test(url || ''));
      return { source: 'openverse', id: String(entry.id), title: webPlainText(entry.title), author: webPlainText(entry.creator), licence, licenceName: WEB_LICENCE_NAMES[licence] + version,
        licenceUrl: entry.license_url || '', page: entry.foreign_landing_url || '', thumb: entry.thumbnail, downloads, width: Number(entry.width) || 0, height: Number(entry.height) || 0 };
    }).filter(Boolean);
  }
  /** Wikimedia Commons search results (generator=search, prop=imageinfo with extmetadata) as pictures, in the order found, free licences only. */
  function commonsResults(data) {
    const pages = data && data.query && data.query.pages ? Object.values(data.query.pages) : [];
    return pages.sort((a, b) => (a.index || 0) - (b.index || 0)).map(page => {
      const info = page.imageinfo && page.imageinfo[0], meta = info && info.extmetadata || {};
      const value = key => (meta[key] && meta[key].value) || '';
      const licence = info && webPictureLicence(value('LicenseShortName') || value('License'));
      if (!licence || !/^https:/.test(info.thumburl || '')) return null;
      const width = Number(info.width) || 0, plain = url => url.replace(/\?.*$/, '');
      const sized = wide => plain(info.thumburl).replace(/\/\d+px-/, '/' + wide + 'px-');   // (a thumbnail of a standard width: 1920, 1280, 960)
      const original = /^image\/(jpeg|png|webp|gif)$/.test(info.mime || '') && width <= 1920 ? [plain(info.url || '')] : [];
      const downloads = original.concat([1920, 1280, 960].filter(wide => wide < width).map(sized), [plain(info.thumburl)]).filter(url => /^https:\/\//.test(url));
      const title = webPlainText(value('ObjectName')) || String(page.title || '').replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '');
      return { source: 'commons', id: String(page.pageid || page.title), title, author: webPlainText(value('Artist')), licence, licenceName: webPlainText(value('LicenseShortName')) || WEB_LICENCE_NAMES[licence],
        licenceUrl: value('LicenseUrl'), page: info.descriptionurl || '', thumb: plain(info.thumburl), downloads: Array.from(new Set(downloads)), width, height: Number(info.height) || 0 };
    }).filter(Boolean);
  }
  /** The credit a picture keeps (data-credit): "Title · Author · Licence (licence address) · source page". */
  function webPictureCredit(item) {
    return [item.title, item.author, item.licenceName + (item.licenceUrl ? ' (' + item.licenceUrl + ')' : ''), item.page].filter(Boolean).join(' · ');
  }
  /** The short credit shown under a picture: "Title · Author · Licence". */
  function webPictureCaption(item) { return [item.title, item.author, item.licenceName].filter(Boolean).join(' · '); }

  const webPictures = {
    SOURCES: {
      openverse: words => 'https://api.openverse.org/v1/images/?q=' + encodeURIComponent(words) + '&license=cc0,pdm,by,by-sa&mature=false&page_size=20',
      commons: words => 'https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=' +
        encodeURIComponent(words + ' filetype:bitmap') + '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=320&iiextmetadatafilter=ObjectName|Artist|LicenseShortName|License|LicenseUrl',
    },
    READ: { openverse: openverseResults, commons: commonsResults },
    WIDTH: 1600,             // the widest picture kept (wide enough for a full slide)
    source: 'openverse',
    allowed: false,          // agreed to send search words (this session only, never saved)
    withCaption: true,       // a visible credit line under the picture
    results: [],
    round: 0,                // counts the searches, so an old answer is dropped
    downloading: false,      // a picked picture is on its way (a search keeps its own busy mark)

    /** Opens the window: the note of what is sent, the search box (the slide's heading words), the source, the grid. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('web.title'), { icon: 'image' });
      const grid = dialog.querySelector('.editor-template-grid');
      const sources = Object.keys(this.SOURCES).map(key => '<option value="' + key + '"' + (key === this.source ? ' selected' : '') + '>' + escapeHtml(ui('web.source_' + key)) + '</option>').join('');
      grid.innerHTML = '<div class="web-pictures"><p class="editor-note is-tip">' + escapeHtml(ui('web.intro')) + ' ' + internetBadge('always') + '</p>' +
        '<div class="icon-picker-bar"><input type="search" data-web-search aria-label="' + escapeHtml(ui('web.search')) + '" placeholder="' + escapeHtml(ui('web.search')) + '">' +
        '<select data-web-source aria-label="' + escapeHtml(ui('web.sourceLabel')) + '">' + sources + '</select>' +
        '<button type="button" class="is-primary" data-web-go>' + escapeHtml(ui(this.allowed ? 'web.go' : 'web.allow')) + '</button></div>' +
        '<label class="editor-check"><input type="checkbox" data-web-caption' + (this.withCaption ? ' checked' : '') + '><span>' + escapeHtml(ui('web.caption')) + '</span></label>' +
        '<p class="editor-note web-message" role="status"></p><div class="web-results" role="group" aria-label="' + escapeHtml(ui('web.results')) + '"></div><p class="editor-note web-info"></p></div>';
      const box = grid.querySelector('.web-pictures'), input = box.querySelector('[data-web-search]');
      input.value = this.headingWords();
      this.wire(box);
      if (!editorTouch.on) { input.focus(); input.select(); }   // (the heading's words, chosen: typing replaces them, an arrow keeps them)
    },
    /** The words of the selected slide's heading (else its title), to start the search with. */
    headingWords() {
      const slide = editor.selected, heading = slide && slide.querySelector('h1, h2, h3');
      return ((heading && heading.textContent) || (slide && slide.getAttribute('data-title')) || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    },
    /** The window comes alive: search (the first one by the button that says what is sent), the source, the caption choice, picking with mouse or keys. */
    wire(box) {
      const input = box.querySelector('[data-web-search]'), go = box.querySelector('[data-web-go]'), results = box.querySelector('.web-results');
      const message = box.querySelector('.web-message'), info = box.querySelector('.web-info');
      let searched = '';   // (the words this window has sent: only those go to another source by itself)
      const run = () => {
        if (!this.allowed) { this.allowed = true; go.textContent = ui('web.go'); }
        searched = input.value.trim();
        this.search(searched, results, message);
      };
      go.addEventListener('click', () => { input.focus(); run(); });   // (the keyboard stays in the field: type again, or ↓ into the pictures)
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.preventDefault(); if (this.allowed) run(); else go.focus(); }   // (the first search needs the button: it says what is sent)
        if (event.key === 'ArrowDown' && results.firstElementChild && results.firstElementChild.matches('button')) { event.preventDefault(); results.firstElementChild.focus(); }
      });
      box.querySelector('[data-web-source]').addEventListener('change', event => { this.source = event.target.value; if (searched && input.value.trim() === searched) run(); });
      box.querySelector('[data-web-caption]').addEventListener('change', event => { this.withCaption = event.target.checked; });
      results.innerHTML = '<div class="web-examples"><p class="editor-note">' + escapeHtml(ui('web.examplesTitle')) + '</p><div class="editor-buttons">' + ui('web.examples').split(',').map(word => '<button type="button" data-web-example>' + escapeHtml(word.trim()) + '</button>').join('') + '</div></div>';   // (before the first search: words to start from)
      results.addEventListener('click', event => { const example = event.target.closest('[data-web-example]'); if (example) { input.value = example.textContent; if (this.allowed) { input.focus(); run(); } else go.focus(); } });
      const show = event => { const cell = event.target.closest('[data-web-index]'); if (cell) info.textContent = webPictureCredit(this.results[Number(cell.dataset.webIndex)]); };
      results.addEventListener('mouseover', show);
      results.addEventListener('focusin', show);
      results.addEventListener('click', event => { const cell = event.target.closest('[data-web-index]'); if (cell) this.pick(this.results[Number(cell.dataset.webIndex)], results, message); });
      results.addEventListener('keydown', event => {
        const cell = event.target.closest('[data-web-index]');
        if (!cell) return;
        const cells = Array.from(results.querySelectorAll('[data-web-index]')), at = cells.indexOf(cell);
        const wide = Math.max(1, cells.filter(other => other.offsetTop === cells[0].offsetTop).length);
        const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -wide, ArrowDown: wide, Home: -Infinity, End: Infinity };
        if (!(event.key in moves)) return;
        event.preventDefault();
        if (event.key === 'ArrowUp' && at < wide) { input.focus(); return; }
        const next = cells[clamp(at + moves[event.key], 0, cells.length - 1)];
        cells.forEach(other => { other.tabIndex = other === next ? 0 : -1; });
        next.focus();
      });
    },
    /** Asks the chosen service for `words` and draws the grid; says Searching…, nothing found, offline, busy or no answer. */
    async search(words, results, message) {
      const say = key => { message.textContent = key ? ui(key, { count: this.results.length }) : ''; };
      if (!words) { say('editor.typeWordFirst'); return; }
      if (isOffline()) { say(''); results.innerHTML = emptyState('globe', 'web.offlineTitle', 'web.offline'); return; }   // (in the empty results, where the pictures would be)
      const round = ++this.round, source = this.source;
      say('web.searching');
      results.innerHTML = '';
      results.setAttribute('aria-busy', 'true');
      let answer = null;
      try { answer = await fetchOnline(this.SOURCES[source](words), 'json'); } catch (error) { answer = null; }   // (no answer in 10 s, or no connection)
      if (round !== this.round) return;
      results.removeAttribute('aria-busy');
      if (!answer || !answer.ok) {
        this.results = [];
        say('');
        const offline = !(answer && answer.status === 429) && isOffline();
        results.innerHTML = emptyState('globe', offline ? 'web.offlineTitle' : 'web.failedTitle', answer && answer.status === 429 ? 'web.busy' : offline ? 'web.offline' : 'web.failed');
        return;
      }
      this.results = this.READ[source](answer.data);
      if (!this.results.length) { say(''); results.innerHTML = emptyState('search', 'cmd.nothingTitle', 'web.none'); return; }
      say('web.count');
      results.innerHTML = this.results.map((item, index) => '<button type="button" class="web-cell" data-web-index="' + index + '" tabindex="' + (index ? -1 : 0) + '" aria-label="' + escapeHtml(webPictureCaption(item)) + '">' +
        '<img src="' + escapeHtml(item.thumb) + '" alt="" loading="lazy" crossorigin="anonymous" referrerpolicy="no-referrer">' +
        '<span class="web-licence" aria-hidden="true">' + escapeHtml(WEB_LICENCE_NAMES[item.licence]) + '</span></button>').join('');
    },
    /** A picture was picked: download it (a smaller rendition when the large one fails), then insert it and close the window. */
    async pick(item, results, message) {
      if (!item || results.getAttribute('aria-busy')) return;
      if (this.downloading) { message.textContent = ui('web.downloading'); return; }
      if (isOffline()) { message.textContent = ui('web.offline'); return; }
      const slide = editor.selected && editor.selected.getAttribute('data-name'), round = this.round;
      this.downloading = true;
      results.setAttribute('aria-busy', 'true');
      message.textContent = ui('web.downloading');
      let picture = null;
      try { picture = await this.download(item); } finally { this.downloading = false; }
      if (round === this.round) results.removeAttribute('aria-busy');
      if (!picture) { if (round === this.round) message.textContent = ui('web.downloadFailed'); return; }   // (never over a newer search's words)
      if (results.isConnected && !results.closest('.editor-dialog').hidden) editor.closeDialog();   // (never a window opened since)
      if (!(await editor.whenModelFree())) { editorCanvas.importLost(item.title); return; }   // (not while a save writes; the page reloads)
      if (editorCanvas.backForImport(slide, item.title)) this.insert(item, picture);   // (on the slide it was chosen for)
    },
    /** The picture as a data: URL, at most WIDTH wide (Make smaller's way): { dataUrl, width, height }; null when no rendition could be fetched. */
    async download(item) {
      for (const url of item.downloads) {
        let blob = null;
        try { const answer = await fetchOnline(url, 'blob'); blob = answer.ok ? answer.data : null; } catch (error) { blob = null; }
        if (!blob || !/^image\/(jpeg|png|webp|gif)$/.test(blob.type) || blob.size > 30 * 1048576) continue;   // (only pictures a slide can show; nothing huge)
        let original;
        try { original = await blobToDataUrl(blob); } catch (error) { continue; }   // (unreadable: the next rendition)
        const smaller = await pictureOptimiser.shrink(original, { maxLong: this.WIDTH }).catch(() => ({ dataUrl: original, changed: false }));
        if (smaller.changed && smaller.to) return { dataUrl: smaller.dataUrl, width: smaller.to.w, height: smaller.to.h };
        return { dataUrl: original, width: smaller.from ? smaller.from.w : item.width, height: smaller.from ? smaller.from.h : item.height };   // (already small, animated, or a format this browser cannot write)
      }
      return null;
    },
    /** The downloaded picture becomes a new picture on the selected slide (one undo step): its file in ASSETS, the title as its description, its credit. */
    insert(item, picture) {
      const canvas = editorCanvas;
      if (!editor.selected || editorLayers.refusesInto(canvas.insertAnchor(), false)) return;
      editor.nextLabel = ui('editor.historyPicture');
      canvas.change(() => {
        const assets = editor.modelAssets();
        const name = addAsset(assets, picture.dataUrl, editor.selected.getAttribute('data-name') + '-' + (item.title || 'web').slice(0, 40));
        writeAssetsOf(editor.model, assets);
        const block = canvas.newBlock('image');
        if (!block) return;
        const image = block.querySelector('img');
        image.setAttribute('data-asset', name);
        image.setAttribute('src', picture.dataUrl);
        image.setAttribute('alt', item.title);
        image.setAttribute('data-credit', webPictureCredit(item));
        if (picture.width && picture.height) image.style.aspectRatio = 'auto ' + picture.width + ' / ' + picture.height; else image.style.removeProperty('aspect-ratio');
        if (this.withCaption) { block.classList.add('has-credit'); block.insertAdjacentHTML('beforeend', '<small class="picture-credit">' + escapeHtml(webPictureCaption(item)) + '</small>'); }   // (a line over the picture's foot)
        canvas.selected = block;
        runSafely('picture size', () => canvas.fitNewPicture(block));
      }, { rerender: true });
      editor.nextLabel = null;
    },
  };
