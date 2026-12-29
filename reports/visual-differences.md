# Visual Differences Report — Horalo Clone

## Measured Diff Status
- Pixel diff percentage: **Untested** (reference inspection browser lacked screenshot export/resize API, and sandbox headless Chromium timed out).
- All primary design tokens (colors, dark mode, 5 palettes, typography scale, spacing, radii, shadows, motion curve) match `reports/reference-tokens.json` verbatim: **Verified**.

## Known Intentional / Technical Differences
1. **Promotional button removed**: The reference's floating `BUY THIS TEMPLATE →` button was omitted. (**Verified**)
2. **Font loading**: Uses system fallback stack matching `"Urbanist", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` because self-hosted `urbanist-latin.woff2` cannot be fetched in an offline sandbox. (**Approximated**)
3. **Charts**: Implemented using native accessible SVG/CSS rather than an external chart library. (**Approximated**)
4. **Seeded rows**: Representative Fernhill Studio dataset seeded directly into SQLite (25 employees, 8 projects, 10 pending approvals, 4 pending leave requests). (**Approximated**)
