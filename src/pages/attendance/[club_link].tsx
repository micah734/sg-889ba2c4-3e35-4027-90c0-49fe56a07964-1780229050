import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { clubService, type Club } from "@/services/clubService";
import { attendanceService } from "@/services/attendanceService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Calendar, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function AttendancePage() {
  const router = useRouter();
  const { club_link } = router.query;
  const { toast } = useToast();

  const [club, setClub] = useState<Club | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [attendanceData, setAttendanceData] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [timeWindowCheck, setTimeWindowCheck] = useState<{ isWithin: boolean; message: string } | null>(null);
  const [overrideTimeWindow, setOverrideTimeWindow] = useState(false);

  useEffect(() => {
    if (club_link && typeof club_link === "string") {
      loadAttendanceData(club_link);
    }
  }, [club_link]);

  const loadAttendanceData = async (link: string) => {
    try {
      const clubData = await clubService.getClubByLink(link);
      const members = await clubService.getClubMembers(clubData.id);

      setClub(clubData);
      setStudents(members);

      const today = new Date().toISOString().split("T")[0];
      const session = await attendanceService.getOrCreateSession(clubData.id, today);
      const existingRecords = await attendanceService.getSessionRecords(session.id);

      if (existingRecords.length > 0) {
        setSubmitted(true);
      }

      const timeCheck = attendanceService.isWithinTimeWindow(
        clubData.start_time,
        clubData.end_time,
        clubData.time_window_minutes || 30
      );
      setTimeWindowCheck(timeCheck);

      const initialData: Record<string, string> = {};
      members.forEach((member) => {
        initialData[member.student_id] = "present";
      });
      setAttendanceData(initialData);
    } catch (error) {
      console.error("Failed to load attendance data:", error);
      toast({
        title: "Failed to load attendance",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = (studentId: string, status: string) => {
    setAttendanceData((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const handleSubmit = async () => {
    if (!club) return;

    if (!timeWindowCheck?.isWithin && !overrideTimeWindow) {
      toast({
        title: "Outside time window",
        description: "Please check the override box to submit attendance outside the time window",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);

    try {
      const today = new Date().toISOString().split("T")[0];
      const session = await attendanceService.getOrCreateSession(club.id, today);

      const records = students.map((member) => {
        const status = attendanceData[member.student_id] as "present" | "excused_absence" | "unexcused_absence" | "student_hour";
        let hours = 0;
        
        if (status === "present") hours = 1;
        else if (status === "student_hour") hours = 1;
        
        return {
          student_id: member.student_id,
          status,
          hours: hours > 0 ? hours : undefined,
        };
      });

      await attendanceService.submitAttendance(session.id, records);

      toast({
        title: "Attendance submitted successfully",
        description: `Recorded attendance for ${students.length} students`,
      });
      setSubmitted(true);
    } catch (error) {
      console.error("Failed to submit attendance:", error);
      toast({
        title: "Submission failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/50">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">Loading attendance...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!club) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/50">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <p className="text-center text-destructive">Invalid attendance link</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/50">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center justify-center mb-4">
              <CheckCircle2 className="h-16 w-16 text-success" />
            </div>
            <CardTitle className="text-center text-2xl">Attendance Submitted</CardTitle>
            <CardDescription className="text-center">
              Attendance for {club.name} has already been submitted for today.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">
                {new Date().toLocaleDateString("en-US", { 
                  weekday: "long", 
                  year: "numeric", 
                  month: "long", 
                  day: "numeric" 
                })}
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                {students.length} students recorded
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);

  return (
    <div className="min-h-screen bg-muted/50 py-8">
      <div className="container max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl">{club.name}</CardTitle>
            <CardDescription className="text-base">
              Mark attendance for today's session
            </CardDescription>
            <div className="flex flex-wrap gap-3 pt-4">
              <Badge variant="outline" className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {capitalize(club.day_of_week)}
              </Badge>
              <Badge variant="outline" className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {club.start_time} - {club.end_time}
              </Badge>
              <Badge variant="secondary">
                {new Date().toLocaleDateString("en-US", { 
                  year: "numeric", 
                  month: "long", 
                  day: "numeric" 
                })}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {timeWindowCheck && !timeWindowCheck.isWithin && (
              <div className="bg-warning/10 border border-warning rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-warning mt-0.5" />
                  <div className="flex-1">
                    <p className="font-medium text-warning">Outside Time Window</p>
                    <p className="text-sm text-muted-foreground mt-1">{timeWindowCheck.message}</p>
                    <div className="flex items-center gap-2 mt-3">
                      <Checkbox
                        id="override"
                        checked={overrideTimeWindow}
                        onCheckedChange={(checked) => setOverrideTimeWindow(checked as boolean)}
                      />
                      <Label htmlFor="override" className="text-sm cursor-pointer">
                        Override time window and submit anyway
                      </Label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Student Roster ({students.length})</h3>
                <div className="flex gap-3 text-sm flex-wrap">
                  <span className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded-full bg-success"></div>
                    Present
                  </span>
                  <span className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded-full bg-primary"></div>
                    Student Hour
                  </span>
                  <span className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded-full bg-destructive"></div>
                    Unexcused
                  </span>
                  <span className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded-full bg-secondary"></div>
                    Excused
                  </span>
                </div>
              </div>

              {students.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No students assigned to this club yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {students.map((member) => (
                    <Card key={member.id} className="p-4">
                      <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <p className="font-medium">{member.students?.name}</p>
                            <div className="flex gap-2 mt-1">
                              <Badge variant="outline" className="text-xs">
                                {member.students?.student_id}
                              </Badge>
                              <Badge variant="secondary" className="text-xs">
                                Grade {member.students?.grade}
                              </Badge>
                            </div>
                          </div>
                        </div>
                        <RadioGroup
                          value={attendanceData[member.student_id] || "present"}
                          onValueChange={(value) => handleStatusChange(member.student_id, value)}
                          className="grid grid-cols-2 gap-3"
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="present" id={`${member.student_id}-present`} />
                            <Label
                              htmlFor={`${member.student_id}-present`}
                              className="cursor-pointer text-success font-medium"
                            >
                              Present
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="student_hour" id={`${member.student_id}-student-hour`} />
                            <Label
                              htmlFor={`${member.student_id}-student-hour`}
                              className="cursor-pointer text-primary font-medium"
                            >
                              Student Hour
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="unexcused_absence" id={`${member.student_id}-unexcused`} />
                            <Label
                              htmlFor={`${member.student_id}-unexcused`}
                              className="cursor-pointer text-destructive font-medium"
                            >
                              Unexcused
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="excused_absence" id={`${member.student_id}-excused`} />
                            <Label
                              htmlFor={`${member.student_id}-excused`}
                              className="cursor-pointer text-muted-foreground font-medium"
                            >
                              Excused
                            </Label>
                          </div>
                        </RadioGroup>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {students.length > 0 && (
              <div className="flex justify-end pt-4">
                <Button
                  onClick={handleSubmit}
                  disabled={submitting || (students.length === 0)}
                  size="lg"
                  className="px-8"
                >
                  {submitting ? "Submitting..." : "Submit Attendance"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}