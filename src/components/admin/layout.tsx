"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Settings,
  Users,
  LogOut,
  Menu,
  X,
  ChevronRight,
  History,
  AlertTriangle,
  Zap,
  Shield,
} from "lucide-react";
import { GitamRepoLogo } from "@/components/brand/gitamrepo-logo";
import { cn } from "@/lib/utils";
import { useInactivityLogout } from "@/hooks/use-inactivity-logout";

interface AdminLayoutProps {
  children: React.ReactNode;
}

const navItems = [
  {
    title: "Users",
    href: "/admin/users",
    icon: Users,
  },
  {
    title: "Protection List",
    href: "/admin/protection-list",
    icon: Shield,
  },
  {
    title: "Rate Limit Control",
    href: "/admin/rate-limit-control",
    icon: Zap,
  },
  {
    title: "Server Settings",
    href: "/admin/server-settings",
    icon: Settings,
  },
  {
    title: "Search Logs",
    href: "/admin/search-logs-by-user",
    icon: History,
  },
];

export function AdminLayout({ children }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [userEmail, setUserEmail] = useState<string>("");
  const [userRole, setUserRole] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useInactivityLogout();

  // Check user role on mount
  useEffect(() => {
    const checkUserRole = async () => {
      try {
        const email = localStorage.getItem("userEmail") || "";
        setUserEmail(email);

        if (!email) {
          setHasAccess(false);
          setLoading(false);
          return;
        }

        // Fetch user role from API
        const response = await fetch("/api/admin/check-access", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });

        if (!response.ok) {
          setHasAccess(false);
          setUserRole("user");
          setLoading(false);
          return;
        }

        const data = await response.json();
        setUserRole(data.role);
        setHasAccess(data.role === "owner");
      } catch (error) {
        console.error("Error checking user role:", error);
        setHasAccess(false);
      } finally {
        setLoading(false);
      }
    };

    checkUserRole();
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    try {
      const keys = Object.keys(localStorage).filter(k => k.startsWith("glearn_"));
      keys.forEach(k => localStorage.removeItem(k));
      sessionStorage.clear();
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gitamrepo-dark flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-purple-600/30 border-t-purple-600 rounded-full animate-spin mx-auto" />
          <p className="text-gray-400">Verifying access...</p>
        </div>
      </div>
    );
  }

  // Show access denied message
  if (!hasAccess) {
    return (
      <div className="min-h-screen bg-gitamrepo-dark flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="max-w-md w-full"
        >
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-8 text-center space-y-4">
            <div className="flex justify-center">
              <div className="p-4 bg-red-500/20 rounded-full">
                <AlertTriangle className="w-8 h-8 text-red-400" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-white">Access Denied</h2>
            <p className="text-gray-300">
              ⚠️ <span className="font-semibold">Only Owners can access the Admin Panel.</span>
            </p>
            <p className="text-sm text-gray-400">
              Your current role: <span className="font-semibold text-yellow-400 capitalize">{userRole}</span>
            </p>
            <p className="text-xs text-gray-500 pt-2">
              If you believe this is an error, please contact the system administrator.
            </p>
            <div className="pt-4 space-y-2">
              <button
                onClick={() => router.push("/dashboard")}
                className="w-full px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors font-semibold"
              >
                Go to Dashboard
              </button>
              <button
                onClick={handleLogout}
                className="w-full px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded-lg transition-colors text-sm"
              >
                Logout
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gitamrepo-dark">
      {/* Mobile sidebar backdrop */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-50 h-full bg-gitamrepo-dark-light border-r border-white/5",
          "transition-all duration-300 ease-in-out",
          "lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "lg:w-20" : "lg:w-64",
          "w-72"
        )}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-white/5">
            <Link href="/admin">
              <GitamRepoLogo size="sm" showText={!collapsed} />
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Admin Badge */}
          <div className="p-3 m-3 bg-purple-500/10 border border-purple-500/30 rounded-lg text-center">
            <span className="text-xs font-semibold text-purple-300">ADMIN PANEL</span>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200",
                    "group relative",
                    isActive
                      ? "bg-purple-600 text-white dark:text-white light:text-white font-medium"
                      : "text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900 hover:bg-white/5 dark:hover:bg-white/5 light:hover:bg-gray-100"
                  )}
                >
                  <item.icon
                    className={cn(
                      "w-5 h-5 flex-shrink-0",
                      isActive && "text-white dark:text-white light:text-white"
                    )}
                  />
                  {!collapsed && <span>{item.title}</span>}
                  {isActive && (
                    <motion.div
                      layoutId="activeNav"
                      className="absolute left-0 w-1 h-6 bg-purple-600 rounded-r-full -ml-3"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="p-3 border-t border-white/5 space-y-2">
            <Link
              href="/choice-page"
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg w-full",
                "text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900 hover:bg-white/5 dark:hover:bg-white/5 light:hover:bg-gray-100 transition-colors"
              )}
            >
              <ChevronRight className="w-5 h-5" />
              {!collapsed && <span>Back to Choice</span>}
            </Link>
            <button
              onClick={handleLogout}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg w-full",
                "text-red-400 dark:text-red-400 light:text-red-600 hover:text-red-300 dark:hover:text-red-300 light:hover:text-red-700 hover:bg-red-500/10 dark:hover:bg-red-500/10 light:hover:bg-red-100 transition-colors"
              )}
            >
              <LogOut className="w-5 h-5" />
              {!collapsed && <span>Logout</span>}
            </button>
          </div>
        </div>

        {/* Collapse Toggle (Desktop) */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "hidden lg:flex absolute -right-3 top-20",
            "w-6 h-6 items-center justify-center",
            "bg-gitamrepo-dark-light dark:bg-gitamrepo-dark-light light:bg-gray-100 border border-white/10 dark:border-white/10 light:border-gray-200 rounded-full",
            "text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900 transition-colors"
          )}
        >
          <ChevronRight
            className={cn(
              "w-4 h-4 transition-transform",
              collapsed && "rotate-180"
            )}
          />
        </button>
      </aside>

      {/* Main Content */}
      <div
        className={cn(
          "min-h-screen transition-all duration-300",
          collapsed ? "lg:ml-20" : "lg:ml-64"
        )}
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-card/98 border-b border-border/40 shadow-md">
          <div className="flex items-center justify-between px-4 lg:px-6 h-16">
            {/* Mobile menu button */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900"
            >
              <Menu className="w-6 h-6" />
            </button>

            {/* Title */}
            <div className="hidden lg:block">
              <h1 className="text-lg font-semibold text-white dark:text-white light:text-gray-900">
                {navItems.find((item) => item.href === pathname)?.title || "Admin Panel"}
              </h1>
            </div>

            {/* Profile Info */}
            <div className="flex items-center gap-3 px-3 py-1.5 rounded-lg">
              <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center">
                <span className="text-xs font-bold text-white dark:text-white light:text-white">A</span>
              </div>
              <span className="hidden md:block text-sm text-gray-300 dark:text-gray-300 light:text-gray-700">
                {userEmail}
              </span>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
