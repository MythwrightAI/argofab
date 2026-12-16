// A function of ours sent into a page as a script of it: its own text, called with what it is handed. It closes over
// nothing but that, and is held to the same types as the rest.

/** A value in a script of a page, in plain letters: no tag can end it, and no separator breaks its line. */
export const inScript = (value: unknown) => JSON.stringify(value).replace(/[<>&]|[^\x20-\x7e]/g, (one) => `\\u${one.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** A function as a script of a page, called with what it is handed. */
export const script = <T extends unknown[]>(given: (...args: T) => void, ...args: T) => `<script>(${given.toString()})(${args.map(inScript).join(',')});document.currentScript.remove()</script>`;
