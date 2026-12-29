# Animation Inventory — Horalo Clone

| Interaction | CSS / Mechanism | Easing & Duration | Reduced Motion | Status |
|---|---|---|---|---|
| Page route fade-in | `@keyframes pageFade` | `220ms cubic-bezier(.22, 1, .36, 1)` | Disabled under `prefers-reduced-motion: reduce` & `data-motion="calm"` | **Verified** |
| Sidebar collapse/expand | `width`, `flex-basis`, `transform` transition | `220ms cubic-bezier(.22, 1, .36, 1)` | Respected | **Verified** |
| Modal open | `@keyframes modalPop` | `180ms cubic-bezier(.22, 1, .36, 1)` | Respected | **Verified** |
| Toast notification entry | `@keyframes toastIn` | `180ms cubic-bezier(.22, 1, .36, 1)` | Respected | **Verified** |
| Progress bar fill | `transition: width` | `320ms cubic-bezier(.22, 1, .36, 1)` | Respected | **Verified** |
| Button hover/active | `background`, `transform: scale(0.98)` | `140ms / 100ms var(--ease)` | Respected | **Verified** |
