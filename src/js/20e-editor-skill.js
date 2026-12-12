//@ Section 20e: editorSkill, Help › Use with an AI assistant…: how to add the animated-presentation skill to Claude, Codex, Gemini CLI and Antigravity, and the skill itself as a .zip (from the deckAiSkill block).
//@ uses: editor, readPackedJson, zipTextFiles, downloadFile, currentFileName, uiIcon, escapeHtml, showToast, announce, runSafely, ui (from 17-editor-core, 03-helpers, 03d-zip, 13-files-import, 03b-icons, 03c-interface, 04-texts)
//@ where: editor-only
  /* ===========================================================================
     20e. USE WITH AN AI ASSISTANT (editorSkill)
     One window, a tab per assistant: numbered steps, the one command to run (with Copy), the skill as a .zip (made here,
     offline, from the deckAiSkill block that build.py packs from .claude/skills/animated-presentation) and a first prompt
     that names this file. The commands are the ones in docs/AI-ASSISTANTS.md.
     =========================================================================== */
  /** The skill's name: the folder in the zip and the plugin's name. */
  const SKILL_NAME = 'animated-presentation';
  /** The repository that holds the skill and its plugin marketplace. */
  const SKILL_REPO = 'Belgian-Coder/Html-presentation-creator';
  /** One tab per assistant: its id, tab label, steps (the command goes after the step `run`) and its one-line command. */
  const SKILL_TOOLS = [
    { id: 'claude-app', label: 'skill.tabClaudeApp', steps: ['skill.claudeApp1', 'skill.claudeApp2', 'skill.claudeApp3', 'skill.claudeApp4'] },
    { id: 'claude-code', label: 'skill.tabClaudeCode', steps: ['skill.terminal', 'skill.runOnce', 'skill.claudeCode3'], run: 1, note: 'skill.claudeCodeNote',
      command: 'claude plugin install ' + SKILL_NAME + ' --marketplace ' + SKILL_REPO },
    { id: 'codex', label: 'skill.tabCodex', steps: ['skill.terminal', 'skill.runOnce', 'skill.codex3'], run: 1, note: 'skill.codexNote',
      command: 'codex plugin marketplace add ' + SKILL_REPO + ' && codex plugin add ' + SKILL_NAME + '@html-presentation-creator' },
    { id: 'gemini', label: 'skill.tabGemini', steps: ['skill.terminal', 'skill.runOnce', 'skill.gemini3'], run: 1, note: 'skill.geminiNote',
      command: 'gemini skills install https://github.com/' + SKILL_REPO + '.git --path .claude/skills/' + SKILL_NAME },
    { id: 'antigravity', label: 'skill.tabAntigravity', steps: ['skill.terminalAny', 'skill.runOnce', 'skill.antigravity3'], run: 1, note: 'skill.antigravityNote',
      command: 'agy plugin install https://github.com/' + SKILL_REPO + '/tree/main/.claude' },
  ];

  /** The files of the skill's zip, [{ name, text }], all in one folder named like the skill, from the unpacked block { name, files: [[path, text]] }; [] when it holds none. */
  function skillZipFiles(pack) {
    if (!pack || !Array.isArray(pack.files)) return [];
    const folder = String(pack.name || SKILL_NAME).replace(/[^\w.-]+/g, '-');
    return pack.files.filter(file => Array.isArray(file) && typeof file[0] === 'string' && typeof file[1] === 'string' && !/(^|\/)\.\.(\/|$)/.test(file[0]))
      .map(([path, text]) => ({ name: folder + '/' + path.replace(/^\/+/, ''), text }));
  }

  const editorSkill = {
    tool: 'claude-app',

    /** Opens the window on the last tab used. */
    open() {
      const dialog = editor.openDialog(ui('skill.title'), { icon: 'star', close: true });
      const grid = dialog.querySelector('.editor-template-grid');
      const box = document.createElement('div');
      box.className = 'skill-box';
      box.addEventListener('click', event => runSafely('ai skill', () => this.onClick(event, box)));
      grid.replaceChildren(box);
      this.draw(box);
    },
    /** The window's content: intro, tabs, the chosen assistant's steps, the zip and the first prompt. */
    draw(box) {
      const tool = SKILL_TOOLS.find(each => each.id === this.tool) || SKILL_TOOLS[0];
      const file = currentFileName(), label = ui(tool.label);
      const tabs = SKILL_TOOLS.map(each => '<button type="button" role="tab" id="skillTab-' + each.id + '" data-skill-tab="' + each.id + '" aria-controls="skillPanel" aria-selected="' + (each === tool) + '" tabindex="' + (each === tool ? 0 : -1) + '">' +
        escapeHtml(ui(each.label)) + '</button>').join('');
      const copyButton = (what, name) => '<button type="button" class="skill-copy" data-skill-copy="' + what + '" aria-label="' + escapeHtml(name) + '">' + uiIcon('copy') + '<span>' + escapeHtml(ui('skill.copy')) + '</span></button>';
      const command = tool.command ? '<div class="skill-command"><code aria-label="' + escapeHtml(ui('skill.commandLabel', { tool: label })) + '">' + escapeHtml(tool.command) + '</code>' +
        copyButton('command', ui('skill.copyCommand', { tool: label })) + '</div>' : '';
      const steps = tool.steps.map((key, at) => '<li>' + escapeHtml(ui(key, { file })) + (at === tool.run ? command : '') + '</li>').join('');
      box.innerHTML = '<p class="editor-note">' + escapeHtml(ui('skill.intro')) + '</p>' +
        '<div class="skill-tabs" role="tablist" aria-label="' + escapeHtml(ui('skill.tabsLabel')) + '">' + tabs + '</div>' +
        '<div class="skill-panel" id="skillPanel" role="tabpanel" aria-labelledby="skillTab-' + tool.id + '">' +
        '<ol class="skill-steps">' + steps + '</ol>' + (tool.note ? '<p class="editor-note">' + escapeHtml(ui(tool.note)) + '</p>' : '') +
        '<div class="skill-zip"><button type="button" class="is-primary" data-skill-zip>' + uiIcon('download') + '<span>' + escapeHtml(ui('skill.save')) + '</span></button>' +
        '<p class="editor-note">' + escapeHtml(ui('skill.saveNote')) + '</p></div>' +
        '<h3 class="skill-heading" id="skillPromptTitle">' + escapeHtml(ui('skill.promptTitle')) + '</h3>' +
        '<div class="skill-command is-prompt"><p aria-labelledby="skillPromptTitle">' + escapeHtml(this.prompt()) + '</p>' + copyButton('prompt', ui('skill.copyPrompt')) + '</div></div>';
    },
    /** The first prompt to paste: it names this file. */
    prompt() { return ui('skill.prompt', { file: currentFileName(), skill: SKILL_NAME }); },
    /** A tab, a Copy button or Save the skill. */
    onClick(event, box) {
      const tab = event.target.closest('[data-skill-tab]');
      if (tab) {
        this.tool = tab.getAttribute('data-skill-tab');
        const keyboard = box.contains(document.activeElement);
        this.draw(box);
        if (keyboard) box.querySelector('[data-skill-tab="' + this.tool + '"]').focus();
        return;
      }
      const copy = event.target.closest('[data-skill-copy]');
      if (copy) {
        const tool = SKILL_TOOLS.find(each => each.id === this.tool);
        this.copy(copy.getAttribute('data-skill-copy') === 'prompt' ? this.prompt() : tool.command, copy);
        return;
      }
      if (event.target.closest('[data-skill-zip]')) this.saveZip();
    },
    /** Puts `text` on the clipboard and says so on the button (the old way, a hidden text box, when the clipboard is not allowed). */
    copy(text, button) {
      const done = () => { button.querySelector('span').textContent = ui('skill.copied'); announce(ui('skill.copied')); setTimeout(() => { if (button.isConnected) button.querySelector('span').textContent = ui('skill.copy'); }, 2000); };
      const old = () => {
        const area = Object.assign(document.createElement('textarea'), { value: text });
        area.setAttribute('aria-hidden', 'true');
        button.parentNode.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        button.focus();
        if (ok) done(); else showToast(ui('skill.copyFailed'));
      };
      try { navigator.clipboard.writeText(text).then(done, old); } catch (error) { old(); }
    },
    /** Saves animated-presentation-skill.zip: the skill folder, unpacked from the page and zipped here (nothing is fetched). */
    async saveZip() {
      const files = skillZipFiles(await readPackedJson('deckAiSkill', document, null));
      if (!files.length) { showToast(ui('skill.saveFailed')); return; }
      downloadFile(SKILL_NAME + '-skill.zip', zipTextFiles(files), 'application/zip');
      showToast(ui('skill.saved', { file: SKILL_NAME + '-skill.zip' }));
    },
  };

