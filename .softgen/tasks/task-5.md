---
title: Admin Attendance Override & Session Management
status: todo
priority: medium
type: feature
tags: [admin, attendance]
created_by: agent
created_at: 2026-04-17T13:40:09Z
position: 4
---

## Notes
Admin views all attendance sessions, edits any record with present (hours), excused absence, unexcused absence options, reopen locked sessions.

## Checklist
- [ ] Create AttendanceOverview page: list all sessions by date/club
- [ ] Create AttendanceSessionDetail: view all student records for a session
- [ ] Create AttendanceEditForm: select status (present/excused/unexcused), input hours if present
- [ ] Implement session lock/unlock toggle
- [ ] Update attendance record with admin override flag and timestamp