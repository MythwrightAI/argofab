# What comes next

Kept in step with the factory board of project argofab; the cards are the list, this file the detail.

The work queued for ArgoFab, in order. A worker starts from the top, says what it took in its hand-back, and keeps this file true.

1. **Kit gaps still worked around** (argofab-1 and argofab-2, on moon glass 0.81.0, waiting on the browser check):
   - The page's margin is moon glass's `page-margin`, a length written in CSS (look.toml's `page_margin`); ArgoFab's
     own is gone.
   - The left column on moon glass's Outline takes the kit's `marks="drawn"`, `indent="none"`, `cursorMark="ring"`
     and `insideSaid`. One gap is left: with no indent the kit still writes a line's start inline (6 px), so the
     column's 11 px edge takes `padding … !important` in `ui/rail.css`. Drop it once moon glass leaves a line's start
     to the stylesheet or a token.

(The display type's constant and share are tokens since moon glass 0.47.0, set by look.toml's `question_*`.)
