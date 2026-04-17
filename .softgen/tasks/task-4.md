---
title: Teacher Attendance Marking Interface
status: todo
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
- [ ] Create /attendance/[club_link] page (public, no auth required)
- [ ] Fetch club details and student roster for the club
- [ ] Display club info (name, day, time) and today's date
- [ ] Create AttendanceForm: student list with present/unexcused radio buttons
- [ ] Check if attendance session exists for today, create if not
- [ ] Validate submission time window (configurable in club settings)
- [ ] Show "outside time window" warning with override checkbox
- [ ] Submit attendance records and prevent duplicate submissions