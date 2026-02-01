import axios from "axios";
import * as cheerio from "cheerio";

const GITAM_LOGIN_URL = "https://login.gitam.edu/Login.aspx";
const GSTUDENT_BASE = "https://gstudent.gitam.edu";

async function getDetailedEndpointData() {
  console.log("=== DETAILED ENDPOINT DATA ===\n");
  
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
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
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
    
    // Function to fetch and analyze endpoint
    async function analyzeEndpoint(endpoint: string, description: string) {
      console.log(`\n${"=".repeat(60)}`);
      console.log(`ENDPOINT: ${endpoint}`);
      console.log(`DESCRIPTION: ${description}`);
      console.log("=".repeat(60));
      
      try {
        const response = await axios.get(`${GSTUDENT_BASE}${endpoint}`, {
          headers: {
            "Cookie": getCookieString(),
            "User-Agent": "Mozilla/5.0",
            "X-Requested-With": "XMLHttpRequest",
          },
        });
        
        const $data = cheerio.load(response.data);
        
        // Extract tables
        const tables = $data("table");
        console.log(`\nTables found: ${tables.length}`);
        
        tables.each((i, table) => {
          console.log(`\n--- Table ${i + 1} ---`);
          const headers: string[] = [];
          $data(table).find("th").each((j, th) => {
            headers.push($data(th).text().trim());
          });
          console.log(`Headers: ${headers.join(" | ")}`);
          
          // Get first 3 rows of data
          $data(table).find("tr").slice(0, 4).each((j, tr) => {
            const cells: string[] = [];
            $data(tr).find("td").each((k, td) => {
              cells.push($data(td).text().trim().substring(0, 30));
            });
            if (cells.length > 0) {
              console.log(`Row ${j}: ${cells.join(" | ")}`);
            }
          });
        });
        
        // Extract hidden inputs
        const hiddens = $data("input[type='hidden']");
        if (hiddens.length > 0) {
          console.log(`\nHidden inputs:`);
          hiddens.each((i, input) => {
            const id = $data(input).attr("id");
            const name = $data(input).attr("name");
            const value = String($data(input).val() || "");
            if ((id || name) && value.length < 100 && !id?.startsWith("__")) {
              console.log(`  ${id || name} = ${value}`);
            }
          });
        }
        
        // Extract select options
        const selects = $data("select");
        if (selects.length > 0) {
          console.log(`\nSelect dropdowns:`);
          selects.each((i, select) => {
            const id = $data(select).attr("id");
            const options: string[] = [];
            $data(select).find("option").each((j, opt) => {
              options.push($data(opt).text().trim());
            });
            console.log(`  ${id}: ${options.slice(0, 5).join(", ")}${options.length > 5 ? "..." : ""}`);
          });
        }
        
        // Check for AJAX endpoints in scripts
        const scripts = $data("script");
        scripts.each((i, script) => {
          const content = $data(script).html() || "";
          if (content.includes("ajax") || content.includes("fetch")) {
            const ajaxUrls = content.match(/url:\s*['"]([^'"]+)['"]/g);
            if (ajaxUrls) {
              console.log(`\nAJAX URLs found:`, ajaxUrls.slice(0, 5));
            }
          }
        });
        
      } catch (e: any) {
        console.log(`Error: ${e.message}`);
      }
    }
    
    // Analyze key endpoints
    await analyzeEndpoint("/Home/GetStudentData", "Student Profile Data");
    await analyzeEndpoint("/Home/GetAttendance/", "Attendance Records");
    await analyzeEndpoint("/Home/Gettimetable/", "Class Timetable");
    await analyzeEndpoint("/Home/Getcourse_structurenew/", "Course Structure");
    await analyzeEndpoint("/Home/Onlinegradecard", "Online Grade Card / Results");
    await analyzeEndpoint("/Home/GetNoticeboard", "Notice Board / Announcements");
    await analyzeEndpoint("/Home/Getinternalmarks", "Internal Marks");
    await analyzeEndpoint("/Home/Getstudent_results", "Student Results");
    await analyzeEndpoint("/Home/CDL_academic_track/", "Academic Track / CGPA");
    await analyzeEndpoint("/Home/Fees", "Fee Details");
    await analyzeEndpoint("/Home/GetPermissions", "Permissions / Leave");
    
    // Test G-Learn specific endpoint
    console.log(`\n${"=".repeat(60)}`);
    console.log("TESTING G-LEARN COURSES ENDPOINT");
    console.log("=".repeat(60));
    
    // Check the glearn endpoint from dashboard
    const glearnUrl = "https://glearn.gitam.edu/signon/index";
    try {
      const glearnResponse = await axios.get(glearnUrl, {
        headers: {
          "Cookie": getCookieString(),
          "User-Agent": "Mozilla/5.0",
        },
        params: { val: "1oi5nDnQhR7sqLpiwaJl+sz4QSvp4E6D" },
        maxRedirects: 5,
      });
      
      console.log("G-Learn Status:", glearnResponse.status);
      console.log("Final URL:", glearnResponse.request?.res?.responseUrl);
      
      const $glearn = cheerio.load(glearnResponse.data);
      console.log("Page title:", $glearn("title").text());
      
      // Look for course elements
      const courses = $glearn(".course, .course-card, [class*='course']");
      console.log("Course elements found:", courses.length);
      
    } catch (e: any) {
      console.log("G-Learn error:", e.message);
    }
    
    // Test mentor details
    await analyzeEndpoint("/Home/Getmentor_details/", "Mentor/Faculty Details");
    
  } catch (error: any) {
    console.error("Error:", error.message);
  }
}

getDetailedEndpointData();
