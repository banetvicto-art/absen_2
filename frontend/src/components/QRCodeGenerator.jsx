import { useState, useEffect, useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { QrCode, Clock, CheckCircle2 } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export const QRCodeGenerator = ({ onAttendanceUpdate, employees }) => {
  const [qrData, setQrData] = useState(null);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const generateQRCode = async () => {
    setIsGenerating(true);
    try {
      const response = await axios.post(`${API}/qr/generate`);
      const data = response.data;

      setQrData(data);
      const expiresAt = new Date(data.expires_at);
      const now = new Date();
      const remainingMs = expiresAt - now;
      const remainingSec = Math.floor(remainingMs / 1000);

      setTimeRemaining(remainingSec);

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      timerRef.current = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setQrData(null);
            toast.error("QR Code expired");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      toast.success("QR Code generated successfully!");
    } catch (error) {
      toast.error("Failed to generate QR code");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleManualValidation = async () => {
    if (!qrData || !employeeCode) {
      toast.error("Please generate QR code and enter employee code");
      return;
    }

    try {
      const response = await axios.post(`${API}/qr/validate`, {
        qr_data: qrData.qr_data,
        employee_code: employeeCode,
      });

      if (response.data.success) {
        toast.success(`Attendance recorded for ${response.data.employee_name}`);
        setQrData(null);
        setEmployeeCode("");
        setSelectedEmployee("");
        if (timerRef.current) {
          clearInterval(timerRef.current);
        }
        onAttendanceUpdate();
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Validation failed");
    }
  };

  const handleEmployeeSelect = (empCode) => {
    setSelectedEmployee(empCode);
    setEmployeeCode(empCode);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <Card className="shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-border/50">
      <CardHeader>
        <CardTitle className="text-2xl flex items-center gap-2">
          <QrCode className="h-6 w-6" />
          QR Code Generator
        </CardTitle>
        <CardDescription>
          Generate a time-limited QR code for attendance marking (Valid for 1 minute)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-col items-center justify-center p-12 border-2 border-dashed border-border rounded-xl bg-secondary/20">
          {qrData ? (
            <div className="flex flex-col items-center gap-6">
              <div className="bg-white p-4 rounded-lg shadow-sm border border-border qr-code-container" data-testid="qr-code-display">
                <QRCodeCanvas value={qrData.qr_data} size={200} level="H" />
              </div>
              <div className="text-center space-y-2">
                <div className="flex items-center justify-center gap-2">
                  <Clock className="h-5 w-5 text-muted-foreground" />
                  <span className="font-mono text-4xl font-bold text-primary" data-testid="qr-timer">
                    {formatTime(timeRemaining)}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">Time remaining</p>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-4">
              <div className="h-[200px] w-[200px] rounded-lg bg-muted flex items-center justify-center">
                <QrCode className="h-16 w-16 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground">No active QR code</p>
            </div>
          )}
        </div>

        <Button
          onClick={generateQRCode}
          disabled={isGenerating || qrData !== null}
          className="w-full h-11 bg-primary text-primary-foreground hover:bg-primary/90 transition-colors duration-200"
          data-testid="generate-qr-button"
        >
          {isGenerating ? "Generating..." : qrData ? "QR Code Active" : "Generate QR Code"}
        </Button>

        {/* Manual Validation Section */}
        {qrData && (
          <div className="space-y-4 pt-6 border-t">
            <h3 className="text-lg font-semibold">Manual Validation (Testing)</h3>
            <p className="text-sm text-muted-foreground">
              For testing purposes, you can manually validate the QR code by selecting an employee
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="employee-select">Select Employee</Label>
                <Select value={selectedEmployee} onValueChange={handleEmployeeSelect}>
                  <SelectTrigger data-testid="employee-select">
                    <SelectValue placeholder="Choose an employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.employee_code}>
                        {emp.name} ({emp.employee_code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="employee-code">Employee Code</Label>
                <Input
                  id="employee-code"
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  placeholder="Enter employee code"
                  data-testid="employee-code-input"
                />
              </div>
            </div>

            <Button
              onClick={handleManualValidation}
              className="w-full bg-green-600 hover:bg-green-700 text-white"
              data-testid="validate-button"
            >
              <CheckCircle2 className="mr-2 h-4 w-4" />
              Validate Attendance
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default QRCodeGenerator;
