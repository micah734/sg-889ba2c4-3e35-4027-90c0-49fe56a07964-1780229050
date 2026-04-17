import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { clubService, type Club } from "@/services/clubService";
import { studentService, type Student } from "@/services/studentService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { UserPlus, Trash2, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function MembershipsPage() {
  const { toast } = useToast();
  const [clubs, setClubs] = useState<Club[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedClub, setSelectedClub] = useState<string>("");
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [members, setMembers] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [removeMembershipId, setRemoveMembershipId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (selectedClub) {
      loadMembers(selectedClub);
    } else {
      setMembers([]);
    }
  }, [selectedClub]);

  const loadData = async () => {
    try {
      const [clubsData, studentsData] = await Promise.all([
        clubService.getAllClubs(),
        studentService.getAllStudents(),
      ]);
      setClubs(clubsData);
      setStudents(studentsData);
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

  const loadMembers = async (clubId: string) => {
    try {
      const data = await clubService.getClubMembers(clubId);
      setMembers(data);
    } catch (error) {
      console.error("Failed to load members:", error);
      toast({
        title: "Failed to load members",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const handleAddMember = async () => {
    if (!selectedClub || !selectedStudent) {
      toast({
        title: "Selection required",
        description: "Please select both a club and a student",
        variant: "destructive",
      });
      return;
    }

    try {
      await clubService.addMember(selectedClub, selectedStudent);
      toast({ title: "Student added to club successfully" });
      loadMembers(selectedClub);
      setSelectedStudent("");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An error occurred";
      
      if (errorMessage.includes("unique_club_per_day") || errorMessage.includes("already assigned")) {
        const club = clubs.find((c) => c.id === selectedClub);
        toast({
          title: "Student already has a club on this day",
          description: club ? `This student is already assigned to a club on ${club.day_of_week}` : "This student is already assigned to a club on this day",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Failed to add member",
          description: errorMessage,
          variant: "destructive",
        });
      }
    }
  };

  const handleRemoveMember = async () => {
    if (!removeMembershipId) return;

    try {
      await clubService.removeMember(removeMembershipId);
      toast({ title: "Student removed from club successfully" });
      if (selectedClub) {
        loadMembers(selectedClub);
      }
    } catch (error) {
      toast({
        title: "Failed to remove member",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setRemoveMembershipId(null);
    }
  };

  const filteredStudents = students.filter((student) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      student.name.toLowerCase().includes(query) ||
      student.student_id.toLowerCase().includes(query) ||
      student.grade.toLowerCase().includes(query)
    );
  });

  const selectedClubData = clubs.find((c) => c.id === selectedClub);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Club Memberships</h1>
          <p className="text-muted-foreground">Assign students to clubs (one per day)</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Add Member</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="club-select">Select Club</Label>
                <Select value={selectedClub} onValueChange={setSelectedClub}>
                  <SelectTrigger id="club-select">
                    <SelectValue placeholder="Choose a club" />
                  </SelectTrigger>
                  <SelectContent>
                    {clubs.map((club) => (
                      <SelectItem key={club.id} value={club.id}>
                        {club.name} ({club.day_of_week})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedClub && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="student-search">Search Student</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="student-search"
                        placeholder="Name, ID, or grade..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="student-select">Select Student</Label>
                    <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                      <SelectTrigger id="student-select">
                        <SelectValue placeholder="Choose a student" />
                      </SelectTrigger>
                      <SelectContent>
                        {filteredStudents.length === 0 ? (
                          <div className="p-4 text-center text-sm text-muted-foreground">
                            No students found
                          </div>
                        ) : (
                          filteredStudents.map((student) => (
                            <SelectItem key={student.id} value={student.id}>
                              {student.name} ({student.student_id}) - Grade {student.grade}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <Button onClick={handleAddMember} disabled={!selectedStudent} className="w-full">
                    <UserPlus className="h-4 w-4 mr-2" />
                    Add to Club
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                {selectedClubData ? `${selectedClubData.name} Members` : "Select a club"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!selectedClub ? (
                <div className="text-center py-8 text-muted-foreground">
                  Select a club to view and manage members
                </div>
              ) : loading ? (
                <div className="text-center py-8 text-muted-foreground">Loading members...</div>
              ) : members.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No members yet. Add students to this club.
                </div>
              ) : (
                <div className="space-y-2">
                  {members.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                    >
                      <div>
                        <p className="font-medium">{member.students?.name}</p>
                        <div className="flex gap-2 mt-1">
                          <Badge variant="outline">{member.students?.student_id}</Badge>
                          <Badge variant="secondary">Grade {member.students?.grade}</Badge>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setRemoveMembershipId(member.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {selectedClub && members.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>All Members</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="font-mono">{member.students?.student_id}</TableCell>
                      <TableCell className="font-medium">{member.students?.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">Grade {member.students?.grade}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setRemoveMembershipId(member.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      <AlertDialog open={!!removeMembershipId} onOpenChange={() => setRemoveMembershipId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this student from the club?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemoveMember} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}