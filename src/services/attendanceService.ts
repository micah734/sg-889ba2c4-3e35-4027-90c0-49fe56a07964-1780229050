import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type AttendanceSession = Tables<"attendance_sessions">;
export type AttendanceRecord = Tables<"attendance_records">;

export const attendanceService = {
  async getOrCreateSession(clubId: string, sessionDate: string) {
    const { data: existing, error: checkError } = await supabase
      .from("attendance_sessions")
      .select("*")
      .eq("club_id", clubId)
      .eq("session_date", sessionDate)
      .maybeSingle();

    if (checkError) throw checkError;

    if (existing) {
      return existing;
    }

    const { data, error } = await supabase
      .from("attendance_sessions")
      .insert({ club_id: clubId, session_date: sessionDate })
      .select()
      .single();

    console.log("createSession:", { data, error });
    if (error) throw error;
    return data;
  },

  async getSessionRecords(sessionId: string) {
    const { data, error } = await supabase
      .from("attendance_records")
      .select("*, students(*)")
      .eq("session_id", sessionId);

    console.log("getSessionRecords:", { data, error });
    if (error) throw error;
    return data || [];
  },

  async submitAttendance(
    sessionId: string,
    records: Array<{
      student_id: string;
      status: "present" | "excused_absence" | "unexcused_absence" | "student_hour";
      hours?: number;
    }>
  ) {
    const { data, error } = await supabase
      .from("attendance_records")
      .insert(
        records.map((r) => ({
          session_id: sessionId,
          student_id: r.student_id,
          status: r.status,
          hours: r.hours || null,
        }))
      )
      .select();

    console.log("submitAttendance:", { data, error });
    if (error) throw error;
    return data || [];
  },

  async updateAttendanceRecord(
    recordId: string,
    updates: {
      status?: "present" | "excused_absence" | "unexcused_absence" | "student_hour";
      hours?: number | null;
      admin_override?: boolean;
    }
  ) {
    const { data, error } = await supabase
      .from("attendance_records")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", recordId)
      .select()
      .single();

    console.log("updateAttendanceRecord:", { data, error });
    if (error) throw error;
    return data;
  },

  async getAllSessions() {
    const { data, error } = await supabase
      .from("attendance_sessions")
      .select("*")
      .order("session_date", { ascending: false });

    console.log("getAllSessions:", { data, error });
    if (error) throw error;
    return data || [];
  },

  async getSessionById(sessionId: string) {
    const { data, error } = await supabase
      .from("attendance_sessions")
      .select("*, clubs(*)")
      .eq("id", sessionId)
      .single();

    console.log("getSessionById:", { data, error });
    if (error) throw error;
    return data;
  },

  async updateSession(sessionId: string, updates: { is_locked?: boolean }) {
    const { data, error } = await supabase
      .from("attendance_sessions")
      .update(updates)
      .eq("id", sessionId)
      .select()
      .single();

    console.log("updateSession:", { data, error });
    if (error) throw error;
    return data;
  },

  async toggleSessionLock(sessionId: string, isLocked: boolean) {
    return this.updateSession(sessionId, { is_locked: isLocked });
  },

  isWithinTimeWindow(
    startTime: string,
    endTime: string,
    windowMinutes: number
  ): { isWithin: boolean; message: string } {
    const now = new Date();
    const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:00`;

    const parseTime = (timeStr: string) => {
      const [hours, minutes] = timeStr.split(":").map(Number);
      return hours * 60 + minutes;
    };

    const currentMinutes = parseTime(currentTime);
    const startMinutes = parseTime(startTime);
    const endMinutes = parseTime(endTime);

    const windowStart = startMinutes - windowMinutes;
    const windowEnd = endMinutes + windowMinutes;

    if (currentMinutes >= windowStart && currentMinutes <= windowEnd) {
      return { isWithin: true, message: "Within attendance window" };
    }

    if (currentMinutes < windowStart) {
      return {
        isWithin: false,
        message: `Attendance opens at ${startTime} (${windowMinutes} minutes before class)`,
      };
    }

    return {
      isWithin: false,
      message: `Attendance closed at ${endTime} (${windowMinutes} minutes after class)`,
    };
  },
};