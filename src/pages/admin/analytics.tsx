import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { clubService, type Club } from "@/services/clubService";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Users, Clock, TrendingUp, Calendar, Download, Award, UserCheck } from "lucide-react";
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
      <div className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              Analytics Dashboard
            </h1>
            <p className="text-muted-foreground mt-2">Comprehensive attendance insights and performance metrics</p>
          </div>
          <div className="flex gap-3 flex-wrap">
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
            <Button onClick={exportToCSV} variant="outline" className="gap-2">
              <Download className="h-4 w-4" />
              Export Data
            </Button>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-5">
          <Card className="border-2 hover:border-primary/50 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Students</CardTitle>
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Users className="h-5 w-5 text-primary" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.totalStudents}</div>
              <p className="text-xs text-muted-foreground mt-1">Enrolled in system</p>
            </CardContent>
          </Card>

          <Card className="border-2 hover:border-success/50 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Present Hours</CardTitle>
              <div className="h-10 w-10 rounded-full bg-success/10 flex items-center justify-center">
                <UserCheck className="h-5 w-5 text-success" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-success">{stats.totalHours}</div>
              <p className="text-xs text-muted-foreground mt-1">Regular attendance</p>
            </CardContent>
          </Card>

          <Card className="border-2 hover:border-primary/50 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Student Hours</CardTitle>
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Award className="h-5 w-5 text-primary" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">{stats.totalStudentHours}</div>
              <p className="text-xs text-muted-foreground mt-1">Additional credit</p>
            </CardContent>
          </Card>

          <Card className="border-2 hover:border-chart-4/50 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Attendance Rate</CardTitle>
              <div className="h-10 w-10 rounded-full bg-chart-4/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-chart-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-chart-4">{stats.attendanceRate}%</div>
              <p className="text-xs text-muted-foreground mt-1">Overall performance</p>
            </CardContent>
          </Card>

          <Card className="border-2 hover:border-chart-5/50 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Sessions</CardTitle>
              <div className="h-10 w-10 rounded-full bg-chart-5/10 flex items-center justify-center">
                <Calendar className="h-5 w-5 text-chart-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-chart-5">{stats.totalSessions}</div>
              <p className="text-xs text-muted-foreground mt-1">Sessions recorded</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-2">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-white" />
              </div>
              <div>
                <CardTitle className="text-xl">7-Day Attendance Trend</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">Daily breakdown of attendance patterns</p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-[350px] flex items-center justify-center text-muted-foreground">
                Loading chart...
              </div>
            ) : trendData.length === 0 ? (
              <div className="h-[350px] flex flex-col items-center justify-center text-muted-foreground gap-2">
                <Calendar className="h-12 w-12 opacity-20" />
                <p>No attendance data available</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={350}>
                <LineChart data={trendData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="date" 
                    stroke="hsl(var(--muted-foreground))"
                    style={{ fontSize: '12px' }}
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))"
                    style={{ fontSize: '12px' }}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: '20px' }}
                    iconType="circle"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="Present" 
                    stroke="hsl(var(--success))" 
                    strokeWidth={3}
                    dot={{ fill: "hsl(var(--success))", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="Student Hour" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={3}
                    dot={{ fill: "hsl(var(--primary))", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="Unexcused" 
                    stroke="hsl(var(--destructive))" 
                    strokeWidth={3}
                    dot={{ fill: "hsl(var(--destructive))", r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="Excused" 
                    stroke="hsl(var(--muted-foreground))" 
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={{ fill: "hsl(var(--muted-foreground))", r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {selectedClub === "all" && clubData.length > 0 && (
          <Card className="border-2">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-chart-4 to-chart-4/60 flex items-center justify-center">
                  <Award className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-xl">Club Performance Comparison</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">Hours and attendance rates across all clubs</p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={450}>
                <BarChart data={clubData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="name" 
                    stroke="hsl(var(--muted-foreground))"
                    style={{ fontSize: '12px' }}
                  />
                  <YAxis 
                    yAxisId="left" 
                    stroke="hsl(var(--muted-foreground))"
                    style={{ fontSize: '12px' }}
                  />
                  <YAxis 
                    yAxisId="right" 
                    orientation="right" 
                    stroke="hsl(var(--muted-foreground))"
                    style={{ fontSize: '12px' }}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: '20px' }}
                    iconType="square"
                  />
                  <Bar 
                    yAxisId="left" 
                    dataKey="Present Hours" 
                    fill="hsl(var(--success))" 
                    radius={[8, 8, 0, 0]}
                  />
                  <Bar 
                    yAxisId="left" 
                    dataKey="Student Hours" 
                    fill="hsl(var(--primary))" 
                    radius={[8, 8, 0, 0]}
                  />
                  <Bar 
                    yAxisId="right" 
                    dataKey="Attendance Rate" 
                    fill="hsl(var(--chart-4))" 
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
}