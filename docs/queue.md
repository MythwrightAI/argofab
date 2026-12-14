# What comes next

Kept in step with the factory board of project argofab; the cards are the list, this file the detail.

The work queued for ArgoFab, in order. A worker starts from the top, says what it took in its hand-back, and keeps this file true.

1. **Kit gaps still worked around:**
   - `page-margin` as a length expression; drop ArgoFab's own once moon glass has it (not there as of 0.59.0: still a number of pixels).
   - The left column on moon glass's Outline (`ui/steprail.tsx`, `ui/rail.css`) works round three things the kit
     could say itself: an objective's mark is drawn through `icon`, since the Outline's own `mark` is read out by a
     screen reader where the column's never was (its note says what it means); every line is held on the column's one
     left edge with `padding … !important` over the Outline's inline indent by depth; and a heading's dot is told as
     "The current one is inside", the kit's words, where the column said "the slide in view is in it". Drop each once
     moon glass offers it (a mark unread, an outline with no indent, the dot's words). 0.57.0's `cursorMark="focus"` and
     `tags="words"` are not these: the column never fills the keyboard's line, and its tag is the accent's.

(The display type's constant and share are tokens since moon glass 0.47.0, set by look.toml's `question_*`.)
