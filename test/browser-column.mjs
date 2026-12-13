// One left edge for every text in the left column (the owner, 2026-12-12): the items' labels, the project's name,
// the groups' headings, "Initial instructions", the steps' names and Edit objectives, on the front screen and in a session, inline and in
// the folded drawer. Each text's left edge is measured where its letters start, not where its box does.

/** The left edge of each text in the column under `scope`, by what it is, rounded to a tenth of a pixel. */
export function textEdges(page, scope) {
  return page.evaluate((scope) => {
    const where = document.querySelector(scope);
    if (!where) return [];
    const kinds = ['.column-label', '.column-name', '.steprail-group-name', '.steprail-start .steprail-name', '.steprail-name', '.steprail-edit'];
    const edges = [];
    for (const one of where.querySelectorAll(kinds.join(','))) {
      if (!one.getClientRects().length) continue;
      const walk = document.createTreeWalker(one, NodeFilter.SHOW_TEXT, { acceptNode: (node) => (node.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
      const text = walk.nextNode();
      if (!text) continue;
      const range = document.createRange();
      const start = text.textContent.search(/\S/);
      range.setStart(text, start);
      range.setEnd(text, start + 1);
      edges.push({ what: `${kinds.find((kind) => one.matches(kind)).slice(1)} "${one.textContent.trim().slice(0, 24)}"`, left: Math.round(range.getBoundingClientRect().left * 10) / 10 });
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

/** Says whether the column's first item and the views' pill stand as one top row: their middles level within 1 px. */
export async function oneTopRow(page, said, where) {
  const seen = await page.evaluate(() => {
    const middle = (one) => { if (!one) return null; const box = one.getBoundingClientRect(); return box.top + box.height / 2; };
    const words = (one) => { if (!one) return null; const range = document.createRange(); range.selectNodeContents(one); const box = range.getBoundingClientRect(); return box.top + box.height / 2; };
    return { item: words(document.querySelector('.pane:not([hidden]) .steprail .column-item .column-label, .front-column .column-item .column-label')), pill: words(document.querySelector('.session-head .segment[aria-selected="true"] .segment-name')), button: middle(document.querySelector('.session-head .segment')) };
  });
  said(seen.item !== null && seen.pill !== null && Math.abs(seen.item - seen.pill) <= 1, `${where}, the column's first item stands level with the views' pill, one top row (its words' middle at ${seen.item?.toFixed(1)}, the pill's at ${seen.pill?.toFixed(1)})`);
}

