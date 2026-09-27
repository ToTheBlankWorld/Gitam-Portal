"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Settings,
  Users,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  PanelLeftClose,
  PanelLeftOpen,
  History,
  AlertTriangle,
  Zap,
  Shield,
  Loader2,
  BarChart3,
} from "lucide-react";
import { GitamRepoLogo } from "@/components/brand/gitamrepo-logo";
import { NavProgress } from "@/components/ui/nav-progress";
import { cn } from "@/lib/utils";

interface AdminLayoutProps {
  children: React.ReactNode;
}

const navItems = [
  { title: "Users", href: "/admin/users", icon: Users },
  { title: "Protection List", href: "/admin/protection-list", icon: Shield },
  { title: "Rate Limit Control", href: "/admin/rate-limit-control", icon: Zap },
  { title: "Server Settings", href: "/admin/server-settings", icon: Settings },
  { title: "Search Logs", href: "/admin/search-logs-by-user", icon: History },
  { title: "Search Analytics", href: "/admin/search-analytics", icon: BarChart3 },
];

const COLLAPSE_KEY = "admin_sidebar_collapsed";

export function AdminLayout({ children }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [userEmail, setUserEmail] = useState<string>("");
  const [userRole, setUserRole] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  // Inactivity auto-logout removed: the session lifetime is a fixed absolute
  // 24 hours enforced server-side, so idle time never signs anyone out.

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    setHydrated(true);

    const checkUserRole = async () => {
      try {
        const email = localStorage.getItem("userEmail") || "";
        setUserEmail(email);

        // Access is decided by the server from the session/identity cookie;
        // the localStorage email is display-only and must never gate access.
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

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      localStorage.setItem(COLLAPSE_KEY, prev ? "0" : "1");
      return !prev;
    });
  };

  const handleLogout = async () => {
    try {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith("glearn_"));
      keys.forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background grid place-items-center">
        <div className="ambient-glow" aria-hidden="true" />
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-violet-400 mx-auto" />
          <p className="text-sm text-muted-foreground">Verifying access…</p>
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="min-h-screen bg-background grid place-items-center p-4">
        <div className="ambient-glow" aria-hidden="true" />
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-md w-full glass p-8 text-center ring-1 ring-red-500/20"
        >
          <div className="relative inline-grid place-items-center mb-5">
            <div className="absolute inset-0 rounded-full bg-red-500/25 blur-xl" aria-hidden="true" />
            <div className="relative grid place-items-center h-14 w-14 rounded-full bg-red-500/10 ring-1 ring-red-500/30">
              <AlertTriangle className="w-6 h-6 text-red-400" />
            </div>
          </div>

          <h2 className="text-xl font-semibold tracking-tight">Access denied</h2>
          <p className="text-sm text-muted-foreground mt-2">
            Only owners can open the admin panel.
          </p>
          <p className="text-xs text-muted-foreground/70 mt-3">
            Your role:{" "}
            <span className="font-medium text-amber-400 capitalize">{userRole || "unknown"}</span>
          </p>

          <div className="mt-6 space-y-2">
            <button
              onClick={() => router.push("/dashboard")}
              className="w-full h-11 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors"
            >
              Go to dashboard
            </button>
            <button
              onClick={handleLogout}
              className="w-full h-10 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 text-sm transition-colors"
            >
              Logout
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  const sidebarBody = (
    <>
      <div
        className={cn(
          "flex h-16 items-center border-b border-border/60 shrink-0",
          collapsed ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        <Link href="/admin" className="min-w-0">
          <GitamRepoLogo size="sm" showText={!collapsed} />
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden h-8 w-8 grid place-items-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05] transition-colors"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
        {!collapsed && (
          <button
            onClick={toggleCollapsed}
            className="hidden lg:grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05] transition-colors"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <button
          onClick={toggleCollapsed}
          className="hidden lg:grid mx-auto mt-3 h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05] transition-colors"
          aria-label="Expand sidebar"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>
      )}

      {/* Admin badge - violet distinguishes admin from the blue student area */}
      {!collapsed && (
        <div className="mx-3 mt-3 px-3 py-2 rounded-xl bg-violet-500/10 ring-1 ring-violet-500/25 text-center">
          <span className="text-[11px] font-semibold tracking-widest text-violet-300">
            ADMIN PANEL
          </span>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto scrollbar-thin p-3 space-y-1">
        {navItems.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.title : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-3 rounded-xl text-sm font-medium transition-colors group",
                collapsed ? "justify-center h-10 w-10 mx-auto px-0" : "px-3 py-2.5",
                active
                  ? "bg-violet-500/15 text-violet-300"
                  : "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="admin-nav-active"
                  className="absolute inset-0 rounded-xl ring-1 ring-violet-500/30"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              <item.icon
                className={cn(
                  "w-[18px] h-[18px] shrink-0 transition-transform",
                  !active && "group-hover:scale-110"
                )}
              />
              {!collapsed && <span className="truncate">{item.title}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-border/60 space-y-1">
        <Link
          href="/choice-page"
          title={collapsed ? "Back to choice" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-xl text-sm font-medium transition-colors",
            collapsed ? "justify-center h-10 w-10 mx-auto px-0" : "px-3 py-2.5",
            "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05]"
          )}
        >
          <ChevronLeft className="w-[18px] h-[18px] shrink-0" />
          {!collapsed && <span>Back to choice</span>}
        </Link>
        <button
          onClick={handleLogout}
          title={collapsed ? "Logout" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-xl text-sm font-medium transition-colors w-full",
            collapsed ? "justify-center h-10 w-10 mx-auto px-0" : "px-3 py-2.5",
            "text-red-400 hover:text-red-300 hover:bg-red-500/10"
          )}
        >
          <LogOut className="w-[18px] h-[18px] shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="ambient-glow" aria-hidden="true" />

      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>

      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      <aside
        className={cn(
          "fixed top-0 left-0 z-50 h-full flex flex-col",
          "bg-card/70 backdrop-blur-2xl border-r border-border/60",
          "transition-[width,transform] duration-300 ease-out lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "lg:w-[76px]" : "lg:w-64",
          "w-72"
        )}
        style={{ visibility: hydrated ? "visible" : undefined }}
      >
        {sidebarBody}
      </aside>

      <div
        className={cn(
          "min-h-screen transition-[margin] duration-300 ease-out",
          collapsed ? "lg:ml-[76px]" : "lg:ml-64"
        )}
      >
        <header className="sticky top-0 z-30 h-16 border-b border-border/60 bg-background/70 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3 px-4 lg:px-6 h-full">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden h-9 w-9 grid place-items-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05] transition-colors"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <h1 className="text-base font-semibold tracking-tight truncate">
                {navItems.find((item) => item.href === pathname)?.title || "Admin Panel"}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-full border border-border/60 bg-white/[0.03] shrink-0">
              <span className="grid place-items-center w-7 h-7 rounded-full bg-violet-600 text-[11px] font-bold text-white">
                {(userEmail[0] || "A").toUpperCase()}
              </span>
              <span className="hidden md:block text-xs text-muted-foreground max-w-[180px] truncate">
                {userEmail}
              </span>
            </div>
          </div>
        </header>

        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
