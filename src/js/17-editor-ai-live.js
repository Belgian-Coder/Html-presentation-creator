//@ Section 17: aiLive (round 258), the AI assistant's "Understood as" while typing: a moment after the last key, the route of the typed words as one line under the ask field with a badge (Instant, no model / Needs the AI model); pure routing only, the model is never asked while typing; the badge is also said once by a polite status when typing rests.
//@ uses: aiHowToAsked, aiBareNewSlide, aiAssistant, aiRouteAction, aiRouteParts, aiTranslateTarget, aiUnderstood, editor, editorLanguages, escapeHtml, ui (from 17-editor-ai-requests, 17-editor-ai-commands, 17-editor-ai-assistant-panel, 17-editor-ai-route, 17-editor-ai-assistant, 17-editor-ai-understood, 17-editor-core-editor, 17-editor-languages, 03-helpers, 04-texts)
//@ where: editor-only
  /** 'instant' when the request is done by the app alone (courtesy, a plain command, a talk version, a timing plan, a change of layout, a delete that asks for the menu, a slide the deck lacks), 'model' when the model must answer, '' when nothing is typed (pure: unit-tested in tests/ai-258.test.mjs).
      Round 293: `noModel` true (no model is ready): a how-to or "where is" question and a bare "add a slide" are instant too, as Ask then answers them; a whole new talk opens Slides from my notes. */
  function aiLiveKind(route, request, noModel) {
    if (!String(request || '').trim()) return '';
    if (route.capability || route.talk || route.fitTalk) return 'instant';
    if (noModel && (aiHowToAsked(request) || aiBareNewSlide(request))) return 'instant';
    if (route.translate || aiTranslateTarget(request)) return 'model';
    return route.courtesy || route.command || route.menu || route.refusal || route.version || route.timing || route.layout || route.remove || route.missing || aiRouteAction(route) === 'layout' ? 'instant' : 'model';
  }
  /** True when the typed request is plainly a command the app will refuse (a slide the deck lacks, a rename of several slides, an unknown theme, a delete of more than one slide): its line says so, never "Understood as" with an "Instant" badge (round 265; pure, unit-tested in tests/ai-265.test.mjs). */
  function aiLiveRefuses(route) {
    return !!(route && (route.missing || route.refusal || (route.remove && !route.command)));
  }
  const aiLive = {
    timer: 0,   // the wait after the last key (the line)
    speakTimer: 0,   // the longer wait before the status line says it
    said: '',   // what the status said last
    /** Called at every key in the ask field: the line is made again a moment after the last key. */
    schedule() { clearTimeout(this.timer); this.timer = setTimeout(() => this.update(), 160); },
    /** The words of a route for the line: a plain command or a talk version as its sentence, courtesy, a slide the deck lacks, a delete, else its chips as "Slide 4 · Rewrite". */
    words(route, slides, count, request, noModel) {
      const fixed = aiUnderstood.fixedWords(route);
      if (fixed) return fixed;
      if (noModel && aiHowToAsked(request)) return ui('ai.liveHowTo');   // (round 293: answered from the menus, whatever is selected)
      if (route.courtesy) return ui('ai.liveCourtesy');
      if (route.menu) return ui('ai.liveMenu');   // (round 291: save, print, export, zoom: the menu item, at once)
      if (route.refusal) return ui(route.refusal.key, route.refusal.args);
      if (route.missing) return route.number ? ui(aiSlideMissingKey(count), { number: route.number, count }) : ui('ai.slideNameMissing', { name: route.missingName });
      if (route.remove) return ui('ai.liveRemove');
      return aiRouteParts(route, slides).map(part => { const found = aiUnderstood.options(part.part, route, slides).find(option => option[0] === part.value); return found ? found[1] : ''; }).filter(Boolean).join(' · ');
    },
    /** Draws the line under the ask field for the words typed (no model, nothing is changed), or hides it. */
    update() {
      const panel = aiAssistant.panel, box = panel && panel.querySelector('.ai-live');
      if (!box) return;
      const request = panel.querySelector('textarea').value.trim();
      if (!request || panel.hidden || aiAssistant.controller || request === aiAssistant.lastAsked || !editor.isOpen()) { box.hidden = true; box.innerHTML = ''; this.say(''); return; }
      const scenes = editor.modelScenes(), slides = scenes.map(scene => ({ name: scene.getAttribute('data-name'), title: editorLanguages.headingOf(scene) || editorLanguages.titleOf(scene), backup: scene.hasAttribute('data-backup'), chapter: scene.getAttribute('data-title') || scene.getAttribute('data-name') || '' }));
      const route = aiUnderstood.routeFor(request, { slides, current: scenes.indexOf(editor.selected) + 1, chosen: aiAssistant.chosenScope || '', selection: !!aiAssistant.pick, themes: aiEditRun.themes() }).route;   // (the same routing Ask uses)
      const noModel = aiAssistant.modelState !== 'ready', refuses = aiLiveRefuses(route), kind = aiLiveKind(route, request, noModel), badge = refuses ? '' : ui(kind === 'instant' ? 'ai.liveInstant' : 'ai.liveModel'), text = this.words(route, slides, scenes.length, request, noModel);   // (round 293: what Ask will do with the model as it is now)
      box.hidden = false;
      box.innerHTML = '<span class="ai-live-label"' + (refuses ? ' hidden' : '') + '>' + escapeHtml(ui('ai.understood')) + '</span> <span class="ai-live-words"></span> <span class="ai-live-badge' + (kind === 'instant' && !refuses ? ' is-instant' : '') + '"' + (refuses ? ' hidden' : '') + '></span>';
      box.querySelector('.ai-live-words').textContent = text;
      box.querySelector('.ai-live-badge').textContent = badge;
      this.say(refuses ? text : ui('ai.liveSaid', { words: ui('ai.understood') + ' ' + text, badge }));
    },
    /** Says the line once typing has rested (a polite status, never at every key; the same words are not said twice in a row). */
    say(text) {
      clearTimeout(this.speakTimer);
      const status = aiAssistant.panel && aiAssistant.panel.querySelector('.ai-live-status');
      if (!status) return;
      if (!text) { this.said = ''; status.textContent = ''; return; }
      if (text === this.said) return;
      this.speakTimer = setTimeout(() => { this.said = text; status.textContent = text; }, 900);
    },
  };
