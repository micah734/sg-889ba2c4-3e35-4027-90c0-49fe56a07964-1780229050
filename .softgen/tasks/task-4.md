---
title: Teacher Attendance Marking Interface
status: done
priority: high
type: feature
tags: [teacher, attendance]
created_by: agent
created_at: 2026-04-17T13:40:09Z
position: 3
---

## Notes
Public attendance page accessible via unique club link, displays student roster, teacher marks present/unexcused absence, time window enforcement with override option.

## Checklist
- [x] Create /attendance/[club_link] page (public, no auth required)
- [x] Fetch club details and student roster for the club
- [x] Display club info (name, day, time) and today's date
- [x] Create AttendanceForm: student list with present/unexcused radio buttons
- [x] Check if attendance session exists for today, create if not
- [x] Validate submission time window (configurable in club settings)
- [x] Show "outside time window" warning with override checkbox
- [x] Submit attendance records and prevent duplicate submissions