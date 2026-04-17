import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { attendanceService } from "@/services/attendanceService";
import { clubService, type Club } from "@/services/clubService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar, Pencil, Lock, Unlock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function AttendancePage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<any[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [selectedSession, setSelectedSession] = useState<any>(null);
  const [records, setRecords] = useState<any[]>([]);
  const [editRecord, setEditRecord] = useState<any>(null);
  const [editFormData, setEditFormData] = useState({
    status: "present",
    hours: 1,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [sessionsData, clubsData] = await Promise.all([
        attendanceService.getAllSessions(),
        clubService.getAllClubs(),
      ]);
      setSessions(sessionsData);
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

  const loadSessionRecords = async (sessionId: string) => {
    try {
      const data = await attendanceService.getSessionRecords(sessionId);
      setRecords(data);
    } catch (error) {
      console.error("Failed to load records:", error);
      toast({
        title: "Failed to load records",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const handleViewSession = async (session: any) => {
    setSelectedSession(session);
    await loadSessionRecords(session.id);
  };

  const handleEditRecord = (record: any) => {
    setEditRecord(record);
    setEditFormData({
      status: record.status,
      hours: record.hours || 1,
    });
  };

  const handleUpdateRecord = async () => {
    if (!editRecord) return;

    try {
      const updates: any = {
        status: editFormData.status as "present" | "excused_absence" | "unexcused_absence" | "student_hour",
        admin_override: true,
      };

      if (editFormData.status === "present" || editFormData.status === "student_hour") {
        updates.hours = editFormData.hours;
      } else {
        updates.hours = null;
      }

      await attendanceService.updateAttendanceRecord(editRecord.id, updates);

      toast({ title: "Attendance record updated successfully" });
      
      if (selectedSession) {
        await loadSessionRecords(selectedSession.id);
      }
      
      setEditRecord(null);
    } catch (error) {
      toast({
        title: "Update failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const handleToggleLock = async (session: any) => {
    try {
      await attendanceService.updateSession(session.id, {
        is_locked: !session.is_locked,
      });

      toast({
        title: session.is_locked ? "Session unlocked" : "Session locked",
      });

      loadData();
      if (selectedSession?.id === session.id) {
        setSelectedSession({ ...session, is_locked: !session.is_locked });
      }
    } catch (error) {
      toast({
        title: "Failed to update session",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const getClubName = (clubId: string) => {
    const club = clubs.find((c) => c.id === clubId);
    return club?.name || "Unknown Club";
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      present: { variant: "default", className: "bg-success text-success-foreground" },
      student_hour: { variant: "default", className: "bg-primary text-primary-foreground" },
      excused_absence: { variant: "secondary", className: "" },
      unexcused_absence: { variant: "destructive", className: "" },
    };
    const config = variants[status] || variants.present;
    
    const labels: Record<string, string> = {
      present: "Present",
      student_hour: "Student Hour",
      excused_absence: "Excused",
      unexcused_absence: "Unexcused",
    };
    
    return <Badge {...config}>{labels[status] || status}</Badge>;
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Attendance Management</h1>
          <p className="text-muted-foreground">View and edit all attendance sessions</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>All Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading sessions...</div>
            ) : sessions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No attendance sessions yet
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Club</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          {new Date(session.session_date).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>{getClubName(session.club_id)}</TableCell>
                      <TableCell>
                        {session.is_locked ? (
                          <Badge variant="outline">
                            <Lock className="h-3 w-3 mr-1" />
                            Locked
                          </Badge>
                        ) : (
                          <Badge variant="secondary">
                            <Unlock className="h-3 w-3 mr-1" />
                            Open
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewSession(session)}
                          >
                            View Records
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleLock(session)}
                          >
                            {session.is_locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {selectedSession && (
          <Card>
            <CardHeader>
              <CardTitle>
                {getClubName(selectedSession.club_id)} - {new Date(selectedSession.session_date).toLocaleDateString()}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {records.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No records found</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Hours</TableHead>
                      <TableHead>Override</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-mono">{record.students?.student_id}</TableCell>
                        <TableCell className="font-medium">{record.students?.name}</TableCell>
                        <TableCell>{getStatusBadge(record.status)}</TableCell>
                        <TableCell>{record.hours || "-"}</TableCell>
                        <TableCell>
                          {record.admin_override && <Badge variant="outline">Admin</Badge>}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditRecord(record)}
                            disabled={selectedSession.is_locked}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={!!editRecord} onOpenChange={() => setEditRecord(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Attendance Record</DialogTitle>
            <DialogDescription>
              Update attendance for {editRecord?.students?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select
                value={editFormData.status}
                onValueChange={(value) => setEditFormData({ ...editFormData, status: value })}
              >
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="present">Present</SelectItem>
                  <SelectItem value="student_hour">Student Hour</SelectItem>
                  <SelectItem value="excused_absence">Excused Absence</SelectItem>
                  <SelectItem value="unexcused_absence">Unexcused Absence</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {(editFormData.status === "present" || editFormData.status === "student_hour") && (
              <div className="space-y-2">
                <Label htmlFor="hours">Hours</Label>
                <Input
                  id="hours"
                  type="number"
                  min="0"
                  step="0.5"
                  value={editFormData.hours}
                  onChange={(e) => setEditFormData({ ...editFormData, hours: parseFloat(e.target.value) })}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRecord(null)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateRecord}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}