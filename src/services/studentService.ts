import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Student = Tables<"students">;

export const studentService = {
  async getAllStudents() {
    const { data, error } = await supabase
      .from("students")
      .select("*")
      .order("name");
    
    console.log("getAllStudents:", { data, error });
    if (error) throw error;
    return data || [];
  },

  async getStudentById(id: string) {
    const { data, error } = await supabase
      .from("students")
      .select("*")
      .eq("id", id)
      .single();
    
    console.log("getStudentById:", { data, error });
    if (error) throw error;
    return data;
  },

  async createStudent(student: { student_id: string; name: string; grade: string }) {
    const { data, error } = await supabase
      .from("students")
      .insert(student)
      .select()
      .single();
    
    console.log("createStudent:", { data, error });
    if (error) throw error;
    return data;
  },

  async updateStudent(id: string, updates: Partial<Pick<Student, "name" | "grade" | "student_id">>) {
    const { data, error } = await supabase
      .from("students")
      .update(updates)
      .eq("id", id)
      .select()
      .single();
    
    console.log("updateStudent:", { data, error });
    if (error) throw error;
    return data;
  },

  async deleteStudent(id: string) {
    const { error } = await supabase
      .from("students")
      .delete()
      .eq("id", id);
    
    console.log("deleteStudent:", { error });
    if (error) throw error;
  },

  async importStudents(students: { student_id: string; name: string; grade: string }[]) {
    const { data, error } = await supabase
      .from("students")
      .insert(students)
      .select();
    
    console.log("importStudents:", { data, error });
    if (error) throw error;
    return data || [];
  },

  async searchStudents(query: string, grade?: string) {
    let queryBuilder = supabase
      .from("students")
      .select("*");

    if (query) {
      queryBuilder = queryBuilder.or(`name.ilike.%${query}%,student_id.ilike.%${query}%`);
    }

    if (grade) {
      queryBuilder = queryBuilder.eq("grade", grade);
    }

    const { data, error } = await queryBuilder.order("name");
    
    console.log("searchStudents:", { data, error });
    if (error) throw error;
    return data || [];
  },
};