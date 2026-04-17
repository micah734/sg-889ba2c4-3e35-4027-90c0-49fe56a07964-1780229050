# Club Attendance Management System

## Vision
A streamlined web application for managing club attendance in educational institutions. Admins oversee the entire system while teachers mark attendance via public links without login. Built for speed, clarity, and reliable absence tracking.

## Design
- **Fonts:** Plus Jakarta Sans (all weights 400, 500, 600, 700)
- **Colors:**
  - `--primary: 217 91% 60%` (professional blue)
  - `--success: 142 76% 36%` (green for present)
  - `--warning: 38 92% 50%` (amber for 3-absence alerts)
  - `--destructive: 0 84% 60%` (red for 4-absence critical)
  - `--background: 0 0% 100%` (white)
  - `--foreground: 222 47% 11%` (dark blue-gray)
  - `--muted: 210 40% 96%` (light gray for tables)
  - `--accent: 217 91% 60%` (matches primary)
- **Style:** Clean data-focused interface, color-coded status badges, spacious table layouts

## Features
- Student import via Excel with unique student_id validation
- Club creation with auto-generated attendance links and QR codes
- Club membership assignment (one club per student per day)
- Teacher attendance marking via public link (time-window enforced)
- Admin override for all attendance records
- Automated absence tracking with 3/4-absence notifications
- Analytics dashboard with charts and CSV export
- Admin authentication, teacher access without login