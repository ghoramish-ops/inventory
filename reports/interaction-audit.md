# Interaction Audit — Horalo Clone

| Control | Behavior | Backend Backing | Status |
|---|---|---|---|
| Sidebar nav & collapse toggle | Routes cleanly without reload; toggles mini mode | SPA History API | **Verified** |
| Mobile hamburger & bottom `tabbar` | Drawer opens/closes with backdrop; quick links active | CSS + JS | **Verified** |
| Global search (`⌘K` / `Ctrl+K`) | Searches employees, projects, and tasks live | `GET /api/search?q=` | **Verified** |
| Notifications bell popover | Lists unread items + Mark all read | `GET /api/notifications`, `POST /api/notifications/mark-all-read` | **Verified** |
| Theme toggle button | Switches Light/Dark immediately | `PUT /api/settings` | **Verified** |
| `+ Add New` dropdown | Opens Time, Employee, Project, Task, or Leave modal | Corresponding `POST /api/*` | **Verified** |
| Live Timer Start / Stop | Tracks seconds live; logs entry on Stop | `POST /api/time/timer/start`, `/stop` | **Verified** |
| Office desk / room click | Toggles reservation status (`Free` ↔ `Yours`) | `PATCH /api/office/:id` | **Verified** |
| Leave Approve / Decline | Updates status immediately | `PATCH /api/leave/:id` | **Verified** |
| CSV / JSON Export | Downloads escaped CSV or JSON | `GET /api/reports/export` | **Passed** (verified in smoke test) |
