// Turn off animations, the panel's one setting so far (in the menu's Settings, Alt+A, the palette). Off, every motion
// is instant (`data-motion="calm"` on the root, which presence, the slides and moon glass's own motion follow) and
// the bubbles are gone, not slowed: no layer, no frames, no device kept. Until the person flips it, it follows the
// system's reduced-motion setting; a flip is kept in this browser, and flipping back to what the system says forgets
// it, so the system is followed again.

const KEY = 'panel.animations';
const system = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const heard = new Set<() => void>();

/** Whether animations are off: the person's choice where they made one, else the system's reduced motion. */
export function animationsOff(): boolean {
  const kept = localStorage.getItem(KEY);
  return kept === 'off' ? true : kept === 'on' ? false : Boolean(system?.matches);
}

/** Flips it; a flip that lands where the system is forgets the choice, so the system is followed again. */
export function toggleAnimations(): void {
  const off = !animationsOff();
  if (off === Boolean(system?.matches)) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, off ? 'off' : 'on');
  heard.forEach((one) => one());
}

/** Hears every change: the person's flip, and the system's setting while it is followed. */
export function listenAnimations(one: () => void): () => void {
  heard.add(one);
  return () => heard.delete(one);
}

system?.addEventListener('change', () => heard.forEach((one) => one()));

/** The tier the person chose, kept in this browser: none means what the machine and their settings allow. There is no
 *  chooser for now (the owner, 2026-12-12: settings come later), so a choice kept from before is forgotten. */
export function chosenTier(): 'full' | 'reduced' | 'flat' | null {
  localStorage.removeItem('panel.tier');
  return null;
}
