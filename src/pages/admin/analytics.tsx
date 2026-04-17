import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { clubService, type Club } from "@/services/clubService";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Users, Clock, TrendingUp, Calendar, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function AnalyticsPage() {
  const { toast } = useToast();
  const [clubs, setClubs] = useState<Club[]>([]);
  const [selectedClub, setSelectedClub] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalHours: 0,
    totalStudentHours: 0,
    attendanceRate: 0,
    totalSessions: 0,
  });
  const [trendData, setTrendData] = useState<any[]>([]);
  const [clubData, setClubData] = useState<any[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (clubs.length > 0) {
      loadAnalytics();
    }
  }, [selectedClub, clubs]);

  const loadData = async () => {
    try {
      const clubsData = await clubService.getAllClubs();
      setClubs(clubsData);
    } catch (error) {
      console.error("Failed to load clubs:", error);
      toast({
        title: "Failed to load data",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadAnalytics = async () => {
    try {
      // Global stats
      const studentQuery = supabase.from("students").select("id", { count: "exact", head: true });
      
      let sessionQuery = supabase.from("attendance_sessions").select("id", { count: "exact", head: true });
      
      let recordQuery = supabase.from("attendance_records").select("status, hours");

      if (selectedClub !== "all") {
        recordQuery = recordQuery.eq("attendance_sessions.club_id", selectedClub);
        sessionQuery = sessionQuery.eq("club_id", selectedClub);
      }

      const [studentsRes, sessionsRes, recordsRes] = await Promise.all([
        studentQuery,
        sessionQuery,
        recordQuery,
      ]);

      const totalStudents = studentsRes.count || 0;
      const totalSessions = sessionsRes.count || 0;
      const records = recordsRes.data || [];

      const presentCount = records.filter((r) => r.status === "present").length;
      const studentHourCount = records.filter((r) => r.status === "student_hour").length;
      const totalHours = records
        .filter((r) => r.status === "present")
        .reduce((sum, r) => sum + (r.hours || 0), 0);
      const totalStudentHours = records
        .filter((r) => r.status === "student_hour")
        .reduce((sum, r) => sum + (r.hours || 0), 0);
      const attendanceRate = records.length > 0 
        ? ((presentCount + studentHourCount) / records.length) * 100 
        : 0;

      setStats({
        totalStudents,
        totalHours,
        totalStudentHours,
        attendanceRate: Math.round(attendanceRate * 10) / 10,
        totalSessions,
      });

      // Trend data (last 7 days)
      const dates = Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return d.toISOString().split("T")[0];
      });

      const trendPromises = dates.map(async (date) => {
        let query = supabase
          .from("attendance_records")
          .select("*, attendance_sessions!inner(*)")
          .eq("attendance_sessions.session_date", date);

        if (selectedClub !== "all") {
          query = query.eq("attendance_sessions.club_id", selectedClub);
        }

        const { data } = await query;
        const records = data || [];
        
        const present = records.filter((r) => r.status === "present").length;
        const studentHour = records.filter((r) => r.status === "student_hour").length;
        const unexcused = records.filter((r) => r.status === "unexcused_absence").length;
        const excused = records.filter((r) => r.status === "excused_absence").length;

        return {
          date: new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          Present: present,
          "Student Hour": studentHour,
          Unexcused: unexcused,
          Excused: excused,
        };
      });

      const trend = await Promise.all(trendPromises);
      setTrendData(trend);

      // Club performance data
      if (selectedClub === "all") {
        const clubPerformance = await Promise.all(
          clubs.map(async (club) => {
            const { data } = await supabase
              .from("attendance_records")
              .select("*, attendance_sessions!inner(*)")
              .eq("attendance_sessions.club_id", club.id);

            const clubRecords = data || [];
            const presentCount = clubRecords.filter((r) => r.status === "present").length;
            const studentHourCount = clubRecords.filter((r) => r.status === "student_hour").length;
            const totalPresent = clubRecords
              .filter((r) => r.status === "present")
              .reduce((sum, r) => sum + (r.hours || 0), 0);
            const totalStudentHr = clubRecords
              .filter((r) => r.status === "student_hour")
              .reduce((sum, r) => sum + (r.hours || 0), 0);
            const rate = clubRecords.length > 0 
              ? ((presentCount + studentHourCount) / clubRecords.length) * 100 
              : 0;

            return {
              name: club.name.length > 20 ? club.name.substring(0, 20) + "..." : club.name,
              "Present Hours": totalPresent,
              "Student Hours": totalStudentHr,
              "Attendance Rate": Math.round(rate),
            };
          })
        );
        setClubData(clubPerformance);
      } else {
        setClubData([]);
      }
    } catch (error) {
      console.error("Failed to load analytics:", error);
      toast({
        title: "Failed to load analytics",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const exportToCSV = async () => {
    try {
      let query = supabase
        .from("attendance_records")
        .select("*, attendance_sessions!inner(session_date, clubs!inner(name)), students!inner(student_id, name, grade)");

      if (selectedClub !== "all") {
        query = query.eq("attendance_sessions.club_id", selectedClub);
      }

      const { data: records } = await query;

      if (!records || records.length === 0) {
        toast({
          title: "No data to export",
          variant: "destructive",
        });
        return;
      }

      const csv = [
        ["Date", "Club", "Student ID", "Student Name", "Grade", "Status", "Hours", "Admin Override"].join(","),
        ...records.map((r) =>
          [
            r.attendance_sessions?.session_date,
            r.attendance_sessions?.clubs?.name,
            r.students?.student_id,
            r.students?.name,
            r.students?.grade,
            r.status,
            r.hours || 0,
            r.admin_override ? "Yes" : "No",
          ].join(",")
        ),
      ].join("\n");

      const blob = new Blob([csv], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance-export-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast({ title: "Data exported successfully" });
    } catch (error) {
      console.error("Failed to export data:", error);
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Analytics</h1>
            <p className="text-muted-foreground">Attendance insights and trends</p>
          </div>
          <div className="flex gap-3">
            <Select value={selectedClub} onValueChange={setSelectedClub}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Select club" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Clubs</SelectItem>
                {clubs.map((club) => (
                  <SelectItem key={club.id} value={club.id}>
                    {club.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={exportToCSV} variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalStudents}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Present Hours</CardTitle>
              <Clock className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalHours}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Student Hours</CardTitle>
              <Clock className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalStudentHours}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.attendanceRate}%</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalSessions}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>7-Day Attendance Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                Loading chart...
              </div>
            ) : trendData.length === 0 ? (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No attendance data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="Present" stroke="hsl(var(--success))" strokeWidth={2} />
                  <Line type="monotone" dataKey="Student Hour" stroke="hsl(var(--primary))" strokeWidth={2} />
                  <Line type="monotone" dataKey="Unexcused" stroke="hsl(var(--destructive))" strokeWidth={2} />
                  <Line type="monotone" dataKey="Excused" stroke="hsl(var(--muted-foreground))" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {selectedClub === "all" && clubData.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Club Performance Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={clubData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Bar yAxisId="left" dataKey="Present Hours" fill="hsl(var(--success))" />
                  <Bar yAxisId="left" dataKey="Student Hours" fill="hsl(var(--primary))" />
                  <Bar yAxisId="right" dataKey="Attendance Rate" fill="hsl(var(--chart-4))" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
}