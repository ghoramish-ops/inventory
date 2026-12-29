# Form Inventory — Horalo Clone

| Form | Route / Trigger | Key Fields | Backend Endpoint | DB Table | Status |
|---|---|---|---|---|---|
| Log / Edit Time Entry | `/dashboard`, `/time`, `+ Add New` | `employee_id`, `project_id`, `task_title`* , `entry_date`*, `start_time`*, `duration_minutes`*, `category`, `notes` | `POST /api/time`, `PATCH /api/time/:id` | `time_entries` | **Verified** (client + server validation, SQLite write) |
| Add / Edit Employee | `/employees`, `+ Add New` | `name`*, `title`*, `team`*, `location`, `email`*, `phone`, `status` | `POST /api/employees`, `PATCH /api/employees/:id` | `employees` | **Passed** (smoke test verified 400 errors + CRUD) |
| Create / Edit Project | `/projects`, `+ Add New` | `name`*, `client`*, `budget_hours`*, `status`, `lead_employee_id`, `due_date`, `color`, `description` | `POST /api/projects`, `PATCH /api/projects/:id` | `projects` | **Verified** |
| Create / Edit Task | `/tasks`, `+ Add New`, column `+` | `title`*, `project_id`, `assignee_id`, `column_status`, `priority`, `estimate_hours`, `due_date`, `description` | `POST /api/tasks`, `PATCH /api/tasks/:id` | `tasks` | **Passed** (restart persistence verified) |
| Request Leave | `/dashboard`, `/leave`, `+ Add New` | `employee_id`*, `leave_type`*, `start_date`*, `end_date`*, `reason` | `POST /api/leave` | `leave_requests` | **Verified** |
| Live Timer Start | `/time` (Live timer tab) | `task_title` | `POST /api/time/timer/start`, `/stop` | `active_timers`, `time_entries` | **Verified** |
| Settings Forms | `/settings/profile`, `/workspace`, `/notifications` | Profile, workspace, notification toggles | `PUT /api/settings` | `workspace_settings` | **Verified** |

All error messages for client/server validation return structured `{ error, errors: { field: message } }` JSON with HTTP `400`.
Delete actions require explicit confirmation dialog (`Cancel` / `Delete`).
Exact reference form validation error strings were **Approximated** because modal submissions on the live reference were not executed.
