# QR Code-Based Employee Attendance System Documentation

## Table of Contents
1. [System Overview](#system-overview)
2. [How to Run the System](#how-to-run-the-system)
3. [How to Use the System](#how-to-use-the-system)
4. [System Workflow](#system-workflow)
5. [ESP32-CAM Integration Guide](#esp32-cam-integration-guide)
6. [API Endpoints](#api-endpoints)
7. [System Architecture](#system-architecture)
8. [Technical Specifications](#technical-specifications)

---

## System Overview

The QR Code-Based Employee Attendance System is an IoT-integrated web application that enables contactless employee attendance tracking through QR code scanning. The system follows a microservices architecture with separate frontend and backend components, designed for integration with ESP32-CAM hardware.

### Key Features
- **Time-Limited QR Codes**: Each QR code is valid for exactly 1 minute
- **Single-Use QR Codes**: Each QR code can only be used once
- **Real-Time Validation**: Backend validates QR codes instantly
- **IoT Integration**: Designed for ESP32-CAM scanner integration
- **Admin Dashboard**: Web-based interface for system management
- **Attendance Tracking**: Comprehensive attendance record management

---

## How to Run the System

### Prerequisites
- Docker (for containerized deployment)
- Node.js and Yarn (for frontend development)
- Python 3.11+ (for backend development)
- MongoDB (database)

### Backend Setup

1. **Navigate to backend directory**:
   ```bash
   cd /app/backend
   ```

2. **Install Python dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure environment variables** (`.env` file):
   ```
   MONGO_URL=mongodb://localhost:27017
   DB_NAME=attendance_system
   CORS_ORIGINS=*
   ```

4. **Start the backend server**:
   ```bash
   sudo supervisorctl restart backend
   ```
   The backend will run on `http://0.0.0.0:8001`

5. **Initialize the system** (create default admin and sample data):
   ```bash
   curl -X POST http://localhost:8001/api/init
   ```

### Frontend Setup

1. **Navigate to frontend directory**:
   ```bash
   cd /app/frontend
   ```

2. **Install dependencies**:
   ```bash
   yarn install
   ```

3. **Configure environment variables** (`.env` file):
   ```
   REACT_APP_BACKEND_URL=http://your-backend-url
   ```

4. **Start the development server**:
   ```bash
   sudo supervisorctl restart frontend
   ```
   The frontend will run on `http://localhost:3000`

### Accessing the Application

1. Open your browser and navigate to `http://localhost:3000`
2. You will be redirected to the login page
3. Use the default admin credentials:
   - **Username**: `admin`
   - **Password**: `admin123`

---

## How to Use the System

### Admin Login
1. Navigate to the login page
2. Enter admin credentials (username: `admin`, password: `admin123`)
3. Click "Login" to access the dashboard

### Generating QR Codes
1. From the dashboard, locate the "QR Code Generator" section
2. Click the "Generate QR Code" button
3. A QR code will appear with a countdown timer (1 minute)
4. The QR code can now be scanned by the ESP32-CAM or validated manually

### Manual Attendance Validation (Testing)
For testing without ESP32-CAM hardware:
1. Generate a QR code
2. In the "Manual Validation" section, select an employee from the dropdown
3. Click "Validate Attendance"
4. The system will record the attendance

### Viewing Attendance Records
1. Navigate to the "Dashboard" tab
2. Scroll to the "Attendance Records" section
3. View all attendance entries with timestamps and employee information
4. Records are automatically updated in real-time

### Managing Employees
1. Click on the "Employees" tab in the sidebar
2. View the list of all registered employees
3. To add a new employee:
   - Click "Add Employee" button
   - Fill in the employee details (Name, Email, Employee Code)
   - Click "Add Employee" to save

---

## System Workflow

### Complete Attendance Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                     QR CODE GENERATION PHASE                        │
└─────────────────────────────────────────────────────────────────────┘

1. Admin logs into the web dashboard
2. Admin clicks "Generate QR Code" button
3. Backend creates a unique QR code with:
   - Unique identifier (SHA-256 hash)
   - Creation timestamp
   - Expiration time (current time + 1 minute)
   - Status: unused
4. QR code is displayed on the dashboard with countdown timer
5. QR code is stored in MongoDB database

┌─────────────────────────────────────────────────────────────────────┐
│                     QR CODE SCANNING PHASE                          │
└─────────────────────────────────────────────────────────────────────┘

6. ESP32-CAM scans the QR code displayed on screen
7. ESP32-CAM extracts QR data and employee identification
8. ESP32-CAM sends HTTP POST request to backend API

┌─────────────────────────────────────────────────────────────────────┐
│                     VALIDATION PHASE                                │
└─────────────────────────────────────────────────────────────────────┘

9. Backend receives validation request
10. Backend performs three checks:
    a. Does the QR code exist in database?
    b. Has the QR code already been used?
    c. Is the QR code still valid (not expired)?
11. If all checks pass:
    - Mark QR code as "used" in database
    - Record employee attendance with timestamp
    - Return success response
12. If any check fails:
    - Return error response with reason

┌─────────────────────────────────────────────────────────────────────┐
│                     RESPONSE PHASE                                  │
└─────────────────────────────────────────────────────────────────────┘

13. ESP32-CAM receives JSON response
14. Display success/failure on ESP32-CAM (LED or display)
15. Admin dashboard updates automatically
16. Attendance record appears in the table
```

### QR Code Lifecycle

```
[Generated] → [Active (60s)] → [Expired/Used] → [Invalid]
     ↓              ↓                ↓              ↓
  Database      Scannable      Not Scannable   Rejected
```

---

## ESP32-CAM Integration Guide

### Hardware Requirements
- ESP32-CAM module
- USB-to-TTL programmer (for uploading code)
- Power supply (5V)
- WiFi network connection

### ESP32-CAM Communication Flow

```
┌──────────────┐        ┌──────────────┐        ┌──────────────┐
│  ESP32-CAM   │───────▶│   Backend    │───────▶│   MongoDB    │
│   Scanner    │◀───────│   FastAPI    │◀───────│   Database   │
└──────────────┘        └──────────────┘        └──────────────┘
      │                        │                        │
   Scan QR               Validate Data            Store Record
```

### ESP32-CAM Implementation Steps

1. **Setup WiFi Connection**:
   - Configure WiFi credentials in ESP32-CAM
   - Connect to the same network as backend server

2. **Initialize Camera Module**:
   - Configure camera settings for QR code detection
   - Set appropriate resolution and frame rate

3. **QR Code Scanning**:
   - Capture image frames continuously
   - Use QR code detection library (e.g., quirc)
   - Extract QR data when detected

4. **Send Validation Request**:
   - Prepare JSON payload with QR data and employee code
   - Send HTTP POST request to validation endpoint
   - Wait for response

5. **Handle Response**:
   - Parse JSON response
   - Display success/failure indicator
   - Log result for debugging

### Sample ESP32-CAM Code Structure (Conceptual)

```cpp
#include <WiFi.h>
#include <HTTPClient.h>

const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* serverUrl = "http://your-backend-url/api/qr/validate";
const char* employeeCode = "EMP001"; // Can be configured per device

void setup() {
  // Initialize WiFi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
  }
  
  // Initialize camera
  initCamera();
}

void loop() {
  // Scan for QR code
  String qrData = scanQRCode();
  
  if (qrData != "") {
    // Send validation request
    bool success = validateAttendance(qrData, employeeCode);
    
    if (success) {
      // Show success indicator (LED, display, etc.)
      showSuccess();
    } else {
      // Show failure indicator
      showFailure();
    }
    
    delay(2000); // Wait before next scan
  }
}

bool validateAttendance(String qrData, String empCode) {
  HTTPClient http;
  http.begin(serverUrl);
  http.addHeader("Content-Type", "application/json");
  
  // Prepare JSON payload
  String payload = "{\"qr_data\":\"" + qrData + "\",\"employee_code\":\"" + empCode + "\"}";
  
  // Send POST request
  int httpResponseCode = http.POST(payload);
  
  if (httpResponseCode == 200) {
    String response = http.getString();
    // Parse response JSON
    return response.indexOf("\"success\":true") > 0;
  }
  
  http.end();
  return false;
}
```

### Network Configuration

- Ensure ESP32-CAM can reach the backend server
- If using local network, use backend's local IP address
- For production, use domain name with HTTPS
- Configure firewall rules to allow ESP32-CAM traffic

---

## API Endpoints

### Authentication

#### POST `/api/auth/login`
Admin login endpoint.

**Request Body**:
```json
{
  "username": "admin",
  "password": "admin123"
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Login successful",
  "token": "generated-token-string"
}
```

**Response** (401 Unauthorized):
```json
{
  "detail": "Invalid username or password"
}
```

---

### QR Code Management

#### POST `/api/qr/generate`
Generate a new QR code valid for 1 minute.

**Request Body**: None

**Response** (200 OK):
```json
{
  "qr_id": "uuid-string",
  "qr_data": "generated-hash-string",
  "expires_at": "2025-01-15T10:30:00.000Z"
}
```

---

#### POST `/api/qr/validate`
**[ESP32-CAM ENDPOINT]** - Validate QR code and record attendance.

**Request Body**:
```json
{
  "qr_data": "generated-hash-string",
  "employee_code": "EMP001"
}
```

**Response - Success** (200 OK):
```json
{
  "success": true,
  "message": "Attendance recorded successfully",
  "employee_name": "John Doe",
  "timestamp": "2025-01-15T10:29:45.000Z"
}
```

**Response - QR Code Already Used**:
```json
{
  "success": false,
  "message": "QR code has already been used",
  "employee_name": null,
  "timestamp": null
}
```

**Response - QR Code Expired**:
```json
{
  "success": false,
  "message": "QR code has expired",
  "employee_name": null,
  "timestamp": null
}
```

**Response - Invalid Employee**:
```json
{
  "success": false,
  "message": "Employee not found",
  "employee_name": null,
  "timestamp": null
}
```

---

### Employee Management

#### GET `/api/employees`
Retrieve all employees.

**Response** (200 OK):
```json
[
  {
    "id": "uuid-string",
    "name": "John Doe",
    "email": "john@company.com",
    "employee_code": "EMP001",
    "created_at": "2025-01-15T08:00:00.000Z"
  }
]
```

---

#### POST `/api/employees`
Add a new employee.

**Request Body**:
```json
{
  "name": "Jane Smith",
  "email": "jane@company.com",
  "employee_code": "EMP002"
}
```

**Response** (200 OK):
```json
{
  "id": "generated-uuid",
  "name": "Jane Smith",
  "email": "jane@company.com",
  "employee_code": "EMP002",
  "created_at": "2025-01-15T10:00:00.000Z"
}
```

**Response** (400 Bad Request):
```json
{
  "detail": "Employee code already exists"
}
```

---

### Attendance Records

#### GET `/api/attendance`
Retrieve all attendance records (sorted by most recent first).

**Response** (200 OK):
```json
[
  {
    "id": "uuid-string",
    "employee_id": "employee-uuid",
    "employee_name": "John Doe",
    "employee_code": "EMP001",
    "qr_code_used": "qr-hash-string",
    "timestamp": "2025-01-15T10:29:45.000Z",
    "status": "success"
  }
]
```

---

### System Initialization

#### POST `/api/init`
Initialize system with default admin and sample employees.

**Request Body**: None

**Response** (200 OK):
```json
{
  "message": "System initialized with default admin (username: admin, password: admin123) and sample employees"
}
```

---

## System Architecture

### Architecture Diagram

```
┌───────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                               │
├───────────────────────────────────────────────────────────────────┤
│  ┌──────────────────┐              ┌──────────────────┐          │
│  │   Web Dashboard  │              │   ESP32-CAM      │          │
│  │   (React)        │              │   Scanner        │          │
│  └────────┬─────────┘              └────────┬─────────┘          │
└───────────┼──────────────────────────────────┼───────────────────┘
            │                                  │
            │  HTTPS/HTTP                      │  HTTP POST
            │                                  │
┌───────────┼──────────────────────────────────┼───────────────────┐
│           ▼                                  ▼                    │
│  ┌─────────────────────────────────────────────────────┐         │
│  │           BACKEND API (FastAPI)                     │         │
│  │  ┌──────────────────────────────────────────────┐  │         │
│  │  │  Authentication  │  QR Management  │  CRUD   │  │         │
│  │  └──────────────────────────────────────────────┘  │         │
│  └─────────────────────┬───────────────────────────────┘         │
│                        │                                          │
│                APPLICATION LAYER                                  │
└────────────────────────┼──────────────────────────────────────────┘
                         │
                         │  MongoDB Driver
                         │
┌────────────────────────┼──────────────────────────────────────────┐
│                        ▼                                          │
│  ┌────────────────────────────────────────────────┐              │
│  │           MongoDB Database                     │              │
│  │  ┌──────────┬────────────┬─────────────────┐  │              │
│  │  │ Admins   │ Employees  │  QR Codes       │  │              │
│  │  │          │            │                 │  │              │
│  │  └──────────┴────────────┴─────────────────┘  │              │
│  │  ┌─────────────────────────┐                  │              │
│  │  │ Attendance Records      │                  │              │
│  │  └─────────────────────────┘                  │              │
│  └────────────────────────────────────────────────┘              │
│                                                                   │
│                    DATA LAYER                                    │
└───────────────────────────────────────────────────────────────────┘
```

### Component Breakdown

**Frontend (React)**:
- Login page with authentication
- Dashboard with QR code generator
- Real-time attendance table
- Employee management interface
- Responsive design for various devices

**Backend (FastAPI)**:
- RESTful API with `/api` prefix
- JWT-based authentication (simplified token for MVP)
- QR code generation using SHA-256 hashing
- Time-based validation logic
- CORS middleware for cross-origin requests

**Database (MongoDB)**:
- Non-relational document database
- Collections:
  - `admins`: Admin user credentials
  - `employees`: Employee information
  - `qr_codes`: Generated QR codes with expiration
  - `attendance`: Attendance records

---

## Technical Specifications

### Backend Technologies
- **Framework**: FastAPI (Python)
- **Database**: MongoDB with Motor (async driver)
- **Authentication**: Passlib with bcrypt
- **QR Generation**: hashlib (SHA-256)
- **API Documentation**: Automatic OpenAPI (Swagger)

### Frontend Technologies
- **Framework**: React 19
- **UI Library**: Shadcn/UI (Radix UI components)
- **Styling**: Tailwind CSS
- **QR Display**: qrcode.react
- **HTTP Client**: Axios
- **Routing**: React Router v7
- **Notifications**: Sonner (toast)

### Security Features
- Password hashing with bcrypt
- Token-based authentication
- CORS protection
- Input validation with Pydantic
- Secure QR code generation (cryptographic hash)

### QR Code Specifications
- **Algorithm**: SHA-256 hash
- **Validity**: 60 seconds (1 minute)
- **Usage**: Single-use only
- **Format**: Hexadecimal string
- **Length**: 64 characters

### Database Schema

**Admins Collection**:
```javascript
{
  id: String (UUID),
  username: String (unique),
  password_hash: String
}
```

**Employees Collection**:
```javascript
{
  id: String (UUID),
  name: String,
  email: String,
  employee_code: String (unique),
  created_at: DateTime
}
```

**QR Codes Collection**:
```javascript
{
  qr_id: String (UUID),
  qr_data: String (SHA-256 hash),
  created_at: DateTime,
  expires_at: DateTime,
  is_used: Boolean,
  used_by: String (employee_id, nullable),
  used_at: DateTime (nullable)
}
```

**Attendance Collection**:
```javascript
{
  id: String (UUID),
  employee_id: String,
  employee_name: String,
  employee_code: String,
  qr_code_used: String,
  timestamp: DateTime,
  status: String ("success")
}
```

---

## Deployment Considerations

### Production Checklist
- [ ] Change default admin password
- [ ] Configure production MongoDB instance
- [ ] Set up HTTPS with SSL certificates
- [ ] Configure production CORS origins
- [ ] Implement JWT tokens with expiration
- [ ] Add rate limiting to prevent abuse
- [ ] Set up logging and monitoring
- [ ] Configure backup strategy for database
- [ ] Optimize QR code image size
- [ ] Test ESP32-CAM connectivity

### Environment Variables

**Backend (.env)**:
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=attendance_system
CORS_ORIGINS=https://your-frontend-domain.com
JWT_SECRET=your-secret-key
```

**Frontend (.env)**:
```
REACT_APP_BACKEND_URL=https://your-backend-domain.com
```

---

## Troubleshooting

### Common Issues

**QR Code Not Generating**:
- Check backend server is running
- Verify MongoDB connection
- Check browser console for errors

**Attendance Validation Fails**:
- Ensure QR code hasn't expired (1 minute limit)
- Check employee code is correct
- Verify QR code hasn't been used already

**ESP32-CAM Cannot Connect**:
- Check WiFi credentials
- Verify backend URL is accessible
- Check firewall settings
- Ensure correct API endpoint

**Login Fails**:
- Run `/api/init` endpoint to create default admin
- Verify credentials (admin/admin123)
- Check backend logs for errors

---

## Support and Maintenance

### System Logs
- Backend logs: `/var/log/supervisor/backend.*.log`
- Frontend logs: Browser console
- Database logs: MongoDB logs

### Monitoring
- Monitor QR code generation rate
- Track attendance success/failure ratio
- Monitor database growth
- Check API response times

---

## Conclusion

This QR Code-Based Employee Attendance System provides a complete solution for contactless attendance tracking using IoT technology. The system is designed with scalability, security, and ease of integration in mind, making it suitable for academic projects and real-world deployments.

For additional support or customization requests, please refer to the system logs or contact the system administrator.
