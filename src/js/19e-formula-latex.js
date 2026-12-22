//@ Section 19e: latexToMathml, the pure LaTeX to MathML reader of Insert › Formula (a small LaTeX subset, spoken words, errors shown inline).
//@ where: editor-only
  /* ===========================================================================
     19e. FORMULAS: LaTeX -> MathML
       latexToMathml(source) reads a small LaTeX subset and returns
       { html: '<math display="block">…</math>', words: 'a over b', errors: [{ code, text }] }.
       It never throws: a part it cannot read becomes <merror> in the formula and one line in errors.
       Read: { } ^ _, numbers, letters, + − = < > ( ) [ ] | , ' !, \frac \dfrac \tfrac \binom, \sqrt and \sqrt[n],
       Greek letters, \sum \prod \int \iint \oint \lim with limits, the common operators and arrows, \left( … \right),
       matrices (\begin{pmatrix} … \end{pmatrix}, bmatrix, vmatrix, Bmatrix, matrix, cases), \text{…}, \mathrm \mathbf
       \mathbb, accents (\hat \bar \vec \overline \dot \tilde), spaces (\, \; \quad), functions (\sin \log …).
       The words are English (tests and English summaries); the slide itself carries no label: a screen reader reads the MathML.
     =========================================================================== */
  const LATEX = {
    GREEK: { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
      lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'ϕ', varphi: 'φ',
      chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω' },
    // operators: [character, words]
    OPERATORS: { pm: ['±', 'plus or minus'], mp: ['∓', 'minus or plus'], times: ['×', 'times'], cdot: ['⋅', 'times'], div: ['÷', 'divided by'], ast: ['∗', 'times'],
      leq: ['≤', 'is less than or equal to'], le: ['≤', 'is less than or equal to'], geq: ['≥', 'is greater than or equal to'], ge: ['≥', 'is greater than or equal to'],
      neq: ['≠', 'is not equal to'], ne: ['≠', 'is not equal to'], approx: ['≈', 'is approximately'], equiv: ['≡', 'is equivalent to'], sim: ['∼', 'is similar to'],
      simeq: ['≃', 'is similar to'], propto: ['∝', 'is proportional to'], ll: ['≪', 'is much less than'], gg: ['≫', 'is much greater than'],
      to: ['→', 'tends to'], rightarrow: ['→', 'to'], leftarrow: ['←', 'from'], Rightarrow: ['⇒', 'implies'], Leftarrow: ['⇐', 'is implied by'],
      leftrightarrow: ['↔', 'if and only if'], Leftrightarrow: ['⇔', 'if and only if'], iff: ['⟺', 'if and only if'], implies: ['⟹', 'implies'], mapsto: ['↦', 'maps to'],
      in: ['∈', 'is in'], notin: ['∉', 'is not in'], ni: ['∋', 'contains'], subset: ['⊂', 'is a subset of'], subseteq: ['⊆', 'is a subset of'], supset: ['⊃', 'is a superset of'],
      cup: ['∪', 'union'], cap: ['∩', 'intersection'], setminus: ['∖', 'minus'], wedge: ['∧', 'and'], land: ['∧', 'and'], vee: ['∨', 'or'], lor: ['∨', 'or'], neg: ['¬', 'not'],
      perp: ['⊥', 'is perpendicular to'], parallel: ['∥', 'is parallel to'], mid: ['∣', 'divides'], circ: ['∘', 'composed with'], bullet: ['∙', 'dot'], oplus: ['⊕', 'xor'],
      otimes: ['⊗', 'tensor'], forall: ['∀', 'for all'], exists: ['∃', 'there exists'], colon: [':', 'such that'], ldots: ['…', 'dot dot dot'], dots: ['…', 'dot dot dot'],
      cdots: ['⋯', 'dot dot dot'], vdots: ['⋮', 'dot dot dot'], ddots: ['⋱', 'dot dot dot'], angle: ['∠', 'angle'], prime: ['′', 'prime'] },
    // identifiers that are symbols: [character, words]
    SYMBOLS: { infty: ['∞', 'infinity'], partial: ['∂', 'partial'], nabla: ['∇', 'nabla'], emptyset: ['∅', 'the empty set'], varnothing: ['∅', 'the empty set'],
      hbar: ['ℏ', 'h bar'], ell: ['ℓ', 'l'], Re: ['ℜ', 'real part'], Im: ['ℑ', 'imaginary part'], aleph: ['ℵ', 'aleph'], degree: ['°', 'degrees'] },
    // big operators: [character, words, limits under and over (true) or beside (false)]
    BIG: { sum: ['∑', 'the sum', true], prod: ['∏', 'the product', true], coprod: ['∐', 'the coproduct', true], bigcup: ['⋃', 'the union', true], bigcap: ['⋂', 'the intersection', true],
      int: ['∫', 'the integral', false], iint: ['∬', 'the double integral', false], iiint: ['∭', 'the triple integral', false], oint: ['∮', 'the contour integral', false] },
    FUNCTIONS: ['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'log', 'ln', 'lg', 'exp', 'det', 'dim', 'ker', 'deg', 'gcd', 'arg', 'Pr'],
    LIMITS: { lim: 'the limit', max: 'the maximum', min: 'the minimum', sup: 'the supremum', inf: 'the infimum', limsup: 'the limit superior', liminf: 'the limit inferior' },
    ACCENTS: { hat: ['^', 'hat'], widehat: ['^', 'hat'], bar: ['¯', 'bar'], overline: ['¯', 'bar'], vec: ['→', 'vector'], overrightarrow: ['→', 'vector'], dot: ['˙', 'dot'],
      ddot: ['¨', 'double dot'], tilde: ['~', 'tilde'], widetilde: ['~', 'tilde'], underline: ['_', 'underline'] },
    SPACES: { ',': '0.1667em', ':': '0.2222em', '>': '0.2222em', ';': '0.2778em', ' ': '0.25em', '!': '-0.1667em', quad: '1em', qquad: '2em' },
    // fences after \left and \right: [character, words]
    FENCES: { '(': ['(', 'open paren'], ')': [')', 'close paren'], '[': ['[', 'open bracket'], ']': [']', 'close bracket'], '\\{': ['{', 'open brace'], '\\}': ['}', 'close brace'],
      '|': ['|', 'bar'], '\\|': ['‖', 'double bar'], '\\lvert': ['|', 'bar'], '\\rvert': ['|', 'bar'], '\\langle': ['⟨', 'open angle'], '\\rangle': ['⟩', 'close angle'], '.': ['', ''],
      '\\lfloor': ['⌊', 'floor'], '\\rfloor': ['⌋', 'end floor'], '\\lceil': ['⌈', 'ceiling'], '\\rceil': ['⌉', 'end ceiling'] },
    MATRICES: { matrix: ['', ''], pmatrix: ['(', ')'], bmatrix: ['[', ']'], Bmatrix: ['{', '}'], vmatrix: ['|', '|'], Vmatrix: ['‖', '‖'], cases: ['{', ''] },
    // single characters: [kind, character shown, words]
    CHARACTERS: { '+': ['mo', '+', 'plus'], '-': ['mo', '−', 'minus'], '=': ['mo', '=', 'equals'], '<': ['mo', '<', 'is less than'], '>': ['mo', '>', 'is greater than'],
      '(': ['mo', '(', 'open paren'], ')': ['mo', ')', 'close paren'], '[': ['mo', '[', 'open bracket'], ']': ['mo', ']', 'close bracket'], '|': ['mo', '|', 'bar'],
      ',': ['mo', ',', ','], ';': ['mo', ';', ';'], ':': ['mo', ':', 'ratio'], '!': ['mo', '!', 'factorial'], '/': ['mo', '/', 'divided by'], '*': ['mo', '∗', 'times'],
      "'": ['mo', '′', 'prime'], '.': ['mo', '.', 'point'], '?': ['mo', '?', '?'] },
    ESCAPED: { '{': '{', '}': '}', '%': '%', '$': '$', '#': '#', '&': '&', '_': '_' },
    TEXT_COMMANDS: ['text', 'textrm', 'textit', 'textbf', 'mbox', 'operatorname'],
    IGNORED: ['displaystyle', 'textstyle', 'limits', 'nolimits', 'big', 'Big', 'bigg', 'Bigg'],
    // the double-struck letters of \mathbb (ℝ, ℕ, …; the rest of A to Z from the Unicode block of mathematical letters)
    DOUBLE_STRUCK: Object.fromEntries(Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ').map((letter, index) => [letter, ({ C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' })[letter] || String.fromCodePoint(0x1D538 + index)])),
  };

  /** LaTeX (a small subset) as MathML and as words: { html, words, errors: [{ code, text }] }; never throws. */
  function latexToMathml(source) {
    const text = String(source == null ? '' : source), errors = [];
    const escape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const node = (m, w, extra) => Object.assign({ m, w: w || '' }, extra);
    const fail = (code, shown) => { errors.push({ code, text: shown }); return node('<merror><mtext>' + escape(shown) + '</mtext></merror>', ''); };
    const row = nodes => (nodes.length === 1 ? nodes[0].m : '<mrow>' + nodes.map(item => item.m).join('') + '</mrow>');
    const say = nodes => nodes.map(item => item.w).filter(Boolean).join(' ').replace(/\s+,/g, ',');
    const simple = item => !/\s/.test(item.w);
    const wrap = item => (item.group ? item.m : '<mrow>' + item.m + '</mrow>');   // (a { } group is one mrow already)
    const hasOwn = (table, key) => Object.prototype.hasOwnProperty.call(table, key);

    /* ---- tokens: { t: 'cmd' | 'char' | 'num' | 'letter' | 'text' | '{' | '}' | '^' | '_' | '&' | 'newline', v, at } ---- */
    const tokens = [];
    for (let at = 0; at < text.length;) {
      const char = text[at];
      if (/\s/.test(char)) { at++; continue; }
      if (char === '\\') {
        const name = /^[a-zA-Z]+/.exec(text.slice(at + 1));
        if (!name) {
          const next = text[at + 1] || '';
          tokens.push(next === '\\' ? { t: 'newline', at } : { t: 'cmd', v: next, at });
          at += 2;
          continue;
        }
        at += 1 + name[0].length;
        if (LATEX.TEXT_COMMANDS.includes(name[0])) {   // \text{…}: its words as written, spaces kept
          while (/\s/.test(text[at] || '')) at++;
          let depth = 0, end = at, inner = '';
          if (text[at] === '{') {
            for (end = at; end < text.length; end++) { if (text[end] === '\\') end++; else if (text[end] === '{') depth++; else if (text[end] === '}' && --depth === 0) break; }   // (\{ and \} are words, not the group's braces)
            inner = text.slice(at + 1, end).replace(/\\([{}])/g, '$1');
            if (depth > 0) errors.push({ code: 'brace', text: '\\' + name[0] + '{' });
            at = end + 1;
          }
          tokens.push({ t: 'text', v: inner, cmd: name[0], at });
          continue;
        }
        tokens.push({ t: 'cmd', v: name[0], at });
        continue;
      }
      const number = /^\d+(?:\.\d+)?/.exec(text.slice(at));
      if (number) { tokens.push({ t: 'num', v: number[0], at }); at += number[0].length; continue; }
      if ('{}^_&'.includes(char)) tokens.push({ t: char, at });
      else tokens.push({ t: /\p{L}/u.test(char) ? 'letter' : 'char', v: char, at });
      at++;
    }

    /* ---- reading ---- */
    let pos = 0;
    const peek = () => tokens[pos];
    const isCmd = (token, name) => !!token && token.t === 'cmd' && token.v === name;
    // a list of atoms until a stop (a function of the next token) or the end
    const list = stop => {
      const nodes = [];
      while (pos < tokens.length && !stop(peek())) {
        const token = peek();
        if (token.t === '}') { pos++; nodes.push(fail('extraBrace', '}')); continue; }
        if (token.t === '&' || token.t === 'newline') { pos++; nodes.push(fail('stray', token.t === '&' ? '&' : '\\\\')); continue; }
        if (isCmd(token, 'right')) { pos++; nodes.push(fail('right', '\\right')); continue; }
        if (isCmd(token, 'end')) { pos++; argumentName(); nodes.push(fail('stray', '\\end')); continue; }
        nodes.push(scripts(atom()));
      }
      return nodes;
    };
    // a { … } group, or one token, as one node (for \frac, \sqrt, ^ and _)
    const argument = command => {
      const token = peek();
      if (!token || token.t === '}' || token.t === '&' || token.t === 'newline') return fail('argument', command);
      if (token.t === 'num' && token.v.length > 1) {   // x^10 is x^1 0 in LaTeX: one digit
        const first = token.v[0];
        token.v = token.v.slice(1);   // (the rest stays the next token)
        return node('<mn>' + first + '</mn>', first);
      }
      return atom();
    };
    // the name in \begin{name} or \end{name}
    const argumentName = () => {
      if (!peek() || peek().t !== '{') return '';
      pos++;
      let name = '';
      while (peek() && peek().t !== '}') { name += peek().v || ''; pos++; }
      if (peek()) pos++;
      return name;
    };
    // the group's nodes after a '{' (its '}' read too)
    const group = () => {
      pos++;
      const nodes = list(token => token.t === '}');
      if (peek() && peek().t === '}') pos++; else nodes.push(fail('brace', '{'));
      return node('<mrow>' + nodes.map(item => item.m).join('') + '</mrow>', say(nodes), { group: true });
    };

    // one atom: a group, a number, a letter, a character or a command
    const atom = () => {
      const token = tokens[pos++];
      if (token.t === '{') { pos--; return group(); }
      if (token.t === '^' || token.t === '_') { pos--; return node('<mrow></mrow>', ''); }   // a script with nothing before it
      if (token.t === 'num') return node('<mn>' + token.v + '</mn>', token.v);
      if (token.t === 'letter') return node('<mi>' + escape(token.v) + '</mi>', token.v);
      if (token.t === 'text') {
        if (token.cmd === 'operatorname') return node('<mi>' + escape(token.v) + '</mi><mo>&#x2061;</mo>', token.v, { func: true });
        const style = token.cmd === 'textbf' ? ' mathvariant="bold"' : token.cmd === 'textit' ? ' mathvariant="italic"' : '';
        return node('<mtext' + style + '>' + escape(token.v.replace(/^\s/, ' ').replace(/\s$/, ' ')) + '</mtext>', token.v.trim());
      }
      if (token.t === 'char') {
        const known = LATEX.CHARACTERS[token.v];
        return known ? node('<mo>' + escape(known[1]) + '</mo>', known[2]) : node('<mo>' + escape(token.v) + '</mo>', token.v);
      }
      return command(token.v);
    };

    // a command (\frac, \alpha, …)
    const command = name => {
      const shown = '\\' + name;
      if (hasOwn(LATEX.ESCAPED, name)) return node('<mo>' + escape(LATEX.ESCAPED[name]) + '</mo>', LATEX.ESCAPED[name]);
      if (hasOwn(LATEX.SPACES, name)) return node('<mspace width="' + LATEX.SPACES[name] + '"></mspace>', '');
      if (LATEX.IGNORED.includes(name)) return node('', '');
      if (hasOwn(LATEX.GREEK, name)) return node('<mi>' + LATEX.GREEK[name] + '</mi>', name);
      if (hasOwn(LATEX.SYMBOLS, name)) return node('<mi>' + LATEX.SYMBOLS[name][0] + '</mi>', LATEX.SYMBOLS[name][1]);
      if (hasOwn(LATEX.OPERATORS, name)) return node('<mo>' + escape(LATEX.OPERATORS[name][0]) + '</mo>', LATEX.OPERATORS[name][1]);
      if (hasOwn(LATEX.BIG, name)) { const [char, words, under] = LATEX.BIG[name]; return node('<mo largeop="true">' + char + '</mo>', words, { big: under ? 'under' : 'side' }); }
      if (LATEX.FUNCTIONS.includes(name)) return node('<mi>' + name + '</mi><mo>&#x2061;</mo>', name, { func: true });
      if (hasOwn(LATEX.LIMITS, name)) return node('<mi>' + name + '</mi>', LATEX.LIMITS[name], { big: 'under', limit: true });
      if (['frac', 'dfrac', 'tfrac', 'cfrac', 'binom'].includes(name)) {
        const top = argument(shown), bottom = argument(shown);
        const words = name === 'binom' ? top.w + ' choose ' + bottom.w : simple(top) && simple(bottom) ? top.w + ' over ' + bottom.w : 'the fraction ' + top.w + ' over ' + bottom.w + ', end fraction';
        const fraction = '<mfrac' + (name === 'binom' ? ' linethickness="0"' : '') + '>' + wrap(top) + wrap(bottom) + '</mfrac>';
        return node(name === 'binom' ? '<mrow><mo>(</mo>' + fraction + '<mo>)</mo></mrow>' : fraction, words);
      }
      if (name === 'sqrt') {
        let index = null;
        if (peek() && peek().t === 'char' && peek().v === '[') {
          pos++;
          const nodes = list(token => token.t === 'char' && token.v === ']');
          if (peek()) pos++; else nodes.push(fail('bracket', '\\sqrt['));
          index = node(row(nodes), say(nodes));
        }
        const inner = argument(shown), words = simple(inner) ? inner.w : inner.w + ', end root';
        if (!index) return node('<msqrt>' + inner.m + '</msqrt>', 'the square root of ' + words);
        return node('<mroot>' + wrap(inner) + wrap(index) + '</mroot>', (index.w === '3' ? 'the cube root of ' : 'the root ' + index.w + ' of ') + words);
      }
      if (hasOwn(LATEX.ACCENTS, name)) {
        const [mark, words] = LATEX.ACCENTS[name], inner = argument(shown), tag = name === 'underline' ? 'munder' : 'mover';
        return node('<' + tag + (tag === 'mover' ? ' accent="true"' : ' accentunder="true"') + '>' + wrap(inner) + '<mo>' + escape(mark) + '</mo></' + tag + '>', inner.w + ' ' + words);
      }
      if (['mathrm', 'mathbf', 'mathit', 'boldsymbol', 'mathbb', 'mathcal'].includes(name)) {
        const inner = argument(shown);
        if (name === 'mathbb') return node(inner.m.replace(/<mi>([A-Z])<\/mi>/g, (all, letter) => '<mi>' + LATEX.DOUBLE_STRUCK[letter] + '</mi>'), inner.w);
        if (name === 'mathrm') return node(inner.m.replace(/<mi>/g, '<mi mathvariant="normal">'), inner.w);
        if (name === 'mathbf' || name === 'boldsymbol') return node('<mrow style="font-weight: bold">' + inner.m.replace(/<mi>/g, '<mi mathvariant="normal">') + '</mrow>', inner.w);
        return inner;
      }
      if (name === 'left') return fenced();
      if (name === 'begin') return matrix();
      if (name === 'not' && peek() && peek().t === 'char' && peek().v === '=') { pos++; return node('<mo>≠</mo>', 'is not equal to'); }
      return fail('unknown', shown);
    };

    // \left( … \right): a fence that grows with what is inside
    const fence = () => {
      const token = tokens[pos++];
      const key = !token ? '' : token.t === 'cmd' ? '\\' + token.v : token.v;
      if (!token || !hasOwn(LATEX.FENCES, key)) { if (token) pos--; return null; }
      return LATEX.FENCES[key];
    };
    const fenced = () => {
      const open = fence();
      if (!open) return fail('fence', '\\left');
      const nodes = list(token => isCmd(token, 'right'));
      if (isCmd(peek(), 'right')) pos++;
      else errors.push({ code: 'missingRight', text: '\\left' });
      const close = fence() || ['', ''];
      return node('<mrow>' + mark(open) + nodes.map(item => item.m).join('') + mark(close) + '</mrow>', [open[1], say(nodes), close[1]].filter(Boolean).join(' '));
    };
    const mark = pair => (pair[0] ? '<mo fence="true" stretchy="true">' + escape(pair[0]) + '</mo>' : '');

    // \begin{pmatrix} a & b \\ c & d \end{pmatrix}
    const matrix = () => {
      const name = argumentName();
      if (!hasOwn(LATEX.MATRICES, name)) return fail('environment', '\\begin{' + name + '}');
      const rows = [[]];
      for (;;) {
        rows[rows.length - 1].push(list(token => token.t === '&' || token.t === 'newline' || isCmd(token, 'end')));
        const token = peek();
        if (!token) { errors.push({ code: 'end', text: '\\end{' + name + '}' }); break; }
        pos++;
        if (token.t === 'newline') rows.push([]);
        else if (token.t === 'cmd') { if (argumentName() !== name) errors.push({ code: 'end', text: '\\end{' + name + '}' }); break; }
      }
      const kept = rows.filter(cells => cells.some(cell => cell.length));   // (a \\ at the very end adds no row)
      const align = name === 'cases' ? ' columnalign="left"' : '';
      const table = '<mtable' + align + '>' + kept.map(cells => '<mtr>' + cells.map(cell => '<mtd>' + row(cell.length ? cell : [node('<mrow></mrow>', '')]) + '</mtd>').join('') + '</mtr>').join('') + '</mtable>';
      const [open, close] = LATEX.MATRICES[name];
      const words = (name === 'cases' ? 'cases: ' : 'the matrix with ' + kept.length + (kept.length === 1 ? ' row: ' : ' rows: ')) + kept.map(cells => cells.map(say).join(', ')).join('; ') + ', end ' + (name === 'cases' ? 'cases' : 'matrix');
      return node('<mrow>' + mark([open]) + table + mark([close]) + '</mrow>', words);
    };

    // the ^ and _ after an atom: msup, msub, msubsup (under and over a sum or a limit)
    const scripts = base => {
      let sub = null, sup = null;
      while (peek() && (peek().t === '^' || peek().t === '_')) {
        const kind = tokens[pos++].t;
        const value = argument(kind);
        if ((kind === '^' && sup) || (kind === '_' && sub)) { fail('double', kind); continue; }
        if (kind === '^') sup = value; else sub = value;
      }
      if (!sub && !sup) return base;
      const apply = base.func ? '<mo>&#x2061;</mo>' : '';
      const body = base.func ? base.m.replace('<mo>&#x2061;</mo>', '') : base.m;
      const under = base.big === 'under';
      const tag = under ? (sub && sup ? 'munderover' : sub ? 'munder' : 'mover') : (sub && sup ? 'msubsup' : sub ? 'msub' : 'msup');
      const html = '<' + tag + '>' + wrap({ m: body, group: base.group }) + (sub ? wrap(sub) : '') + (sup ? wrap(sup) : '') + '</' + tag + '>' + apply;
      let words;
      if (base.limit) words = base.w + ' as ' + (sub ? sub.w : '') + ' of';
      else if (base.big) words = base.w + (sub && sup ? ' from ' + sub.w + ' to ' + sup.w : sub ? ' over ' + sub.w : ' to ' + sup.w) + ' of';
      else {
        const power = !sup ? '' : sup.w === '2' ? ' squared' : sup.w === '3' ? ' cubed' : sup.w === 'prime' || sup.w === '′' ? ' prime' : ' to the power ' + sup.w + (simple(sup) ? '' : ', end power');
        words = base.w + (sub ? ' sub ' + sub.w : '') + power;
      }
      return node(html, words, { func: base.func });
    };

    let html = '', words = '';
    try {
      const nodes = list(() => false);
      html = nodes.map(item => item.m).join('');
      words = say(nodes);
    } catch (error) {   // (a formula nested thousands deep: shown as an error, never thrown)
      errors.push({ code: 'tooDeep', text: '' });
      html = '<merror><mtext>' + escape(text) + '</mtext></merror>';
      words = text;
    }
    return { html: '<math display="block">' + html + '</math>', words: words.replace(/\s+/g, ' ').trim(), errors };
  }
