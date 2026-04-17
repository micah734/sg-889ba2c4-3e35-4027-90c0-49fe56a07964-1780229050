import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { clubService, type Club } from "@/services/clubService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, Bell, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function NotificationsPage() {
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [filterClub, setFilterClub] = useState<string>("all");
  const [filterResolved, setFilterResolved] = useState<string>("unresolved");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [filterClub, filterResolved]);

  const loadData = async () => {
    try {
      const clubsData = await clubService.getAllClubs();
      setClubs(clubsData);
      await loadNotifications();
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

  const loadNotifications = async () => {
    try {
      let query = supabase
        .from("admin_notifications")
        .select("*, students(*), clubs(*)");

      if (filterClub !== "all") {
        query = query.eq("club_id", filterClub);
      }

      if (filterResolved === "unresolved") {
        query = query.is("resolved_at", null);
      } else if (filterResolved === "resolved") {
        query = query.not("resolved_at", "is", null);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      console.log("loadNotifications:", { data, error });
      if (error) throw error;
      
      setNotifications(data || []);
    } catch (error) {
      console.error("Failed to load notifications:", error);
      toast({
        title: "Failed to load notifications",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const handleResolve = async (notificationId: string) => {
    try {
      const { error } = await supabase
        .from("admin_notifications")
        .update({ resolved_at: new Date().toISOString() })
        .eq("id", notificationId);

      if (error) throw error;

      toast({ title: "Notification marked as resolved" });
      loadNotifications();
    } catch (error) {
      toast({
        title: "Failed to resolve notification",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  const getAbsenceBadge = (count: number) => {
    if (count >= 4) {
      return (
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          {count} Absences
        </Badge>
      );
    }
    return (
      <Badge className="gap-1 bg-warning text-warning-foreground">
        <Bell className="h-3 w-3" />
        {count} Absences
      </Badge>
    );
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Notifications</h1>
          <p className="text-muted-foreground">Track students with repeated absences</p>
        </div>

        <div className="flex gap-4">
          <div className="flex-1">
            <Select value={filterClub} onValueChange={setFilterClub}>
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
          <div className="flex-1">
            <Select value={filterResolved} onValueChange={setFilterResolved}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unresolved">Unresolved</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="all">All</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Absence Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading notifications...</div>
            ) : notifications.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <CheckCircle className="h-12 w-12 mx-auto mb-2 text-success" />
                <p className="font-medium">No notifications</p>
                <p className="text-sm">All students are in good standing</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Club</TableHead>
                    <TableHead>Absence Count</TableHead>
                    <TableHead>Last Absence</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {notifications.map((notification) => (
                    <TableRow key={notification.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{notification.students?.name}</p>
                          <p className="text-sm text-muted-foreground">{notification.students?.student_id}</p>
                        </div>
                      </TableCell>
                      <TableCell>{notification.clubs?.name}</TableCell>
                      <TableCell>{getAbsenceBadge(notification.absence_count)}</TableCell>
                      <TableCell>
                        {new Date(notification.last_absence_date).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        {notification.resolved_at ? (
                          <Badge variant="secondary">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Resolved
                          </Badge>
                        ) : (
                          <Badge variant="outline">Pending</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {!notification.resolved_at && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleResolve(notification.id)}
                          >
                            Mark Resolved
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}