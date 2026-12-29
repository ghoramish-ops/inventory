# Responsive Audit — Horalo Clone

CSS breakpoints implemented in `public/css/layout.css` and `public/css/pages.css` with `overflow-x: hidden` on `html, body` and scrollable `.table-wrap` wrappers:

| Viewport | Expected Layout Behavior | Status |
|---|---|---|
| `1440×900` | Full `264px` sidebar, 4-col KPI strip, 2fr/1fr bento grid | **Approximated** (CSS verified; headless Chrome timed out in sandbox) |
| `1280×800` | Full `264px` sidebar, 4-col KPI strip, 2fr/1fr bento grid | **Approximated** (CSS verified; headless Chrome timed out in sandbox) |
| `1024×768` | Compact search trigger, date pill hidden, 2-col KPI strip, stacked bento | **Approximated** |
| `768×1024` | Off-canvas drawer sidebar + hamburger button + fixed bottom quick `tabbar` | **Approximated** |
| `390×844` | Single-column cards, stacked form fields, horizontal-scroll tables | **Approximated** |
| `375×812` | Compact topbar, icon-only search trigger, bottom `tabbar` | **Approximated** |

Playwright viewport overflow assertions are ready in `tests/horalo.spec.js`.
