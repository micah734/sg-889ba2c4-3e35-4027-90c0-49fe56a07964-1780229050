-- Create students table with unique student_id
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  grade TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create clubs table with unique attendance links
CREATE TABLE clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  day_of_week TEXT NOT NULL CHECK (day_of_week IN ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  attendance_link TEXT UNIQUE NOT NULL,
  qr_code_url TEXT,
  time_window_minutes INTEGER DEFAULT 30,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create club_memberships table (one club per student per day)
CREATE TABLE club_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(student_id, club_id)
);

-- Create attendance_sessions table
CREATE TABLE attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  is_locked BOOLEAN DEFAULT FALSE,
  submitted_at TIMESTAMP WITH TIME ZONE,
  submitted_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(club_id, session_date)
);

-- Create attendance_records table
CREATE TABLE attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('present', 'excused_absence', 'unexcused_absence')),
  hours NUMERIC(4,2) DEFAULT 0,
  admin_override BOOLEAN DEFAULT FALSE,
  admin_id UUID REFERENCES profiles(id),
  override_timestamp TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(session_id, student_id)
);

-- Create admin_notifications table
CREATE TABLE admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  absence_count INTEGER NOT NULL CHECK (absence_count IN (3, 4)),
  is_resolved BOOLEAN DEFAULT FALSE,
  resolved_by UUID REFERENCES profiles(id),
  resolved_at TIMESTAMP WITH TIME ZONE,
  last_absence_date DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Function to enforce one club per student per day
CREATE OR REPLACE FUNCTION check_one_club_per_day()
RETURNS TRIGGER AS $$
DECLARE
  existing_day TEXT;
  new_day TEXT;
BEGIN
  -- Get the day of week for the new club
  SELECT day_of_week INTO new_day
  FROM clubs
  WHERE id = NEW.club_id;

  -- Check if student already has a club on this day
  SELECT c.day_of_week INTO existing_day
  FROM club_memberships cm
  JOIN clubs c ON cm.club_id = c.id
  WHERE cm.student_id = NEW.student_id
    AND c.day_of_week = new_day
    AND cm.id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

  IF existing_day IS NOT NULL THEN
    RAISE EXCEPTION 'Student already assigned to a club on %', new_day;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for club membership validation
CREATE TRIGGER trigger_check_one_club_per_day
BEFORE INSERT OR UPDATE ON club_memberships
FOR EACH ROW
EXECUTE FUNCTION check_one_club_per_day();

-- Enable RLS on all tables
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE club_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_notifications ENABLE ROW LEVEL SECURITY;

-- T2 policies for students (public read, auth write)
CREATE POLICY "public_read_students" ON students FOR SELECT USING (true);
CREATE POLICY "auth_insert_students" ON students FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "auth_update_students" ON students FOR UPDATE USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_delete_students" ON students FOR DELETE USING (auth.uid() IS NOT NULL);

-- T2 policies for clubs (public read, auth write)
CREATE POLICY "public_read_clubs" ON clubs FOR SELECT USING (true);
CREATE POLICY "auth_insert_clubs" ON clubs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "auth_update_clubs" ON clubs FOR UPDATE USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_delete_clubs" ON clubs FOR DELETE USING (auth.uid() IS NOT NULL);

-- T2 policies for club_memberships
CREATE POLICY "public_read_memberships" ON club_memberships FOR SELECT USING (true);
CREATE POLICY "auth_insert_memberships" ON club_memberships FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "auth_delete_memberships" ON club_memberships FOR DELETE USING (auth.uid() IS NOT NULL);

-- T3 policies for attendance_sessions (anon can create, public read)
CREATE POLICY "public_read_sessions" ON attendance_sessions FOR SELECT USING (true);
CREATE POLICY "anon_insert_sessions" ON attendance_sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "auth_update_sessions" ON attendance_sessions FOR UPDATE USING (auth.uid() IS NOT NULL);

-- T3 policies for attendance_records (anon can create for teacher access)
CREATE POLICY "public_read_records" ON attendance_records FOR SELECT USING (true);
CREATE POLICY "anon_insert_records" ON attendance_records FOR INSERT WITH CHECK (true);
CREATE POLICY "auth_update_records" ON attendance_records FOR UPDATE USING (auth.uid() IS NOT NULL);

-- T1 policies for admin_notifications (admin only)
CREATE POLICY "auth_read_notifications" ON admin_notifications FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_update_notifications" ON admin_notifications FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Function to track absences and create notifications
CREATE OR REPLACE FUNCTION track_unexcused_absences()
RETURNS TRIGGER AS $$
DECLARE
  absence_count INTEGER;
  club_id_var UUID;
  last_absence_date_var DATE;
BEGIN
  -- Only process if status is unexcused_absence
  IF NEW.status = 'unexcused_absence' THEN
    -- Get club_id from session
    SELECT as_table.club_id INTO club_id_var
    FROM attendance_sessions as_table
    WHERE as_table.id = NEW.session_id;

    -- Count total unexcused absences for this student in this club
    SELECT COUNT(*) INTO absence_count
    FROM attendance_records ar
    JOIN attendance_sessions ases ON ar.session_id = ases.id
    WHERE ar.student_id = NEW.student_id
      AND ases.club_id = club_id_var
      AND ar.status = 'unexcused_absence';

    -- Get the latest absence date
    SELECT MAX(ases.session_date) INTO last_absence_date_var
    FROM attendance_records ar
    JOIN attendance_sessions ases ON ar.session_id = ases.id
    WHERE ar.student_id = NEW.student_id
      AND ases.club_id = club_id_var
      AND ar.status = 'unexcused_absence';

    -- Create notification if threshold reached (3 or 4)
    IF absence_count IN (3, 4) THEN
      INSERT INTO admin_notifications (student_id, club_id, absence_count, last_absence_date)
      VALUES (NEW.student_id, club_id_var, absence_count, last_absence_date_var)
      ON CONFLICT DO NOTHING;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for absence tracking
CREATE TRIGGER trigger_track_absences
AFTER INSERT OR UPDATE ON attendance_records
FOR EACH ROW
EXECUTE FUNCTION track_unexcused_absences();