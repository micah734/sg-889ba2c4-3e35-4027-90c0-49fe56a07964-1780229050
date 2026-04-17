---
title: Club Management & Membership Assignment
status: todo
priority: high
type: feature
tags: [admin, clubs]
created_by: agent
created_at: 2026-04-17T13:40:09Z
position: 2
---

## Notes
Admin creates clubs with schedule details, system generates unique attendance links and QR codes, assign students to clubs with one-per-day constraint.

## Checklist
- [ ] Create ClubList component with create/edit/delete actions
- [ ] Create ClubForm (name, day_of_week, start_time, end_time)
- [ ] Generate unique attendance link on club creation (UUID-based slug)
- [ ] Generate QR code for attendance link (use qrcode.react library)
- [ ] Create ClubMembership component: select club, assign students with day validation
- [ ] Display assigned students per club with remove action