// One left edge for every text in the left column (the owner, 2026-12-12): the items' labels, the project's name,
// the groups' headings, "Initial instructions", the steps' names and Edit objectives, on the front screen and in a session, inline and in
// the folded drawer. Each text's left edge is measured where its letters start, not where its box does.

/** The left edge of each text in the column under `scope`, by what it is, rounded to a tenth of a pixel. */
export function textEdges(page, scope) {
  return page.evaluate((scope) => {
    const where = document.querySelector(scope);
    if (!where) return [];
    // Each kind of text by what it is called here, and where it is: the column's own, then the outline's lines.
    const kinds = [
      ['column-label', '.column-label'],
      ['column-name', '.column-name'],
      ['steprail-group', '.mg-outline-line-section .mg-outline-name'],
      ['steprail-start', '.mg-outline-line[data-line="start"] .mg-outline-name'],
      ['steprail-name', '.mg-outline-line:not([data-kind]) .mg-outline-name'],
      ['steprail-edit', '.mg-outline-line-action .mg-outline-name'],
    ];
    const edges = [];
    for (const one of where.querySelectorAll(kinds.map(([, selector]) => selector).join(','))) {
      if (!one.getClientRects().length) continue;
      const walk = document.createTreeWalker(one, NodeFilter.SHOW_TEXT, { acceptNode: (node) => (node.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
      const text = walk.nextNode();
      if (!text) continue;
      const range = document.createRange();
      const start = text.textContent.search(/\S/);
      range.setStart(text, start);
      range.setEnd(text, start + 1);
      edges.push({ what: `${kinds.find(([, selector]) => one.matches(selector))[0]} "${one.textContent.trim().slice(0, 24)}"`, left: Math.round(range.getBoundingClientRect().left * 10) / 10 });
    }
    return edges;
  }, scope);
}

/** Says whether every text of the column under `scope` starts on one left edge, within 1 px, and which do not. */
export async function oneEdge(page, said, scope, where, expect) {
  const edges = await textEdges(page, scope);
  const first = edges[0]?.left ?? 0;
  const off = edges.filter((one) => Math.abs(one.left - first) > 1);
  const kinds = new Set(edges.map((one) => one.what.split(' ')[0]));
  const missing = expect.filter((kind) => !kinds.has(kind));
  said(edges.length > 1 && !off.length && !missing.length, `${where}, every text in the column starts on one left edge (${edges.length} texts${off.length ? `; off it: ${off.map((one) => `${one.what} at ${one.left} against ${first}`).join(', ')}` : ''}${missing.length ? `; none measured of ${missing.join(', ')}` : ''})`);
}

/**
 * Says whether the column's first item stands clear of the page's top (the owner, 2026-12-13: "move the sidebar contents
 * down a bit"): its words 24 px or more below it, and in the window under the strip that moves it, never over it.
 */
export async function clearOfTop(page, said, where) {
  const seen = await page.evaluate(() => {
    const item = document.querySelector('.pane:not([hidden]) .steprail .column-item, .front-column .column-item');
    const words = item?.querySelector('.column-label');
    const range = document.createRange();
    if (words) range.selectNodeContents(words);
    const strip = document.querySelector('.window-top')?.getBoundingClientRect();
    return { words: words ? Math.round(range.getBoundingClientRect().top) : null, item: item ? Math.round(item.getBoundingClientRect().top) : null, strip: strip ? Math.round(strip.bottom) : null };
  });
  said(seen.words !== null && seen.words >= 24 && (seen.strip === null || seen.item >= seen.strip), `${where}, the column's first item stands clear of the page's top: its words ${seen.words} px down${seen.strip === null ? '' : `, the item at ${seen.item} under the window's strip (its foot at ${seen.strip})`}`);
}
