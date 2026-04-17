---
title: Absence Tracking & Admin Notifications
status: done
priority: high
type: feature
tags: [admin, notifications]
created_by: agent
created_at: 2026-04-17T13:40:09Z
position: 5
---

## Notes
Database trigger automatically creates notifications at 3 and 4 unexcused absence thresholds. Admin panel shows all alerts with filtering and resolve capability.

## Checklist
- [x] Database trigger handles absence counting and notification creation (already in schema)
- [x] Create admin notifications page
- [x] List all notifications with student, club, absence count, date
- [x] Filter by club and resolved/unresolved status
- [x] Color-coded badges: warning (3 absences), critical (4+ absences)
- [x] Mark notification as resolved action
- [x] Display student name, club, absence count, date of last absence