import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { clubService, type Club } from "@/services/clubService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Download, TrendingUp, Users, Calendar, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function AnalyticsPage() {
  const { toast } = useToast();
  const [clubs, setClubs] = useState<Club[]>([]);
  const [selectedClub, setSelectedClub] = useState<string>("all");
  const [stats, setStats] = useState({
    totalStudents: 0,
    totalHours: 0,
    attendanceRate: 0,
    totalSessions: 0,
  });
  const [clubStats, setClubStats] = useState<any[]>([]);
  const [trendData, setTrendData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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
      console.error("Failed to load data:", error);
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
      const { data: allRecords } = await supabase
        .from("attendance_records")
        .select("*, attendance_sessions(*)");

      const { data: allSessions } = await supabase
        .from("attendance_sessions")
        .select("*");

      const { data: allStudents } = await supabase
        .from("students")
        .select("id");

      const totalHours = allRecords?.reduce((sum, r) => sum + (r.hours || 0), 0) || 0;
      const presentCount = allRecords?.filter((r) => r.status === "present").length || 0;
      const totalCount = allRecords?.length || 1;
      const attendanceRate = (presentCount / totalCount) * 100;

      setStats({
        totalStudents: allStudents?.length || 0,
        totalHours,
        attendanceRate,
        totalSessions: allSessions?.length || 0,
      });

      // Club-level stats
      const clubStatsPromises = clubs.map(async (club) => {
        const { data: records } = await supabase
          .from("attendance_records")
          .select("*, attendance_sessions!inner(*)")
          .eq("attendance_sessions.club_id", club.id);

        const hours = records?.reduce((sum, r) => sum + (r.hours || 0), 0) || 0;
        const present = records?.filter((r) => r.status === "present").length || 0;
        const total = records?.length || 1;
        const rate = (present / total) * 100;

        return {
          name: club.name,
          hours,
          attendanceRate: rate,
          sessions: new Set(records?.map((r) => r.session_id)).size,
        };
      });

      const clubStatsData = await Promise.all(clubStatsPromises);
      setClubStats(clubStatsData);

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

        const present = data?.filter((r) => r.status === "present").length || 0;
        const total = data?.length || 1;

        return {
          date: new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          rate: (present / total) * 100,
          present,
          total: data?.length || 0,
        };
      });

      const trendDataResult = await Promise.all(trendPromises);
      setTrendData(trendDataResult);
    } catch (error) {
      console.error("Failed to load analytics:", error);
      toast({
        title: "Failed to load analytics",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const exportCSV = async () => {
    try {
      const { data: records } = await supabase
        .from("attendance_records")
        .select("*, students(*), attendance_sessions(*, clubs(*))");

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
      a.click();
      window.URL.revokeObjectURL(url);

      toast({ title: "CSV exported successfully" });
    } catch (error) {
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
          <Button onClick={exportCSV}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
              <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalHours.toFixed(1)}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.attendanceRate.toFixed(1)}%</div>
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

        <div className="flex gap-4">
          <div className="flex-1">
            <Select value={selectedClub} onValueChange={setSelectedClub}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by club" />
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
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Attendance Trend (Last 7 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading chart...</div>
            ) : trendData.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No data available</div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="rate" stroke="hsl(var(--primary))" name="Attendance Rate (%)" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Club Performance</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading chart...</div>
            ) : clubStats.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No data available</div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={clubStats}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Bar yAxisId="left" dataKey="hours" fill="hsl(var(--chart-1))" name="Total Hours" />
                  <Bar yAxisId="right" dataKey="attendanceRate" fill="hsl(var(--chart-2))" name="Attendance Rate (%)" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}