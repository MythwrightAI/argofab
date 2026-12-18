// What the browser checks share: the panel built into a folder of their own (never dist/), a server of their own on a free port with data under target/
// (never the one on 7794), the stand-in agent, and a headless Chromium borrowed with playwright-core from the
// node_modules ./build borrows. BROWSER names a Chromium binary (the newest Playwright headless shell is used
// otherwise), and BROWSER_LIBS directories of shared libraries it needs, colon-separated, where the system lacks them.

import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const id = readFileSync(join(root, 'brand.toml'), 'utf8').match(/^id\s*=\s*"([^"]+)"/m)[1];
const ENV = id.toUpperCase().replace(/[^A-Z0-9]/g, '_');
const modules = process.env[`${ENV}_NODE_MODULES`] ?? join(root, 'node_modules');

function browserPath() {
  if (process.env.BROWSER) return process.env.BROWSER;
  const cache = join(homedir(), '.cache/ms-playwright');
  let shells = [];
  try {
    shells = readdirSync(cache).filter((name) => name.startsWith('chromium_headless_shell')).sort();
  } catch {
    // said below
  }
  if (!shells.length) throw new Error('no browser found: set BROWSER to a Chromium binary');
  return join(cache, shells.at(-1), 'chrome-headless-shell-linux64/chrome-headless-shell');
}

/**
 * Where the server finds moon glass's window: the stand-in (test/standin-window.mjs), copied into the check's own folder,
 * so a check never opens a window on anyone's screen and may take it away to be told there is none (▶ Run, argofab-44).
 */
export function windowAt(scratch) {
  return join(scratch, 'window', 'moonglass-window');
}

/**
 * A key with Ctrl or Alt is a command, and what it does to the keyboard it does two frames later (`later` in ui/keys.tsx:
 * the tab of the view it shows, the box it opens). It counts as pressed here once those frames are drawn, however late
 * they come, so what a check gives the keyboard to next keeps it (argofab-129). A page that draws no frames is let be.
 */
function afterKeys(page) {
  const press = page.keyboard.press.bind(page.keyboard);
  page.keyboard.press = async (key, options) => {
    await press(key, options);
    if (!/^(Control|Alt|Meta)\+/.test(key)) return;
    const drawn = () => new Promise((done) => (requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))), setTimeout(done, 2_000)));
    // Gone with the page, where the key took it elsewhere.
    await page.evaluate(drawn).catch(() => undefined);
  };
}

/**
 * Every field of ours the checks typed into, by every rig of this process, and whether the browser's own spell check was
 * on in it as it was typed in (argofab-136: none should be). A prototype's own fields, in its frame, are its own.
 */
export const typedIn = new Map();

/** Builds the panel, starts a server and a browser; `end()` stops everything it started. */
/** `prepare`: given the data folder before the server starts, to write a session into it. */
/** `interview`: where its interviews are held, written into its settings before it starts ("files" unless said). */
export async function rig({ interview = 'files', prepare = null } = {}) {
  mkdirSync(join(root, 'target'), { recursive: true });
  const scratch = mkdtempSync(join(root, 'target', 'browser-'));
  if (interview !== 'files') {
    mkdirSync(join(scratch, 'data'), { recursive: true });
    writeFileSync(join(scratch, 'data', 'settings.toml'), `interview = "${interview}"\n`);
  }
  if (prepare) {
    mkdirSync(join(scratch, 'data'), { recursive: true });
    await prepare(join(scratch, 'data'));
  }
  // The panel is built into the check's own folder and served from there: dist/ is the page a running server shows.
  // From approval on the build is made in the panel's own Mythwright (argofab-64): here the stand-in for its program
  // (test/standin-engine.mjs), which the server starts and stops; its board is a file of the scratch folder.
  // Never as whoever runs the check: their own Mythwright credential and address (an agent's slot sets them) left out.
  const own = new Set(['MW_TOKEN', 'MW_TOKEN_FILE', 'MW_URL', 'MW_PROJECT', 'MW_SLOT']);
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !own.has(name))), [`${ENV}_CONFIG_DIR`]: join(scratch, 'config'), [`${ENV}_DIST`]: join(scratch, 'dist'), [`${ENV}_ENGINE`]: join(root, 'test', 'standin-engine.mjs'), STANDIN_FACTORY: join(scratch, 'mw.json'), STANDIN_MW_STATE: join(scratch, 'mw-ran.json'), [`${ENV}_CHECK`]: '1', [`${ENV}_WINDOW`]: windowAt(scratch), STANDIN_WINDOW_LOG: join(scratch, 'window.jsonl') };
  mkdirSync(join(scratch, 'window'), { recursive: true });
  copyFileSync(join(root, 'test', 'standin-window.mjs'), windowAt(scratch));
  chmodSync(windowAt(scratch), 0o755);
  if (spawnSync(join(root, 'build'), { stdio: 'inherit', env }).status !== 0) throw new Error('the panel did not build');
  const server = spawn(process.execPath, [join(root, id), 'serve', '--port', '0', '--data', join(scratch, 'data'), '--no-build'], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  const url = await new Promise((done, fail) => {
    let kept = '';
    server.stdout.on('data', (part) => {
      kept += part;
      const found = kept.match(/http:\/\/127\.0\.0\.1:\d+/);
      if (found) done(found[0]);
    });
    server.once('exit', (code) => fail(new Error(`the server stopped as it started (${code})`)));
  });
  // The person signed in as a browser is (decision 0036): `fetch` here sends the cookie and the page key, and every page
  // the checks open is signed in first by a link of its own, used once, as `argofab open` prints one.
  const { signIn, linkCode } = await import(pathToFileURL(join(root, 'test', 'signed.ts')).href);
  const asPerson = await signIn(url, join(scratch, 'data'));
  const link = () => `${url}/#open=${linkCode(url, join(scratch, 'data'))}`;
  const { chromium } = await import(pathToFileURL(join(modules, 'playwright-core/index.mjs')).href);
  const libs = (process.env.BROWSER_LIBS ?? '').split(':').filter(Boolean);
  const browserEnv = libs.length ? { ...process.env, LD_LIBRARY_PATH: [...libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : process.env;
  const browser = await chromium.launch({ executablePath: browserPath(), env: browserEnv });
  // Every page made (browser.newPage makes its context through newContext too) opens a link first and is signed in;
  // `panelState()` in it reads the state as the page would, with its key.
  const newContext = browser.newContext.bind(browser);
  /** A browser context that signs nothing in, as a person's browser with no link. */
  const unsigned = (options) => newContext(options);
  browser.newContext = async (options) => {
    const context = await newContext(options);
    await context.addInitScript(() => {
      window.panelState = async () => (await fetch('/api/state', { headers: { 'x-page-key': localStorage.getItem('page-key') ?? '' } })).json();
    });
    await context.exposeBinding('__typedIn', (_, field, spelt) => typedIn.set(field, Boolean(typedIn.get(field)) || spelt));
    await context.addInitScript(() => {
      if (window !== window.top) return;
      addEventListener('input', ({ target: at }) => {
        const words = at instanceof HTMLTextAreaElement || (at instanceof HTMLInputElement && ['text', 'search', ''].includes(at.type)) || (at instanceof HTMLElement && at.isContentEditable);
        if (!words) return;
        const field = `${at.tagName.toLowerCase()}${at.classList[0] ? `.${at.classList[0]}` : ''}${at.ariaLabel ? ` "${at.ariaLabel}"` : ''}`;
        void window.__typedIn?.(field, at.spellcheck);
      }, true);
    });
    const newPage = context.newPage.bind(context);
    context.newPage = async () => {
      const page = await newPage();
      // Signed in by this link and no other: a page of a browser signed in before finds the last one's key there, and what
      // it then asks for is refused as its cookie is changed under it.
      const [opened] = await Promise.all([page.waitForResponse((one) => one.url().endsWith('/api/open'), { timeout: 15_000 }), page.goto(link())]);
      const { key } = await opened.json();
      await page.waitForFunction((key) => !location.hash && localStorage.getItem('page-key') === key, key, { timeout: 15_000 });
      afterKeys(page);
      return page;
    };
    return context;
  };
  const agents = [];

  /** Starts the stand-in agent (or another of test/) with an invitation; what it printed so far, and a promise of its exit code. */
  const standin = (code, script = 'standin.mjs') => {
    const agent = spawn(process.execPath, [join(root, 'test', script), '--url', url], { env, stdio: ['pipe', 'pipe', 'pipe'] });
    agents.push(agent);
    const said = { printed: '' };
    agent.stdout.on('data', (part) => (said.printed += part));
    agent.stderr.on('data', (part) => (said.printed += part));
    agent.stdin.end(code);
    said.ended = new Promise((done) => agent.once('exit', (exit) => done(exit)));
    return said;
  };

  /** Runs the command line as the agent the stand-in connected (its credential is in the check's config folder). */
  const cli = (args, input) => {
    const done = spawnSync(process.execPath, [join(root, id), ...args, '--url', url], { env, input, encoding: 'utf8' });
    if (done.status !== 0) throw new Error(`${id} ${args.join(' ')}: ${done.stderr.trim()}`);
    return done.stdout;
  };

  /** Sends something as the person, through the panel's own API. */
  const post = async (path, body = {}) => {
    const response = await asPerson(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const answer = await response.json();
    if (!response.ok) throw new Error(`${path}: ${answer.error}`);
    return answer;
  };

  const end = async () => {
    await browser.close();
    for (const agent of agents) if (agent.exitCode === null) agent.kill();
    // The server, and the engine it ends, gone before their folder is: one still writing as it stops would leave it not empty.
    const gone = (child) => (child.exitCode !== null || child.signalCode !== null ? Promise.resolve() : new Promise((done) => child.once('exit', done)));
    server.kill();
    await gone(server);
    rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  };
  /** Stops the server alone, as a person's panel stops while what it served is still open. */
  const stopServer = () => new Promise((done) => (server.exitCode !== null || server.signalCode !== null ? done() : (server.once('exit', done), server.kill())));
  return { url, browser, standin, post, cli, end, stopServer, data: join(scratch, 'data'), fetch: asPerson, link, unsigned };
}

/**
 * Waits for what `read` reads in the page to be truthy, its promise awaited, and gives it back: waitForFunction takes
 * a promise itself as truthy and returns at once, so an async function handed to it waits for nothing (argofab-32,
 * held by test/waits.test.ts). Called as waitForFunction is; the page navigating meanwhile is asked again.
 */
export async function until(page, read, arg = null, { timeout = 30_000 } = {}) {
  let failed = null;
  for (const end = Date.now() + timeout; ; await page.waitForTimeout(100)) {
    try {
      const value = await page.evaluate(read, arg);
      if (value) return value;
      failed = null;
    } catch (error) {
      failed = error;
    }
    if (Date.now() >= end) throw failed ?? new Error(`waited ${timeout / 1000} s in the page for ${String(read).replace(/\s+/g, ' ').slice(0, 200)}`);
  }
}

/**
 * Waits until every animation that ends has ended (a pulse that repeats forever is left to run), after two frames: a
 * change just made (a new size of the window) is drawn and has started what it starts before this looks.
 */
export async function settled(page) {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return page.waitForFunction(() => document.getAnimations().every((one) => one.effect?.getTiming().iterations === Infinity || one.playState !== 'running'));
}

/** What is on the clipboard, pasted into a page of its own as a person would: the panel may not read it (decision 0047). */
export async function pasted(page) {
  const other = await page.context().browser().newPage();
  try {
    await other.setContent('<textarea></textarea>');
    await other.focus('textarea');
    await other.keyboard.press('Control+v');
    return await other.inputValue('textarea');
  } finally {
    await other.close();
    await page.bringToFront();
  }
}
