import axios from "axios";
import * as cheerio from "cheerio";

const GITAM_LOGIN_URL = "https://login.gitam.edu/Login.aspx";
const GSTUDENT_BASE = "https://gstudent.gitam.edu";

async function discoverAllEndpoints() {
  console.log("=== GITAM API ENDPOINT DISCOVERY ===\n");
  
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
    console.log("1. Logging in...");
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
    const redirectUrl = loginResponse.headers.location;
    
    const dashboardResponse = await axios.get(redirectUrl, {
      headers: {
        "Cookie": getCookieString(),
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      },
      maxRedirects: 5,
    });
    
    updateCookies(dashboardResponse.headers);
    console.log("   ✅ Logged in successfully\n");
    
    // Parse dashboard for all endpoints
    const $dashboard = cheerio.load(dashboardResponse.data);
    
    console.log("2. Extracting endpoints from dashboard JavaScript...\n");
    
    const endpoints: { [key: string]: string } = {};
    
    // Extract from JavaScript switch cases
    $dashboard("script").each((i, el) => {
      const content = $dashboard(el).html() || "";
      
      // Find urlView assignments
      const urlMatches = content.matchAll(/urlView\s*=\s*['"]([^'"]+)['"]/g);
      for (const match of urlMatches) {
        const url = match[1];
        if (url && !url.includes("javascript")) {
          const key = url.replace(/[.\/]/g, "_");
          endpoints[key] = url;
        }
      }
      
      // Find ajax calls
      const ajaxMatches = content.matchAll(/url:\s*['"]([^'"]+)['"]/g);
      for (const match of ajaxMatches) {
        const url = match[1];
        if (url && !url.includes("javascript") && url.startsWith("./") || url.startsWith("/")) {
          const key = url.replace(/[.\/]/g, "_");
          endpoints[key] = url;
        }
      }
      
      // Find window.location assignments
      const locMatches = content.matchAll(/window\.location\s*=\s*['"]([^'"]+)['"]/g);
      for (const match of locMatches) {
        const url = match[1];
        if (url && url.includes("gitam")) {
          endpoints[`loc_${Object.keys(endpoints).length}`] = url;
        }
      }
    });
    
    // Also extract href attributes
    $dashboard("a[href]").each((i, el) => {
      const href = $dashboard(el).attr("href") || "";
      const text = $dashboard(el).text().trim();
      if (href && !href.includes("javascript:void") && !href.startsWith("#") && href.length > 3) {
        endpoints[text.substring(0, 30) || `link_${i}`] = href;
      }
    });
    
    console.log("=== DISCOVERED ENDPOINTS ===\n");
    const sortedEndpoints = Object.entries(endpoints).sort((a, b) => a[1].localeCompare(b[1]));
    for (const [name, url] of sortedEndpoints) {
      console.log(`${name.padEnd(35)} : ${url}`);
    }
    
    // Now test each Home/* endpoint
    console.log("\n\n3. Testing Home/* endpoints...\n");
    
    const homeEndpoints = [
      "/Home/GetStudentData",
      "/Home/GetAttendance/",
      "/Home/Gettimetable/",
      "/Home/Getgrades/",
      "/Home/Getcourse_structurenew/",
      "/Home/Getscholarship/",
      "/Home/GetPermissions",
      "/Home/GetNoticeboard",
      "/Home/GetCDLProfileupdate",
      "/Home/GetHostelbiometric",
      "/Home/CDL_academic_track/",
      "/Home/GetFees/",
      "/Home/Getfees/",
      "/Home/GetAdmission/",
      "/Home/GetFeedback/",
      "/Home/GetHallticket/",
      "/Home/GetCirculars/",
      "/Home/GetNotifications/",
      "/Home/GetNewsEvents/",
      "/Home/GetCourseregistration/",
      "/Home/GetMentordetails/",
      "/Home/Getmentor_details/",
      "/Home/Passwordchange/",
      "/Home/GetMACAddress/",
      "/Home/GetRcebiometric/",
      "/Home/GetProfile/",
      "/Home/GetCourses/",
      "/Home/GetGlearn/",
      "/Home/GetQuizzes/",
      "/Home/GetAnnouncements/",
      "/Home/GetExaminations/",
      "/Home/GetCertificates/",
      "/Home/GetDisciplinaryinfo/",
      "/Home/GetAsraya/",
    ];
    
    const workingEndpoints: { endpoint: string; status: number; size: number; preview: string }[] = [];
    
    for (const endpoint of homeEndpoints) {
      try {
        const response = await axios.get(`${GSTUDENT_BASE}${endpoint}`, {
          headers: {
            "Cookie": getCookieString(),
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            "X-Requested-With": "XMLHttpRequest",
            "Accept": "text/html, */*; q=0.01",
          },
          validateStatus: () => true,
          timeout: 5000,
        });
        
        const size = response.data?.length || 0;
        const isWorking = response.status === 200 && size > 100;
        const preview = typeof response.data === "string" ? response.data.substring(0, 100).replace(/\s+/g, " ") : "";
        
        if (isWorking) {
          workingEndpoints.push({ endpoint, status: response.status, size, preview });
          console.log(`✅ ${endpoint.padEnd(35)} - ${size} bytes`);
        } else {
          console.log(`❌ ${endpoint.padEnd(35)} - Status: ${response.status}`);
        }
      } catch (e: any) {
        console.log(`❌ ${endpoint.padEnd(35)} - Error: ${e.message}`);
      }
    }
    
    // Extract detailed data from working endpoints
    console.log("\n\n4. Fetching detailed data from working endpoints...\n");
    
    for (const { endpoint, size } of workingEndpoints) {
      console.log(`\n=== ${endpoint} ===`);
      try {
        const response = await axios.get(`${GSTUDENT_BASE}${endpoint}`, {
          headers: {
            "Cookie": getCookieString(),
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            "X-Requested-With": "XMLHttpRequest",
          },
        });
        
        const $data = cheerio.load(response.data);
        
        // Extract tables
        const tables = $data("table");
        if (tables.length > 0) {
          console.log(`Found ${tables.length} table(s)`);
          tables.each((i, table) => {
            const headers: string[] = [];
            $data(table).find("th").each((j, th) => {
              headers.push($data(th).text().trim());
            });
            if (headers.length > 0) {
              console.log(`  Table ${i+1} headers: ${headers.join(" | ")}`);
            }
          });
        }
        
        // Extract key data points
        const inputs = $data("input[type='hidden']");
        inputs.each((i, input) => {
          const id = $data(input).attr("id");
          const value = $data(input).val();
          if (id && value && String(value).length < 50) {
            console.log(`  Hidden: ${id} = ${value}`);
          }
        });
        
      } catch (e: any) {
        console.log(`  Error: ${e.message}`);
      }
    }
    
    // Test G-Learn endpoints
    console.log("\n\n5. Testing G-Learn (Courses) endpoints...\n");
    
    const glearnEndpoints = [
      "https://glearn.gitam.edu",
      "https://glearn.gitam.edu/api/courses",
      "https://glearn.gitam.edu/api/quizzes",
      "https://glearn.gitam.edu/student",
    ];
    
    for (const url of glearnEndpoints) {
      try {
        const response = await axios.get(url, {
          headers: {
            "Cookie": getCookieString(),
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
          },
          validateStatus: () => true,
          timeout: 5000,
        });
        console.log(`${url.padEnd(50)} - Status: ${response.status}, Size: ${response.data?.length || 0}`);
      } catch (e: any) {
        console.log(`${url.padEnd(50)} - Error: ${e.message}`);
      }
    }
    
    // Test staff photo endpoint
    console.log("\n\n6. Testing staff photo endpoint...\n");
    try {
      const staffPhotoUrl = "https://gstaff.gitam.edu/img1.aspx?empid=11111";
      const response = await axios.get(staffPhotoUrl, {
        headers: { "User-Agent": "Mozilla/5.0" },
        responseType: "arraybuffer",
        validateStatus: () => true,
      });
      console.log(`Staff photo endpoint: Status ${response.status}, Size: ${response.data?.length || 0} bytes`);
      console.log(`Content-Type: ${response.headers["content-type"]}`);
    } catch (e: any) {
      console.log(`Staff photo error: ${e.message}`);
    }
    
    // Check dashboard for mentor/faculty info
    console.log("\n\n7. Looking for mentor/faculty details...\n");
    
    const mentorEndpoints = [
      "/Home/Getmentor_details/",
      "/Home/GetMentordetails/",
      "/Home/GetMentor/",
    ];
    
    for (const endpoint of mentorEndpoints) {
      try {
        const response = await axios.get(`${GSTUDENT_BASE}${endpoint}`, {
          headers: {
            "Cookie": getCookieString(),
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            "X-Requested-With": "XMLHttpRequest",
          },
          validateStatus: () => true,
        });
        
        if (response.status === 200 && response.data?.length > 100) {
          console.log(`✅ ${endpoint} works!`);
          console.log(response.data.substring(0, 1000));
        }
      } catch (e) {}
    }
    
    console.log("\n\n=== DISCOVERY COMPLETE ===");
    
  } catch (error: any) {
    console.error("Error:", error.message);
  }
}

discoverAllEndpoints();
