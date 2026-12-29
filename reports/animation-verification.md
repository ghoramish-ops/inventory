# Animation Verification — Horalo Clone

- Easing curve `--ease: cubic-bezier(.22, 1, .36, 1)` verified directly from reference inspection and declared in `public/css/tokens.css`: **Verified**.
- `@media (prefers-reduced-motion: reduce)` rule present and forces `0.01ms` transition/animation duration: **Verified**.
- `[data-motion="calm"]` toggle persisted in SQLite `workspace_settings`: **Verified**.
- Visual frame-by-frame browser recording of animations: **Untested** (headless Chromium timed out in sandbox container).
