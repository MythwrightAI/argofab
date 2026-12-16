// The panel in a window of its own (`serve --window`): moon glass's moonglass-window (its decision 0049) opened onto
// the panel's address, with the panel's id, name and icon. The window is a program of its own: found where it is
// (ARGOFAB_WINDOW, named after brand.toml's id; on the PATH; built beside this repository; from WSL, the Windows
// program in the person's local application data), and started apart, so it outlives the command that opened it.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';
import { brand, env, ROOT } from '../shared/brand.ts';

export const ICON = join(ROOT, 'ui', 'icon.png');
const NAME = 'moonglass-window';

/** Whether this is Linux under WSL, where the window is better the Windows program's. */
function isWsl(): boolean {
  try {
    return /microsoft/i.test(readFileSync('/proc/version', 'utf8'));
  } catch {
    return false;
  }
}

/** The Windows program, from WSL: in a user's local application data, in its own folder or a scratch one. */
function windowsProgram(): string | null {
  let users: string[] = [];
  try {
    users = readdirSync('/mnt/c/Users');
  } catch {
    return null;
  }
  for (const user of users)
    for (const folder of [NAME, join('mw-scratch', NAME)]) {
      const path = join('/mnt/c/Users', user, 'AppData', 'Local', folder, `${NAME}.exe`);
      if (existsSync(path)) return path;
    }
  return null;
}

/**
 * Whether this runs in a check: node's own test runner says so to every program it starts, and what else the checks start
 * is told by CHECK. A check opens no window on anyone's screen, whatever it forgot to say: the one it names stands in,
 * and with none named there is none, however many are on the machine.
 */
export const inCheck = (): boolean => Boolean(process.env.NODE_TEST_CONTEXT || env('CHECK'));
const NO_WINDOW_IN_CHECKS = `This is a check, and a check opens no window: name its stand-in in ${brand.id.toUpperCase()}_WINDOW.`;

/** The window's program, where there is one; null where none is found. */
export function windowProgram(): string | null {
  // One named is that one or none: a check names its stand-in, and one named and not there is never another found.
  const given = env('WINDOW');
  if (given) return existsSync(given) ? given : null;
  if (inCheck()) return null;
  if (isWsl()) {
    const windows = windowsProgram();
    if (windows) return windows;
  }
  for (const dir of (process.env.PATH ?? '').split(delimiter).filter(Boolean)) {
    const path = join(dir, process.platform === 'win32' ? `${NAME}.exe` : NAME);
    if (existsSync(path)) return path;
  }
  for (const build of ['release', 'debug']) {
    const path = resolve(ROOT, '..', 'moonglass', 'desktop', 'target', build, NAME);
    if (existsSync(path)) return path;
  }
  return null;
}

/** A path as the program reads it: a Windows path for the Windows program run from WSL. */
function pathFor(program: string, path: string): string {
  if (!program.endsWith('.exe') || process.platform === 'win32') return path;
  const said = spawnSync('wslpath', ['-w', path], { encoding: 'utf8' });
  return said.status === 0 ? said.stdout.trim() : path;
}

/** What a window is named: its own id (its place, its storage and its one window are kept by it) and its title. */
export interface Named {
  id: string;
  title: string;
  /** Its icon, a PNG; the panel's where none is said. */
  icon?: string | null;
}

/** What the window is started with, for the page at `url`: the panel's, unless another app's name is given. */
export function windowArgs(program: string, url: string, more: readonly string[] = [], as: Named = { id: brand.id, title: brand.name }): string[] {
  return ['--url', url, '--id', as.id, '--title', as.title, '--icon', pathFor(program, as.icon ?? ICON), ...more];
}

/** A command line as it would be typed, each part quoted where it needs to be. */
export function commandLine(program: string, args: readonly string[]): string {
  const quote = (part: string) => (/^[\w@%+=:,./-]+$/.test(part) ? part : `'${part.replace(/'/g, `'\\''`)}'`);
  return [program, ...args].map(quote).join(' ');
}

/** Where the window's program is found, said where none is. */
export const WINDOW_WHERE = `build it in moon glass (cd ../moonglass/desktop && cargo build --offline --release), put it on the PATH, or name it in ${brand.id.toUpperCase()}_WINDOW`;

/**
 * Opens the page at `url` in the window, started apart: the panel, or another app of its own where `as` names it (a
 * prototype run, argofab-44). The command it ran, or a sentence of what to do.
 */
export function openWindow(url: string, as?: Named): { ran: string } | { missing: string } {
  const program = windowProgram();
  if (!program)
    return {
      missing: inCheck() && !env('WINDOW') ? NO_WINDOW_IN_CHECKS : `No ${NAME} was found: ${WINDOW_WHERE}. The panel is served all the same; open ${url} in a browser.`,
    };
  const args = windowArgs(program, url, [], as);
  const child = spawn(program, args, { detached: true, stdio: 'ignore' });
  child.on('error', () => undefined);
  child.unref();
  return { ran: commandLine(program, args) };
}
