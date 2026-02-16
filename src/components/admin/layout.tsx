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
  Zap,
  History,
} from "lucide-react";
import { GitamRepoLogo } from "@/components/brand/chitti-logo";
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
  const pathname = usePathname();
  const router = useRouter();

  useInactivityLogout();

  useEffect(() => {
    const email = localStorage.getItem("userEmail") || "";
    setUserEmail(email);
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

  return (
    <div className="min-h-screen bg-chitti-dark">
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
          "fixed top-0 left-0 z-50 h-full bg-chitti-dark-light border-r border-white/5",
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
              href="/owner-choice"
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg w-full",
                "text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900 hover:bg-white/5 dark:hover:bg-white/5 light:hover:bg-gray-100 transition-colors"
              )}
            >
              <Zap className="w-5 h-5" />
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
            "bg-chitti-dark-light dark:bg-chitti-dark-light light:bg-gray-100 border border-white/10 dark:border-white/10 light:border-gray-200 rounded-full",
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
        <header className="sticky top-0 z-30 bg-chitti-dark/80 backdrop-blur-xl border-b border-white/5">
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
