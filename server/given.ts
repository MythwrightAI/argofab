// What a prototype is given besides what any page has (argofab-81, decision 0046), each a script of ours put before
// everything of the page's: written here as functions, sent as their own text, and closed over nothing but what they are
// handed. Each keeps the browser's own functions before the page can put others in their place.

import { MOST_SAVED } from '../shared/saves.ts';
import { script } from './inpage.ts';

/** The most a prototype keeps: the bytes of its text, as it is sent and as it lies on the disk. */
export const MOST_KEPT = 2 * 1024 * 1024;

/**
 * Storage of ours where a page of no origin has none: `localStorage` filled with what was kept, each change told to the
 * page around at most once a second and as the page goes; `sessionStorage` for as long as it is open. With `keeps` false
 * (a copy) it begins empty and tells nobody. What was kept and cannot be read is as if nothing was.
 *
 * What a page says as it goes is heard by nobody where it has gone first (argofab-118): a page that writes and opens
 * itself again in one breath would lose its last words. So they are also left in the frame's own name, which outlives
 * its page. The page opened next in the same frame takes them up over what it was served, which may be older (the server
 * keeps one write a second), and tells them at once, while it is there to be heard, saying that it carried them. They are
 * the latest of that frame whatever the server has: a write is last of all. The server refuses a page of no origin that
 * opens itself again (it carries no sign-in), and the panel draws that frame again in the same element, so the name comes
 * with it (argofab-122); Start over is a frame of its own, with no name. The frame's name is given back as the page had it.
 */
function storage(words: string, mark: string, keeps: boolean, most: number): void {
  const tell = parent.postMessage.bind(parent);
  const { stringify, parse } = JSON;
  const CARRIED = '\u0001argofab-kept\u0001';
  let carried: { words?: unknown; name?: unknown } | null = null;
  if (String(window.name).startsWith(CARRIED)) {
    try {
      carried = parse(String(window.name).slice(CARRIED.length));
    } catch {
      // As if nothing was carried.
    }
    window.name = typeof carried?.name === 'string' ? carried.name : '';
  }
  let named = String(window.name);
  const carries = keeps && carried !== null && typeof carried.words === 'string' && carried.words !== words;
  if (carries) words = carried!.words as string;
  const encoder = new TextEncoder();
  const sized = (key: string, value: string) => encoder.encode(stringify([key, value])).length + 1;
  const made = (first: [string, string][], changed: () => void) => {
    const kept = new Map<string, string>();
    let size = 2;
    for (const [key, value] of first) {
      kept.set(key, value);
      size += sized(key, value);
    }
    const store: Record<string, unknown> = Object.assign(Object.create(null), {
      getItem: (key: unknown) => kept.get(`${key}`) ?? null,
      setItem: (key: unknown, value: unknown) => {
        const [name, words] = [`${key}`, `${value}`];
        const was = kept.get(name);
        const next = size - (was === undefined ? 0 : sized(name, was)) + sized(name, words);
        if (next > most) throw new DOMException('A prototype keeps at most 2 MB in all.', 'QuotaExceededError');
        kept.set(name, words);
        size = next;
        if (was !== words) changed();
      },
      removeItem: (key: unknown) => {
        const was = kept.get(`${key}`);
        if (was === undefined) return;
        kept.delete(`${key}`);
        size -= sized(`${key}`, was);
        changed();
      },
      clear: () => {
        if (!kept.size) return;
        kept.clear();
        size = 2;
        changed();
      },
      key: (at: number) => [...kept.keys()][at] ?? null,
      toString: () => '[object Storage]',
    });
    const set = store['setItem'] as (key: unknown, value: unknown) => void;
    const seen = new Proxy(store, {
      get: (own, key) => (key === 'length' ? kept.size : typeof key !== 'string' ? undefined : key in own ? own[key] : kept.get(key)),
      set: (_, key, value) => (set(key, value), true),
      has: (own, key) => key in own || kept.has(key as string),
      defineProperty: (_, key, how) => (set(key, how.value), true),
      deleteProperty: (own, key) => ((own['removeItem'] as (key: unknown) => void)(key), true),
      ownKeys: () => [...kept.keys()],
      getOwnPropertyDescriptor: (_, key) => (kept.has(key as string) ? { value: kept.get(key as string), enumerable: true, configurable: true, writable: true } : undefined),
    });
    return { seen, words: () => stringify([...kept]) };
  };
  let first: [string, string][] = [];
  try {
    const read: unknown = parse(words || '[]');
    if (Array.isArray(read)) first = read.filter((one) => Array.isArray(one) && one.length === 2 && one.every((part: unknown) => typeof part === 'string'));
  } catch {
    // As if nothing was kept.
  }
  let timer = 0;
  let last = 0;
  let due = false;
  let changed = carries;
  const send = () => {
    clearTimeout(timer);
    timer = 0;
    if (!due) return;
    due = false;
    last = Date.now();
    tell({ type: 'argofab:keep', kept: local.words() }, '*');
  };
  const local = made(first, () => {
    if (!keeps) return;
    changed = true;
    due = true;
    if (!timer) timer = setTimeout(send, Math.max(0, 1000 - (Date.now() - last))) as unknown as number;
  });
  // As it goes, and before: what a page says once it has gone has no sender, and is heard by nobody; what it wrote is
  // carried in the frame's name all the same, for the page opened next there.
  const carry = () => {
    if (!keeps || !changed) return;
    const own = String(window.name);
    if (!own.startsWith(CARRIED)) named = own;
    window.name = CARRIED + stringify({ words: local.words(), name: named });
  };
  for (const going of ['beforeunload', 'pagehide']) addEventListener(going, () => (send(), carry()));
  for (const [name, value] of [['localStorage', local.seen], ['sessionStorage', made([], () => undefined).seen]] as const) Object.defineProperty(window, name, { value, configurable: true });
  if (!keeps) return;
  // Carried words are told before the page says what it opened with, so that what it opened with is them.
  if (carries) {
    due = true;
    send();
  }
  tell({ type: 'argofab:kept', mark, ...(carries ? { carried: true } : {}) }, '*');
}

/** The storage of the prototype on show, with what was kept and its mark. */
export const keptStorage = (words: string, mark: string) => script(storage, words, mark, true, MOST_KEPT);

/** The storage of a copy no work is kept from (the one pressed unseen, the tour's): empty as it opens, told to nobody. */
export const EMPTY_STORAGE = script(storage, '', '', false, MOST_KEPT);

/**
 * A download the page makes as any page does (a link with `download`, pressed or clicked by its script, to a blob or a
 * `data:` address) turned into an offer to the page around: in the sandbox it would come to nothing. The bytes are
 * handed over whole, so what the page does after changes nothing of them; more than may be saved is told by its size alone.
 * A page that looks for the browser's own file dialogs, which a page of no origin is refused, finds none.
 */
function offers(most: number): void {
  const tell = parent.postMessage.bind(parent);
  const blobs = new Map<string, Blob>();
  const { createObjectURL, revokeObjectURL } = URL;
  URL.createObjectURL = (one) => {
    const at = createObjectURL.call(URL, one);
    if (one instanceof Blob) blobs.set(at, one);
    return at;
  };
  URL.revokeObjectURL = (at) => {
    blobs.delete(`${at}`);
    revokeObjectURL.call(URL, at);
  };
  const blobOf = (at: string): Blob | undefined => {
    const said = at.match(/^data:([^,]*),([\s\S]*)$/);
    if (!said) return blobs.get(at);
    const words = decodeURIComponent(said[2]!);
    return new Blob([/;base64$/i.test(said[1]!) ? Uint8Array.from(atob(words), (one) => one.charCodeAt(0)) : words]);
  };
  const offer = async (link: HTMLAnchorElement) => {
    dispatchEvent(new Event('argofab:offered'));
    try {
      const file = blobOf(link.href);
      if (!file) return;
      const bytes = file.size > most ? null : await file.arrayBuffer();
      tell({ type: 'argofab:save', name: link.getAttribute('download') ?? '', size: file.size, bytes }, '*', bytes ? [bytes] : []);
    } catch {
      // An address that cannot be read is no file.
    }
  };
  const is = (link: HTMLAnchorElement) => link.hasAttribute('download') && /^(blob|data):/.test(link.href);
  const own = HTMLAnchorElement.prototype;
  const { click, dispatchEvent: hear } = own;
  own.click = function () {
    if (is(this)) void offer(this);
    else click.call(this);
  };
  own.dispatchEvent = function (event) {
    if (event.type !== 'click' || this.isConnected || !is(this)) return hear.call(this, event);
    void offer(this);
    return true;
  };
  addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[download]') : null;
    if (!link || event.defaultPrevented || !is(link)) return;
    event.preventDefault();
    void offer(link);
  });
  for (const name of ['showSaveFilePicker', 'showOpenFilePicker', 'showDirectoryPicker']) Reflect.deleteProperty(window, name);
}

export const OFFERS = script(offers, MOST_SAVED);

/**
 * The keyboard is the prototype's while it is in it, so the two keys that go along the panel's views are handed up from
 * there, where the page has no use of its own for them.
 */
function along(): void {
  const tell = parent.postMessage.bind(parent);
  addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || !event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
    event.preventDefault();
    tell({ type: 'argofab:along', by: event.shiftKey ? -1 : 1 }, '*');
  });
}
export const ALONG = script(along);

/**
 * The prototype on show tells the panel that it is being used (a key, a press), at most a few times a second and nothing of
 * what; and where the keyboard was taken from it, it takes it back to the place and the letter it was at (argofab-112).
 */
function used(): void {
  const tell = parent.postMessage.bind(parent);
  let last = 0;
  let at: HTMLElement | null = null;
  let letters: [number, number] | null = null;
  const say = () => {
    if (Date.now() - last < 250) return;
    last = Date.now();
    tell({ type: 'argofab:used' }, '*');
  };
  for (const name of ['keydown', 'pointerdown', 'wheel']) addEventListener(name, say, { capture: true, passive: true });
  const keep = () => {
    const now = document.activeElement;
    if (!(now instanceof HTMLElement) || now === document.body) return;
    at = now;
    letters = null;
    if (now instanceof HTMLTextAreaElement || now instanceof HTMLInputElement)
      try {
        letters = now.selectionStart === null ? null : [now.selectionStart, now.selectionEnd ?? now.selectionStart];
      } catch {
        // A kind of field with no letters in it.
      }
  };
  // Kept as it is moved, since it is gone from here by the time another page has it.
  for (const name of ['focusin', 'keyup', 'pointerup', 'input']) addEventListener(name, keep, true);
  document.addEventListener('selectionchange', keep);
  addEventListener('message', (event) => {
    if (event.source !== parent || (event.data as { type?: unknown } | null)?.type !== 'argofab:back') return;
    window.focus();
    if (!at?.isConnected || document.activeElement === at) return;
    const [to, was] = [at, letters];
    to.focus({ preventScroll: true });
    if (was) (to as HTMLTextAreaElement).setSelectionRange(...was);
  });
}
export const USED = script(used);

/** Workers alive at once, and the WebAssembly memory held in all, in pages of 64 KB (1 GB). */
const MOST_WORKERS = 4;
const MOST_PAGES = 16_384;

/**
 * Its own engine, held to what a machine can spare: our constructors before the browser's, which count what is alive and
 * refuse past the most with a sentence. A mistake is held by it and no more (decision 0046): a worker may start workers,
 * and a module may make a memory inside itself.
 */
function engine(mostWorkers: number, mostPages: number): void {
  const { apply, construct } = Reflect;
  const Own = Worker;
  const { terminate } = Own.prototype;
  const alive = new WeakSet<Worker>();
  let workers = 0;
  const Held = function (this: unknown, ...how: unknown[]) {
    if (!new.target) throw new TypeError('A worker is made with new.');
    if (workers >= mostWorkers) throw new DOMException(`A prototype runs at most ${mostWorkers} workers at once: end one with terminate() first.`, 'QuotaExceededError');
    const one = construct(Own, how, new.target) as Worker;
    alive.add(one);
    workers += 1;
    return one;
  };
  Held.prototype = Own.prototype;
  Own.prototype.constructor = Held;
  Own.prototype.terminate = function () {
    if (alive.delete(this)) workers -= 1;
    apply(terminate, this, []);
  };
  Object.defineProperty(window, 'Worker', { value: Held, writable: true, configurable: true });
  Reflect.deleteProperty(window, 'SharedWorker');

  const Memory = WebAssembly.Memory;
  const { grow } = Memory.prototype;
  const counts = new WeakMap<WebAssembly.Memory, { pages: number }>();
  let pages = 0;
  const gone = new FinalizationRegistry((one: { pages: number }) => (pages -= one.pages));
  const room = (more: number) => {
    if (pages + more > mostPages) throw new RangeError(`A prototype holds at most ${mostPages / 16_384} GB of WebAssembly memory in all.`);
  };
  const count = (memory: WebAssembly.Memory, more: number) => {
    let one = counts.get(memory);
    if (!one) {
      one = { pages: 0 };
      counts.set(memory, one);
      gone.register(memory, one);
    }
    one.pages += more;
    pages += more;
  };
  const Counted = function (this: unknown, how: WebAssembly.MemoryDescriptor) {
    if (!new.target) throw new TypeError('A memory is made with new.');
    const first = Number(how?.initial) || 0;
    room(first);
    const one = construct(Memory, [how], new.target) as WebAssembly.Memory;
    count(one, first);
    return one;
  };
  Counted.prototype = Memory.prototype;
  Memory.prototype.constructor = Counted;
  Memory.prototype.grow = function (more) {
    room(Number(more) || 0);
    const was = apply(grow, this, [more]) as number;
    count(this, Number(more) || 0);
    return was;
  };
  Object.defineProperty(WebAssembly, 'Memory', { value: Counted, writable: true, configurable: true });
}

export const ENGINE = script(engine, MOST_WORKERS, MOST_PAGES);
