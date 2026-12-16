// Told when it is ready (argofab-79): the spec, its pictures and the prototype made, the agent waiting on the person. The
// page turns to the spec where they are still on the wait for it; where the window is not in front its title says Ready
// until it is, and, where they asked for it in Help and settings, the system shows its own notice, with no sound. The
// choice is this browser's, since the system's leave is.

import type { Told } from './live.ts';
import { stillMaking } from './shaping.tsx';

const KEY = 'panel.ready-notice';
const heard = new Set<() => void>();

/** Whether this browser can show the system's notice at all (the panel's own window may not). */
export const canNotice = (): boolean => typeof Notification === 'function';
export const noticeOn = (): boolean => canNotice() && localStorage.getItem(KEY) === 'on' && Notification.permission === 'granted';

/** Turns it on, asking the system's leave the first time, or off. */
export async function toggleNotice(): Promise<void> {
  if (noticeOn()) localStorage.removeItem(KEY);
  else if (canNotice() && (await Notification.requestPermission()) === 'granted') localStorage.setItem(KEY, 'on');
  heard.forEach((one) => one());
}

export function listenNotice(one: () => void): () => void {
  heard.add(one);
  return () => void heard.delete(one);
}

let making = false;
/** Whether what was being made has just become ready: told each state as it comes. */
export function readyNow(told: Told | null): boolean {
  const was = making;
  making = Boolean(told && stillMaking(told));
  // An agent that left made nothing ready by leaving: the person stays where they are.
  return was && !making && Boolean(told?.agent) && told?.session?.state.phase === 'spec';
}

/** Says so outside the page, where the person is not looking at it; `usual` is the title it goes back to. */
export function sayReady(title: string, usual: string): void {
  if (document.hasFocus() && !document.hidden) return;
  document.title = `Ready \u00b7 ${title}`;
  const back = () => {
    if (document.hidden) return;
    document.title = usual;
    window.removeEventListener('focus', back);
    document.removeEventListener('visibilitychange', back);
  };
  window.addEventListener('focus', back);
  document.addEventListener('visibilitychange', back);
  if (!noticeOn()) return;
  const notice = new Notification(`${title} is ready`, { body: 'The spec, its pictures and the prototype are there to look at.', silent: true });
  notice.onclick = () => {
    window.focus();
    notice.close();
  };
}
