from fastapi import FastAPI, APIRouter, HTTPException, status
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import hashlib
import secrets
from passlib.context import CryptContext

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ==================== MODELS ====================

class Employee(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: str
    employee_code: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class EmployeeCreate(BaseModel):
    name: str
    email: str
    employee_code: str

class Admin(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    password_hash: str

class AdminLogin(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    success: bool
    message: str
    token: Optional[str] = None

class QRCode(BaseModel):
    model_config = ConfigDict(extra="ignore")
    qr_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    qr_data: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    expires_at: datetime
    is_used: bool = False
    used_by: Optional[str] = None
    used_at: Optional[datetime] = None

class QRGenerateResponse(BaseModel):
    qr_id: str
    qr_data: str
    expires_at: datetime

class QRValidateRequest(BaseModel):
    qr_data: str
    employee_code: str

class QRValidateResponse(BaseModel):
    success: bool
    message: str
    employee_name: Optional[str] = None
    timestamp: Optional[datetime] = None

class Attendance(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    employee_id: str
    employee_name: str
    employee_code: str
    qr_code_used: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    status: str

# ==================== HELPER FUNCTIONS ====================

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def generate_qr_data() -> str:
    """Generate unique QR data using timestamp and random string"""
    timestamp = datetime.now(timezone.utc).isoformat()
    random_string = secrets.token_urlsafe(16)
    combined = f"{timestamp}-{random_string}"
    return hashlib.sha256(combined.encode()).hexdigest()

# ==================== ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "QR Attendance System API", "version": "1.0"}

# Admin Authentication
@api_router.post("/auth/login", response_model=LoginResponse)
async def admin_login(credentials: AdminLogin):
    admin = await db.admins.find_one({"username": credentials.username}, {"_id": 0})
    
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    if not verify_password(credentials.password, admin["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )
    
    # Generate simple token (in production, use JWT)
    token = secrets.token_urlsafe(32)
    
    return LoginResponse(
        success=True,
        message="Login successful",
        token=token
    )

# Employee Management
@api_router.get("/employees", response_model=List[Employee])
async def get_employees():
    employees = await db.employees.find({}, {"_id": 0}).to_list(1000)
    for emp in employees:
        if isinstance(emp['created_at'], str):
            emp['created_at'] = datetime.fromisoformat(emp['created_at'])
    return employees

@api_router.post("/employees", response_model=Employee)
async def create_employee(employee: EmployeeCreate):
    # Check if employee code already exists
    existing = await db.employees.find_one({"employee_code": employee.employee_code})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Employee code already exists"
        )
    
    employee_obj = Employee(**employee.model_dump())
    doc = employee_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.employees.insert_one(doc)
    return employee_obj

# QR Code Management
@api_router.post("/qr/generate", response_model=QRGenerateResponse)
async def generate_qr_code():
    """Generate a new QR code valid for 1 minute"""
    qr_data = generate_qr_data()
    created_at = datetime.now(timezone.utc)
    expires_at = created_at + timedelta(minutes=1)
    
    qr_obj = QRCode(
        qr_data=qr_data,
        created_at=created_at,
        expires_at=expires_at
    )
    
    doc = qr_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['expires_at'] = doc['expires_at'].isoformat()
    if doc['used_at']:
        doc['used_at'] = doc['used_at'].isoformat()
    
    await db.qr_codes.insert_one(doc)
    
    return QRGenerateResponse(
        qr_id=qr_obj.qr_id,
        qr_data=qr_obj.qr_data,
        expires_at=qr_obj.expires_at
    )

@api_router.post("/qr/validate", response_model=QRValidateResponse)
async def validate_qr_code(request: QRValidateRequest):
    """Validate QR code from ESP32-CAM or frontend"""
    # Find the QR code
    qr_code = await db.qr_codes.find_one({"qr_data": request.qr_data}, {"_id": 0})
    
    if not qr_code:
        return QRValidateResponse(
            success=False,
            message="Invalid QR code"
        )
    
    # Convert string timestamps back to datetime
    if isinstance(qr_code['expires_at'], str):
        qr_code['expires_at'] = datetime.fromisoformat(qr_code['expires_at'])
    if isinstance(qr_code['created_at'], str):
        qr_code['created_at'] = datetime.fromisoformat(qr_code['created_at'])
    
    # Check if already used
    if qr_code['is_used']:
        return QRValidateResponse(
            success=False,
            message="QR code has already been used"
        )
    
    # Check if expired
    now = datetime.now(timezone.utc)
    if now > qr_code['expires_at']:
        return QRValidateResponse(
            success=False,
            message="QR code has expired"
        )
    
    # Find employee
    employee = await db.employees.find_one({"employee_code": request.employee_code}, {"_id": 0})
    if not employee:
        return QRValidateResponse(
            success=False,
            message="Employee not found"
        )
    
    # Mark QR code as used
    await db.qr_codes.update_one(
        {"qr_data": request.qr_data},
        {
            "$set": {
                "is_used": True,
                "used_by": employee['id'],
                "used_at": now.isoformat()
            }
        }
    )
    
    # Record attendance
    attendance = Attendance(
        employee_id=employee['id'],
        employee_name=employee['name'],
        employee_code=employee['employee_code'],
        qr_code_used=request.qr_data,
        timestamp=now,
        status="success"
    )
    
    doc = attendance.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.attendance.insert_one(doc)
    
    return QRValidateResponse(
        success=True,
        message="Attendance recorded successfully",
        employee_name=employee['name'],
        timestamp=now
    )

# Attendance Records
@api_router.get("/attendance", response_model=List[Attendance])
async def get_attendance_records():
    records = await db.attendance.find({}, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    for record in records:
        if isinstance(record['timestamp'], str):
            record['timestamp'] = datetime.fromisoformat(record['timestamp'])
    return records

# Initialize default admin (for testing)
@api_router.post("/init")
async def initialize_system():
    """Initialize system with default admin and sample employees"""
    # Check if admin exists
    existing_admin = await db.admins.find_one({"username": "admin"})
    if not existing_admin:
        admin = Admin(
            username="admin",
            password_hash=hash_password("admin123")
        )
        doc = admin.model_dump()
        await db.admins.insert_one(doc)
    
    # Check if employees exist
    employee_count = await db.employees.count_documents({})
    if employee_count == 0:
        sample_employees = [
            EmployeeCreate(name="John Doe", email="john@company.com", employee_code="EMP001"),
            EmployeeCreate(name="Jane Smith", email="jane@company.com", employee_code="EMP002"),
            EmployeeCreate(name="Mike Johnson", email="mike@company.com", employee_code="EMP003"),
        ]
        
        for emp_create in sample_employees:
            emp = Employee(**emp_create.model_dump())
            doc = emp.model_dump()
            doc['created_at'] = doc['created_at'].isoformat()
            await db.employees.insert_one(doc)
    
    return {"message": "System initialized with default admin (username: admin, password: admin123) and sample employees"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
