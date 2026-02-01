# GITAM University API Documentation

## Overview
This document contains all discovered API endpoints, authentication flows, and integration details for the GITAM University student portal (My-GITAM).

## Authentication

### Login Endpoint
- **URL:** `https://login.gitam.edu/Login.aspx`
- **Method:** POST (ASP.NET WebForms)
- **Content-Type:** `application/x-www-form-urlencoded`

### Required Fields
| Field | Description | Example |
|-------|-------------|---------|
| `txtUserid` | Student Registration Number | 2023000042 |
| `txtPwd` | Student Password | ******** |
| `txtCaptcha` | CAPTCHA Text | 40213 |
| `__VIEWSTATE` | ASP.NET ViewState | (dynamic) |
| `__VIEWSTATEGENERATOR` | ViewState Generator | (dynamic) |
| `__EVENTVALIDATION` | Event Validation | (dynamic) |
| `btnSubmit` | Submit Button | LOGIN |

### Authentication Flow
1. GET login page to retrieve ViewState tokens
2. Parse CAPTCHA image or text
3. POST credentials with tokens
4. Receive session cookies on success
5. Use cookies for subsequent API calls

## Student Data Endpoints

### Student Photo
- **URL:** `https://doeresults.gitam.edu/photo/img.aspx?id={STUDENT_ID}`
- **Method:** GET
- **Returns:** JPEG image
- **Example:** `https://doeresults.gitam.edu/photo/img.aspx?id=2023000042`

### Dashboard (After Login)
- **URL:** `https://login.gitam.edu/gstudent/Dashboard.aspx`
- **Method:** GET
- **Headers:** Session cookies required

### Attendance
- **URL:** `https://login.gitam.edu/gstudent/Attendance.aspx`
- **Method:** GET
- **Returns:** HTML with attendance table

### Timetable
- **URL:** `https://login.gitam.edu/gstudent/Timetable.aspx`
- **Method:** GET
- **Returns:** HTML with timetable data

### Academic Results
- **URL:** `https://login.gitam.edu/gstudent/Results.aspx`
- **Method:** GET
- **Returns:** CGPA, SGPA, semester-wise results

### Fee Details
- **URL:** `https://login.gitam.edu/gstudent/Fees.aspx`
- **Method:** GET
- **Returns:** Payment history and pending dues

### Course Structure
- **URL:** `https://login.gitam.edu/gstudent/CourseStructure.aspx`
- **Method:** GET
- **Returns:** Semester-wise course list

### G-Learn (Courses)
- **URL:** `https://login.gitam.edu/gstudent/Courses.aspx`
- **Method:** GET
- **Returns:** Links to G-Learn courses

## Session Management

### Cookies Required
- `ASP.NET_SessionId`: Main session identifier
- `.ASPXAUTH`: Authentication token

### Session Timeout
- Default: ~10-15 minutes of inactivity
- Recommendation: Implement token refresh mechanism

## Data Parsing Strategies

### Attendance Table Structure
```html
<table class="attendance-table">
  <tr>
    <th>Course Code</th>
    <th>Course Name</th>
    <th>Total Classes</th>
    <th>Present</th>
    <th>Absent</th>
    <th>Percentage</th>
  </tr>
  <!-- data rows -->
</table>
```

### Results Table Structure
```html
<table class="results-table">
  <tr>
    <th>Semester</th>
    <th>SGPA</th>
    <th>Credits</th>
  </tr>
  <!-- semester rows -->
</table>
<div class="cgpa">CGPA: X.XX</div>
```

## Error Handling

### Common Errors
| Status | Message | Handling |
|--------|---------|----------|
| Invalid Login | "Invalid User ID or Password" | Show error, retry |
| Invalid CAPTCHA | "Invalid Captcha" | Refresh captcha, retry |
| Session Expired | Redirect to login | Auto-refresh session |
| Server Error | 500 Internal Error | Retry with backoff |

## Security Considerations

### For GitamRepo Implementation
1. **Never store plain-text passwords** - Use encrypted storage
2. **Session tokens** - Store securely in Supabase with encryption
3. **Rate limiting** - Implement to prevent abuse
4. **CAPTCHA bypass** - Use background verification or session caching
5. **Audit logging** - Track all authentication attempts

## GitamRepo-Specific Enhancements

### Cached Data Strategy
1. Cache attendance data (refresh every 6 hours)
2. Cache timetable (refresh daily)
3. Cache results (refresh weekly or on-demand)
4. Real-time sync for critical updates

### Push Notification Triggers
1. New attendance marked
2. New quiz/assignment posted
3. Results published
4. Fee payment reminder
5. Important notices

## Rate Limits (Estimated)
- Login attempts: Max 5 per minute
- Data fetch: Max 30 requests per minute
- Recommended: Batch operations where possible
