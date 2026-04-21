import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { clubService, type Club, type ClubMembership } from "@/services/clubService";
import { studentService, type Student } from "@/services/studentService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPlus, Trash2, Search, Users, Calendar } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";

const DAYS_OF_WEEK = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export default function MembershipsPage() {
  const { toast } = useToast();
  const [clubs, setClubs] = useState<Club[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedClub, setSelectedClub] = useState<string>("");
  const [members, setMembers] = useState<any[]>([]);
  const [availableStudents, setAvailableStudents] = useState<Student[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (selectedClub) {
      loadClubMembers();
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

  const loadClubMembers = async () => {
    if (!selectedClub) return;

    try {
      const membersData = await clubService.getClubMembers(selectedClub);
      setMembers(membersData);

      const club = clubs.find((c) => c.id === selectedClub);
      if (!club) return;

      const memberIds = membersData.map((m) => m.student_id);
      const available = students.filter((student) => !memberIds.includes(student.id));

      setAvailableStudents(available);
    } catch (error) {
      console.error("Failed to load members:", error);
      toast({
        title: "Failed to load members",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const handleAddMembers = async () => {
    if (!selectedClub || selectedStudents.length === 0) {
      toast({
        title: "No students selected",
        description: "Please select at least one student to add",
        variant: "destructive",
      });
      return;
    }

    const club = clubs.find((c) => c.id === selectedClub);
    if (!club) return;

    try {
      const results = await Promise.allSettled(
        selectedStudents.map((studentId) => clubService.addMember(selectedClub, studentId))
      );

      const successful = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.filter((r) => r.status === "rejected");

      if (successful > 0) {
        toast({
          title: "Students added successfully",
          description: `${successful} student${successful > 1 ? "s" : ""} added to ${club.name}`,
        });
      }

      if (failed.length > 0) {
        const errorMsg = failed[0].status === "rejected" ? failed[0].reason?.message : "Unknown error";
        toast({
          title: "Some students could not be added",
          description: errorMsg.includes("already assigned")
            ? "Some students are already assigned to another club on this day"
            : errorMsg,
          variant: "destructive",
        });
      }

      loadClubMembers();
      setSelectedStudents([]);
      setAddOpen(false);
    } catch (error) {
      toast({
        title: "Failed to add members",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const handleRemoveMember = async () => {
    if (!deleteId) return;

    try {
      await clubService.removeMember(deleteId);
      toast({ title: "Member removed successfully" });
      loadClubMembers();
    } catch (error) {
      toast({
        title: "Remove failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setDeleteId(null);
    }
  };

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudents((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const selectAllFiltered = () => {
    const filtered = getFilteredStudents();
    const allSelected = filtered.every((s) => selectedStudents.includes(s.id));

    if (allSelected) {
      setSelectedStudents(selectedStudents.filter((id) => !filtered.find((s) => s.id === id)));
    } else {
      const newSelections = filtered.filter((s) => !selectedStudents.includes(s.id)).map((s) => s.id);
      setSelectedStudents([...selectedStudents, ...newSelections]);
    }
  };

  const getFilteredStudents = () => {
    return availableStudents.filter(
      (student) =>
        student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.student_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.grade.toString().includes(searchQuery)
    );
  };

  const selectedClubData = clubs.find((c) => c.id === selectedClub);
  const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);
  const filteredStudents = getFilteredStudents();

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
            Club Memberships
          </h1>
          <p className="text-muted-foreground mt-2">Assign students to clubs with smart conflict detection</p>
        </div>

        <Card className="border-2">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center">
                <Calendar className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1">
                <CardTitle>Select Club</CardTitle>
                <CardDescription>Choose a club to manage its members</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Select value={selectedClub} onValueChange={setSelectedClub}>
              <SelectTrigger className="w-full max-w-md">
                <SelectValue placeholder="Select a club" />
              </SelectTrigger>
              <SelectContent>
                {clubs.map((club) => (
                  <SelectItem key={club.id} value={club.id}>
                    {club.name} - {capitalize(club.day_of_week)} ({club.start_time} - {club.end_time})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {selectedClub && selectedClubData && (
          <Card className="border-2">
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-success to-success/60 flex items-center justify-center">
                    <Users className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-xl">{selectedClubData.name} Members</CardTitle>
                    <CardDescription>
                      {members.length} student{members.length !== 1 ? "s" : ""} enrolled
                    </CardDescription>
                  </div>
                </div>
                <Button onClick={() => setAddOpen(true)} className="gap-2">
                  <UserPlus className="h-4 w-4" />
                  Add Students
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">Loading members...</div>
              ) : members.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground/20 mb-4" />
                  <p className="text-muted-foreground mb-4">No students assigned to this club yet</p>
                  <Button onClick={() => setAddOpen(true)} variant="outline" className="gap-2">
                    <UserPlus className="h-4 w-4" />
                    Add Students
                  </Button>
                </div>
              ) : (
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
                        <TableCell className="font-mono text-sm">{member.students?.student_id}</TableCell>
                        <TableCell className="font-medium">{member.students?.name}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">Grade {member.students?.grade}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteId(member.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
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

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-2xl">Add Students to {selectedClubData?.name}</DialogTitle>
            <DialogDescription>
              Select multiple students to add at once. Conflicts with other {selectedClubData?.day_of_week} clubs will be prevented.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, ID, or grade..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {filteredStudents.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                {availableStudents.length === 0
                  ? "All students are already assigned to this club"
                  : "No students found matching your search"}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={filteredStudents.length > 0 && filteredStudents.every((s) => selectedStudents.includes(s.id))}
                      onCheckedChange={selectAllFiltered}
                    />
                    <Label className="text-sm font-medium cursor-pointer" onClick={selectAllFiltered}>
                      Select all ({filteredStudents.length} students)
                    </Label>
                  </div>
                  {selectedStudents.length > 0 && (
                    <Badge variant="secondary" className="gap-1">
                      <UserPlus className="h-3 w-3" />
                      {selectedStudents.length} selected
                    </Badge>
                  )}
                </div>

                <div className="border rounded-lg overflow-auto flex-1">
                  <Table>
                    <TableHeader className="sticky top-0 bg-background z-10">
                      <TableRow>
                        <TableHead className="w-12"></TableHead>
                        <TableHead>Student ID</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Grade</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredStudents.map((student) => (
                        <TableRow
                          key={student.id}
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => toggleStudentSelection(student.id)}
                        >
                          <TableCell>
                            <Checkbox
                              checked={selectedStudents.includes(student.id)}
                              onCheckedChange={() => toggleStudentSelection(student.id)}
                            />
                          </TableCell>
                          <TableCell className="font-mono text-sm">{student.student_id}</TableCell>
                          <TableCell className="font-medium">{student.name}</TableCell>
                          <TableCell>
                            <Badge variant="outline">Grade {student.grade}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setAddOpen(false);
              setSelectedStudents([]);
              setSearchQuery("");
            }}>
              Cancel
            </Button>
            <Button onClick={handleAddMembers} disabled={selectedStudents.length === 0} className="gap-2">
              <UserPlus className="h-4 w-4" />
              Add {selectedStudents.length} Student{selectedStudents.length !== 1 ? "s" : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Student from Club?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the student from {selectedClubData?.name}. This action cannot be undone.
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