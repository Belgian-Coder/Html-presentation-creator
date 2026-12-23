//@ Section 17: pptxExport (File › Share and export… › PowerPoint (.pptx)…: one picture per slide, its title and words as text, its speaker notes), pptxLinesOf and pptxAltText (the slide's words), and pptxParts (the package's XML).
//@ uses: notesWithoutSamples, noteLinesOfNotes, editor, editorCanvas, editorLanguages, readingText, readingVersion, runSafely, exportScope, slidePictures, zipWriter, shownTitle, currentFileName, downloadFile, showToast (from 03d-zip, 17-editor-reading-version, 03-helpers, 13-copy-policy, 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 17-editor-languages, 16c-reading-text, 17-editor-export, 17-editor-outline-pictures-2, 04-texts, 13-files-import, 03c-interface)
//@ where: editor-only
  /* ---- File › Share and export… › PowerPoint (.pptx)… ----
     A PowerPoint file made offline, without a library: each slide is one picture at its last click (slidePictures draws it, 1920 x 1080),
     with the slide's title in the title placeholder and its other words in a text box (both behind the picture: PowerPoint's outline, its search and a screen reader
     read them; the picture's description is the slide's words too) and, only when
     Include the speaker notes is ticked (off at every opening: the file usually goes to a client), the notes as real notes (never a starter's example tip), all in the language the editor shows. The package is the smallest one PowerPoint opens (pptxParts below), written with the
     zip writer (zipWriter; its XML deflated where the browser can). A slide without notes has no notes part. The slides look as they do in the talk: pictures. */
  const PPTX_SMALLER = { above: 600 * 1024, quality: 0.88 };   // a slide picture over 600 KB as a PNG (a photo) is saved as a JPEG at this quality when that is smaller

  /** Round 303: the lines of a slide's reading HTML (readingText): a block or a line break starts a line, table cells are joined with " · ", tags and entities become text; at most 40 lines. */
  function pptxLinesOf(html) {
    const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
    const character = number => (number > 0 && number <= 0x10FFFF ? String.fromCodePoint(number) : '');   // (as xmlTree.decode: a number that is no character is left out)
    const text = String(html || '').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, '').replace(/<\/t[dh]>\s*(?=<t[dh]\b)/gi, ' · ').replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/?(p|div|li|h[1-6]|tr|figcaption|blockquote|pre|section|ul|ol|dl|dt|dd|table|thead|tbody|figure|caption|header|footer|aside)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, '')
      .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code) => (code[0] === '#' ? character(parseInt(code[1] === 'x' || code[1] === 'X' ? code.slice(2) : code.slice(1), code[1] === 'x' || code[1] === 'X' ? 16 : 10)) : named[code.toLowerCase()] || whole));
    return text.split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 40);
  }
  /** Round 303: the description of a slide's picture: its title and its words, cut at a word near 250 characters ("…" when cut). */
  function pptxAltText(title, lines) {
    const all = [title].concat(lines || []).filter(Boolean).join('. ').replace(/([.!?:;])\. /g, '$1 ');
    if (all.length <= 250) return all;
    const cut = all.slice(0, 249), space = cut.lastIndexOf(' ');
    return (space > 200 ? cut.slice(0, space) : cut).replace(/[\s.,;:·]+$/, '') + '…';
  }

  const pptxExport = {
    job: null,   // the run in progress ({ stopped }): closing the window stops it

    /** The window: which slides, Include the speaker notes (off), a progress line, Save. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('pptx.title'), { icon: 'images' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + exportScope.html(true, false) +
        '<label class="editor-check"><input type="checkbox" class="pptx-notes"><span></span></label>' +
        '<p class="editor-note picture-progress" role="status" aria-live="polite" hidden></p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary pptx-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.pptx-go'), progress = box.querySelector('.picture-progress');
      box.querySelector('.editor-note').textContent = ui('pptx.intro');
      go.textContent = ui('pptx.save');
      const withNotes = box.querySelector('.pptx-notes');
      withNotes.nextElementSibling.textContent = ui('pptx.withNotes');
      const scope = exportScope.bind(box, { left: true, onChange: picked => { go.disabled = !picked.scenes.length; } });
      if (this.job) this.job.stopped = true;
      new MutationObserver((records, observer) => { if (dialog.hidden) { if (this.job) this.job.stopped = true; observer.disconnect(); } }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });   // (closed: stops)
      go.addEventListener('click', () => {
        const picked = Object.assign(scope.picked(), { notes: withNotes.checked });
        if (!picked.scenes.length) return;
        go.disabled = true;
        progress.hidden = false;
        const job = this.job = { stopped: false };
        this.save(picked, job, (done, total) => { progress.textContent = ui('pictures.progress', { done, total }); }).then(saved => {
          if (!saved) { showToast(ui('pptx.stopped')); return; }
          if (box.isConnected && !dialog.hidden) editor.closeDialog();   // (never a window opened since)
          showToast(ui('pptx.saved'));
        }).catch(error => {
          go.disabled = false;
          progress.textContent = ui('pictures.failed', { error: error && error.message ? error.message : String(error) });
        });
      });
    },

    /** The title, words and notes of one model slide in the language shown: its first heading (with a big number shown before it: "87% of …"; example text of a layout
        not typed over: the chapter title instead), else its chapter title; its other words as lines (read as the reading version reads them, without key hints) and
        a description of the picture from them; the lines of its notes (none unless withNotes; never a starter's example tip). */
    textsOf(scene, number, withNotes) {
      const baked = editorLanguages.bakedScene(scene), clean = text => String(text || '').replace(/\s+/g, ' ').trim();
      const heading = Array.from(baked.querySelectorAll('h1, h2, h3')).find(element => !element.closest('.speaker-notes') && !element.hasAttribute('data-sample'));
      const big = heading && Array.from(baked.querySelectorAll('.section-number, .big-number, .count-up')).find(element => !element.closest('.speaker-notes') && !element.contains(heading) && (element.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING));
      const words = heading ? readingText.text(heading, true) : '';
      const title = (words && big && clean(big.textContent) ? clean(big.textContent) + ' ' + words : words) || clean(baked.getAttribute('data-title')) || ui('reading.slide', { number });
      const aside = withNotes ? notesWithoutSamples(baked.querySelector('.speaker-notes'), true) : null;   // (no bridge lines or stage directions: a PowerPoint slide has no clicks)
      const notes = aside ? noteLinesOfNotes(aside).map(line => clean(line.text)).filter(Boolean) : [];   // (round 319: every line of the notes, also a div, a heading or bare words)
      // (the picture is drawn on the slide: its description is one of the slide's words, never "not included")
      const read = runSafely('pptx words', () => readingText.render(baked, readingText.context({ noHints: true, altCaption: true, assets: editor.modelAssets(), imageUrl: image => image.getAttribute('data-asset') || image.getAttribute('src') || '#',
        effect: element => readingVersion.effectHtml(element) })).html, '').replace(/<figcaption class="no-description">[\s\S]*?<\/figcaption>/g, '');
      const own = new Set([clean(words), clean(big && big.textContent), title].filter(Boolean));   // (the title's own lines are in the title)
      const body = pptxLinesOf(read).filter(line => !own.has(line));
      return { title, body, alt: pptxAltText(title, body), notes };
    },

    /** Makes the package and downloads it; resolves true when saved, false when the window was closed first. */
    async save(picked, job, onProgress) {
      const scenes = picked.scenes, zip = zipWriter.start(), pictures = [];
      const drawn = await slidePictures.eachSlide(scenes, job, onProgress, async scene => {   // (the pictures first: a photo-like slide is a JPEG, and the package's parts name each file)
        pictures.push(await slidePictures.draw(scene, { width: 1920, height: 1080, route: picked.route, smaller: PPTX_SMALLER }));   // (no step: the last click)
      });
      if (!drawn) return false;
      const slides = scenes.map((scene, at) => Object.assign(this.textsOf(scene, at + 1, picked.notes), { picture: pictures[at].type === 'image/jpeg' ? 'jpeg' : 'png' }));
      for (const part of pptxParts(editorTitle(), slides)) await zipWriter.addPacked(zip, part.name, new Blob([part.text], { type: 'application/xml' }), null);
      for (let at = 0; at < pictures.length; at++) {
        if (job.stopped || !(await zipWriter.add(zip, 'ppt/media/image' + (at + 1) + '.' + slides[at].picture, pictures[at], () => job.stopped))) return false;
      }
      const name = exportStem(picked.route) + '.pptx';
      downloadFile(name, zipWriter.finish(zip), 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
      return true;
    },
  };

  /** The one Office theme (colours, fonts, fill and line styles) that the master and the notes master of the .pptx both use; `head` is the XML declaration. */
  function pptxThemeXml(head) {
    const colours = [['dk2', '44546A'], ['lt2', 'E7E6E6'], ['accent1', '4472C4'], ['accent2', 'ED7D31'], ['accent3', 'A5A5A5'], ['accent4', 'FFC000'], ['accent5', '5B9BD5'], ['accent6', '70AD47'], ['hlink', '0563C1'], ['folHlink', '954F72']];
    const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>', three = text => text + text + text;
    return head + '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office Theme"><a:themeElements><a:clrScheme name="Office">' +
      '<a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>' + colours.map(([name, value]) => '<a:' + name + '><a:srgbClr val="' + value + '"/></a:' + name + '>').join('') + '</a:clrScheme>' +
      '<a:fontScheme name="Office"><a:majorFont><a:latin typeface="Calibri Light"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>' +
      '<a:fmtScheme name="Office"><a:fillStyleLst>' + three(fill) + '</a:fillStyleLst><a:lnStyleLst>' + three('<a:ln w="6350">' + fill + '</a:ln>') + '</a:lnStyleLst>' +
      '<a:effectStyleLst>' + three('<a:effectStyle><a:effectLst/></a:effectStyle>') + '</a:effectStyleLst><a:bgFillStyleLst>' + three(fill) + '</a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>';
  }

  /** The XML parts of a .pptx (16:9) with one picture per slide (ppt/media/imageN.png, added by the caller), its title, its words and its notes:
      [{ name, text }]. slides: [{ title, body: [lines] (a text box behind the picture), alt (the picture's description; default the title), notes: [lines] (none: no notes part), picture: 'png' (default) or 'jpeg' }].
      The smallest package PowerPoint opens: one master, one layout, a notes master, a theme each, and the document's properties. */
  function pptxParts(deckTitle, slides) {
    const xml = text => String(text).replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const NS = ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
    const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', TYPE = 'application/vnd.openxmlformats-officedocument.';
    const W = 12192000, H = 6858000;   // 16:9 in EMU (13.333 x 7.5 inches)
    const rels = list => HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      list.map(([type, target], at) => '<Relationship Id="rId' + (at + 1) + '" Type="' + (type.includes('/') ? type : REL + type) + '" Target="' + target + '"/>').join('') + '</Relationships>';
    const box = (x, y, cx, cy) => '<a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>';
    const group = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
    const paragraphs = lines => (lines.length ? lines : ['']).map(line => (line ? '<a:p><a:r><a:rPr dirty="0"/><a:t>' + xml(line) + '</a:t></a:r></a:p>' : '<a:p><a:endParaRPr dirty="0"/></a:p>')).join('');
    const shape = (id, name, placeholder, locks, frame, lines) => '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="' + name + '"/><p:cNvSpPr><a:spLocks noGrp="1"' + locks + '/></p:cNvSpPr><p:nvPr>' + placeholder + '</p:nvPr></p:nvSpPr>' +
      '<p:spPr>' + frame + '</p:spPr>' + (lines ? '<p:txBody><a:bodyPr/><a:lstStyle/>' + paragraphs(lines) + '</p:txBody>' : '') + '</p:sp>';
    const title = lines => shape(2, 'Title 1', '<p:ph type="title"/>', '', box(838200, 365125, 10515600, 1325563), lines);
    const notesImage = shape(2, 'Slide Image 1', '<p:ph type="sldImg"/>', ' noRot="1" noChangeAspect="1"', box(685800, 1143000, 5486400, 3086100) + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>', null);
    const notesBody = lines => shape(3, 'Notes Placeholder 2', '<p:ph type="body" idx="1"/>', '', box(685800, 4400550, 5486400, 3600450), lines);
    const clrMap = '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
    const background = '<p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>';
    const level = size => '<a:lvl1pPr><a:defRPr sz="' + size + '"/></a:lvl1pPr>';
    const theme = pptxThemeXml(HEAD);
    const numbers = slides.map((slide, at) => at + 1), noted = numbers.filter(n => (slides[n - 1].notes || []).some(Boolean));   // (round 303: a notes part only for a slide with notes)
    const parts = [
      { name: '[Content_Types].xml', text: HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>' +
        [['/ppt/presentation.xml', 'presentationml.presentation.main'], ['/ppt/slideMasters/slideMaster1.xml', 'presentationml.slideMaster'], ['/ppt/slideLayouts/slideLayout1.xml', 'presentationml.slideLayout'],
          ['/ppt/notesMasters/notesMaster1.xml', 'presentationml.notesMaster'], ['/ppt/theme/theme1.xml', 'theme'], ['/ppt/theme/theme2.xml', 'theme']]
          .concat(numbers.map(n => ['/ppt/slides/slide' + n + '.xml', 'presentationml.slide']), noted.map(n => ['/ppt/notesSlides/notesSlide' + n + '.xml', 'presentationml.notesSlide']))
          .map(([part, type]) => '<Override PartName="' + part + '" ContentType="' + TYPE + type + '+xml"/>').join('') +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="' + TYPE + 'extended-properties+xml"/></Types>' },
      { name: '_rels/.rels', text: rels([['officeDocument', 'ppt/presentation.xml'], ['http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'], ['extended-properties', 'docProps/app.xml']]) },
      { name: 'docProps/app.xml', text: HEAD + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Office PowerPoint</Application><PresentationFormat>Widescreen</PresentationFormat><Slides>' + slides.length + '</Slides><Notes>' + noted.length + '</Notes></Properties>' },
      { name: 'docProps/core.xml', text: HEAD + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + xml(deckTitle) + '</dc:title></cp:coreProperties>' },
      { name: 'ppt/presentation.xml', text: HEAD + '<p:presentation' + NS + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst>' +
        '<p:sldIdLst>' + numbers.map(n => '<p:sldId id="' + (255 + n) + '" r:id="rId' + (n + 3) + '"/>').join('') + '</p:sldIdLst><p:sldSz cx="' + W + '" cy="' + H + '"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>' },
      { name: 'ppt/_rels/presentation.xml.rels', text: rels([['slideMaster', 'slideMasters/slideMaster1.xml'], ['notesMaster', 'notesMasters/notesMaster1.xml'], ['theme', 'theme/theme1.xml']].concat(numbers.map(n => ['slide', 'slides/slide' + n + '.xml']))) },
      { name: 'ppt/theme/theme1.xml', text: theme },
      { name: 'ppt/theme/theme2.xml', text: theme },
      { name: 'ppt/slideMasters/slideMaster1.xml', text: HEAD + '<p:sldMaster' + NS + '><p:cSld>' + background + '<p:spTree>' + group + title(['Title']) + '</p:spTree></p:cSld>' + clrMap +
        '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>' + level(4400) + '</p:titleStyle><p:bodyStyle>' + level(2800) + '</p:bodyStyle><p:otherStyle>' + level(1800) + '</p:otherStyle></p:txStyles></p:sldMaster>' },
      { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', text: rels([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['theme', '../theme/theme1.xml']]) },
      { name: 'ppt/slideLayouts/slideLayout1.xml', text: HEAD + '<p:sldLayout' + NS + ' type="titleOnly" preserve="1"><p:cSld name="Title Only"><p:spTree>' + group + title(['Title']) + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>' },
      { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', text: rels([['slideMaster', '../slideMasters/slideMaster1.xml']]) },
      { name: 'ppt/notesMasters/notesMaster1.xml', text: HEAD + '<p:notesMaster' + NS + '><p:cSld>' + background + '<p:spTree>' + group + notesImage + notesBody(['']) + '</p:spTree></p:cSld>' + clrMap +
        '<p:notesStyle>' + level(1200) + '</p:notesStyle></p:notesMaster>' },
      { name: 'ppt/notesMasters/_rels/notesMaster1.xml.rels', text: rels([['theme', '../theme/theme2.xml']]) },
    ];
    slides.forEach((slide, at) => {
      const n = at + 1;
      const words = (slide.body || []).filter(Boolean), notes = noted.includes(n);
      const text = words.length ? '<p:sp><p:nvSpPr><p:cNvPr id="3" name="Slide text"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>' + box(838200, 1825625, 10515600, 4351338) + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>' +
        '<p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>' + paragraphs(words) + '</p:txBody></p:sp>' : '';   // (round 303: the slide's words as text, behind the picture)
      const picture = '<p:pic><p:nvPicPr><p:cNvPr id="4" name="Slide picture" descr="' + xml(slide.alt || slide.title) + '"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>' +
        '<p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>' + box(0, 0, W, H) + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>';
      parts.push({ name: 'ppt/slides/slide' + n + '.xml', text: HEAD + '<p:sld' + NS + '><p:cSld><p:spTree>' + group + title([slide.title]) + text + picture + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>' },   // (the title and words first: the picture covers them)
        { name: 'ppt/slides/_rels/slide' + n + '.xml.rels', text: rels([['slideLayout', '../slideLayouts/slideLayout1.xml'], ['image', '../media/image' + n + '.' + (slide.picture || 'png')]].concat(notes ? [['notesSlide', '../notesSlides/notesSlide' + n + '.xml']] : [])) });
      if (notes) parts.push({ name: 'ppt/notesSlides/notesSlide' + n + '.xml', text: HEAD + '<p:notes' + NS + '><p:cSld><p:spTree>' + group + notesImage + notesBody(slide.notes) + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>' },
        { name: 'ppt/notesSlides/_rels/notesSlide' + n + '.xml.rels', text: rels([['notesMaster', '../notesMasters/notesMaster1.xml'], ['slide', '../slides/slide' + n + '.xml']]) });
    });
    return parts;
  }
