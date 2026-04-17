import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Club = Tables<"clubs">;
export type ClubMembership = Tables<"club_memberships">;

export const clubService = {
  async getAllClubs() {
    const { data, error } = await supabase
      .from("clubs")
      .select("*")
      .order("day_of_week");
    
    console.log("getAllClubs:", { data, error });
    if (error) throw error;
    return data || [];
  },

  async getClubById(id: string) {
    const { data, error } = await supabase
      .from("clubs")
      .select("*")
      .eq("id", id)
      .single();
    
    console.log("getClubById:", { data, error });
    if (error) throw error;
    return data;
  },

  async getClubByLink(attendanceLink: string) {
    const { data, error } = await supabase
      .from("clubs")
      .select("*")
      .eq("attendance_link", attendanceLink)
      .single();
    
    console.log("getClubByLink:", { data, error });
    if (error) throw error;
    return data;
  },

  async createClub(club: {
    name: string;
    day_of_week: string;
    start_time: string;
    end_time: string;
    time_window_minutes?: number;
  }) {
    const attendanceLink = crypto.randomUUID();
    
    const { data, error } = await supabase
      .from("clubs")
      .insert({ 
        ...club, 
        day_of_week: club.day_of_week.toLowerCase(),
        attendance_link: attendanceLink 
      })
      .select()
      .single();
    
    console.log("createClub:", { data, error });
    if (error) throw error;
    return data;
  },

  async updateClub(id: string, updates: Partial<Club>) {
    const updateData = { ...updates };
    if (updateData.day_of_week) {
      updateData.day_of_week = updateData.day_of_week.toLowerCase();
    }
    
    const { data, error } = await supabase
      .from("clubs")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();
    
    console.log("updateClub:", { data, error });
    if (error) throw error;
    return data;
  },

  async deleteClub(id: string) {
    const { error } = await supabase
      .from("clubs")
      .delete()
      .eq("id", id);
    
    console.log("deleteClub:", { error });
    if (error) throw error;
  },

  async getClubMembers(clubId: string) {
    const { data, error } = await supabase
      .from("club_memberships")
      .select("*, students(*)")
      .eq("club_id", clubId);
    
    console.log("getClubMembers:", { data, error });
    if (error) throw error;
    return data || [];
  },

  async addMember(clubId: string, studentId: string) {
    const { data, error } = await supabase
      .from("club_memberships")
      .insert({ club_id: clubId, student_id: studentId })
      .select()
      .single();
    
    console.log("addMember:", { data, error });
    if (error) throw error;
    return data;
  },

  async removeMember(membershipId: string) {
    const { error } = await supabase
      .from("club_memberships")
      .delete()
      .eq("id", membershipId);
    
    console.log("removeMember:", { error });
    if (error) throw error;
  },
};