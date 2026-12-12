// The panel's looks: whole directions, each its tokens, type and motion in ui/looks/<id>.css, chosen live with `L`
// or `?look=<id>`, and kept in the browser. A look is layered over moon glass the way its themes are (an attribute on
// the root that the stylesheet reads); the tier still decides only the costly effects within a look (texture, the
// misprint, motion), never the layout.

export interface Look {
  id: string;
  name: string;
  /** One line on what it is, for the palette. */
  about: string;
}

export const LOOKS: readonly Look[] = [
  { id: 'paper', name: 'Paper', about: 'editorial: warm paper, ink and a big serif, the question as the headline' },
  { id: 'shop', name: 'Workshop', about: 'fabrication: black and safety yellow, a grotesque set large, a numbered process strip' },
  { id: 'riso', name: 'Riso', about: 'two-ink print: cobalt and fluorescent pink on cream, the question on a field of colour' },
];

const KEPT = 'wizard-look';

const known = (id: string | null | undefined): Look | undefined => LOOKS.find((one) => one.id === id);

/** The look asked for in the address, else the one kept, else the first. */
export function chosenLook(search: string, kept: string | null): Look {
  return known(new URLSearchParams(search).get('look')) ?? known(kept) ?? LOOKS[0]!;
}

/** The look after `id`, round again after the last. */
export function nextLook(id: string): Look {
  const at = LOOKS.findIndex((one) => one.id === id);
  return LOOKS[(at + 1) % LOOKS.length]!;
}

/** Puts a look on the root, keeps it, and says it in the address so a link opens it. */
export function applyLook(look: Look): void {
  const root = document.documentElement;
  if (root.dataset.look !== look.id) root.dataset.look = look.id;
  try {
    localStorage.setItem(KEPT, look.id);
  } catch {
    // a browser that keeps nothing still shows the look
  }
  const url = new URL(location.href);
  if (url.searchParams.get('look') !== look.id) {
    url.searchParams.set('look', look.id);
    history.replaceState(null, '', url);
  }
}

export function keptLook(): string | null {
  try {
    return localStorage.getItem(KEPT);
  } catch {
    return null;
  }
}
