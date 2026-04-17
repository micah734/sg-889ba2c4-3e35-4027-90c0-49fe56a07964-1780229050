---
title: Absence Tracking & Admin Notifications
status: todo
priority: high
type: feature
tags: [admin, notifications]
created_by: agent
created_at: 2026-04-17T13:40:09Z
position: 5
---

## Notes
Automatically track unexcused absences per student per club, create notifications at 3 and 4 absence thresholds, admin panel to view and resolve notifications.

## Checklist
- [ ] Create database function/trigger to count unexcused absences after attendance record insert/update
- [ ] Create notification when student reaches 3 unexcused absences
- [ ] Create notification when student reaches 4 unexcused absences
- [ ] Create NotificationsPanel: list all unresolved notifications
- [ ] Filter by club, date range, absence count (3 or 4)
- [ ] Mark notification as resolved action
- [ ] Display student name, club, absence count, date of last absence