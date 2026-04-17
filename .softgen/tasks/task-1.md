---
title: Database Schema & Authentication Setup
status: in_progress
priority: urgent
type: feature
tags: [backend, database, auth]
created_by: agent
created_at: 2026-04-17T13:40:09Z
position: 0
---

## Notes
Create all database tables with proper relationships, constraints, and RLS policies. Set up admin authentication and profiles trigger.

## Checklist
- [ ] Create admins table with profiles trigger
- [ ] Create students table with unique student_id constraint
- [ ] Create clubs table with unique attendance_link and QR code storage
- [ ] Create club_memberships table with unique constraint (student + day)
- [ ] Create attendance_sessions table
- [ ] Create attendance_records table
- [ ] Create admin_notifications table
- [ ] Set up RLS policies: T1 for admin tables, T2 for public read + auth write, T3 for teacher attendance access