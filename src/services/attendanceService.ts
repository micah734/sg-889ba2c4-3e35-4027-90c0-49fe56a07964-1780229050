import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type AttendanceSession = Tables<"attendance_sessions">;
export type AttendanceRecord = Tables<"attendance_records">;

export const attendanceService = {
  async getOrCreateSession(clubId: string, sessionDate: string) {
    const { data: existing, error: fetchError } = await supabase
      .from("attendance_sessions")
      .select("*")
      .eq("club_id", clubId)
      .eq("session_date", sessionDate)
      .maybeSingle();

    console.log("getOrCreateSession - fetch:", { existing, fetchError });

    if (existing) return existing;

    const { data, error } = await supabase
      .from("attendance_sessions")
      .insert({
        club_id: clubId,
        session_date: sessionDate,
        is_locked: false,
      })
      .select()
      .single();

    console.log("getOrCreateSession - create:", { data, error });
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
      status: "present" | "excused" | "unexcused";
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
      status?: "present" | "excused" | "unexcused";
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
      .select("*, clubs(*)")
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
    const { data, error } = await supabase
      .from("attendance_sessions")
      .update({ is_locked: isLocked })
      .eq("id", sessionId)
      .select()
      .single();

    console.log("toggleSessionLock:", { data, error });
    if (error) throw error;
    return data;
  },

  isWithinTimeWindow(
    clubStartTime: string,
    clubEndTime: string,
    windowMinutes: number
  ): { isWithin: boolean; message: string } {
    const now = new Date();
    const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;

    const [startHour, startMin] = clubStartTime.split(":").map(Number);
    const [endHour, endMin] = clubEndTime.split(":").map(Number);

    const startDate = new Date(now);
    startDate.setHours(startHour, startMin, 0, 0);

    const endDate = new Date(now);
    endDate.setHours(endHour, endMin, 0, 0);

    const windowStart = new Date(startDate.getTime() - windowMinutes * 60000);
    const windowEnd = new Date(endDate.getTime() + windowMinutes * 60000);

    const isWithin = now >= windowStart && now <= windowEnd;

    if (now < windowStart) {
      return {
        isWithin: false,
        message: `Attendance window opens at ${windowStart.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
      };
    }

    if (now > windowEnd) {
      return {
        isWithin: false,
        message: `Attendance window closed at ${windowEnd.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
      };
    }

    return { isWithin: true, message: "Within attendance window" };
  },
};