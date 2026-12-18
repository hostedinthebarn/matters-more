// Tiny DOM helpers. Text always goes in through textContent, never as HTML.
type Child = Node | string | null | undefined | false;

export interface Props {
  class?: string;
  text?: string;
  attrs?: Record<string, string>;
  on?: Record<string, (event: Event) => void>;
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props.class) el.className = props.class;
  if (props.text !== undefined) el.textContent = props.text;
  for (const [k, v] of Object.entries(props.attrs ?? {})) el.setAttribute(k, v);
  for (const [k, fn] of Object.entries(props.on ?? {})) el.addEventListener(k, fn);
  for (const c of children) if (c) el.append(c);
  return el;
}

export function button(label: string, onClick: () => void, opts: { class?: string; disabled?: boolean; key?: string; attrs?: Record<string, string> } = {}): HTMLButtonElement {
  const b = h("button", { class: opts.class ?? "", attrs: { type: "button", ...opts.attrs }, on: { click: onClick } }, label);
  if (opts.key) b.append(" ", h("kbd", { text: opts.key, attrs: { "aria-hidden": "true" } }));
  b.disabled = opts.disabled ?? false;
  return b;
}

/** Save text as a file, built in the browser. Nothing is uploaded. */
export function download(filename: string, mime: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = h("a", { attrs: { href: url, download: filename } });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
