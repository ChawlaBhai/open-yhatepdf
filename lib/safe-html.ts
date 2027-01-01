/** Keeps headings, lists, tables and words. Never loads anything from outside and never runs a script. */
export function safeHtmlMarkup(value: string) {
  if (typeof document === "undefined") return "";
  const source = new DOMParser().parseFromString(value, "text/html");
  const allowed = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "p", "div", "span", "br", "hr", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "blockquote", "pre", "code", "table", "thead", "tbody", "tfoot", "tr", "td", "th"]);
  const blocked = new Set(["script", "style", "link", "iframe", "object", "embed", "form", "input", "button", "svg", "math", "video", "audio", "img", "template", "title", "head", "noscript", "textarea", "select"]);
  const clean = document.createElement("div");
  function copy(node: Node): Node {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent || "");
    const fragment = document.createDocumentFragment(); if (!(node instanceof Element)) return fragment;
    const tag = node.tagName.toLowerCase(); if (blocked.has(tag)) return fragment;
    const target = allowed.has(tag) ? document.createElement(tag) : fragment; for (const child of Array.from(node.childNodes)) target.appendChild(copy(child)); return target;
  }
  for (const node of Array.from(source.body.childNodes)) clean.appendChild(copy(node));
  return clean.innerHTML;
}
