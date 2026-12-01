// A tiny DOM for the unit tests: parses a small HTML text and supports what the copy policy and the asset walk use
// (attributes, children, template content, #id / .class / tag / [attribute] selectors, outerHTML). Not a general DOM.
export class El {
  constructor(tag, doc) { this.tag = tag; this.doc = doc; this.attrs = new Map(); this.children = []; this.parent = null; if (tag === 'template') this.content = new El('#fragment', doc); }
  get localName() { return this.tag; }
  getAttribute(name) { return this.attrs.has(name) ? this.attrs.get(name) : null; }
  setAttribute(name, value) { this.attrs.set(name, String(value)); }
  hasAttribute(name) { return this.attrs.has(name); }
  removeAttribute(name) { this.attrs.delete(name); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; }
  append(child) { child.parent = this; this.children.push(child); return child; }
  createElement(tag) { return new El(tag, this.doc); }
  set innerHTML(html) { parseInto(this.content || this, html, this.doc); }
  get textContent() { return this.children.map(child => child.text !== undefined ? child.text : child.textContent).join(''); }
  set textContent(text) { this.children = []; this.append({ text: String(text) }); }
  get outerHTML() {
    const attrs = [...this.attrs].map(([name, value]) => ' ' + name + '="' + value + '"').join('');
    const inner = (this.content ? this.content.children : this.children).map(child => child.text !== undefined ? child.text : child.outerHTML).join('');
    return '<' + this.tag + attrs + '>' + inner + '</' + this.tag + '>';
  }
  all() { return this.children.filter(child => child.tag).flatMap(child => [child, ...child.all()]); }
  matches(selector) {
    const [, tag, id, cls, attr] = /^([a-z0-9]*)(?:#([\w-]+))?(?:\.([\w-]+))?(?:\[([\w-]+)\])?$/.exec(selector.trim());
    return (!tag || this.tag === tag) && (!id || this.getAttribute('id') === id) && (!cls || (this.getAttribute('class') || '').split(' ').includes(cls)) && (!attr || this.hasAttribute(attr));
  }
  querySelectorAll(selectors) { const list = selectors.split(','); return this.all().filter(element => list.some(selector => element.matches(selector))); }
  getElementById(id) { return this.all().find(element => element.getAttribute('id') === id) || null; }
}

const VOID = new Set(['img', 'br', 'input', 'meta']);

/** Parses `html` into `root` (script text stays text, a template's children go to its content). */
export function parseInto(root, html, doc) {
  const stack = [root];
  const token = /<!--[\s\S]*?-->|<(\/?)([a-z0-9]+)((?:\s+[\w-]+(?:="[^"]*"|='[^']*')?)*)\s*>|([^<]+)/gi;
  let match;
  while ((match = token.exec(html))) {
    const [, close, tag, attrs, text] = match, parent = stack[stack.length - 1];
    if (text !== undefined) parent.append({ text });
    else if (close) stack.pop();
    else if (tag) {
      const element = new El(tag.toLowerCase(), doc);
      for (const [, name, double, single] of attrs.matchAll(/([\w-]+)(?:="([^"]*)"|='([^']*)')?/g)) element.setAttribute(name, double ?? single ?? '');
      parent.append(element);
      if (tag === 'script') { const end = html.indexOf('</script>', token.lastIndex); element.append({ text: html.slice(token.lastIndex, end) }); token.lastIndex = end + 9; }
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
