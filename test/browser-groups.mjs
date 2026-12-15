// The left column's groups (the owner, 2026-12-13): Initial setup (the initial instructions, the agent's objectives,
// Edit objectives) and Build setup, each under a heading with a twist and a count; ← and → fold and unfold it, as moon
// glass's outline does; a folded heading is marked while the slide in view is inside it; folds are kept per session;
// at approval Initial setup folds itself once, and after that stays as the person leaves it.

import { settled } from './rig.mjs';

const head = (shown, group) => `${shown} .steprail .mg-outline-line[data-line="group:${group}"]`;

/** Before approval: the heads, their counts, the keys, the mark while folded, and a fold kept across a reload. */
export async function groupsFold({ page, said, shown }) {
  const setup = head(shown, 'setup');
  const seen = await page.evaluate((setup) => {
    const one = document.querySelector(setup);
    const start = document.querySelector('.pane:not([hidden]) .steprail .mg-outline-line[data-line="start"]');
    return { name: one?.querySelector('.mg-outline-name')?.textContent, count: one?.querySelector('.mg-outline-count')?.textContent, open: one?.getAttribute('aria-expanded'), start: start?.querySelector('.mg-outline-mark')?.textContent, build: document.querySelector('.pane:not([hidden]) .steprail .mg-outline-line[data-line="group:build"] .mg-outline-name')?.textContent };
  }, setup);
  said(seen.name === 'Initial setup' && /^\d+ of \d+$/.test(seen.count ?? '') && seen.open === 'true' && seen.start === '✓' && seen.build === 'Build setup', `the column's groups: Initial setup (${seen.count}), open, its Initial instructions ticked as sent, then Build setup (${JSON.stringify(seen)})`);
  // The keys of moon glass's outline: ← folds the group whose heading has the keyboard, → unfolds it.
  await page.focus(setup);
  await page.keyboard.press('ArrowLeft');
  const shut = await page.getAttribute(setup, 'aria-expanded');
  // Marked, said in the column's words; each objective's mark drawn alone, read by no screen reader (its note says it).
  const marked = await page.evaluate(
    (setup) =>
      document.querySelector(setup).hasAttribute('data-holds-current') &&
      document.querySelector(`${setup} .mg-outline-dot`)?.getAttribute('aria-label') === 'The slide in view is in it' &&
      [...document.querySelectorAll('.pane:not([hidden]) .steprail .mg-outline-mark')].every((one) => one.getAttribute('aria-hidden') === 'true'),
    setup,
  );
  const hidden = await page.locator(`${shown} .steprail .mg-outline-line:is([data-line="start"], [data-line="edit"])`).count();
  said(shut === 'false' && hidden === 0 && marked, `← folds Initial setup to its heading, marked while the slide in view is inside it (${shut}, ${hidden} of its lines shown, marked ${marked})`);
  await page.reload();
  await page.waitForSelector(`${shown} .slides`);
  await settled(page);
  said((await page.getAttribute(setup, 'aria-expanded')) === 'false', 'a fold is kept across a reload, for this session');
  await page.focus(setup);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  const open = await page.getAttribute(setup, 'aria-expanded');
  const next = await page.evaluate(() => document.activeElement?.dataset.line);
  said(open === 'true' && next === 'start', `→ unfolds it, and ↓ goes on to its first line, Initial instructions (${open}, ${next})`);
  await page.click(setup);
  said((await page.getAttribute(setup, 'aria-expanded')) === 'false', 'a click on the heading folds it too');
  await page.click(setup);
}

/** After approval: Initial setup folded itself once; unfolded, it stays as the person left it. */
export async function groupsAtApproval({ page, said, shown }) {
  const setup = head(shown, 'setup');
  await page.keyboard.press('Control+1');
  await page.waitForSelector('#seg-interview[aria-selected="true"]');
  await page.waitForSelector(setup);
  said((await page.getAttribute(setup, 'aria-expanded')) === 'false' && (await page.getAttribute(head(shown, 'build'), 'aria-expanded')) === 'true', 'approved, Initial setup folds itself, Build setup open');
  await page.click(setup);
  await page.reload();
  await page.waitForSelector('#seg-spec');
  await page.keyboard.press('Control+1');
  await page.waitForSelector('#seg-interview[aria-selected="true"]');
  await page.waitForSelector(setup);
  await settled(page);
  said((await page.getAttribute(setup, 'aria-expanded')) === 'true', 'unfolded after, it stays open across a reload: it folded itself once');
}
