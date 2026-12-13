// The glass field scrolls only once it is as tall as it grows (views.css): moon glass's composer sizes it to its words
// up to a number of lines; past that its words overflow, and the field is marked `data-full` so it may scroll. Below
// that it never shows a scrollbar, whatever a fraction of a pixel does.

/** Marks a glass field full while its words are more than it shows. */
function mark(target: EventTarget | null): void {
  if (!(target instanceof HTMLTextAreaElement) || !target.matches('.glass .mg-composer-field')) return;
  // After the composer has sized it for these words (its layout effect, this frame).
  requestAnimationFrame(() => target.toggleAttribute('data-full', target.scrollHeight > target.clientHeight + 1));
}

export function markFullFields(): void {
  document.addEventListener('input', (event) => mark(event.target), true);
}
