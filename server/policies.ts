// What each page served here may do, said in its headers (argofab-97, decision 0047). There are three kinds of page:
//
// - **the panel's own**, at 127.0.0.1 and nowhere else: its own scripts and what it serves, and no frame of any other
//   address. That last is what holds a prototype: a page in a frame may send its own frame elsewhere, with words in the
//   address, and only the page around it can refuse that;
// - **a framed page**, a prototype or a visual: no origin, its own scripts, and nothing fetched;
// - **the page around a framed one opened by itself** (Run's, at localhost; a prototype or a visual alone in a tab), which
//   is ours, runs one line to give the frame the keyboard, and refuses its frame any other address, as the panel does.

import { randomBytes } from 'node:crypto';
import { script } from './inpage.ts';

/** What no page here needs of the machine. */
const NEVER = ['camera', 'microphone', 'geolocation', 'display-capture', 'usb', 'serial', 'hid', 'bluetooth', 'midi', 'payment', 'clipboard-read'];
/** What a page is refused of the machine, said in its headers. */
const denied = (more: readonly string[] = []) => [...NEVER, ...more].map((one) => `${one}=()`).join(', ');

/** Said of every page: nothing guessed of its kind, nothing told of where it was, nothing looked up ahead of need. */
const EVERY = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-dns-prefetch-control': 'off', 'cache-control': 'no-store' };

export const PANEL_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  // moon glass sets a few styles of its own as it draws.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "frame-ancestors 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

/** The panel's page and the files it is made of. */
export const PANEL_HEADERS: Record<string, string> = {
  ...EVERY,
  'cache-control': 'no-cache',
  'content-security-policy': PANEL_POLICY,
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': denied(),
};

/** What a framed page may do: run its own scripts, and nothing else (AGENTS.md, Security). */
export const PROTOTYPE_POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'font-src data:',
  'media-src data: blob:',
  "frame-src 'none'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'none'",
  "base-uri 'none'",
  'sandbox allow-scripts',
].join('; ');

/**
 * What the prototype on show may do besides, and Run's (decision 0046): compile the WebAssembly it carries, and start
 * workers from its own blobs, which have this same policy and no origin either. `eval` stays refused.
 */
export const ENGINE_POLICY = PROTOTYPE_POLICY.replace("script-src 'unsafe-inline'", "script-src 'unsafe-inline' 'wasm-unsafe-eval'").replace("; frame-src", '; worker-src blob:; frame-src');

export const FRAMED_HEADERS: Record<string, string> = {
  ...EVERY,
  'content-security-policy': PROTOTYPE_POLICY,
  'permissions-policy': denied(['clipboard-write', 'fullscreen']),
};

/** The page inside Run's window: an engine of its own, and the whole screen where the person asks for it (decision 0046). */
export const RUN_HEADERS: Record<string, string> = { ...EVERY, 'content-security-policy': ENGINE_POLICY, 'permissions-policy': denied(['clipboard-write']) };

/**
 * Whether the browser asks for a page to show by itself (a tab, a window), not in a frame: it is then given the page
 * around it. One that does not say (a program, an old browser) is given the page itself, held by its own policy.
 */
export const alone = (dest: string | string[] | undefined) => dest === 'document';

const escaped = (text: string) => text.replace(/[&<>"]/g, (one) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[one]!);

/** The page around a framed one opened by itself: the frame at `src`, as large as the window, with the keyboard. */
export function around(src: string, title: string): { headers: Record<string, string>; html: string } {
  const nonce = randomBytes(16).toString('base64');
  return {
    headers: {
      ...EVERY,
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': ["default-src 'none'", `script-src 'nonce-${nonce}'`, `style-src 'nonce-${nonce}'`, "frame-src 'self'", "frame-ancestors 'none'", "form-action 'none'", "base-uri 'none'"].join('; '),
      'cross-origin-opener-policy': 'same-origin',
      'cross-origin-resource-policy': 'same-origin',
      'x-frame-options': 'DENY',
      'permissions-policy': denied(['clipboard-write']),
    },
    html: `<!doctype html><html lang="en" spellcheck="false"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escaped(title)}</title><style nonce="${nonce}">html,body{height:100%;margin:0;background:#131416}iframe{display:block;width:100%;height:100%;border:0}</style></head><body><iframe src="${escaped(src)}" title="${escaped(title)}" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe><script nonce="${nonce}">const frame=document.querySelector('iframe');frame.addEventListener('load',()=>{frame.style.background='#fff';frame.focus()});addEventListener('focus',()=>frame.focus())</script></body></html>`,
  };
}

/**
 * The page around a prototype that runs by itself: ours, its script the built ui/run.tsx alone. It may ask this server
 * and nothing else, and lets its frame go full screen. It says nothing of its own secret (ui/run.tsx reads its address).
 */
export function aroundRun(src: string, given: { title: string; name: string; version: number; icon: Buffer | null }): { headers: Record<string, string>; html: string } {
  const nonce = randomBytes(16).toString('base64');
  return {
    headers: {
      ...EVERY,
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': ["default-src 'none'", `script-src 'nonce-${nonce}'`, `style-src 'nonce-${nonce}'`, 'img-src data:', "connect-src 'self'", "frame-src 'self'", "frame-ancestors 'none'", "form-action 'none'", "base-uri 'none'"].join('; '),
      'cross-origin-opener-policy': 'same-origin',
      'cross-origin-resource-policy': 'same-origin',
      'x-frame-options': 'DENY',
      'permissions-policy': `${denied(['clipboard-write'])}, fullscreen=*`,
    },
    html: `<!doctype html><html lang="en" spellcheck="false"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escaped(given.title)}</title>${given.icon ? `<link rel="icon" href="data:image/png;base64,${given.icon.toString('base64')}">` : ''}<link rel="stylesheet" nonce="${nonce}" href="/run/run.css"></head><body><div id="run" data-src="${escaped(src)}" data-name="${escaped(given.name)}" data-version="${given.version}"></div><script type="module" nonce="${nonce}" src="/run/run.js"></script></body></html>`,
  };
}

/**
 * First in a framed page, before anything of its own: the one way out no policy names. A peer connection looks up and
 * calls an address of the page's choosing, whatever `connect-src` says, so its constructors are taken out; and a frame
 * inside the page, which would have them again, is taken out as it comes (no framed page has a use for one:
 * `default-src 'none'`), in a shadow tree too. The browser's own functions are kept first, so no page can put others in
 * their place. This holds an accident and a simple try, not a script set on it: one that knows these lines may use a
 * frame in the moment before it is taken out (decision 0046, Consequences).
 */
function locks(): void {
  for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'RTCIceTransport', 'RTCDtlsTransport', 'RTCSctpTransport']) Object.defineProperty(window, name, { value: undefined, writable: false, configurable: false });
  const { apply } = Reflect;
  const { querySelectorAll: inDocument } = Document.prototype;
  const { querySelectorAll: inTree } = DocumentFragment.prototype;
  const { remove, attachShadow } = Element.prototype;
  const { observe } = MutationObserver.prototype;
  const Observer = MutationObserver;
  const own = document;
  const clear = (root: Document | ShadowRoot) => {
    const found = apply(root === own ? inDocument : inTree, root, ['iframe,frame,object,embed,fencedframe']) as NodeListOf<Element>;
    for (let at = 0; at < found.length; at++) apply(remove, found[at]!, []);
  };
  const watch = (root: Document | ShadowRoot) => {
    clear(root);
    apply(observe, new Observer(() => clear(root)), [root, { childList: true, subtree: true }]);
  };
  watch(own);
  Element.prototype.attachShadow = function (how) {
    const root = apply(attachShadow, this, [how]) as ShadowRoot;
    watch(root);
    return root;
  };
  for (const on of [Element.prototype, ShadowRoot.prototype]) Reflect.deleteProperty(on, 'setHTMLUnsafe');
  for (const name of ['write', 'writeln'] as const) {
    const was = Document.prototype[name];
    Document.prototype[name] = function (...words: string[]) {
      apply(was, this, [words.join('').replace(/shadowroot/gi, 'data-shadow')]);
      if (this === own) watch(own);
    };
  }
}
const LOCKS = script(locks);

/**
 * A framed page with the locks before all of it: never after a tag looked for in it, which a comment could hold. A page
 * that says its kind has it said again before them, so it is still drawn by it. No shadow tree written in its words
 * is kept, which a script could not watch. What the page is `given` (given.ts) comes between the two.
 */
export function locked(html: string, given = ''): string {
  return `${/<!doctype\s+html/i.test(html.slice(0, 4000)) ? '<!doctype html>' : ''}${LOCKS}${given}${html.replace(/shadowroot(mode)?(?=\s*=)/gi, 'data-shadow')}`;
}

/** A picture's (an SVG's) headers in a frame: none of its own scripts run, only the panel's line in it, by `nonce`. */
export const pictured = (nonce: string): Record<string, string> => ({ ...FRAMED_HEADERS, 'content-security-policy': PROTOTYPE_POLICY.replace("script-src 'unsafe-inline'", `script-src 'nonce-${nonce}'`) });
