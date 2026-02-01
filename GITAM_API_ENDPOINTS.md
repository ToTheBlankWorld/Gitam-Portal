# GITAM G-Repo API Endpoints Documentation

This document lists all known API endpoints from GITAM University's student portal (G-Repo).

## Base URLs

| Service | URL |
|---------|-----|
| Login Portal | `https://login.gitam.edu` |
| Student Portal | `https://gstudent.gitam.edu` |
| Student Photo | `https://doeresults.gitam.edu/photo/img.aspx` |
| Staff Photo | `https://gstaff.gitam.edu/img1.aspx` |
| Events Portal | `https://gevents.gitam.edu` |

---

## Authentication

### Login
- **URL**: `https://login.gitam.edu/Login.aspx`
- **Method**: POST (ASP.NET Web Forms)
- **Form Fields**:
  - `txtusername`: Registration number
  - `txtpassword`: Password
  - `__VIEWSTATE`: ASP.NET viewstate
  - `__EVENTVALIDATION`: ASP.NET event validation
  - `__VIEWSTATEGENERATOR`: ASP.NET viewstate generator
- **Response**: Sets authentication cookies on success
- **Cookies Required**: Returns `ASP.NET_SessionId` and authentication cookies

---

## Student Portal Endpoints

All endpoints below require authentication cookies from the login.

### 1. Student Profile
- **URL**: `https://gstudent.gitam.edu/Home/GetStudentData`
- **Method**: GET
- **Response**: HTML page with student details
- **Fields Available**:
  - Registration Number
  - Campus
  - College
  - Batch
  - Degree/Program
  - Branch
  - Section
  - Semester
  - Gender
  - Parent Mobile

---

### 2. Attendance

#### Get Overall Attendance
- **URL**: `https://gstudent.gitam.edu/Home/GetAttendance/`
- **Method**: GET
- **Response**: HTML page with overall attendance percentage
- **Notes**: Overall percentage stored in hidden input `#userId`

#### Get Subject-wise Attendance
- **URL**: `https://gstudent.gitam.edu/Home/GetAttendancedatachart`
- **Method**: GET
- **Parameters**: `?category=subject`
- **Response**: HTML table with columns:
  - Course Code
  - Course Name
  - Attendance Percentage (with progress bar)
- **Note**: Only returns percentage, not present/absent counts

---

### 3. Timetable
- **URL**: `https://gstudent.gitam.edu/Home/Gettimetable/`
- **Method**: GET
- **Response**: HTML table with weekly schedule
- **Structure**:
  - First row: Time slots (headers)
  - Subsequent rows: Day-wise schedule
- **Cell Format**: Each cell contains `<div>` with:
  - Course Code
  - Course Details (room, faculty, etc.)

---

### 4. Course Structure
- **URL**: `https://gstudent.gitam.edu/Home/Getcourse_structurenew/`
- **Method**: GET
- **Response**: HTML with semester-wise course listing
- **Structure**:
  - Tabs for each semester
  - Table with columns:
    - S.No
    - Course Code
    - Course Name
    - Course Type (Theory/Lab/Elective)
    - Category
    - Audit status
    - Credits

---

### 5. Academic Results

#### Grade Card List
- **URL**: `https://gstudent.gitam.edu/Home/Onlinegradecard`
- **Method**: GET
- **Response**: HTML table listing available grade cards
- **Columns**:
  - Branch
  - Semester
  - Process (Regular/Supplementary)
  - Exam Date

#### Academic Track (CGPA/SGPA)
- **URL**: `https://gstudent.gitam.edu/Home/GetAcademictrack`
- **Method**: GET
- **Response**: HTML with CGPA and semester-wise SGPA
- **Data**:
  - Overall CGPA
  - Semester-wise SGPA
  - Credits earned per semester

---

### 6. Fees
- **URL**: `https://gstudent.gitam.edu/Home/Fees`
- **Method**: GET
- **Response**: HTML tables with fee payment history
- **Categories**:
  - Tuition Fees
  - Hostel Fees (Other Fees)
  - Admission Fees (Exam Fees)
  - Placement Fees
- **Table Columns**:
  - Transaction/Challan ID
  - Payment Date
  - Amount
  - Description (varies by category)

---

### 7. Noticeboard / Announcements
- **URL**: `https://gstudent.gitam.edu/Home/GetNoticeboard`
- **Method**: GET
- **Response**: HTML with notice items
- **Fields per Notice**:
  - Date
  - Title
  - Description
  - Category (optional)
  - File attachment URL (optional)

---

### 8. Scholarships
- **URL**: `https://gstudent.gitam.edu/Home/Getscholarship/`
- **Method**: GET
- **Response**: HTML table with scholarship details
- **Fields**:
  - Scholarship Name
  - Academic Year
  - Amount
  - Status

---

### 9. Permissions
- **URL**: `https://gstudent.gitam.edu/Home/GetPermissions`
- **Method**: GET
- **Response**: HTML table with permission requests
- **Note**: Exact structure depends on available data

---

## Photo URLs

### Student Photo
- **URL**: `https://doeresults.gitam.edu/photo/img.aspx`
- **Parameters**: `?id={registrationNumber}`
- **Example**: `https://doeresults.gitam.edu/photo/img.aspx?id=2023000042`
- **Response**: JPEG image

### Staff/Faculty Photo
- **URL**: `https://gstaff.gitam.edu/img1.aspx`
- **Parameters**: `?empid={employeeId}`
- **Example**: `https://gstaff.gitam.edu/img1.aspx?empid=EMP001`
- **Response**: JPEG image
- **Note**: Requires valid employee ID

---

## Events Portal

### Event Calendar
- **URL**: `https://gevents.gitam.edu/eventcalender/`
- **Parameters**: 
  - `uid`: User identifier token
  - `type`: User type (`student`, `faculty`, etc.)
- **Example**: `https://gevents.gitam.edu/eventcalender/?uid=xxx&type=student`
- **Response**: HTML page with event listings
- **Note**: Contains event cards with registration links

---

## Response Parsing Notes

### HTML Parsing Strategy
All endpoints return HTML (not JSON). Recommended parsing approach:
1. Use Cheerio or similar HTML parser
2. Look for data tables (`<table>`)
3. Parse row by row for structured data
4. Handle missing/empty cells gracefully

### Common Patterns
- ASP.NET Web Forms structure
- Data often in `<table>` elements
- Progress bars for percentages
- Hidden inputs for metadata
- Tab-based navigation for semesters

### Authentication Handling
- Session cookies expire after ~30 minutes of inactivity
- Re-authentication required if cookies expire
- Store cookies securely (httpOnly, encrypted)

---

## API Route Mapping (GitamRepo G-Repo)

| Frontend Route | Backend Route | GITAM Endpoint |
|----------------|---------------|----------------|
| `/api/student/profile` | GET | `/Home/GetStudentData` |
| `/api/student/attendance` | GET | `/Home/GetAttendancedatachart` |
| `/api/student/timetable` | GET | `/Home/Gettimetable/` |
| `/api/student/courses` | GET | `/Home/Getcourse_structurenew/` |
| `/api/student/results` | GET | `/Home/Onlinegradecard`, `/Home/GetAcademictrack` |
| `/api/student/fees` | GET | `/Home/Fees` |
| `/api/student/notices` | GET | `/Home/GetNoticeboard` |
| `/api/student/events` | GET | `gevents.gitam.edu/eventcalender/` |

---

## Known Limitations

1. **No REST API**: All endpoints return HTML, requiring scraping
2. **No Public Documentation**: Endpoints discovered through inspection
3. **Session Management**: Cookies must be forwarded for all requests
4. **Rate Limiting**: Unknown, but excessive requests may be blocked
5. **Data Freshness**: Data updated when GITAM staff updates portal
6. **Attendance Counts**: Only percentages available, not actual counts

---

## Contributing

If you discover additional endpoints or data fields, please update this documentation.

Last Updated: January 2025
