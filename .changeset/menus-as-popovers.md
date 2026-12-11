---
'@runespect/ui': patch
'@runespect/extension': patch
---

The panel's menus (settings, ☰, the page list and the node menu) are the browser's popovers. Escape closes one level at a time and gives focus back to the button that opened it, and in a narrow panel the page list opens inside ☰ instead of replacing it.
