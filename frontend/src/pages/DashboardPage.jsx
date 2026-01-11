import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { LayoutDashboard, Users, QrCode, LogOut, Clock, CheckCircle2, XCircle } from "lucide-react";
import QRCodeGenerator from "../components/QRCodeGenerator";
import AttendanceTable from "../components/AttendanceTable";
import EmployeeList from "../components/EmployeeList";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function DashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [stats, setStats] = useState({
    totalEmployees: 0,
    todayAttendance: 0,
    successRate: 100,
  });
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [employees, setEmployees] = useState([]);

  useEffect(() => {
    const token = localStorage.getItem("auth_token");
    if (!token) {
      navigate("/login");
      return;
    }
    initializeSystem();
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const initializeSystem = async () => {
    try {
      await axios.post(`${API}/init`);
    } catch (error) {
      console.error("Failed to initialize system:", error);
    }
  };

  const fetchData = async () => {
    try {
      const [attendanceRes, employeesRes] = await Promise.all([
        axios.get(`${API}/attendance`),
        axios.get(`${API}/employees`),
      ]);

      setAttendanceRecords(attendanceRes.data);
      setEmployees(employeesRes.data);

      const today = new Date().toDateString();
      const todayRecords = attendanceRes.data.filter(
        (record) => new Date(record.timestamp).toDateString() === today
      );

      setStats({
        totalEmployees: employeesRes.data.length,
        todayAttendance: todayRecords.length,
        successRate: 100,
      });
    } catch (error) {
      console.error("Failed to fetch data:", error);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("auth_token");
    toast.success("Logged out successfully");
    navigate("/login");
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <aside className="w-64 hidden md:flex flex-col border-r bg-card/50 backdrop-blur-xl">
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold text-primary">QR Attendance</h2>
          <p className="text-sm text-muted-foreground mt-1">Admin Panel</p>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <Button
            variant={activeTab === "dashboard" ? "default" : "ghost"}
            className="w-full justify-start"
            onClick={() => setActiveTab("dashboard")}
            data-testid="nav-dashboard"
          >
            <LayoutDashboard className="mr-2 h-4 w-4" />
            Dashboard
          </Button>
          <Button
            variant={activeTab === "employees" ? "default" : "ghost"}
            className="w-full justify-start"
            onClick={() => setActiveTab("employees")}
            data-testid="nav-employees"
          >
            <Users className="mr-2 h-4 w-4" />
            Employees
          </Button>
        </nav>

        <div className="p-4 border-t">
          <Button
            variant="ghost"
            className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={handleLogout}
            data-testid="logout-button"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-16 border-b flex items-center px-6 justify-between bg-background/80 backdrop-blur-md sticky top-0 z-50">
          <h1 className="text-2xl font-semibold tracking-tight text-primary">
            {activeTab === "dashboard" ? "Dashboard" : "Employee Management"}
          </h1>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              {new Date().toLocaleString()}
            </span>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          {activeTab === "dashboard" && (
            <div className="space-y-8">
              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-border/50">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold" data-testid="stat-total-employees">{stats.totalEmployees}</div>
                    <p className="text-xs text-muted-foreground mt-1">Registered in system</p>
                  </CardContent>
                </Card>

                <Card className="shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-border/50">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Today's Attendance</CardTitle>
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold" data-testid="stat-today-attendance">{stats.todayAttendance}</div>
                    <p className="text-xs text-muted-foreground mt-1">Employees checked in</p>
                  </CardContent>
                </Card>

                <Card className="shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-border/50">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
                    <QrCode className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold" data-testid="stat-success-rate">{stats.successRate}%</div>
                    <p className="text-xs text-muted-foreground mt-1">Valid scans</p>
                  </CardContent>
                </Card>
              </div>

              {/* QR Code Generator */}
              <QRCodeGenerator onAttendanceUpdate={fetchData} employees={employees} />

              {/* Attendance Table */}
              <AttendanceTable records={attendanceRecords} />
            </div>
          )}

          {activeTab === "employees" && (
            <EmployeeList employees={employees} onUpdate={fetchData} />
          )}
        </div>
      </main>
    </div>
  );
}
