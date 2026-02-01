import axios from "axios";
import * as cheerio from "cheerio";

const GITAM_LOGIN_URL = "https://login.gitam.edu/Login.aspx";
const GSTUDENT_BASE = "https://gstudent.gitam.edu";

async function getAjaxData() {
  console.log("=== FETCHING AJAX DATA ENDPOINTS ===\n");
  
  let allCookies: string[] = [];
  
  const updateCookies = (headers: any) => {
    const newCookies = headers["set-cookie"] || [];
    newCookies.forEach((cookie: string) => {
      const cookieName = cookie.split("=")[0];
      allCookies = allCookies.filter(c => !c.startsWith(cookieName + "="));
      allCookies.push(cookie.split(";")[0]);
    });
  };
  
  const getCookieString = () => allCookies.join("; ");
  
  try {
    // Login
    console.log("Logging in...\n");
    const loginPageResponse = await axios.get(GITAM_LOGIN_URL, {
      headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36" },
    });
    
    updateCookies(loginPageResponse.headers);
    const $ = cheerio.load(loginPageResponse.data);
    
    const formData = new URLSearchParams();
    formData.append("__EVENTTARGET", "");
    formData.append("__EVENTARGUMENT", "");
    formData.append("__VIEWSTATE", $('input[name="__VIEWSTATE"]').val() as string);
    formData.append("__VIEWSTATEGENERATOR", $('input[name="__VIEWSTATEGENERATOR"]').val() as string);
    formData.append("__VIEWSTATEENCRYPTED", $('input[name="__VIEWSTATEENCRYPTED"]').val() as string || "");
    formData.append("__EVENTVALIDATION", $('input[name="__EVENTVALIDATION"]').val() as string);
    formData.append("txtusername", "2023000042");
    formData.append("password", "B@010106");
    formData.append("Submit", "Submit");
    
    const loginResponse = await axios.post(GITAM_LOGIN_URL, formData.toString(), {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Cookie": getCookieString(),
        "Referer": GITAM_LOGIN_URL,
        "User-Agent": "Mozilla/5.0",
      },
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 400,
    });
    
    updateCookies(loginResponse.headers);
    await axios.get(loginResponse.headers.location, {
      headers: { "Cookie": getCookieString(), "User-Agent": "Mozilla/5.0" },
      maxRedirects: 5,
    });
    
    console.log("✅ Logged in\n");
    
    // Test AJAX endpoints
    const ajaxEndpoints = [
      // Attendance AJAX
      { url: "/Home/GetAttendancedata", method: "POST", data: {} },
      { url: "/Home/GetAttendancedatachart", method: "POST", data: {} },
      
      // Timetable AJAX
      { url: "/Home/GetSemesterdata", method: "POST", data: { semester: "6" } },
      
      // Grade card AJAX
      { url: "/Home/getGradecard", method: "POST", data: { semester: "4", branch: "CSECS", process: "Regular" } },
      
      // Results
      { url: "/Home/getfeedetails_cdl", method: "POST", data: {} },
      { url: "/Home/Getresults_cdl", method: "POST", data: {} },
      
      // Notices
      { url: "/Home/getMoreNotices", method: "POST", data: {} },
      
      // Fee details
      { url: "/Home/gettuitionfee", method: "POST", data: {} },
      { url: "/Home/getotherfee", method: "POST", data: {} },
      { url: "/Home/getevaulfee", method: "POST", data: {} },
      
      // Permissions/Leave
      { url: "/Home/getUnderProcess", method: "POST", data: {} },
      { url: "/Home/getApproved", method: "POST", data: {} },
      { url: "/Home/getRejected", method: "POST", data: {} },
    ];
    
    for (const endpoint of ajaxEndpoints) {
      console.log(`\n=== ${endpoint.url} ===`);
      try {
        const response = await axios({
          method: endpoint.method,
          url: `${GSTUDENT_BASE}${endpoint.url}`,
          headers: {
            "Cookie": getCookieString(),
            "User-Agent": "Mozilla/5.0",
            "X-Requested-With": "XMLHttpRequest",
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          },
          data: new URLSearchParams(endpoint.data as Record<string, string>).toString(),
          validateStatus: () => true,
        });
        
        console.log(`Status: ${response.status}`);
        const contentType = response.headers["content-type"];
        console.log(`Content-Type: ${contentType}`);
        
        if (contentType?.includes("json")) {
          console.log("JSON Response:", JSON.stringify(response.data, null, 2).substring(0, 1500));
        } else if (response.data) {
          const preview = typeof response.data === "string" 
            ? response.data.substring(0, 800) 
            : JSON.stringify(response.data).substring(0, 800);
          console.log("Response:", preview);
        }
      } catch (e: any) {
        console.log(`Error: ${e.message}`);
      }
    }
    
    // Test GET endpoints for academic track / CGPA
    console.log("\n\n=== TESTING ACADEMIC TRACK / CGPA ===\n");
    
    const academicEndpoints = [
      "/Home/GetAcademictrack",
      "/Home/CDL_academic_track/",
      "/Home/Getstudent_results",
    ];
    
    for (const endpoint of academicEndpoints) {
      try {
        const response = await axios.get(`${GSTUDENT_BASE}${endpoint}`, {
          headers: {
            "Cookie": getCookieString(),
            "User-Agent": "Mozilla/5.0",
            "X-Requested-With": "XMLHttpRequest",
          },
        });
        
        if (response.data && response.data.length > 100) {
          console.log(`\n${endpoint} - ${response.data.length} bytes`);
          
          const $data = cheerio.load(response.data);
          
          // Look for CGPA/SGPA
          const text = $data.text();
          const cgpaMatch = text.match(/CGPA[:\s]*(\d+\.?\d*)/i);
          const sgpaMatch = text.match(/SGPA[:\s]*(\d+\.?\d*)/i);
          
          if (cgpaMatch) console.log(`  CGPA found: ${cgpaMatch[1]}`);
          if (sgpaMatch) console.log(`  SGPA found: ${sgpaMatch[1]}`);
          
          // Check for semester results
          $data("table").each((i, table) => {
            const headers: string[] = [];
            $data(table).find("th").each((j, th) => {
              headers.push($data(th).text().trim());
            });
            if (headers.length > 0) {
              console.log(`  Table headers: ${headers.join(" | ")}`);
            }
          });
        }
      } catch (e: any) {
        console.log(`${endpoint} error: ${e.message}`);
      }
    }
    
    // Check for faculty/mentor details endpoint
    console.log("\n\n=== TESTING FACULTY ENDPOINTS ===\n");
    
    const facultyEndpoints = [
      "/Home/Getmentor_details/",
      "/Home/GetMentordetails/", 
      "/Home/GetFacultydetails/",
      "/Home/GetCoordinatormobile",
    ];
    
    for (const endpoint of facultyEndpoints) {
      try {
        const response = await axios.get(`${GSTUDENT_BASE}${endpoint}`, {
          headers: {
            "Cookie": getCookieString(),
            "User-Agent": "Mozilla/5.0",
            "X-Requested-With": "XMLHttpRequest",
          },
          validateStatus: () => true,
        });
        
        console.log(`${endpoint} - Status: ${response.status}, Size: ${response.data?.length || 0}`);
        
        if (response.data && response.data.length > 100) {
          const $data = cheerio.load(response.data);
          
          // Look for faculty info
          const text = $data.text().replace(/\s+/g, " ").substring(0, 500);
          console.log(`  Preview: ${text}`);
        }
      } catch (e: any) {
        console.log(`${endpoint} error: ${e.message}`);
      }
    }
    
    // Test staff photo endpoint
    console.log("\n\n=== TESTING STAFF PHOTO ENDPOINT ===\n");
    
    // Try different staff IDs
    const testEmpIds = ["10001", "10002", "10003", "11111", "12345"];
    
    for (const empId of testEmpIds) {
      try {
        const response = await axios.get(`https://gstaff.gitam.edu/img1.aspx?empid=${empId}`, {
          headers: { "User-Agent": "Mozilla/5.0" },
          responseType: "arraybuffer",
          validateStatus: () => true,
        });
        
        const size = response.data?.length || 0;
        const contentType = response.headers["content-type"];
        console.log(`empid=${empId}: Status ${response.status}, Size: ${size}, Type: ${contentType}`);
      } catch (e: any) {
        console.log(`empid=${empId} error: ${e.message}`);
      }
    }
    
  } catch (error: any) {
    console.error("Error:", error.message);
  }
}

getAjaxData();
