---
title: Club Management & Membership Assignment
status: done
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
- [x] Create ClubList component with create/edit/delete actions
- [x] Create ClubForm (name, day_of_week, start_time, end_time)
- [x] Generate unique attendance link on club creation (UUID-based slug)
- [x] Generate QR code for attendance link (use qrcode.react library)
- [x] Create ClubMembership component: select club, assign students with day validation
- [x] Display assigned students per club with remove action