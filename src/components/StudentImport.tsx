import { useState } from "react";
import { studentService } from "@/services/studentService";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Upload, FileSpreadsheet, CheckCircle, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import * as XLSX from "xlsx";

interface ImportResult {
  success: number;
  failed: number;
  errors: string[];
}

export function StudentImport({ open, onOpenChange, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const validTypes = ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"];
      if (!validTypes.includes(selectedFile.type)) {
        toast({
          title: "Invalid file type",
          description: "Please upload an Excel file (.xlsx or .xls)",
          variant: "destructive",
        });
        return;
      }
      setFile(selectedFile);
      setResult(null);
    }
  };

  const handleImport = async () => {
    if (!file) return;

    setImporting(true);
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet) as Array<{
        student_id?: string;
        name?: string;
        grade?: string;
      }>;

      const students = jsonData.map((row) => ({
        student_id: String(row.student_id || "").trim(),
        name: String(row.name || "").trim(),
        grade: String(row.grade || "").trim(),
      })).filter(s => s.student_id && s.name && s.grade);

      if (students.length === 0) {
        toast({
          title: "No valid data",
          description: "Excel file must contain columns: student_id, name, grade",
          variant: "destructive",
        });
        setImporting(false);
        return;
      }

      const errors: string[] = [];
      let successCount = 0;

      for (const student of students) {
        try {
          await studentService.createStudent(student);
          successCount++;
        } catch (error) {
          const message = error instanceof Error ? error.message : "Unknown error";
          if (message.includes("duplicate") || message.includes("unique")) {
            errors.push(`${student.student_id}: Student ID already exists`);
          } else {
            errors.push(`${student.student_id}: ${message}`);
          }
        }
      }

      setResult({
        success: successCount,
        failed: errors.length,
        errors,
      });

      if (successCount > 0) {
        toast({
          title: "Import completed",
          description: `${successCount} student${successCount !== 1 ? "s" : ""} imported successfully`,
        });
        onSuccess();
      }
    } catch (error) {
      toast({
        title: "Import failed",
        description: error instanceof Error ? error.message : "Failed to process Excel file",
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setResult(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import Students from Excel</DialogTitle>
          <DialogDescription>
            Upload an Excel file with columns: student_id, name, grade
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
            <input
              type="file"
              id="excel-upload"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
            <label htmlFor="excel-upload" className="cursor-pointer">
              <div className="flex flex-col items-center gap-2">
                {file ? (
                  <>
                    <FileSpreadsheet className="h-12 w-12 text-success" />
                    <p className="text-sm font-medium">{file.name}</p>
                    <Button variant="outline" size="sm" type="button">
                      Choose different file
                    </Button>
                  </>
                ) : (
                  <>
                    <Upload className="h-12 w-12 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      Click to upload Excel file
                    </p>
                    <p className="text-xs text-muted-foreground">
                      .xlsx or .xls format
                    </p>
                  </>
                )}
              </div>
            </label>
          </div>

          {result && (
            <div className="space-y-2">
              <Alert variant={result.success > 0 ? "default" : "destructive"}>
                <div className="flex items-start gap-2">
                  {result.success > 0 ? (
                    <CheckCircle className="h-4 w-4 text-success mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 text-destructive mt-0.5" />
                  )}
                  <div className="flex-1">
                    <AlertDescription>
                      <div className="font-medium mb-1">
                        {result.success} imported, {result.failed} failed
                      </div>
                      {result.errors.length > 0 && (
                        <div className="text-xs space-y-1 mt-2">
                          {result.errors.slice(0, 5).map((error, i) => (
                            <div key={i}>{error}</div>
                          ))}
                          {result.errors.length > 5 && (
                            <div className="text-muted-foreground">
                              ... and {result.errors.length - 5} more errors
                            </div>
                          )}
                        </div>
                      )}
                    </AlertDescription>
                  </div>
                </div>
              </Alert>
            </div>
          )}

          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={handleClose}>
              Close
            </Button>
            <Button onClick={handleImport} disabled={!file || importing}>
              {importing ? "Importing..." : "Import Students"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}