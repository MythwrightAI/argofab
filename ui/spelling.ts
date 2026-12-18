// No red lines under words (argofab-136). The browser's own spell check is off for the whole panel: `spellcheck="false"`
// on the page's html element (ui/index.html, and our pages around a prototype in server/policies.ts), which every field
// takes up unless it sets it on again. moon glass's table sets it on again in a cell being written (its CellEdit); a field
// that does is set off here as it takes the keyboard, before a word is typed in it. A checker the person adds of their
// own (an extension of their browser) is theirs, and untouched.

/** Spell check off in any field that sets it on again, as the keyboard comes to it. */
export function noSpellCheck(doc: Document = document): void {
  doc.addEventListener(
    'focusin',
    (event) => {
      const at = event.target;
      if (at instanceof HTMLElement && at.spellcheck) at.spellcheck = false;
    },
    true,
  );
}
