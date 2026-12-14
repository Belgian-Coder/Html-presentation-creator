//@ Effects: what-if, its safe formula reader (formulaTokens, formulaParse, formulaRun: numbers, names, + − × ÷ and brackets, never run as code).
//@ where: shared
  /* ---- Layouts what-if and uncertainty chart: a tiny safe formula reader and two chart effects ----
     The what-if reads its model from data-model ("price = 10..50 step 5 base 20; revenue = price * (1000 - 15 * price)"); the formulas are
     read by formulaParse below, a small parser for numbers, names, + - × ÷ and brackets that never runs the text as code.
     Neither effect uses a timer: the motion is CSS, and the one live part, the slider, is a plain input that stops with the slide. */
  /** The pieces of a formula: numbers, names and the signs + − × ÷ ( ); null when anything else is written (or it is over 400 letters). */
  function formulaTokens(text) {
    const source = String(text);
    if (source.length > 400) return null;
    const tokens = [], piece = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_][A-Za-z0-9_]*)|([-+*/()−–×÷]))/y;
    let at = 0;
    while (at < source.length && /\S/.test(source.slice(at))) {
      piece.lastIndex = at;
      const found = piece.exec(source);
      if (!found) return null;
      at = piece.lastIndex;
      if (found[1] !== undefined) tokens.push({ type: 'number', value: Number(found[1]) });
      else if (found[2] !== undefined) tokens.push({ type: 'name', name: found[2].toLowerCase() });
      else tokens.push({ type: 'sign', sign: ({ '−': '-', '–': '-', '×': '*', '÷': '/' })[found[3]] || found[3] });
    }
    return tokens;
  }
  /** A formula as { tree, names } (names: the names it uses), or null when it is not a formula (a missing bracket, two signs in a row, too many brackets inside each other). */
  function formulaParse(text) {
    const tokens = formulaTokens(text);
    if (!tokens || !tokens.length) return null;
    const names = new Set();
    let at = 0, depth = 0;
    const isSign = (token, signs) => !!token && token.type === 'sign' && signs.includes(token.sign);
    function sum() {
      let left = product();
      while (left && isSign(tokens[at], ['+', '-'])) {
        const sign = tokens[at++].sign, right = product();
        left = right ? { op: sign, left, right } : null;
      }
      return left;
    }
    function product() {
      let left = signed();
      while (left && isSign(tokens[at], ['*', '/'])) {
        const sign = tokens[at++].sign, right = signed();
        left = right ? { op: sign, left, right } : null;
      }
      return left;
    }
    function signed() {
      if (isSign(tokens[at], ['+', '-'])) {
        const sign = tokens[at++].sign, inner = signed();
        return inner && sign === '-' ? { op: 'neg', left: inner } : inner;
      }
      return atom();
    }
    function atom() {
      const token = tokens[at++];
      if (!token) return null;
      if (token.type === 'number') return { op: 'number', value: token.value };
      if (token.type === 'name') { names.add(token.name); return { op: 'name', name: token.name }; }
      if (isSign(token, ['('])) {
        if (++depth > 30) return null;
        const inner = sum();
        depth--;
        if (!inner || !isSign(tokens[at], [')'])) return null;
        at++;
        return inner;
      }
      return null;
    }
    const tree = sum();
    return tree && at === tokens.length ? { tree, names } : null;
  }
  /** The value of a parsed formula (a Map of name to number); NaN where a name has no value or something divides by zero. */
  function formulaRun(node, values) {
    switch (node.op) {
      case 'number': return node.value;
      case 'name': return values.has(node.name) ? values.get(node.name) : NaN;
      case 'neg': return -formulaRun(node.left, values);
      case '+': return formulaRun(node.left, values) + formulaRun(node.right, values);
      case '-': return formulaRun(node.left, values) - formulaRun(node.right, values);
      case '*': return formulaRun(node.left, values) * formulaRun(node.right, values);
      default: {
        const divisor = formulaRun(node.right, values);
        return divisor === 0 ? NaN : formulaRun(node.left, values) / divisor;
      }
    }
  }

