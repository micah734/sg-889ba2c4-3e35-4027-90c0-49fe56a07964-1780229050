import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { clubService, type Club } from "@/services/clubService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { QRCodeSVG } from "qrcode.react";
import { Plus, Pencil, Trash2, QrCode, Link2, Copy, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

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

  const downloadQR = () => {
    if (!selectedClub) return;
    
    const canvas = document.getElementById("qr-code") as HTMLCanvasElement;
    if (!canvas) return;

    const pngUrl = canvas.toDataURL("image/png");
    const downloadLink = document.createElement("a");
    downloadLink.href = pngUrl;
    downloadLink.download = `${selectedClub.name.replace(/\s+/g, "-")}-QR.png`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              Clubs
            </h1>
            <p className="text-muted-foreground mt-1">Manage clubs and attendance links</p>
          </div>
          <Button onClick={handleAdd} size="lg" className="w-full sm:w-auto">
            <Plus className="h-5 w-5 mr-2" />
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
              <>
                {/* Desktop table view */}
                <div className="hidden md:block overflow-x-auto">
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
                </div>

                {/* Mobile card view */}
                <div className="md:hidden space-y-4">
                  {clubs.map((club) => (
                    <Card key={club.id} className="overflow-hidden">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <CardTitle className="text-lg truncate">{club.name}</CardTitle>
                            <div className="flex flex-wrap gap-2 mt-2">
                              <Badge variant="outline">{capitalize(club.day_of_week)}</Badge>
                              <Badge variant="secondary">{club.time_window_minutes || 30} min</Badge>
                            </div>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mt-2">
                          {club.start_time} - {club.end_time}
                        </p>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            variant="outline"
                            size="lg"
                            onClick={() => copyLink(club)}
                            className="w-full"
                          >
                            <Copy className="h-5 w-5 mr-2" />
                            Copy Link
                          </Button>
                          <Button
                            variant="outline"
                            size="lg"
                            onClick={() => handleShowQR(club)}
                            className="w-full"
                          >
                            <QrCode className="h-5 w-5 mr-2" />
                            QR Code
                          </Button>
                          <Button
                            variant="outline"
                            size="lg"
                            onClick={() => handleEdit(club)}
                            className="w-full"
                          >
                            <Pencil className="h-5 w-5 mr-2" />
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="lg"
                            onClick={() => setDeleteId(club.id)}
                            className="w-full text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-5 w-5 mr-2" />
                            Delete
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{selectedClub ? "Edit Club" : "Create Club"}</DialogTitle>
            <DialogDescription>
              {selectedClub ? "Update club details below" : "Add a new club to the system"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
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
                required
              >
                <SelectTrigger id="day">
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
                <Label htmlFor="start">Start Time</Label>
                <Input
                  id="start"
                  type="time"
                  value={formData.start_time}
                  onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="end">End Time</Label>
                <Input
                  id="end"
                  type="time"
                  value={formData.end_time}
                  onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="window">Time Window (minutes)</Label>
              <Input
                id="window"
                type="number"
                min="0"
                value={formData.time_window_minutes}
                onChange={(e) => setFormData({ ...formData, time_window_minutes: parseInt(e.target.value) })}
                required
              />
              <p className="text-xs text-muted-foreground">
                How many minutes before/after class time teachers can submit attendance
              </p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{selectedClub ? "Update Club" : "Create Club"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* QR Code Dialog */}
      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{selectedClub?.name} - Attendance QR Code</DialogTitle>
            <DialogDescription>
              Teachers can scan this QR code to mark attendance
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <div className="flex justify-center p-8 bg-white rounded-lg border-2 border-dashed">
              {selectedClub && (
                <QRCodeSVG
                  id="qr-code"
                  value={getAttendanceUrl(selectedClub)}
                  size={280}
                  level="H"
                  includeMargin
                />
              )}
            </div>
            
            <div className="space-y-3">
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm font-medium mb-1">Attendance Link:</p>
                <p className="text-xs text-muted-foreground break-all font-mono">
                  {selectedClub && getAttendanceUrl(selectedClub)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => selectedClub && copyLink(selectedClub)}
                  className="w-full"
                >
                  <Copy className="h-5 w-5 mr-2" />
                  Copy Link
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={downloadQR}
                  className="w-full"
                >
                  <Download className="h-5 w-5 mr-2" />
                  Download QR
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQrOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this club and all associated memberships.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete Club
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}