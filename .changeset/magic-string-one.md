---
'@runespect/vite-plugin': patch
---

`@runespect/vite-plugin` depends on magic-string 1 instead of 0.30. magic-string 1 is ESM only, which the plugin already is.
