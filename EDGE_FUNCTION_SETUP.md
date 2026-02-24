# 🚀 Supabase Edge Functions Setup Guide

> Deploy serverless functions to Supabase Edge Functions for your Gitam-Repo project.

## 📋 Table of Contents

1. [Overview](#overview)
2. [What are Edge Functions](#what-are-edge-functions)
3. [Prerequisites](#prerequisites)
4. [Local Setup](#local-setup)
5. [Available Functions](#available-functions)
6. [Deployment](#deployment)
7. [Function Development](#function-development)
8. [Environment Variables](#environment-variables)
9. [Monitoring & Debugging](#monitoring--debugging)
10. [Troubleshooting](#troubleshooting)

---

## 📖 Overview

Supabase Edge Functions are serverless functions that run on Deno runtime at the edge, closer to your users. They're used in Gitam-Repo for:

- **Faculty Photo Retrieval**: Fetch faculty photos from GITAM servers
- **Results Processing**: Process and cache academic results
- **Data Synchronization**: Sync data with GITAM systems
- **Scheduled Tasks**: Run periodic background jobs
- **Custom API Endpoints**: Create custom API routes

**Benefits:**
- ⚡ Ultra-low latency (runs at edge)
- 🔒 Secure execution environment
- 💰 Scales automatically
- 🌍 Global distribution
- 🔐 Environment variables support

---

## 🤔 What are Edge Functions?

Edge Functions are small, serverless functions written in TypeScript/JavaScript (runs on Deno) that:

1. **Execute globally**: Deployed to Supabase's edge network
2. **Scale automatically**: Handles traffic without configuration
3. **Run fast**: Execute close to users (low latency)
4. **Integrate easily**: Direct access to Supabase database
5. **Cost efficient**: Pay only for invocations

### Example Use Cases

```typescript
// GET faculty photo
GET /functions/v1/faculty-photo?faculty_id=12345

// Process results
POST /functions/v1/process-results 
Body: { student_id, semester }

// Sync data
POST /functions/v1/sync-gitam-data
Body: { registration_number }
```

---

## ✅ Prerequisites

### Required
- Supabase project (already set up in [SUPABASE_SETUP.md](SUPABASE_SETUP.md))
- Supabase CLI installed (`npm install -g supabase`)
- Node.js 18+ and npm
- Git

### Recommended
- Deno knowledge (but not required, similar to Node.js)
- Understanding of HTTP requests
- Familiarity with TypeScript

---

## 🛠️ Local Setup

### Step 1: Install Supabase CLI (if not already done)

```bash
# Install globally
npm install -g supabase

# Verify installation
supabase --version

# Should output: Supabase CLI 1.x.x
```

### Step 2: Login to Supabase

```bash
# Authenticate with Supabase
supabase login

# Follow the browser prompt to log in
# You'll get an access token
```

### Step 3: Navigate to Project

```bash
# Go to your project root
cd "d:\Gitam Leaker\Gitam Repo Website"

# Link to Supabase project
supabase link --project-ref YOUR_PROJECT_REF

# Find YOUR_PROJECT_REF in:
# Supabase Dashboard → Settings → General → Reference ID
```

### Step 4: Start Local Supabase (Optional)

```bash
# For local development
supabase start

# This starts PostgreSQL, Auth, etc. locally
# Useful for testing without deploying

# Stop local instance
supabase stop
```

---

## 📚 Available Functions

### 1. Faculty Photo Function

**Location**: `supabase/functions/faculty-photo/`

**Purpose**: Retrieve and cache faculty photos from GITAM servers

**Endpoint**: `POST /functions/v1/faculty-photo`

**Request**:
```typescript
{
  faculty_id: string;
  cache_duration?: number; // seconds
}
```

**Response**:
```typescript
{
  success: boolean;
  photo_url?: string;
  cached?: boolean;
  error?: string;
}
```

**Your Code Goes Here** ✍️

---

### 2. Results Function

**Location**: `supabase/functions/results/`

**Purpose**: Process and cache academic results

**Endpoint**: `POST /functions/v1/results`

**Request**:
```typescript
{
  student_id: string;
  academic_year: string;
  semester: number;
}
```

**Response**:
```typescript
{
  success: boolean;
  results?: Array<{
    course_name: string;
    grade: string;
    marks: number;
  }>;
  cgpa?: number;
  error?: string;
}
```

**Your Code Goes Here** ✍️

---

### 3. Data Sync Function

**Location**: `supabase/functions/data-sync/`

**Purpose**: Sync student data with GITAM systems

**Endpoint**: `POST /functions/v1/data-sync`

**Request**:
```typescript
{
  registration_number: string;
  sync_type: 'attendance' | 'results' | 'full';
}
```

**Response**:
```typescript
{
  success: boolean;
  synced_records: number;
  last_sync: string;
  error?: string;
}
```

**Your Code Goes Here** ✍️

---

### 4. Quick Task Function (Batch Fetch)

**Location**: `supabase/functions/quick-task/`

**Purpose**: Fetches all student data in parallel for faster dashboard loading

**Endpoint**: `GET /functions/v1/quick-task`

**Query Parameters**:
```typescript
{
  regdno: string;              // Student registration number (required)
  endpoints?: string;          // Comma-separated list of endpoints (optional)
}
```

**Headers Required**:
```typescript
{
  "x-student-token": string;   // Student authentication token
}
```

**Response**:
```typescript
{
  success: boolean;
  regdno: string;
  fetchedAt: string;           // ISO timestamp
  elapsed: string;             // Time taken in milliseconds
  timetable?: any;             // From gettimetable endpoint
  attendance?: any;            // From getattendance endpoint
  fees?: any;                  // From getfees endpoint
  profile?: any;               // From getprofile endpoint
  error?: string;
}
```

**Code**:
```typescript
// Supabase Edge Function for GITAM Student Mobile API - Batch Fetch
// Fetches all student data in parallel for faster dashboard loading
// Deploy with: supabase functions deploy quick-task

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const GITAM_API_BASE = "https://studentmobileapi.gitam.edu";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-student-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

// All available endpoints
const ENDPOINTS = ["gettimetable", "getattendance", "getfees", "getprofile"];

async function fetchEndpoint(endpoint: string, regdno: string, token: string) {
  try {
    const url = `${GITAM_API_BASE}/${endpoint}?regdno=${regdno}`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      return { endpoint, success: false, error: `HTTP ${response.status}` };
    }

    const data = await response.json();
    return { endpoint, success: true, data };
  } catch (error) {
    return { endpoint, success: false, error: error.message };
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const regdno = url.searchParams.get("regdno");
    const endpointsParam = url.searchParams.get("endpoints"); // Optional: comma-separated list
    
    const token = req.headers.get("x-student-token") || Deno.env.get("GSTUDENT_TOKEN");

    if (!regdno) {
      return new Response(
        JSON.stringify({ error: "Missing 'regdno' parameter" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!token) {
      return new Response(
        JSON.stringify({ error: "Missing authentication token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Determine which endpoints to fetch
    const endpointsToFetch = endpointsParam 
      ? endpointsParam.split(",").filter(e => ENDPOINTS.includes(e))
      : ENDPOINTS;

    console.log(`[GITAM Batch] Fetching ${endpointsToFetch.length} endpoints for ${regdno}`);
    const startTime = Date.now();

    // Fetch all endpoints in parallel
    const results = await Promise.all(
      endpointsToFetch.map(endpoint => fetchEndpoint(endpoint, regdno, token))
    );

    const elapsed = Date.now() - startTime;
    console.log(`[GITAM Batch] Completed in ${elapsed}ms`);

    // Build response object
    const response: Record<string, any> = {
      success: true,
      regdno,
      fetchedAt: new Date().toISOString(),
      elapsed: `${elapsed}ms`,
    };

    for (const result of results) {
      if (result.success) {
        response[result.endpoint.replace("get", "")] = result.data;
      } else {
        response[result.endpoint.replace("get", "")] = { error: result.error };
      }
    }

    return new Response(
      JSON.stringify(response),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[GITAM Batch] Error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", message: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
```

**Deployment**:
```bash
supabase functions deploy quick-task
```

---

### 5. Results Function (Academic Results Processing)

**Location**: `supabase/functions/swift-handler/`

**Purpose**: Fetch and process student academic results from semesters 1-4 and 5+ with internal and external marks

**Endpoint**: `GET /functions/v1/swift-handler`

**Query Parameters**:
```typescript
{
  userId: string;  // Student user ID (required)
}
```

**Response**:
```typescript
{
  success: boolean;
  currentSemester: number;
  semesters: SemesterData[];           // Semesters 1-4 (sessional results)
  sem5Plus: Sem5PlusData[];             // Semesters 5+ (internal + external marks)
  supply: SupplyData | null;            // Supply results if available
  latestCgpa: string | null;
  totalCredits: string | null;
  error?: string;
}
```

**Code**:
```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Helper to remove null/empty values from objects
function cleanObject(obj: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (
      value !== null &&
      value !== undefined &&
      value !== "" &&
      value !== "/Date(-62135596800000)/" &&
      !(typeof value === "object" && "Ticks" in (value as Record<string, unknown>))
    ) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

// Parse semester results for semesters 1-4
interface SessionalSubject {
  subject: string;
  code: string;
  grade: string;
}

interface SemesterPerformance {
  semester: string;
  sgpa: string;
  cgpa: string;
  credits: string;
}

interface SemesterData {
  semester: number;
  subjects: SessionalSubject[];
  performance: SemesterPerformance | null;
}

// Parse semester 5+ internal marks
interface InternalMark {
  subject: string;
  code: string;
  internalMarks: string;
  internalGrade: string;
  sessional1: string;
  sessional2: string;
}

// Parse semester 5+ external marks (grouped by subject with S1 and S2)
interface ExternalMark {
  subject: string;
  code: string;
  credits: string;
  type: string;
  category: string;
  // Sessional 1
  s1Marks: string;
  s1Grade: string;
  s1Month: string;
  s1Year: string;
  // Sessional 2
  s2Marks: string;
  s2Grade: string;
  s2Month: string;
  s2Year: string;
}

interface Sem5PlusData {
  semester: number;
  internal: InternalMark[];
  external: ExternalMark[];
}

interface SupplyResult {
  subject: string;
  code: string;
  grade: string;
  credits?: string;  // Subject credits from API
  semester: string;
}

interface SupplyData {
  subjects: SupplyResult[];
  performance: SemesterPerformance | null;
}

interface ResultsResponse {
  success: boolean;
  currentSemester: number;
  semesters: SemesterData[];
  sem5Plus: Sem5PlusData[];
  supply: SupplyData | null;
  latestCgpa: string | null;
  totalCredits: string | null;
  error?: string;
}

async function fetchSessionalResults(userId: string, semester: number): Promise<SemesterData | null> {
  try {
    const url = `https://gstudent.gitam.edu/Home/getsubjectslistsessional?semester=${semester}&userid=${userId}`;
    const response = await fetch(url);
    
    if (!response.ok) return null;
    
    const data = await response.json();
    
    // Parse subjects - filter out nulls
    const subjects: SessionalSubject[] = [];
    if (data.lists && Array.isArray(data.lists)) {
      for (const item of data.lists) {
        if (item.Subject && item.SUBJECT_CODE && item.subject_grade) {
          subjects.push({
            subject: item.Subject,
            code: item.SUBJECT_CODE,
            grade: item.subject_grade,
          });
        }
      }
    }
    
    // Parse performance
    let performance: SemesterPerformance | null = null;
    if (data.performance && Array.isArray(data.performance) && data.performance.length > 0) {
      const perf = data.performance[0];
      if (perf.sgpa || perf.cgpa || perf.sem_credits) {
        performance = {
          semester: perf.SEMESTER || semester.toString(),
          sgpa: perf.sgpa || "",
          cgpa: perf.cgpa || "",
          credits: perf.sem_credits || "",
        };
      }
    }
    
    // Only return if we have data
    if (subjects.length === 0 && !performance) return null;
    
    return {
      semester,
      subjects,
      performance,
    };
  } catch (error) {
    console.error(`Error fetching semester ${semester}:`, error);
    return null;
  }
}

async function fetchInternalMarks(userId: string, semester: number): Promise<InternalMark[]> {
  try {
    const url = `https://gstudent.gitam.edu/Home/GetInternalmarksmasterdirect?semester=Semester%20${semester}&userid=${userId}`;
    const response = await fetch(url);
    
    if (!response.ok) return [];
    
    const data = await response.json();
    
    if (!Array.isArray(data)) return [];
    
    const results: InternalMark[] = [];
    for (const item of data) {
      if (item.SUBJECT_NAME && item.SUBJECT_CODE) {
        results.push({
          subject: item.SUBJECT_NAME,
          code: item.SUBJECT_CODE,
          internalMarks: item.MARKS || "",
          internalGrade: item.Grade || "",
          sessional1: item.S1 || "",
          sessional2: item.S2 || "",
        });
      }
    }
    
    return results;
  } catch (error) {
    console.error(`Error fetching internal marks for semester ${semester}:`, error);
    return [];
  }
}

async function fetchExternalMarks(userId: string, semester: number): Promise<ExternalMark[]> {
  try {
    const url = `https://gstudent.gitam.edu/Home/getexternalmarksnewdirect?semester=Semester%20${semester}&userid=${userId}`;
    const response = await fetch(url);
    
    if (!response.ok) return [];
    
    const data = await response.json();
    
    if (!Array.isArray(data)) return [];
    
    // Group by subject code - each subject has S1 and S2 entries
    const subjectMap = new Map<string, ExternalMark>();
    
    for (const item of data) {
      if (item.SUBJECT_NAME && item.SUBJECT_CODE) {
        const code = item.SUBJECT_CODE;
        const assessmentType = item.AssesmentType || "";
        
        if (!subjectMap.has(code)) {
          subjectMap.set(code, {
            subject: item.SUBJECT_NAME,
            code: code,
            credits: item.credits || "",
            type: item.SUBJECT_TYPE || "",
            category: item.SUBJECT_CATEGORY || "",
            s1Marks: "",
            s1Grade: "",
            s1Month: "",
            s1Year: "",
            s2Marks: "",
            s2Grade: "",
            s2Month: "",
            s2Year: "",
          });
        }
        
        const entry = subjectMap.get(code)!;
        
        if (assessmentType === "S1") {
          entry.s1Marks = item.ext_mark || "";
          entry.s1Grade = item.Grade || "";
          entry.s1Month = item.Month || "";
          entry.s1Year = item.Year || "";
        } else if (assessmentType === "S2") {
          entry.s2Marks = item.ext_mark || "";
          entry.s2Grade = item.Grade || "";
          entry.s2Month = item.Month || "";
          entry.s2Year = item.Year || "";
        }
        
        // Update credits if available
        if (item.credits && item.credits !== "0") {
          entry.credits = item.credits;
        }
      }
    }
    
    return Array.from(subjectMap.values());
  } catch (error) {
    console.error(`Error fetching external marks for semester ${semester}:`, error);
    return [];
  }
}

async function fetchSupplyResults(userId: string): Promise<SupplyData | null> {
  // Check semesters 99 down to 89 for supply/re-exam results
  for (let sem = 99; sem >= 89; sem--) {
    try {
      const url = `https://gstudent.gitam.edu/Home/getsubjectslistsessional?semester=${sem}&userid=${userId}`;
      const response = await fetchWithTimeout(url, {}, 5000);

      if (!response.ok) continue;

      const data = await response.json();

      // Parse subjects from lists array
      const subjects: SupplyResult[] = [];
      if (data.lists && Array.isArray(data.lists)) {
        for (const item of data.lists) {
          if (item.Subject && item.SUBJECT_CODE && item.subject_grade) {
            subjects.push({
              subject: item.Subject,
              code: item.SUBJECT_CODE,
              grade: item.subject_grade || "",
              credits: item.CREDIT || "",
              semester: item.SEMESTER || sem.toString(),
            });
          }
        }
      }

      // Parse performance data if available
      let performance: SemesterPerformance | null = null;
      if (data.performance && Array.isArray(data.performance) && data.performance.length > 0) {
        const perf = data.performance[0];
        if (perf.sgpa || perf.cgpa || perf.sem_credits) {
          performance = {
            semester: perf.SEMESTER || sem.toString(),
            sgpa: perf.sgpa || "",
            cgpa: perf.cgpa || "",
            credits: perf.sem_credits || "",
          };
        }
      }

      // Return if we found supply data
      if (subjects.length > 0) {
        return { 
          subjects, 
          performance: performance || {
            semester: sem.toString(),
            sgpa: calculateSGPA(subjects),
            cgpa: "",
            credits: subjects.reduce((sum, s) => sum + (parseFloat(s.credits || "0") || 0), 0).toString(),
          }
        };
      }
    } catch (error) {
      console.error(`[Results] Error checking supply semester ${sem}:`, error);
      continue;
    }
  }

  return null;
}

// Fetch current semester from profile using the dynamic-worker edge function
async function fetchCurrentSemester(userId: string): Promise<number> {
  try {
    // Call the dynamic-worker edge function which has the cached profile data
    const url = `https://sojrenjwwlfmbexxiqop.supabase.co/functions/v1/dynamic-worker?endpoint=getprofile&regdno=${userId}`;
    const response = await fetch(url, {
      headers: {
        "Authorization": `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNvanJlbmp3d2xmbWJleHhpcW9wIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg3NDE0OTEsImV4cCI6MjA4NDMxNzQ5MX0.69w-zuFr3kvmQB7qatApa3jCcY-q4ZAo5d1OgR3r__k`,
        "Content-Type": "application/json",
      },
    });
    
    if (!response.ok) {
      console.error(`Dynamic worker API returned ${response.status}`);
      return 4; // Default to 4 if profile fetch fails
    }
    
    const data = await response.json();
    console.log(`[Results] Profile response:`, JSON.stringify(data).slice(0, 200));
    
    // Dynamic worker returns { success, profile: [...] }
    if (data.success && data.profile && Array.isArray(data.profile) && data.profile.length > 0) {
      const profile = data.profile[0];
      if (profile && profile.curr_sem) {
        const currSem = parseInt(profile.curr_sem, 10);
        console.log(`[Results] Parsed curr_sem from dynamic-worker: ${currSem}`);
        if (!isNaN(currSem) && currSem > 0) {
          return currSem;
        }
      }
    }
    
    return 4; // Default fallback
  } catch (error) {
    console.error("Error fetching current semester:", error);
    return 4;
  }
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const userId = url.searchParams.get("userId");

    if (!userId) {
      return new Response(
        JSON.stringify({ success: false, error: "userId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[Results] Fetching results for userId: ${userId}`);

    // First, fetch current semester from profile
    const currentSemester = await fetchCurrentSemester(userId);
    console.log(`[Results] Current semester: ${currentSemester}`);

    const results: ResultsResponse = {
      success: true,
      currentSemester,
      semesters: [],
      sem5Plus: [],
      supply: null,
      latestCgpa: null,
      totalCredits: null,
    };

    // Fetch semesters 1-4 (sessional results) - only up to current semester or 4
    const maxSessionalSem = Math.min(currentSemester, 4);
    const sessionalSemesters = Array.from({ length: maxSessionalSem }, (_, i) => i + 1);
    const semesterPromises = sessionalSemesters.map(sem => fetchSessionalResults(userId, sem));
    const semesterResults = await Promise.all(semesterPromises);
    
    for (const result of semesterResults) {
      if (result) {
        results.semesters.push(result);
        // Track latest CGPA
        if (result.performance?.cgpa) {
          results.latestCgpa = result.performance.cgpa;
          results.totalCredits = result.performance.credits;
        }
      }
    }

    // Fetch semesters 5 to current semester (internal + external marks)
    if (currentSemester >= 5) {
      for (let sem = 5; sem <= currentSemester; sem++) {
        const [internal, external] = await Promise.all([
          fetchInternalMarks(userId, sem),
          fetchExternalMarks(userId, sem),
        ]);
        
        // Only add if we have data
        if (internal.length > 0 || external.length > 0) {
          results.sem5Plus.push({
            semester: sem,
            internal,
            external,
          });
        }
      }
    }

    // Fetch supply results
    const supplyData = await fetchSupplyResults(userId);
    if (supplyData) {
      results.supply = supplyData;
      // Update CGPA if supply has more recent data
      if (supplyData.performance?.cgpa) {
        results.latestCgpa = supplyData.performance.cgpa;
      }
    }

    console.log(`[Results] Found ${results.semesters.length} semesters, ${results.sem5Plus.length} sem5+ data, supply: ${results.supply ? "yes" : "no"}`);

    return new Response(
      JSON.stringify(results),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[Results] Error:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error",
        currentSemester: 0,
        semesters: [],
        sem5Plus: [],
        supply: null,
        latestCgpa: null,
        totalCredits: null,
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
```

**Deployment**:
```bash
supabase functions deploy swift-handler
```

---

## 🚀 Deployment

### Deploy Individual Function

```bash
# Deploy specific function
supabase functions deploy faculty-photo

# Deploy all functions
supabase functions deploy

# Verify deployment
supabase functions list
```

### Deploy to Production

```bash
# Make sure code is committed
git add .
git commit -m "Add edge functions"

# Functions are automatically deployed
# when Supabase detects changes

# Or manually push to Supabase
supabase functions deploy --project-id YOUR_PROJECT_ID
```

### Check Deployment Status

```bash
# List deployed functions
supabase functions list

# View function logs
supabase functions logs faculty-photo

# Check function details
supabase functions describe faculty-photo
```

---

## 💻 Function Development

### Function Structure

```typescript
// supabase/functions/my-function/index.ts

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

serve(async (req) => {
  // Your code here
  
  return new Response("Success!", {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });
});
```

### Example: Faculty Photo Function

```typescript
// supabase/functions/faculty-photo/index.ts

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req: Request) => {
  // Only allow POST requests
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const { faculty_id, cache_duration = 3600 } = await req.json();

    // Validate input
    if (!faculty_id) {
      return new Response(
        JSON.stringify({ success: false, error: "faculty_id required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create Supabase client
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") || "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""
    );

    // Your logic here:
    // 1. Check if photo exists in cache (Supabase Storage)
    // 2. If cached and fresh, return cached URL
    // 3. If not cached or expired:
    //    - Fetch from GITAM API
    //    - Store in Supabase Storage
    //    - Return URL

    // Example response
    return new Response(
      JSON.stringify({
        success: true,
        photo_url: "https://example.com/photo.jpg",
        cached: false,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
```

### Example: Results Processing Function

```typescript
// supabase/functions/results/index.ts

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const { student_id, academic_year, semester } = await req.json();

    // Validate inputs
    if (!student_id || !academic_year || !semester) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Missing required fields",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create Supabase client
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") || "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""
    );

    // Your logic here:
    // 1. Query database for results
    // 2. Process and aggregate data
    // 3. Calculate GPA
    // 4. Return structured response

    // Example response
    return new Response(
      JSON.stringify({
        success: true,
        results: [
          {
            course_name: "Data Structures",
            grade: "A",
            marks: 85,
          },
        ],
        cgpa: 8.5,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
```

---

## 🔑 Environment Variables

### Overview

Edge functions require environment variables for:
- **Supabase Configuration**: Database and authentication URLs
- **GITAM API Access**: Student mobile API tokens and endpoints
- **Function Configuration**: Cache durations and feature flags

### Set Environment Variables for Edge Functions

You can set environment variables for your Supabase Edge Functions using the CLI:

```bash
# Add environment variable to Supabase
supabase secrets set VARIABLE_NAME=variable_value

# Example: Add GITAM student token
supabase secrets set GSTUDENT_TOKEN=e8527e8471c1ed1b5f26fb0e6abeb6e0629b3f31f25...

# Example: Add SUPABASE URLs
supabase secrets set SUPABASE_URL=https://iablqyjyerpumszenbqa.supabase.co

# List all secrets
supabase secrets list

# Delete a secret
supabase secrets delete VARIABLE_NAME
```

### Required Environment Variables for Edge Functions

Add these secrets to Supabase for your edge functions to work:

```bash
# 1. GITAM Student Token (for student API access)
supabase secrets set GSTUDENT_TOKEN=e8527e8471c1ed1b5f26fb0e6abeb6e0629b3f31f25...

# 2. Supabase URL (auto-set by Supabase, but can be overridden)
supabase secrets set SUPABASE_URL=https://iablqyjyerpumszenbqa.supabase.co

# 3. Supabase Service Role Key (for database operations)
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# 4. Supabase Anon Key (for client-side operations)
supabase secrets set SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# 5. Supabase DB URL (for direct database connections)
supabase secrets set SUPABASE_DB_URL=postgresql://postgres:password@...
```

### Local Development: .env File Setup

For local development, add these variables to your `.env` file:

```dotenv
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://iablqyjyerpumszenbqa.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Supabase Service Role (server-side only)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# GITAM API Configuration
GSTUDENT_TOKEN=e8527e8471c1ed1b5f26fb0e6abeb6e0629b3f31f25...
GAPI_KEY=gT9xK2mP7vQ4wL8nB3jR6yH1cF5zA0dE9sU2iO4pX7aM...
GAPI_BASE_URL=https://gapi.up.railway.app

# Session Secret
SESSION_SECRET=your-secret-key-change-this-in-production
```

### How to Deploy Environment Variables to Supabase

#### Step 1: Get Your Credentials

Find your credentials in:
1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Settings → API → Copy your keys:
   - **Project URL**: SUPABASE_URL
   - **Anon (public) Key**: SUPABASE_ANON_KEY
   - **Service Role Key**: SUPABASE_SERVICE_ROLE_KEY

#### Step 2: Identify Your GITAM Token

The `GSTUDENT_TOKEN` is obtained when:
- Student logs in to GITAM mobile API
- Check from: `src/lib/gitam/mobile-api.ts`
- Typically stored in session after authentication

#### Step 3: Deploy to Supabase

```bash
# Make sure you're logged in
supabase login

# Navigate to your project
cd "d:\Gitam Leaker\Gitam Repo Website"

# Link to your Supabase project (if not already linked)
supabase link --project-ref YOUR_PROJECT_REF

# Set each environment variable
supabase secrets set GSTUDENT_TOKEN=your_token_here
supabase secrets set SUPABASE_URL=https://iablqyjyerpumszenbqa.supabase.co
supabase secrets set SUPABASE_ANON_KEY=your_anon_key_here
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
supabase secrets set SUPABASE_DB_URL=your_db_url_here

# Verify all secrets are set
supabase secrets list
```

### Access Environment Variables in Edge Functions

```typescript
// Access in your edge function code
serve(async (req: Request) => {
  // Get Supabase credentials
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  
  // Get GITAM API token
  const studentToken = Deno.env.get("GSTUDENT_TOKEN");
  
  // Create Supabase client
  const supabase = createClient(supabaseUrl, supabaseKey);
  
  // Use in your function logic
  return new Response(JSON.stringify({ success: true }));
});
```

### Available Environment Variables

| Variable | Purpose | Required | Set By |
|----------|---------|----------|--------|
| `SUPABASE_URL` | Supabase project URL | ✅ Yes | Manual |
| `SUPABASE_SERVICE_ROLE_KEY` | Full database access | ✅ Yes | Manual |
| `SUPABASE_ANON_KEY` | Client-side access | ✅ Yes | Manual |
| `GSTUDENT_TOKEN` | GITAM student API token | ✅ Yes | Manual |
| `GAPI_KEY` | GITAM API key | ❌ No | Manual |
| `GAPI_BASE_URL` | GITAM API endpoint | ❌ No | Manual |
| `SUPABASE_DB_URL` | Direct database URL | ❌ No | Manual |
| `SESSION_SECRET` | Session encryption key | ✅ Yes | Manual |

### Security Best Practices

⚠️ **IMPORTANT**:
- 🔒 Never commit `.env` files to Git (add to `.gitignore`)
- 🔒 Never share your keys in public repositories
- 🔒 Rotate keys regularly in production
- 🔒 Use separate keys for development and production
- 🔒 In Supabase, only server-side functions get `SUPABASE_SERVICE_ROLE_KEY`

### Consolidated .env File Approach

To avoid confusion between `.env` and `.env.local`, use a **single consolidated `.env` file**:

```bash
# ==========================================
# Supabase Configuration (Public Keys)
# ==========================================
NEXT_PUBLIC_SUPABASE_URL=https://iablqyjyerpumszenbqa.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# ==========================================
# Supabase Configuration (Server-side Only)
# ==========================================
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_DB_URL=postgresql://postgres:password@db.supabase.co:5432/postgres
SUPABASE_URL=https://iablqyjyerpumszenbqa.supabase.co

# ==========================================
# GITAM API Configuration
# ==========================================
GSTUDENT_TOKEN=e8527e8471c1ed1b5f26fb0e6abeb6e0629b3f31f25...
GAPI_KEY=gT9xK2mP7vQ4wL8nB3jR6yH1cF5zA0dE9sU2iO4pX7aM...
GAPI_BASE_URL=https://gapi.up.railway.app

# ==========================================
# Session Configuration
# ==========================================
SESSION_SECRET=your-secret-key-change-this-in-production
```

**Why consolidate?**
- ✅ Single source of truth
- ✅ Easier to manage
- ✅ Reduces confusion
- ✅ Less duplication
- ✅ Simpler backup/restore

---

## 📊 Monitoring & Debugging

### View Function Logs

```bash
# Watch logs in real-time
supabase functions logs faculty-photo --follow

# View recent logs
supabase functions logs faculty-photo

# Show last 100 lines
supabase functions logs faculty-photo --lines 100
```

### Test Function Locally

```bash
# Start local environment
supabase start

# Deploy to local
supabase functions deploy

# Test locally
curl -X POST http://localhost:54321/functions/v1/faculty-photo \
  -H "Content-Type: application/json" \
  -d '{"faculty_id": "12345"}'
```

### Test Deployed Function

```bash
# Call deployed function
curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/faculty-photo \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"faculty_id": "12345"}'
```

### Function Statistics

```bash
# View in Supabase Dashboard:
# 1. Functions → Select function
# 2. See invocation counts
# 3. Monitor performance
# 4. Check error rates
```

---

## 🔧 Troubleshooting

### Function Not Deploying

```bash
# Check status
supabase functions list

# Check for errors
supabase functions logs faculty-photo

# Redeploy
supabase functions deploy faculty-photo
```

### Import Errors

**Error**: `Cannot find module`

```typescript
// ❌ Wrong - direct import
import { something } from "supabase";

// ✅ Correct - use full URL
import { something } from "https://esm.sh/@supabase/supabase-js@2";
```

### CORS Issues

```typescript
// Add CORS headers to response
return new Response(body, {
  status: 200,
  headers: {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  },
});
```

### Authentication Issues

```typescript
// Make sure to use correct key for operations
const supabase = createClient(
  Deno.env.get("SUPABASE_URL") || "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "" // Use service role, not anon
);
```

### Timeout Issues

**Error**: Function timeout (30 second limit)

```typescript
// Optimize long-running operations
// 1. Use pagination for large datasets
// 2. Cache results
// 3. Offload to background jobs
// 4. Use Deno intervals for periodic tasks
```

---

## 📚 Resources

### Documentation
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions)
- [Deno Documentation](https://deno.land/manual)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)

### Examples
- [Supabase Function Examples](https://github.com/supabase/supabase/tree/master/examples)
- [Deno Fresh Examples](https://fresh.deno.dev/docs)

### Learning
- [Edge Computing Concepts](https://www.cloudflare.com/learning/edge-computing/what-is-edge-computing/)
- [Serverless Architecture](https://aws.amazon.com/serverless/)

---

## ✨ Best Practices

### Security
- 🔒 Use `SUPABASE_SERVICE_ROLE_KEY` only in functions
- 🔒 Validate all input parameters
- 🔒 Never expose secrets in logs
- 🔒 Implement rate limiting for public endpoints

### Performance
- ⚡ Use caching for frequently accessed data
- ⚡ Minimize external API calls
- ⚡ Use pagination for large datasets
- ⚡ Optimize database queries with indexes

### Error Handling
- 📝 Log errors properly
- 📝 Return meaningful error messages
- 📝 Use appropriate HTTP status codes
- 📝 Handle timeouts gracefully

### Testing
- ✅ Test locally before deploying
- ✅ Use meaningful test data
- ✅ Monitor in production
- ✅ Set up alerts for failures

---

## 🎯 Next Steps

1. **Prepare Your Code**
   - Write function code in TypeScript
   - Place in `supabase/functions/YOUR_FUNCTION/index.ts`
   - Test locally with `supabase functions deploy`

2. **Set Environment Variables**
   ```bash
   supabase secrets set GITAM_API_KEY=your_key
   supabase secrets set GITAM_API_URL=your_url
   ```

3. **Deploy Functions**
   ```bash
   supabase functions deploy
   ```

4. **Test in Production**
   ```bash
   curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/your-function \
     -H "Authorization: Bearer YOUR_KEY" \
     -d '{"data": "value"}'
   ```

5. **Monitor & Maintain**
   - Check logs regularly
   - Monitor invocations
   - Update code as needed

---

## 📞 Getting Help

- **Supabase Docs**: https://supabase.com/docs/guides/functions
- **Deno Community**: https://discord.gg/deno
- **GitHub Issues**: Create issue with logs and error details
- **Stack Overflow**: Tag with `supabase` and `deno`

---

## 📝 Function Template

Use this template to create new functions:

```typescript
// supabase/functions/template/index.ts

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req: Request) => {
  // CORS handling
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    });
  }

  // Method check
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    // Parse request
    const body = await req.json();

    // Validate input
    if (!body.required_field) {
      return new Response(
        JSON.stringify({ error: "Missing required_field" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Initialize Supabase
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") || "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || ""
    );

    // Your logic here

    // Return success
    return new Response(
      JSON.stringify({ success: true, data: {} }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    // Error handling
    console.error(error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
```

---

**Last Updated**: February 2, 2026

**Version**: 1.0.0

**Ready to write your functions!** ✍️ The framework is set up. Now you add your custom code to the functions in `supabase/functions/` directory.
