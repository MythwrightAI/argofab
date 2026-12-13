// Turn off animations, the panel's one setting so far (in Help and settings, Alt+A, the palette). Off, every motion
// is instant (`data-motion="calm"` on the root, which presence, the slides and moon glass's own motion follow) and
// the bubbles are gone, not slowed: no layer, no frames, no device kept. Until the person flips it, it follows the
// system's reduced-motion setting. A flip is kept in this browser as what it says, on or off, and wins over the
// system from then on: a system that asks for reduced motion (Windows' "Animation effects" off) never takes back an
// "on" the person chose. Only "Follow the system" in Help and settings forgets the choice.

const KEY = 'panel.animations';
const system = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const heard = new Set<() => void>();

/** Whether animations are off: the person's choice where they made one, else the system's reduced motion. */
export function animationsOff(): boolean {
  const kept = localStorage.getItem(KEY);
  return kept === 'off' ? true : kept === 'on' ? false : Boolean(system?.matches);
}

/** Flips it, and keeps what it now says, on or off, over whatever the system asks. */
export function toggleAnimations(): void {
  localStorage.setItem(KEY, animationsOff() ? 'on' : 'off');
  heard.forEach((one) => one());
}

/** Whether no choice is kept, so the system's reduced-motion setting is followed. */
export function followingSystem(): boolean {
  const kept = localStorage.getItem(KEY);
  return kept !== 'off' && kept !== 'on';
}

/** Follow the system (true: the choice forgotten), or stop following it (false: what it says now kept as a choice). */
export function followSystem(follow: boolean): void {
  if (follow) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, animationsOff() ? 'off' : 'on');
  heard.forEach((one) => one());
}

/** Whether the system asks for reduced motion, for Help and settings to say. */
export function systemReduces(): boolean {
  return Boolean(system?.matches);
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
