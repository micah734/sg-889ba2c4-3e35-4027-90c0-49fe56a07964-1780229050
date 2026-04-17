import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { clubService, type Club } from "@/services/clubService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Pencil, Trash2, QrCode, Link2, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { QRCodeSVG } from "qrcode.react";

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function ClubsPage() {
  const { toast } = useToast();
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [selectedClub, setSelectedClub] = useState<Club | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    day_of_week: "",
    start_time: "",
    end_time: "",
    time_window_minutes: 30,
  });

  useEffect(() => {
    loadClubs();
  }, []);

  const loadClubs = async () => {
    try {
      const data = await clubService.getAllClubs();
      setClubs(data);
    } catch (error) {
      console.error("Failed to load clubs:", error);
      toast({
        title: "Failed to load clubs",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setSelectedClub(null);
    setFormData({
      name: "",
      day_of_week: "",
      start_time: "",
      end_time: "",
      time_window_minutes: 30,
    });
    setFormOpen(true);
  };

  const handleEdit = (club: Club) => {
    setSelectedClub(club);
    setFormData({
      name: club.name,
      day_of_week: club.day_of_week.charAt(0).toUpperCase() + club.day_of_week.slice(1),
      start_time: club.start_time,
      end_time: club.end_time,
      time_window_minutes: club.time_window_minutes || 30,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (selectedClub) {
        await clubService.updateClub(selectedClub.id, formData);
        toast({ title: "Club updated successfully" });
      } else {
        await clubService.createClub(formData);
        toast({ title: "Club created successfully" });
      }
      loadClubs();
      setFormOpen(false);
    } catch (error) {
      toast({
        title: selectedClub ? "Update failed" : "Create failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;

    try {
      await clubService.deleteClub(deleteId);
      toast({ title: "Club deleted successfully" });
      loadClubs();
    } catch (error) {
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setDeleteId(null);
    }
  };

  const handleShowQR = (club: Club) => {
    setSelectedClub(club);
    setQrOpen(true);
  };

  const getAttendanceUrl = (club: Club) => {
    return `${window.location.origin}/attendance/${club.attendance_link}`;
  };

  const copyLink = (club: Club) => {
    navigator.clipboard.writeText(getAttendanceUrl(club));
    toast({ title: "Link copied to clipboard" });
  };

  const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Clubs</h1>
            <p className="text-muted-foreground">Manage clubs and attendance links</p>
          </div>
          <Button onClick={handleAdd}>
            <Plus className="h-4 w-4 mr-2" />
            Create Club
          </Button>
        </div>

        <Card>
          <CardContent className="pt-6">
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading clubs...</div>
            ) : clubs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No clubs found. Create a club to get started.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Day</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Window</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clubs.map((club) => (
                    <TableRow key={club.id}>
                      <TableCell className="font-medium">{club.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{capitalize(club.day_of_week)}</Badge>
                      </TableCell>
                      <TableCell>
                        {club.start_time} - {club.end_time}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{club.time_window_minutes || 30} min</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => copyLink(club)} title="Copy attendance link">
                            <Link2 className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleShowQR(club)} title="Show QR code">
                            <QrCode className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(club)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeleteId(club.id)}>
                            <Trash2 className="h-4 w-4" />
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
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedClub ? "Edit Club" : "Create Club"}</DialogTitle>
            <DialogDescription>
              {selectedClub ? "Update club information" : "Enter club details"}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Club Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Robotics Club"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="day">Day of Week</Label>
                <Select
                  value={formData.day_of_week}
                  onValueChange={(value) => setFormData({ ...formData, day_of_week: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select day" />
                  </SelectTrigger>
                  <SelectContent>
                    {DAYS_OF_WEEK.map((day) => (
                      <SelectItem key={day} value={day}>
                        {day}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start_time">Start Time</Label>
                  <Input
                    id="start_time"
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="end_time">End Time</Label>
                  <Input
                    id="end_time"
                    type="time"
                    value={formData.end_time}
                    onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="time_window">Attendance Window (minutes)</Label>
                <Input
                  id="time_window"
                  type="number"
                  min="5"
                  max="120"
                  value={formData.time_window_minutes}
                  onChange={(e) => setFormData({ ...formData, time_window_minutes: parseInt(e.target.value) })}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Teachers can mark attendance within this time window
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                {selectedClub ? "Update Club" : "Create Club"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Attendance QR Code</DialogTitle>
            <DialogDescription>
              {selectedClub?.name}
            </DialogDescription>
          </DialogHeader>

          {selectedClub && (
            <div className="space-y-4">
              <div className="flex justify-center p-6 bg-white rounded-lg">
                <QRCodeSVG
                  value={getAttendanceUrl(selectedClub)}
                  size={256}
                  level="H"
                  includeMargin={true}
                />
              </div>

              <div className="space-y-2">
                <Label>Attendance Link</Label>
                <div className="flex gap-2">
                  <Input value={getAttendanceUrl(selectedClub)} readOnly className="font-mono text-xs" />
                  <Button variant="outline" onClick={() => copyLink(selectedClub)}>
                    Copy
                  </Button>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button onClick={() => setQrOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Club</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this club? This will also remove all associated memberships and attendance records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}