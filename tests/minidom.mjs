// A tiny DOM for the unit tests: parses a small HTML text and supports what the copy policy and the asset walk use
// (attributes, children, template content, innerHTML read and written, replaceWith, #id / .class / tag / [attribute] / [attribute="value"] selectors and descendants of them, outerHTML,
// closest / parentElement / contains for the review places). Not a general DOM.
/** A text node (data is its text, as in the browser). */
class Txt {
  constructor(text) { this.text = text; }
  get data() { return this.text; }
  set data(value) { this.text = value; }
  get nodeType() { return 3; }
  cloneNode() { return new Txt(this.text); }
  get parentNode() { return this.parent || null; }
  get textContent() { return this.text; }
  get previousSibling() { const list = this.parent ? this.parent.children : []; return list[list.indexOf(this) - 1] || null; }
  get nextSibling() { const list = this.parent ? this.parent.children : []; return list[list.indexOf(this) + 1] || null; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; }
}

class El {
  constructor(tag, doc) { this.tag = tag; this.doc = doc; this.attrs = new Map(); this.children = []; this.parent = null; if (tag === 'template') this.content = new El('#fragment', doc); }
  get localName() { return this.tag; }
  get id() { return this.getAttribute('id') || ''; }
  getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null; }
  setAttribute(name, value) { this.attrs.set(name, String(value)); }
  hasAttribute(name) { return this.attrs.has(name); }
  removeAttribute(name) { this.attrs.delete(name); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; }
  append(...nodes) { nodes.forEach(child => { if (child.parent) child.remove(); child.parent = this; this.children.push(child); }); return nodes[0]; }   // (a node that is somewhere moves, as in the browser)
  insertBefore(node, before) { if (node.parent) node.remove(); const at = before ? this.children.indexOf(before) : -1; node.parent = this; if (at < 0) this.children.push(node); else this.children.splice(at, 0, node); return node; }
  appendChild(child) { return this.append(child); }
  before(node) { this.parent.insertBefore(node, this); }
  after(node) { const next = this.parent.children[this.parent.children.indexOf(this) + 1]; this.parent.insertBefore(node, next || null); }
  get ownerDocument() { return this.doc; }
  get className() { return this.getAttribute('class') || ''; }
  set className(value) { this.setAttribute('class', value); }
  createTextNode(text) { return new Txt(text); }
  createElement(tag) { return new El(tag, this.doc); }
  createElementNS(namespace, tag) { return this.createElement(tag); }
  set innerHTML(html) { const into = this.content || this; into.children = []; parseInto(into, html, this.doc); }
  get innerHTML() { return (this.content ? this.content.children : this.children).map(child => child.text !== undefined ? child.text : child.outerHTML).join(''); }
  replaceWith(...nodes) { if (!this.parent) return; const list = this.parent.children, at = list.indexOf(this), made = nodes.map(node => (typeof node === 'string' ? new Txt(node) : node)); made.forEach(node => { node.parent = this.parent; }); list.splice(at, 1, ...made); this.parent = null; }
  get textContent() { return this.children.map(child => child.text !== undefined ? child.text : child.textContent).join(''); }
  set textContent(text) { this.children = []; this.append(new Txt(String(text))); }
  get previousSibling() { const list = this.parent ? this.parent.children : []; return list[list.indexOf(this) - 1] || null; }
  get nextSibling() { const list = this.parent ? this.parent.children : []; return list[list.indexOf(this) + 1] || null; }
  get firstChild() { return this.children[0] || null; }
  get childNodes() { return this.children; }
  get nodeType() { return this.tag === '#fragment' ? 11 : 1; }   // (a template's content is a fragment)
  get parentNode() { return this.parent || null; }
  getRootNode() { let node = this; while (node.parent) node = node.parent; return node; }
  get attributes() { return [...this.attrs].map(([name, value]) => ({ name, value })); }
  get parentElement() { return this.parent && !this.parent.tag.startsWith('#') ? this.parent : null; }
  closest(selectors) { for (let node = this; node && !node.tag.startsWith('#'); node = node.parent) if (selectors.split(',').some(selector => node.matches(selector))) return node; return null; }
  contains(node) { for (; node; node = node.parent) if (node === this) return true; return false; }
  cloneNode() {   // (always deep)
    const copy = new El(this.tag, this.doc);
    this.attrs.forEach((value, name) => copy.attrs.set(name, value));
    this.children.forEach(child => copy.append(child.tag ? child.cloneNode() : new Txt(child.text)));
    if (this.content) this.content.children.forEach(child => copy.content.append(child.tag ? child.cloneNode() : new Txt(child.text)));
    return copy;
  }
  get outerHTML() {
    const attrs = [...this.attrs].map(([name, value]) => ' ' + name + '="' + value + '"').join('');
    if (VOID.has(this.tag)) return '<' + this.tag + attrs + '>';   // (a void element has no end tag)
    return '<' + this.tag + attrs + '>' + this.innerHTML + '</' + this.tag + '>';
  }
  all() { return this.children.filter(child => child.tag).flatMap(child => [child, ...child.all()]); }
  matches(selector) {
    if (selector.includes(',')) return selector.split(',').some(one => this.matches(one));   // (a list: any of them)
    if (selector.trim() === '*') return true;   // (every element)
    const parts = selector.trim().split(/\s+/);
    if (parts.length > 1) {   // a descendant selector ("a b"): the last part here, each earlier one on an ancestor, in order
      if (!this.matches(parts.pop())) return false;
      let at = this.parent;
      for (let i = parts.length - 1; i >= 0; i--) {
        while (at && (at.tag.startsWith('#') || !at.matches(parts[i]))) at = at.parent;
        if (!at) return false;
        at = at.parent;
      }
      return true;
    }
    const [, tag, id, cls, attrs] = /^([a-z0-9]*)(?:#([\w-]+))?(?:\.([\w-]+))?((?:\[[\w-]+(?:\*?="[^"]*")?\])*)$/.exec(selector.trim());
    return (!tag || this.tag === tag) && (!id || this.getAttribute('id') === id) && (!cls || (this.getAttribute('class') || '').split(' ').includes(cls)) &&
      [...attrs.matchAll(/\[([\w-]+)(?:(\*?)="([^"]*)")?\]/g)].every(([, attr, part, value]) => value === undefined ? this.hasAttribute(attr) : part ? (this.getAttribute(attr) || '').includes(value) : this.getAttribute(attr) === value);
  }
  querySelectorAll(selectors) {
    if (/^:scope\s*>/.test(selectors)) { const rest = selectors.replace(/^:scope\s*>\s*/, ''); return this.children.filter(child => child.tag && child.matches(rest)); }   // (:scope > x: the direct children)
    const list = selectors.split(','); return this.all().filter(element => list.some(selector => element.matches(selector))); }
  querySelector(selectors) { return this.querySelectorAll(selectors)[0] || null; }
  getElementById(id) { return this.all().find(element => element.getAttribute('id') === id) || null; }
}

const VOID = new Set(['img', 'br', 'input', 'meta']);

/** Parses `html` into `root` (script text stays text, a template's children go to its content). */
function parseInto(root, html, doc) {
  const stack = [root];
  const token = /<!--[\s\S]*?-->|<(\/?)([a-z0-9]+)((?:\s+[\w-]+(?:="[^"]*"|='[^']*')?)*)\s*>|([^<]+)/gi;
  let match;
  while ((match = token.exec(html))) {
    const [, close, tag, attrs, text] = match, parent = stack[stack.length - 1];
    if (text !== undefined) parent.append(new Txt(text));
    else if (close) stack.pop();
    else if (tag) {
      const element = new El(tag.toLowerCase(), doc);
      for (const [, name, double, single] of attrs.matchAll(/([\w-]+)(?:="([^"]*)"|='([^']*)')?/g)) element.setAttribute(name, double ?? single ?? '');
      parent.append(element);
      if (tag === 'script') { const end = html.indexOf('</script>', token.lastIndex); element.append(new Txt(html.slice(token.lastIndex, end))); token.lastIndex = end + 9; }
      else if (!VOID.has(tag)) stack.push(element.content || element);
    }
  }
}

/** A document (the root is #document) from html text. */
export function parseDocument(html) {
  const doc = new El('#document', null);
  doc.doc = doc;
  parseInto(doc, html, doc);
  return doc;
}
