/**
 * Example: How to integrate role-based access in your existing pages
 * Copy these patterns to your actual components
 */

// ============================================
// EXAMPLE 1: Server Component with Role Check
// ============================================

import { getUserRole } from "@/lib/roles";
import { redirect } from "next/navigation";

export default async function AdminPage() {
  // Get user email from session/auth (adjust based on your auth setup)
  const userEmail = "user@example.com"; // Get this from your session

  const userRole = await getUserRole(userEmail);

  // Redirect non-admins away
  if (userRole === "user") {
    redirect("/dashboard");
  }

  return (
    <div>
      <h1>Admin Panel</h1>
      <p>Welcome, {userRole === "owner" ? "Owner" : "Admin"}</p>
    </div>
  );
}

// ============================================
// EXAMPLE 2: Client Component with Role Check
// ============================================

"use client";

import { useState, useEffect } from "react";

export default function FeatureAccessExample() {
  const [userRole, setUserRole] = useState<string>("user");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkUserRole = async () => {
      const email = localStorage.getItem("userEmail");
      const response = await fetch("/api/auth/check-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();
      setUserRole(data.role || "user");
      setLoading(false);
    };

    checkUserRole();
  }, []);

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <h2>Feature Access Example</h2>

      {/* Always visible */}
      <div>
        <h3>User Features</h3>
        <p>View dashboard ✓</p>
      </div>

      {/* Only for admin and owner */}
      {(userRole === "admin" || userRole === "owner") && (
        <div style={{ marginTop: "20px", border: "1px solid orange", padding: "10px" }}>
          <h3>Admin Features</h3>
          <button>Manage Users</button>
          <button>View Reports</button>
        </div>
      )}

      {/* Only for owner */}
      {userRole === "owner" && (
        <div style={{ marginTop: "20px", border: "1px solid red", padding: "10px" }}>
          <h3>Owner Features</h3>
          <button>System Settings</button>
          <button>Database Management</button>
        </div>
      )}
    </div>
  );
}

// ============================================
// EXAMPLE 3: Protected API Route
// ============================================

import { withRoleAuth } from "@/lib/role-middleware";
import { NextRequest, NextResponse } from "next/server";

// File: src/app/api/admin/delete-user/route.ts
export const POST = withRoleAuth("owner", async (req, ctx, userInfo) => {
  // Only OWNER can delete users
  const { email } = await req.json();

  // Delete user logic here
  return NextResponse.json({
    success: true,
    message: `User ${email} deleted by ${userInfo.email}`,
  });
});

// ============================================
// EXAMPLE 4: Create an Admin Dashboard Component
// ============================================

import { getAdminUsersList, getRoleDistribution } from "@/lib/admin-utils";

async function AdminDashboard() {
  const users = await getAdminUsersList();
  const distribution = await getRoleDistribution();

  return (
    <div style={{ padding: "20px" }}>
      <h1>Admin Dashboard</h1>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "20px", marginBottom: "30px" }}>
        <div style={{ border: "1px solid #ccc", padding: "15px" }}>
          <h3>Regular Users</h3>
          <p style={{ fontSize: "24px", fontWeight: "bold" }}>{distribution.user}</p>
        </div>
        <div style={{ border: "1px solid #ccc", padding: "15px" }}>
          <h3>Admins</h3>
          <p style={{ fontSize: "24px", fontWeight: "bold" }}>{distribution.admin}</p>
        </div>
        <div style={{ border: "1px solid #ccc", padding: "15px" }}>
          <h3>Owners</h3>
          <p style={{ fontSize: "24px", fontWeight: "bold" }}>{distribution.owner}</p>
        </div>
      </div>

      <h2>All Users</h2>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ backgroundColor: "#f0f0f0" }}>
            <th style={{ border: "1px solid #ddd", padding: "8px" }}>Email</th>
            <th style={{ border: "1px solid #ddd", padding: "8px" }}>Role</th>
            <th style={{ border: "1px solid #ddd", padding: "8px" }}>Last Login</th>
            <th style={{ border: "1px solid #ddd", padding: "8px" }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td style={{ border: "1px solid #ddd", padding: "8px" }}>{user.email}</td>
              <td style={{ border: "1px solid #ddd", padding: "8px" }}>
                <span style={{
                  padding: "4px 8px",
                  borderRadius: "4px",
                  backgroundColor: user.role === "owner" ? "#ffcccc" : user.role === "admin" ? "#fff3cd" : "#d4edda",
                }}>
                  {user.role.toUpperCase()}
                </span>
              </td>
              <td style={{ border: "1px solid #ddd", padding: "8px" }}>
                {new Date(user.last_login_at).toLocaleDateString()}
              </td>
              <td style={{ border: "1px solid #ddd", padding: "8px" }}>
                <button>Promote</button>
                <button>Deactivate</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============================================
// EXAMPLE 5: Promoting a User to Admin
// ============================================

async function promoteUserToAdmin(userEmail: string) {
  const response = await fetch("/api/admin/update-user-role", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@example.com", // Current admin's email
      targetEmail: userEmail,
      newRole: "admin",
    }),
  });

  const data = await response.json();
  if (data.success) {
    console.log(`User promoted to admin: ${userEmail}`);
  }
}

// ============================================
// EXAMPLE 6: Conditional Navigation
// ============================================

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function Navigation() {
  const [userRole, setUserRole] = useState("user");

  useEffect(() => {
    // Fetch user role on mount
    const checkRole = async () => {
      const email = localStorage.getItem("userEmail");
      const res = await fetch("/api/auth/check-user", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setUserRole(data.role);
    };

    checkRole();
  }, []);

  return (
    <nav style={{ display: "flex", gap: "20px", padding: "10px" }}>
      <Link href="/dashboard">Dashboard</Link>

      {(userRole === "admin" || userRole === "owner") && (
        <>
          <Link href="/admin/users">Manage Users</Link>
          <Link href="/admin/analytics">Analytics</Link>
        </>
      )}

      {userRole === "owner" && (
        <>
          <Link href="/admin/system">System Settings</Link>
          <Link href="/admin/database">Database</Link>
        </>
      )}
    </nav>
  );
}

// ============================================
// EXAMPLE 7: Middleware Usage
// ============================================

// File: src/middleware.ts (if you want global middleware)
import { withRoleProtection } from "@/lib/role-middleware";

// Protect all /api/admin/* routes
export const middleware = withRoleProtection("admin");

export const config = {
  matcher: ["/api/admin/:path*"],
};

// ============================================
// EXAMPLE 8: Type-Safe Role Checking
// ============================================

import { hasRole, type UserRole } from "@/lib/roles";

function checkPermission(userRole: UserRole, requiredRole: UserRole): boolean {
  return hasRole(userRole, requiredRole);
}

// Usage:
const userRole: UserRole = "admin";
if (checkPermission(userRole, "user")) {
  // Admin can access user features
}

// ============================================
// EXAMPLE 9: Full Integration Example
// ============================================

// File: src/app/dashboard/admin/page.tsx

import { getUserRole } from "@/lib/roles";
import { getAdminUsersList, getRoleDistribution } from "@/lib/admin-utils";
import { redirect } from "next/navigation";

export default async function AdminPage() {
  // Get email from your auth system (adjust accordingly)
  const userEmail = "admin@example.com";

  // Check role
  const userRole = await getUserRole(userEmail);

  // Protect page
  if (userRole === "user") {
    redirect("/dashboard");
  }

  // Get data for page
  const users = await getAdminUsersList();
  const stats = await getRoleDistribution();

  return (
    <main>
      <h1>Admin Dashboard</h1>

      <section>
        <h2>Statistics</h2>
        <ul>
          <li>Total Users: {stats.user}</li>
          <li>Admins: {stats.admin}</li>
          <li>Owners: {stats.owner}</li>
        </ul>
      </section>

      <section>
        <h2>User Management</h2>
        {users.length > 0 ? (
          <ul>
            {users.map((user) => (
              <li key={user.id}>
                {user.email} - Role: {user.role}
              </li>
            ))}
          </ul>
        ) : (
          <p>No users found</p>
        )}
      </section>
    </main>
  );
}
