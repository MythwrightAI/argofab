// The panel stands on moon glass's System look (theme.css): no colour of the kit's first look, navy with a cyan light,
// comes through at any tier, in a token the root has or in what a rule falls back to where a token is unsaid; so a part
// of the kit that is new comes in the panel's greys. And the kit's panel over the backdrop, as one that is not ours.

import { join } from 'node:path';
import { rig, settled } from './rig.mjs';

export async function kitsColours({ said, shots }) {
  const { url, browser, end } = await rig();
  try {
    const page = await browser.newPage({ viewport: { width: 1275, height: 800 } });
    await page.goto(url);
    await page.waitForSelector('.front-line');
    // An editor's own inks on its canvas (what is chosen, a guide, what is overridden), the same in every look of the kit.
    const INKS = ['--mg-pick', '--mg-snap', '--mg-overridden'];
    const found = await page.evaluate((inks) => {
      const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi;
      const numbers = (colour) => {
        const hex = colour.match(/^#([0-9a-f]+)$/i)?.[1];
        if (!hex) return (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
        const all = hex.length < 6 ? [...hex].map((one) => one + one).join('') : hex;
        return [0, 2, 4].map((at) => parseInt(all.slice(at, at + 2), 16));
      };
      /** A grey, as far as the eye goes, is anybody's. */
      const tinted = (rgb) => rgb.length === 3 && Math.max(...rgb) - Math.min(...rgb) > 12;
      const coloursIn = (text) => (text.match(COLOUR) ?? []).map(numbers).filter(tinted).map(String);
      const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).flatMap(function flat(rule) { return rule.cssRules?.length ? [rule, ...[...rule.cssRules].flatMap(flat)] : [rule]; });
      const firsts = new Map();
      for (const rule of rules) {
        // The first look is what the kit says on the root with no look named, or by its name, moon.
        if (!rule.selectorText?.split(',').some((one) => /^\s*:root(\[data-theme="?moon"?\])?\s*$/.test(one))) continue;
        for (const name of rule.style) if (/^--(mg|look)-/.test(name) && !inks.includes(name)) firsts.set(name, rule.style.getPropertyValue(name));
      }
      const light = new Set([...firsts.values()].flatMap(coloursIn));
      const root = document.documentElement;
      const through = [];
      for (const tier of ['full', 'reduced', 'flat']) {
        root.dataset.tier = tier;
        const style = getComputedStyle(root);
        for (const name of firsts.keys()) for (const one of coloursIn(style.getPropertyValue(name))) if (light.has(one)) through.push(`${tier} ${name}: ${one}`);
        for (const rule of rules) {
          if (!rule.style) continue;
          for (const [, name, colour] of rule.style.cssText.matchAll(/var\((--(?:mg|look)-[\w-]+),\s*(#[0-9a-f]+|rgba?\([^)]*\))/gi)) if (!style.getPropertyValue(name).trim() && coloursIn(colour).some((one) => light.has(one))) through.push(`${tier} ${rule.selectorText}: ${name} falls back to ${colour}`);
        }
      }
      root.dataset.tier = 'full';
      return { tokens: firsts.size, light: light.size, through: [...new Set(through)], look: root.dataset.theme };
    }, INKS);
    said(found.look === 'system' && found.tokens > 60 && found.light > 10 && found.through.length === 0, `no colour of moon glass's first look comes through at any tier (${found.tokens} tokens, ${found.light} colours of it${found.through.length ? `; these do: ${found.through.join('; ')}` : ''})`);
    await page.locator('.front .mg-composer-field').blur();
    await page.keyboard.press('Alt+Shift+B');
    await page.waitForSelector('.mg-backdrop-controls');
    await settled(page);
    await page.screenshot({ path: join(shots, '25-backdrop-panel.png') });
  } finally {
    await end();
  }
}
