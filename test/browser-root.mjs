// What set the root's tier and motion, for a check of the full look that finds them otherwise: from the page's load,
// every write of `data-tier` or `data-motion` on the root (by `dataset` or `setAttribute`), with the stack that wrote
// it, every change of the kept animations choice, and the keys pressed, the last of each kept.

/** Follows the root's tier and motion on every page of this browser page from now on, reloads included. */
export function watchRoot(page) {
  return page.addInitScript(() => {
    // The page itself, not a frame in it (a prototype's, sandboxed).
    if (window !== window.top) return;
    // Kept in the session's storage, so a reload carries what came before it.
    const store = Storage.prototype.setItem;
    const log = (window.__rootLog = JSON.parse(sessionStorage.getItem('__rootLog') ?? '[]'));
    const keep = (what) => {
      log.push({ at: new Date().toISOString().slice(11, 23), ...what });
      if (log.length > 80) log.shift();
      store.call(sessionStorage, '__rootLog', JSON.stringify(log));
    };
    const stack = () => (new Error().stack ?? '').split('\n').slice(2, 7).map((one) => one.trim()).join(' < ');
    const watched = new Set(['tier', 'motion']);
    // The root as soon as it is made (the script runs before it is), before any of the page's own scripts.
    const install = (root) => {
      const real = root.dataset;
      Object.defineProperty(root, 'dataset', {
        configurable: true,
        get: () =>
          new Proxy(real, {
            set(target, name, value) {
              if (watched.has(String(name)) && target[name] !== String(value)) keep({ set: `${String(name)}=${value}`, was: target[name] ?? null, by: stack() });
              target[name] = value;
              return true;
            },
            get: (target, name) => target[name],
          }),
      });
      const setAttribute = Element.prototype.setAttribute;
      Element.prototype.setAttribute = function (name, value) {
        if (this === root && (name === 'data-tier' || name === 'data-motion')) keep({ set: `${name}=${value}`, by: stack() });
        return setAttribute.call(this, name, value);
      };
    };
    if (document.documentElement) install(document.documentElement);
    else {
      const made = new MutationObserver(() => document.documentElement && (made.disconnect(), install(document.documentElement)));
      made.observe(document, { childList: true });
    }
    for (const how of ['setItem', 'removeItem']) {
      const was = Storage.prototype[how];
      Storage.prototype[how] = function (key, value) {
        if (String(key).startsWith('panel.')) keep({ storage: `${how} ${key}${value === undefined ? '' : `=${value}`}`, by: stack() });
        return was.call(this, key, value);
      };
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    keep({ start: `reduced motion ${reduce.matches}, kept ${localStorage.getItem('panel.animations')}` });
    reduce.addEventListener('change', () => keep({ system: `reduced motion ${reduce.matches}` }));
    addEventListener('keydown', (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.key.length > 1) keep({ key: `${event.altKey ? 'Alt+' : ''}${event.ctrlKey ? 'Ctrl+' : ''}${event.key}`, on: `${event.target?.tagName ?? ''}.${event.target?.className ?? ''}`.slice(0, 80) });
    }, true);
  });
}

/** What was kept, as lines for a check to print. */
export async function rootLog(page) {
  const log = await page.evaluate(() => window.__rootLog ?? []);
  return log.map((one) => `       ${JSON.stringify(one)}`).join('\n');
}
