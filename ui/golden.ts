// Layout, in Help and settings: Usual, or Golden ratio (an experiment, decision 0039; card argofab-21). It is kept in
// this browser as the background is, and `?layout=golden` (or `usual`) in the address chooses it too. Chosen, the
// page's root says `data-layout="golden"` and golden.css lays the interview out by φ with CSS variables alone: the same
// components, other proportions. The proportions are written here once, as numbers the stylesheet and the browser
// check share.

/** φ, the golden ratio. */
export const PHI = (1 + Math.sqrt(5)) / 2;

/** The steps column's share of the window: 1 : φ² with the stage, so 1 / (1 + φ²), about 27.6%. */
export const COLUMN_SHARE = 1 / (1 + PHI * PHI);

/** The column's own least and most (px): the usual column's width, where its names were fitted, and 200·φ (the owner,
 *  2026-12-14, on the first shots: "the sidenav extends a bit far out"). Between them it is as wide as its words need,
 *  and never wider than its 1 : φ² share. golden.css says the same. */
export const COLUMN_LEAST = 200;
export const COLUMN_MOST = 200 * PHI;

/** The page's margin outside ‹ and ›, and ‹ and ›'s gap from the content, on the φ scale (golden.css). */
export const PAGE_MARGIN = 34;
export const NAV_GAP = 13;
/** The narrowest the stage's content may be before the column folds into its button (look.toml's `wide` at its least). */
export const CONTENT_LEAST = 480;

export type Layout = 'usual' | 'golden';
const KEY = 'panel.layout';
const heard = new Set<() => void>();

/** The steps column's width in a window this wide, for words that need `words` px: what they need, within its least,
 *  its most and its share of the window. */
export function goldenColumn(width: number, words: number): number {
  return Math.max(COLUMN_LEAST, Math.min(words, COLUMN_MOST, width * COLUMN_SHARE));
}

/** The window width below which the column folds under Golden ratio: the column at its widest and the stage's content
 *  at its least, with ‹ and › and the page's margin either side, no longer fit side by side. golden.css's media query
 *  for the views' pill says the same (970 px). */
export function goldenFoldBelow(navRoom = NAV_GAP + 36): number {
  const stage = CONTENT_LEAST + 2 * (navRoom + PAGE_MARGIN);
  return Math.ceil(Math.max(stage / (1 - COLUMN_SHARE), stage + COLUMN_MOST));
}

/**
 * Says the column's width, as drawn beside a view, as `--golden-column` on the page's body, so the views' pill (outside
 * the view) can stand over the middle of the stage beside it. A column not drawn (its view hidden) or folded into the
 * drawer says nothing. Returns what stops it.
 */
export function sayColumn(column: HTMLElement | null): () => void {
  if (!column || typeof ResizeObserver !== 'function') return () => {};
  const seen = new ResizeObserver(() => {
    const width = column.getBoundingClientRect().width;
    if (width > 0 && column.parentElement?.classList.contains('with-rail')) document.body.style.setProperty('--golden-column', `${width}px`);
  });
  seen.observe(column);
  return () => seen.disconnect();
}

/** The layout chosen in this browser: Usual until the person (or the address) chooses Golden ratio. */
export function layout(): Layout {
  return localStorage.getItem(KEY) === 'golden' ? 'golden' : 'usual';
}

/** Chooses it, keeps it, and says so on the page's root. */
export function chooseLayout(next: Layout): void {
  if (next === 'golden') localStorage.setItem(KEY, 'golden');
  else localStorage.removeItem(KEY);
  applyLayout();
  heard.forEach((one) => one());
}

export function listenLayout(one: () => void): () => void {
  heard.add(one);
  return () => void heard.delete(one);
}

/** The root's `data-layout`: `golden`, or none for the usual layout. */
export function applyLayout(root: HTMLElement = document.documentElement): void {
  if (layout() === 'golden') root.dataset.layout = 'golden';
  else delete root.dataset.layout;
}

/** `?layout=golden` or `?layout=usual` in the address chooses that layout, kept as a choice in Settings is, and is
 *  taken out of the address, so choosing Usual later is not undone by a reload. */
export function layoutFromAddress(): void {
  const said = new URLSearchParams(location.search).get('layout');
  if (said === 'golden' || said === 'usual') {
    if (said === 'golden') localStorage.setItem(KEY, 'golden');
    else localStorage.removeItem(KEY);
    const url = new URL(location.href);
    url.searchParams.delete('layout');
    history.replaceState(null, '', url);
  }
  applyLayout();
}
