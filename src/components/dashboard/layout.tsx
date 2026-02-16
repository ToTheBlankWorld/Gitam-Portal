"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Calendar,
  CalendarDays,
  BookOpen,
  GraduationCap,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Clock,
  Users,
  Trophy,
  PartyPopper,
  Gift,
  Heart,
  Shield,
  Edit3,
  MessageCircle,
} from "lucide-react";
import { GitamRepoLogo } from "@/components/brand/chitti-logo";
import { Button } from "@/components/ui/button";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { cn } from "@/lib/utils";
import { useInactivityLogout } from "@/hooks/use-inactivity-logout";
import { useServerStatus } from "@/hooks/use-server-status";

interface DashboardLayoutProps {
  children: React.ReactNode;
  userId: string;
}

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Attendance",
    href: "/dashboard/attendance",
    icon: Calendar,
  },
  {
    title: "Timetable",
    href: "/dashboard/timetable",
    icon: Clock,
  },
  {
    title: "Results",
    href: "/dashboard/results",
    icon: GraduationCap,
  },
  {
    title: "Courses",
    href: "/dashboard/courses",
    icon: BookOpen,
  },
  {
    title: "Faculty",
    href: "/dashboard/faculty",
    icon: Users,
  },
  {
    title: "Academic Calendar",
    href: "/dashboard/calendar",
    icon: CalendarDays,
  },
  {
    title: "Student Profile",
    href: "/dashboard/profile",
    icon: Users,
  },
  {
    title: "SMS History",
    href: "/dashboard/sms-history",
    icon: MessageCircle,
  },
];

const secondaryNavItems: NavItem[] = [];

export function DashboardLayout({ children, userId }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [userEmail, setUserEmail] = useState<string>("");
  const [userPhoto, setUserPhoto] = useState<string>("");
  const [userRole, setUserRole] = useState<string>("user");
  const pathname = usePathname();
  const router = useRouter();

  // Enable inactivity logout
  useInactivityLogout();

  // Check server status
  useServerStatus();

  // Get user email, photo, and role from localStorage
  useEffect(() => {
    const email = localStorage.getItem("userEmail") || "";
    const photo = localStorage.getItem("userPhoto") || "";
    const role = localStorage.getItem("userRole") || "user";
    setUserEmail(email);
    setUserPhoto(photo);
    setUserRole(role);
  }, []);

  // Close sidebar on mobile when route changes
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    try {
      // Clear localStorage cache
      const keys = Object.keys(localStorage).filter(k => k.startsWith("glearn_"));
      keys.forEach(k => localStorage.removeItem(k));
      console.log(`[Logout] Cleared ${keys.length} cached items`);
      
      // Clear sessionStorage
      sessionStorage.clear();
      
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <div className="min-h-screen bg-chitti-dark dark:bg-chitti-dark light:bg-white">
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
          "fixed top-0 left-0 z-50 h-full bg-chitti-dark-light dark:bg-chitti-dark-light light:bg-gray-50 border-r border-white/5 dark:border-white/5 light:border-gray-200",
          "transition-all duration-300 ease-in-out",
          "lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "lg:w-20" : "lg:w-64",
          "w-72"
        )}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-white/5 dark:border-white/5 light:border-gray-200">
            <Link href="/dashboard">
              <GitamRepoLogo size="sm" showText={!collapsed} />
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
            {/* Main Nav */}
            <div className="space-y-1">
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
                        ? "bg-blue-600 text-white font-medium"
                        : "text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900 hover:bg-white/5 dark:hover:bg-white/5 light:hover:bg-gray-100"
                    )}
                  >
                    <item.icon
                      className={cn(
                        "w-5 h-5 flex-shrink-0",
                        isActive && "text-chitti-dark"
                      )}
                    />
                    {!collapsed && <span>{item.title}</span>}
                    {isActive && (
                      <motion.div
                        layoutId="activeNav"
                        className="absolute left-0 w-1 h-6 bg-blue-600 rounded-r-full -ml-3"
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* Footer */}
          <div className="p-3 border-t border-white/5 dark:border-white/5 light:border-gray-200 space-y-2">
            {(userRole === "admin" || userRole === "owner") && (
              <Link
                href="/admin"
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg w-full",
                  "text-purple-400 dark:text-purple-400 light:text-purple-600 hover:text-purple-300 dark:hover:text-purple-300 light:hover:text-purple-700 hover:bg-purple-500/10 dark:hover:bg-purple-500/10 light:hover:bg-purple-50 transition-colors"
                )}
              >
                <Shield className="w-5 h-5" />
                {!collapsed && <span>Admin Panel</span>}
              </Link>
            )}
            <Link
              href="/"
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg w-full",
                "text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900 hover:bg-white/5 dark:hover:bg-white/5 light:hover:bg-gray-100 transition-colors"
              )}
            >
              <Edit3 className="w-5 h-5" />
              {!collapsed && <span>Change Reg No</span>}
            </Link>
            <button
              onClick={handleLogout}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg w-full",
                "text-red-400 dark:text-red-400 light:text-red-600 hover:text-red-300 dark:hover:text-red-300 light:hover:text-red-700 hover:bg-red-500/10 dark:hover:bg-red-500/10 light:hover:bg-red-50 transition-colors"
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
            "bg-chitti-dark-light dark:bg-chitti-dark-light light:bg-gray-100 border border-white/10 dark:border-white/10 light:border-gray-300 rounded-full",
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
          "min-h-screen bg-chitti-dark dark:bg-chitti-dark light:bg-white transition-all duration-300",
          collapsed ? "lg:ml-20" : "lg:ml-64"
        )}
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-chitti-dark/80 dark:bg-chitti-dark/80 light:bg-white/90 backdrop-blur-xl border-b border-white/5 dark:border-white/5 light:border-gray-200">
          <div className="flex items-center justify-between px-4 lg:px-6 h-16">
            {/* Mobile menu button */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900"
            >
              <Menu className="w-6 h-6" />
            </button>

            {/* Breadcrumb / Title */}
            <div className="hidden lg:block">
              <h1 className="text-lg font-semibold text-white dark:text-white light:text-gray-900">
                {navItems.find((item) => item.href === pathname)?.title ||
                  secondaryNavItems.find((item) => item.href === pathname)?.title ||
                  "Dashboard"}
              </h1>
            </div>

            {/* Right side */}
            <div className="flex items-center gap-2">
              {/* Animated Theme Toggler */}
              <AnimatedThemeToggler />

              {/* Notifications */}
              <button className="relative p-2 text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900 transition-colors">
                <Bell className="w-5 h-5" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
              </button>

              {/* Profile Info (Static - Not Clickable) */}
              <div className="flex items-center gap-3 px-3 py-1.5 rounded-lg">
                <img
                  src={userPhoto || `https://api.dicebear.com/7.x/initials/svg?seed=${userEmail}`}
                  alt="Profile"
                  className="w-8 h-8 rounded-full object-cover border border-white/10 dark:border-white/10 light:border-gray-300"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      "https://api.dicebear.com/7.x/initials/svg?seed=" + userEmail;
                  }}
                />
                <span className="hidden md:block text-sm text-gray-300 dark:text-gray-300 light:text-gray-700">
                  {userEmail}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-4 lg:p-6 bg-chitti-dark dark:bg-chitti-dark light:bg-gray-50">{children}</main>
      </div>
    </div>
  );
}
