---
'@runespect/vite-plugin': patch
---

A request to `/__runespect/` with a very long path, such as thousands of dots, no longer holds the dev server up while the panel route looks for a file extension.
