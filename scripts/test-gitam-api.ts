/**
 * Test script for GITAM API endpoints
 * Run with: npx tsx scripts/test-gitam-api.ts
 */

import axios from "axios";
import * as cheerio from "cheerio";
import * as fs from "fs";

// Test credentials
const TEST_USER_ID = "2023000042";
const TEST_PASSWORD = "B@010106";

// Base URLs
const GITAM_LOGIN_URL = "https://login.gitam.edu/Login.aspx";
const GSTUDENT_BASE = "https://gstudent.gitam.edu";

// Store cookies after login
let sessionCookies: string[] = [];

// Cookie Manager
class CookieManager {
  private cookies: string[] = [];

  updateFromHeaders(headers: Record<string, unknown>) {
    const newCookies = (headers["set-cookie"] as string[]) || [];
    newCookies.forEach((cookie: string) => {
      const cookieName = cookie.split("=")[0];
      this.cookies = this.cookies.filter(c => !c.startsWith(cookieName + "="));
      this.cookies.push(cookie.split(";")[0]);
    });
  }

  getCookieString(): string {
    return this.cookies.join("; ");
  }

  getCookies(): string[] {
    return [...this.cookies];
  }
}

// Login to GITAM
async function login(): Promise<boolean> {
  const cookieManager = new CookieManager();
  
  console.log("\n=== STEP 1: Login to GITAM ===");
  console.log(`User ID: ${TEST_USER_ID}`);
  
  try {
    // Get login page
    console.log("Fetching login page...");
    const loginPageResponse = await axios.get(GITAM_LOGIN_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      },
    });
    cookieManager.updateFromHeaders(loginPageResponse.headers);
    
    const $ = cheerio.load(loginPageResponse.data);
    const viewState = $('input[name="__VIEWSTATE"]').val() as string;
    const viewStateGenerator = $('input[name="__VIEWSTATEGENERATOR"]').val() as string;
    const viewStateEncrypted = $('input[name="__VIEWSTATEENCRYPTED"]').val() as string;
    const eventValidation = $('input[name="__EVENTVALIDATION"]').val() as string;

    if (!viewState) {
      console.error("❌ Failed to get ViewState from login page");
      return false;
    }
    console.log("✓ Got ViewState tokens");

    // Submit login
    console.log("Submitting login form...");
    const formData = new URLSearchParams();
    formData.append("__EVENTTARGET", "");
    formData.append("__EVENTARGUMENT", "");
    formData.append("__VIEWSTATE", viewState);
    formData.append("__VIEWSTATEGENERATOR", viewStateGenerator);
    formData.append("__VIEWSTATEENCRYPTED", viewStateEncrypted || "");
    formData.append("__EVENTVALIDATION", eventValidation);
    formData.append("txtusername", TEST_USER_ID);
    formData.append("password", TEST_PASSWORD);
    formData.append("Submit", "Submit");

    const loginResponse = await axios.post(GITAM_LOGIN_URL, formData.toString(), {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        "Cookie": cookieManager.getCookieString(),
        "Referer": GITAM_LOGIN_URL,
      },
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 400,
    });

    cookieManager.updateFromHeaders(loginResponse.headers);
    const redirectUrl = loginResponse.headers.location;

    if (loginResponse.status === 302 && redirectUrl?.includes("gstudent.gitam.edu")) {
      console.log("✓ Login successful - redirecting to:", redirectUrl);
      
      // Follow redirect to get session
      const dashboardResponse = await axios.get(redirectUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0",
          "Cookie": cookieManager.getCookieString(),
        },
        maxRedirects: 5,
      });
      cookieManager.updateFromHeaders(dashboardResponse.headers);
      
      sessionCookies = cookieManager.getCookies();
      console.log("✓ Session cookies obtained:", sessionCookies.length, "cookies");
      return true;
    } else {
      console.error("❌ Login failed - status:", loginResponse.status);
      return false;
    }
  } catch (error) {
    console.error("❌ Login error:", error);
    return false;
  }
}

// Create HTTP client with session cookies
function createClient() {
  return axios.create({
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      "Cookie": sessionCookies.join("; "),
    },
  });
}

// Test Attendance endpoint - uses AJAX endpoint that returns HTML table
async function testAttendance(): Promise<void> {
  console.log("\n=== STEP 2: Test Attendance ===");
  
  try {
    const client = createClient();
    
    // First get the main page to get overall percentage
    const mainResponse = await client.get(`${GSTUDENT_BASE}/Home/GetAttendance/`);
    const $main = cheerio.load(mainResponse.data);
    const overallPercentage = $main('input#userId').val() as string;
    console.log("Overall percentage:", overallPercentage);
    
    // Now fetch the actual attendance data from AJAX endpoint
    const response = await client.get(`${GSTUDENT_BASE}/Home/GetAttendancedatachart`, {
      params: { category: 'subject' }
    });
    
    console.log("Response status:", response.status);
    console.log("Response size:", response.data.length, "chars");
    
    // Save raw HTML for debugging
    fs.writeFileSync("/tmp/gitam-attendance-data.html", response.data);
    console.log("✓ Saved raw HTML to /tmp/gitam-attendance-data.html");
    
    const $ = cheerio.load(response.data);
    
    // Find the table
    const tables = $("table");
    console.log("Found", tables.length, "tables");
    
    // Parse attendance records - table has 3 columns: Course code | Course name | Percentage
    const records: any[] = [];
    
    $("table tbody tr, table tr").each((i, row) => {
      const cells = $(row).find("td");
      if (cells.length >= 3) {
        const code = $(cells[0]).text().trim();
        const name = $(cells[1]).text().trim();
        // Percentage cell contains span with XX% and progress bar
        const percentageText = $(cells[2]).find("span").text().trim() || $(cells[2]).text().trim();
        const percentage = percentageText.replace('%', '');
        // Also get value from progress bar
        const progressValue = $(cells[2]).find("progress").attr("value");
        
        if (code.match(/^[A-Z]{4}\d{4}/)) {
          records.push({ code, name, percentage: progressValue || percentage });
        }
      }
    });
    
    console.log("Valid course records:", records.length);
    
    if (records.length > 0) {
      console.log("\n✓ ATTENDANCE DATA:");
      records.forEach(r => {
        console.log(`  ${r.code}: ${r.name} - ${r.percentage}%`);
      });
    }
    
  } catch (error) {
    console.error("❌ Attendance test failed:", error);
  }
}

// Test Timetable endpoint
async function testTimetable(): Promise<void> {
  console.log("\n=== STEP 3: Test Timetable ===");
  
  try {
    const client = createClient();
    const response = await client.get(`${GSTUDENT_BASE}/Home/Gettimetable/`);
    
    console.log("Response status:", response.status);
    console.log("Response size:", response.data.length, "chars");
    
    fs.writeFileSync("/tmp/gitam-timetable.html", response.data);
    console.log("✓ Saved raw HTML to /tmp/gitam-timetable.html");
    
    const $ = cheerio.load(response.data);
    
    if (response.data.includes("Login") && response.data.includes("password")) {
      console.log("❌ Got login page - session expired");
      return;
    }
    
    const tables = $("table");
    console.log("Found", tables.length, "tables");
    
    // Parse first table (schedule)
    if (tables.length >= 1) {
      console.log("\n--- Table 1 (Schedule) ---");
      const headers: string[] = [];
      $(tables[0]).find("thead th, tr:first th").each((i, th) => {
        headers.push($(th).text().trim());
      });
      console.log("Headers:", headers.slice(0, 8).join(" | "));
      
      let rowCount = 0;
      $(tables[0]).find("tbody tr, tr").each((i, row) => {
        if (i === 0 && headers.length > 0) return; // Skip header row
        const cells = $(row).find("td");
        if (cells.length > 0) {
          const day = $(cells[0]).text().trim();
          if (day.match(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)/i)) {
            console.log(`${day}: ${cells.length - 1} periods`);
            rowCount++;
          }
        }
      });
      console.log("Days found:", rowCount);
    }
    
    // Parse second table (course details)
    if (tables.length >= 2) {
      console.log("\n--- Table 2 (Course Details) ---");
      const courseDetails: any[] = [];
      $(tables[1]).find("tbody tr, tr").each((i, row) => {
        const cells = $(row).find("td");
        if (cells.length >= 7) {
          const course = {
            code: $(cells[0]).text().trim(),
            name: $(cells[1]).text().trim(),
            room: $(cells[2]).text().trim(),
            credits: $(cells[3]).text().trim(),
            instructor: $(cells[6]).text().trim(),
          };
          if (course.code.match(/^[A-Z]/)) {
            courseDetails.push(course);
          }
        }
      });
      
      console.log("Courses found:", courseDetails.length);
      courseDetails.forEach(c => {
        console.log(`  ${c.code}: ${c.name} - ${c.instructor}`);
      });
    }
    
  } catch (error) {
    console.error("❌ Timetable test failed:", error);
  }
}

// Test Course Structure endpoint
async function testCourseStructure(): Promise<void> {
  console.log("\n=== STEP 4: Test Course Structure ===");
  
  try {
    const client = createClient();
    const response = await client.get(`${GSTUDENT_BASE}/Home/Getcourse_structurenew/`);
    
    console.log("Response status:", response.status);
    console.log("Response size:", response.data.length, "chars");
    
    fs.writeFileSync("/tmp/gitam-courses.html", response.data);
    console.log("✓ Saved raw HTML to /tmp/gitam-courses.html");
    
    const $ = cheerio.load(response.data);
    
    if (response.data.includes("Login") && response.data.includes("password")) {
      console.log("❌ Got login page - session expired");
      return;
    }
    
    const tables = $("table");
    console.log("Found", tables.length, "tables (semesters)");
    
    tables.each((semIndex, table) => {
      const courses: any[] = [];
      $(table).find("tbody tr, tr").each((i, row) => {
        const cells = $(row).find("td");
        if (cells.length >= 5) {
          const code = $(cells[0]).text().trim();
          if (code.match(/^[A-Z]{4}\d{4}/)) {
            courses.push({
              code,
              name: $(cells[1]).text().trim(),
              credits: $(cells[5])?.text().trim() || $(cells[4])?.text().trim(),
            });
          }
        }
      });
      
      if (courses.length > 0) {
        console.log(`\nSemester ${semIndex + 1}: ${courses.length} courses`);
        courses.slice(0, 3).forEach(c => console.log(`  ${c.code}: ${c.name}`));
        if (courses.length > 3) console.log(`  ... and ${courses.length - 3} more`);
      }
    });
    
  } catch (error) {
    console.error("❌ Course structure test failed:", error);
  }
}

// Test Notices endpoint
async function testNotices(): Promise<void> {
  console.log("\n=== STEP 5: Test Notices ===");
  
  try {
    const client = createClient();
    const response = await client.get(`${GSTUDENT_BASE}/Home/GetNoticeboard`);
    
    console.log("Response status:", response.status);
    console.log("Response size:", response.data.length, "chars");
    
    fs.writeFileSync("/tmp/gitam-notices.html", response.data);
    console.log("✓ Saved raw HTML to /tmp/gitam-notices.html");
    
    const $ = cheerio.load(response.data);
    
    // Parse notices from .snote ul li structure
    const notices: any[] = [];
    
    $(".snote ul li").each((i, item) => {
      const dateText = $(item).find("h3").first().text().trim();
      const contentText = $(item).find("p").first().text().trim();
      const link = $(item).find("a").attr("href");
      
      if (contentText && contentText.length > 3) {
        notices.push({ 
          date: dateText, 
          title: contentText.substring(0, 80), 
          link: link || null 
        });
      }
    });
    
    console.log("Notices found:", notices.length);
    notices.slice(0, 5).forEach(n => {
      console.log(`  [${n.date}] ${n.title}`);
      if (n.link) console.log(`    Link: ${n.link}`);
    });
    
  } catch (error) {
    console.error("❌ Notices test failed:", error);
  }
}

// Test Fees endpoint
async function testFees(): Promise<void> {
  console.log("\n=== STEP 6: Test Fees ===");
  
  try {
    const client = createClient();
    const response = await client.get(`${GSTUDENT_BASE}/Home/Fees`);
    
    console.log("Response status:", response.status);
    console.log("Response size:", response.data.length, "chars");
    
    fs.writeFileSync("/tmp/gitam-fees.html", response.data);
    console.log("✓ Saved raw HTML to /tmp/gitam-fees.html");
    
    const $ = cheerio.load(response.data);
    
    const tables = $("table");
    console.log("Found", tables.length, "fee tables");
    
    tables.each((i, table) => {
      const rows: any[] = [];
      $(table).find("tbody tr, tr").each((j, row) => {
        const cells = $(row).find("td");
        if (cells.length >= 3) {
          rows.push({
            col0: $(cells[0]).text().trim(),
            col1: $(cells[1]).text().trim(),
            col2: $(cells[2]).text().trim(),
          });
        }
      });
      if (rows.length > 0) {
        console.log(`\nTable ${i + 1}: ${rows.length} payment records`);
        rows.slice(0, 2).forEach(r => console.log(`  ${r.col0} - ${r.col1} - ${r.col2}`));
      }
    });
    
  } catch (error) {
    console.error("❌ Fees test failed:", error);
  }
}

// Test Student Profile endpoint
async function testProfile(): Promise<void> {
  console.log("\n=== STEP 7: Test Student Profile ===");
  
  try {
    const client = createClient();
    const response = await client.get(`${GSTUDENT_BASE}/Home/GetStudentData`);
    
    console.log("Response status:", response.status);
    console.log("Response size:", response.data.length, "chars");
    
    fs.writeFileSync("/tmp/gitam-profile.html", response.data);
    console.log("✓ Saved raw HTML to /tmp/gitam-profile.html");
    
    const $ = cheerio.load(response.data);
    
    // Try to find form fields
    const fields: Record<string, string> = {};
    
    $("input[type='text'], input[type='hidden']").each((i, input) => {
      const id = $(input).attr("id") || $(input).attr("name") || `field_${i}`;
      const value = $(input).val() as string;
      if (value && value.length > 0) {
        fields[id] = value;
      }
    });
    
    console.log("Profile fields found:", Object.keys(fields).length);
    Object.entries(fields).slice(0, 10).forEach(([k, v]) => {
      console.log(`  ${k}: ${v}`);
    });
    
  } catch (error) {
    console.error("❌ Profile test failed:", error);
  }
}

// Main function
async function main() {
  console.log("========================================");
  console.log("GITAM API Endpoint Test Script");
  console.log("========================================");
  
  const loggedIn = await login();
  
  if (!loggedIn) {
    console.log("\n❌ Could not login. Aborting tests.");
    return;
  }
  
  // Run all tests
  await testAttendance();
  await testTimetable();
  await testCourseStructure();
  await testNotices();
  await testFees();
  await testProfile();
  
  console.log("\n========================================");
  console.log("Tests Complete!");
  console.log("Check /tmp/gitam-*.html files for raw responses");
  console.log("========================================");
}

main().catch(console.error);
