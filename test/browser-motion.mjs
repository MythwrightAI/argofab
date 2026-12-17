// Animations and the background are the person's word, kept across a reload, over a system that asks for reduced
// motion (the owner, 2026-12-13: on a Windows with "Animation effects" off, turning animations back on did nothing,
// and a reload did not bring them back). Played on a page of its own whose system asks for reduced motion.

import { settled } from './rig.mjs';

/**
 * What the backdrop does now: none, or its scene, whether it is calm, and whether it draws: four frames gone by, waited
 * for up to 5 s (a layer just made has a new GPU context, whose first frames a busy machine may take a second over),
 * with how long they took.
 */
const drawing = (page) =>
  page.evaluate(async () => {
    const layer = window.__bubbles;
    if (!layer) return { layer: false };
    const before = layer.stats().drawn;
    const began = performance.now();
    while (layer.stats().drawn <= before + 3 && performance.now() - began < 5_000) await new Promise((done) => setTimeout(done, 50));
    const now = layer.stats();
    return { layer: true, scene: now.scene, calm: now.calm, state: now.state, moving: now.drawn > before + 3, ms: Math.round(performance.now() - began) };
  });

export async function motionKept({ browser, url, said }) {
  const page = await browser.newPage({ viewport: { width: 1275, height: 800 }, reducedMotion: 'reduce' });
  try {
    const front = async () => {
      await page.waitForSelector('.front-line');
      await settled(page);
      await page.locator('.front .mg-composer-field').focus();
    };
    const motion = () => page.evaluate(() => document.documentElement.dataset.motion);
    await page.goto(url);
    await front();
    said((await motion()) === 'calm' && !(await drawing(page)).layer, 'where the system asks for reduced motion, animations start off, as it says');

    await page.keyboard.press('Alt+a');
    await page.waitForSelector('.mg-backdrop-layer', { timeout: 5_000 }).catch(() => {});
    const on = await drawing(page);
    said((await motion()) === 'eased' && on.layer && !on.calm && on.state === 'running' && on.moving, `Alt+A turns them on over the system's word, the bubbles drawing (${JSON.stringify(on)})`);
    await page.reload();
    await front();
    await page.waitForSelector('.mg-backdrop-layer', { timeout: 5_000 }).catch(() => {});
    const kept = await drawing(page);
    said((await motion()) === 'eased' && kept.layer && kept.state === 'running' && kept.moving, `and a reload keeps them on (${JSON.stringify(kept)})`);

    await page.keyboard.press('Alt+a');
    await page.reload();
    await front();
    said((await motion()) === 'calm' && !(await drawing(page)).layer, 'turned off, a reload keeps them off');

    // Follow the system, in Help and settings: the choice forgotten, the system's reduced motion followed again.
    await page.keyboard.press('Alt+a');
    await page.click('.front-column .column-help');
    await page.click('.mg-dialog-section:has-text("Appearance")');
    await page.waitForSelector('.help-follow');
    said((await page.getAttribute('.help-follow', 'aria-checked')) === 'false' && (await page.getAttribute('.help-switch:not(.help-follow)', 'aria-checked')) === 'false', 'Help and settings says animations are on and the system is not followed');
    await page.click('.help-follow');
    said((await page.getAttribute('.help-follow', 'aria-checked')) === 'true' && (await motion()) === 'calm' && (await page.waitForSelector('.mg-backdrop-layer', { state: 'detached', timeout: 5_000 }).then(() => true, () => false)), 'Follow the system forgets the choice: reduced motion, as the system asks');
    await page.click('.help-switch:not(.help-follow)');
    said((await page.getAttribute('.help-follow', 'aria-checked')) === 'false' && (await motion()) === 'eased', 'the switch is a choice again, and stops following the system');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.mg-dialog', { state: 'detached' });

    // The background, the same way: each choice kept across a reload, Snow and Rain among them (argofab-37).
    for (const [choice, scene] of [['None', null], ['Flowers', 'flowers'], ['Snow', 'snow'], ['Rain', 'rain'], ['Bubbles', 'bubbles']]) {
      await page.click('.front-column .column-help');
      await page.click('.mg-dialog-section:has-text("Appearance")');
      await page.waitForSelector('.help-choice');
      await page.click(`.help-choice:has-text("${choice}")`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('.mg-dialog', { state: 'detached' });
      await page.reload();
      await front();
      if (scene) await page.waitForSelector('.mg-backdrop-layer', { timeout: 5_000 }).catch(() => {});
      const now = await drawing(page);
      said(scene ? now.layer && now.scene === scene && now.moving : !now.layer, `the background ${choice} is kept across a reload (${JSON.stringify(now)})`);
    }

    // moon glass's small panel over the backdrop, by a key no list says (argofab-90).
    await page.locator('.front .mg-composer-field').blur();
    await page.keyboard.press('Alt+Shift+B');
    const opened = await page.waitForSelector('.mg-backdrop-controls', { timeout: 5_000 }).then(() => true, () => false);
    // Esc is the panel's once it has the keyboard, a frame after it is drawn.
    await page.waitForFunction(() => document.activeElement?.closest('.mg-backdrop-controls'), null, { timeout: 5_000 }).catch(() => undefined);
    await page.keyboard.press('Escape');
    const shut = await page.waitForSelector('.mg-backdrop-controls', { state: 'detached', timeout: 5_000 }).then(() => true, () => false);
    await page.keyboard.press('?');
    await page.waitForSelector('.sheet');
    const listed = /backdrop/i.test(await page.locator('.sheet').first().textContent());
    await page.keyboard.press('Escape');
    said(opened && shut && !listed, `Alt+Shift+B opens the backdrop's controls and Esc shuts them, and the ? sheet does not say so (${JSON.stringify({ opened, shut, listed })})`);
  } finally {
    await page.close();
  }
}
