---
title: Admin Dashboard & Student Management
status: todo
priority: high
type: feature
tags: [admin, frontend]
created_by: agent
created_at: 2026-04-17T13:40:09Z
position: 1
---

## Notes
Admin authentication, student Excel import with validation, student list with search/filter, and student CRUD operations.

## Checklist
- [ ] Create admin login page with Supabase auth
- [ ] Create AdminLayout with navigation (Students, Clubs, Attendance, Notifications, Analytics)
- [ ] Create StudentImport component with Excel upload (student_id, name, grade)
- [ ] Implement student_id uniqueness validation
- [ ] Create StudentList with search, filter by grade, pagination
- [ ] Create StudentForm for add/edit operations