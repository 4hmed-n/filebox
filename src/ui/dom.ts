/**
 * Tiny DOM helper. The UI is generated from the plugin registry, so the whole
 * app only needs `document.createElement` plus a way to set properties and
 * attach listeners without innerHTML (which keeps user-provided text inert).
 */

type Child = Node | string | null | undefined | false;

function append(parent: Element, children: readonly Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    parent.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Record<string, unknown> | null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key.startsWith('on') && typeof value === 'function') {
        element.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
      } else if (key === 'class') {
        element.className = String(value);
      } else if (key === 'text') {
        element.textContent = String(value);
      } else if (key in element) {
        (element as unknown as Record<string, unknown>)[key] = value;
      } else {
        element.setAttribute(key, String(value));
      }
    }
  }
  append(element, children);
  return element;
}

/** Remove every child of an element. */
export function clear(element: Element): void {
  element.replaceChildren();
}
