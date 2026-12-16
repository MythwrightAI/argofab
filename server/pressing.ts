// What a copy of the prototype no one sees is given (argofab-81, argofab-112): each control that can be pressed is, once,
// and what nothing comes of is told to the panel, which tells the agent. It is done only while the person is not using
// the prototype: before each press the panel is asked, and it answers once they are not (ui/tries.tsx). And nothing in the
// copy takes the keyboard by the ways known here; where one does all the same, the copy says so at once, and the panel
// gives the keyboard back to where it was.

import { script } from './inpage.ts';

/** Asking for the keyboard does nothing here but say that something came of a press (`argofab:asked`). */
function quiet(): void {
  const asked = () => void dispatchEvent(new Event('argofab:asked'));
  for (const own of [HTMLElement.prototype, SVGElement.prototype]) own.focus = asked;
  window.focus = asked;
  // Selecting words takes it as well: a field's own, and any place in a text that can be written in.
  HTMLInputElement.prototype.select = HTMLTextAreaElement.prototype.select = asked;
  for (const name of ['collapse', 'setPosition', 'collapseToStart', 'collapseToEnd', 'extend', 'setBaseAndExtent', 'selectAllChildren', 'addRange'] as const) Selection.prototype[name] = asked;
  // A dialog takes the keyboard as it opens: here it only opens.
  HTMLDialogElement.prototype.showModal = HTMLDialogElement.prototype.show = function () {
    this.setAttribute('open', '');
    asked();
  };
  // And a field that asks for it as the page comes.
  new MutationObserver((all) => {
    for (const one of all) for (const node of one.addedNodes) if (node instanceof Element) for (const each of [node, ...node.querySelectorAll('[autofocus]')]) each.removeAttribute('autofocus');
  }).observe(document, { childList: true, subtree: true });
}

/**
 * Something came of a press where the page's tree, its scroll, its keyboard or a canvas changed, or it asked or opened
 * anything. Where a page changes by itself a dead control may pass; none is named that is not dead. A control that opens
 * the page again ends it there, with what was found by then: pressed again and again it would never end.
 */
function presses(most: number, forMs: number): void {
  const tell = parent.postMessage.bind(parent);
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
  let came = false;
  let label = '';
  const yes = () => void (came = true);
  let go: (() => void) | null = null;
  const may = () =>
    new Promise<void>((done) => {
      go = done;
      tell({ type: 'argofab:may' }, '*');
    });
  addEventListener('message', (event) => {
    if (event.source !== parent || (event.data as { type?: unknown } | null)?.type !== 'argofab:press') return;
    go?.();
    go = null;
  });
  // The window itself is given the keyboard, by a way nobody here thought of: said, and something came of the press.
  addEventListener('focus', (event) => {
    if (event.target !== window) return;
    yes();
    tell({ type: 'argofab:took', label }, '*');
  });
  // Drawn since: false where the page is not being drawn, its window in the background.
  const drawn = () =>
    new Promise<boolean>((done) => {
      let ok = false;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          ok = true;
          setTimeout(() => done(true), 70);
        }),
      );
      setTimeout(() => ok || done(false), 1500);
    });
  const marks = () =>
    [...document.querySelectorAll('canvas')]
      .slice(0, 4)
      .map((one) => {
        try {
          return `${one.width}x${one.height}${one.toDataURL('image/png').slice(-400)}`;
        } catch {
          return '';
        }
      })
      .join();
  const path = (one: Element) => {
    const parts: string[] = [];
    for (let at: Element | null = one; at && at !== document.body && parts.length < 4; at = at.parentElement) parts.unshift(`${at.tagName.toLowerCase()}${at.id ? `#${at.id}` : ''}${at.classList.length ? `.${[...at.classList].slice(0, 2).join('.')}` : ''}`);
    return parts.join(' > ');
  };
  const PRESSABLE = 'button,[role=button],[role=tab],[role=menuitem],[role=switch],a';
  const ON = '[aria-selected=true],[aria-pressed=true],[aria-current]:not([aria-current=false]),[aria-checked=true][role=radio]';
  const press = async () => {
    for (const name of ['alert', 'open', 'print'] as const) (window as unknown as Record<string, () => null>)[name] = () => (yes(), null);
    window.confirm = () => (yes(), true);
    window.prompt = () => (yes(), '');
    new MutationObserver(yes).observe(document, { childList: true, subtree: true, attributes: true, characterData: true });
    for (const name of ['scroll', 'play', 'fullscreenchange', 'toggle', 'change', 'input', 'submit', 'argofab:offered', 'argofab:asked']) addEventListener(name, yes, true);
    const seen = new Set<Element>();
    const dead: { label: string; path: string }[] = [];
    let pressed = 0;
    let left = forMs;
    const say = () => tell({ type: 'argofab:pressed', pressed, dead }, '*');
    addEventListener('beforeunload', say);
    for (;;) {
      const one = [...document.querySelectorAll<HTMLButtonElement>(PRESSABLE)].find((each) => !seen.has(each) && each.getClientRects().length && !each.disabled && each.getAttribute('aria-disabled') !== 'true' && !each.closest('[inert]'));
      if (!one || seen.size >= most || left <= 0) break;
      seen.add(one);
      if (one.matches(ON)) continue;
      await may();
      const began = Date.now();
      label = (one.getAttribute('aria-label') || one.innerText || one.title || '').trim().slice(0, 80);
      const where = path(one);
      came = false;
      const was = marks();
      const had = document.activeElement;
      pressed += 1;
      try {
        one.click();
      } catch {
        yes();
      }
      // Not drawn, nothing can be told of it: it is named nowhere, and the next waits until the page is drawn again.
      if ((await drawn()) && !came && document.activeElement === had && marks() === was) dead.push({ label, path: where });
      left -= Date.now() - began;
    }
    removeEventListener('beforeunload', say);
    say();
  };
  addEventListener('load', () => void wait(900).then(press));
}

/** Put before everything of the copy's own. */
export const PRESSED = script(quiet) + script(presses, 120, 20_000);
