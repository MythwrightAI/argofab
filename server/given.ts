// What a prototype is given besides what any page has (argofab-81, decision 0046), each a script of ours put before
// everything of the page's: written here as functions, sent as their own text, and closed over nothing but what they are
// handed. Each keeps the browser's own functions before the page can put others in their place.

/** A value in a script of a page, in plain letters: no tag can end it, and no separator breaks its line. */
export const inScript = (value: unknown) => JSON.stringify(value).replace(/[<>&]|[^\x20-\x7e]/g, (one) => `\\u${one.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** A function as a script of a page, called with what it is handed. */
const script = <T extends unknown[]>(given: (...args: T) => void, ...args: T) => `<script>(${given.toString()})(${args.map(inScript).join(',')});document.currentScript.remove()</script>`;

/** The most a prototype keeps: the bytes of its text, as it is sent and as it lies on the disk. */
export const MOST_KEPT = 2 * 1024 * 1024;

/**
 * Storage of ours where a page of no origin has none: `localStorage` filled with what was kept, each change told to the
 * page around at most once a second and as the page goes; `sessionStorage` for as long as it is open. With `keeps` false
 * (a copy) it begins empty and tells nobody. What was kept and cannot be read is as if nothing was.
 */
function storage(words: string, mark: string, keeps: boolean, most: number): void {
  const tell = parent.postMessage.bind(parent);
  const { stringify, parse } = JSON;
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
    due = true;
    if (!timer) timer = setTimeout(send, Math.max(0, 1000 - (Date.now() - last))) as unknown as number;
  });
  // As it goes, and before: what a page says once it has gone has no sender, and is heard by nobody.
  for (const going of ['beforeunload', 'pagehide']) addEventListener(going, send);
  for (const [name, value] of [['localStorage', local.seen], ['sessionStorage', made([], () => undefined).seen]] as const) Object.defineProperty(window, name, { value, configurable: true });
  if (keeps) tell({ type: 'argofab:kept', mark }, '*');
}

/** The storage of the prototype on show, with what was kept and its mark. */
export const keptStorage = (words: string, mark: string) => script(storage, words, mark, true, MOST_KEPT);

/** The storage of a copy no work is kept from (the one pressed unseen, the tour's): empty as it opens, told to nobody. */
export const EMPTY_STORAGE = script(storage, '', '', false, MOST_KEPT);
