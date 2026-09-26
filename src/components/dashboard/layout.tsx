"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard,
  CalendarCheck,
  BookOpen,
  GraduationCap,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  UserRound,
  Shield,
  Edit3,
  MessageCircle,
  ShieldCheck,
  Gavel,
  Home,
} from "lucide-react";
import { GitamRepoLogo } from "@/components/brand/gitamrepo-logo";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { NavProgress } from "@/components/ui/nav-progress";
import { cn } from "@/lib/utils";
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
  { title: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { title: "Results", href: "/dashboard/results", icon: GraduationCap },
  { title: "Course Structure", href: "/dashboard/courses", icon: BookOpen },
  { title: "Attendance", href: "/dashboard/attendance", icon: CalendarCheck },
  { title: "Faculty", href: "/dashboard/faculty", icon: Users },
  { title: "Student Profile", href: "/dashboard/profile", icon: UserRound },
  { title: "SMS History", href: "/dashboard/sms-history", icon: MessageCircle },
  { title: "Security Log", href: "/dashboard/security", icon: ShieldCheck },
  { title: "Disciplinary", href: "/dashboard/disciplinary", icon: Gavel },
  { title: "Residence", href: "/dashboard/residence", icon: Home },
];

const COLLAPSE_KEY = "sidebar_collapsed";

export function DashboardLayout({ children, userId }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [userEmail, setUserEmail] = useState<string>("");
  const [userPhoto, setUserPhoto] = useState<string>("");
  const [userRole, setUserRole] = useState<string>("user");
  const pathname = usePathname();
  const router = useRouter();

  // Inactivity auto-logout was removed: the session has a fixed absolute
  // 24-hour lifetime enforced server-side, so idle time never signs anyone out.

  useServerStatus();

  useEffect(() => {
    setUserEmail(localStorage.getItem("userEmail") || "");
    setUserPhoto(localStorage.getItem("userPhoto") || "");
    setUserRole(localStorage.getItem("userRole") || "user");
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    // Collapsed width is only known after mount, so the sidebar stays hidden
    // until then rather than snapping from expanded to collapsed on load.
    setHydrated(true);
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

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname.startsWith(href);

  const activeTitle = navItems.find((item) => isActive(item.href))?.title ?? "Dashboard";

  const sidebarBody = (
    <>
      {/* Brand */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-border/60 shrink-0",
          collapsed ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        <Link href="/dashboard" className="min-w-0">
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

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto scrollbar-thin p-3 space-y-1">
        {navItems.map((item) => {
          const active = isActive(item.href);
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
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 rounded-xl ring-1 ring-primary/30"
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

      {/* Footer actions */}
      <div className="p-3 border-t border-border/60 space-y-1">
        {userRole === "owner" && (
          <Link
            href="/admin"
            title={collapsed ? "Admin Panel" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl text-sm font-medium transition-colors",
              collapsed ? "justify-center h-10 w-10 mx-auto px-0" : "px-3 py-2.5",
              "text-violet-400 hover:text-violet-300 hover:bg-violet-500/10"
            )}
          >
            <Shield className="w-[18px] h-[18px] shrink-0" />
            {!collapsed && <span>Admin Panel</span>}
          </Link>
        )}
        <Link
          href="/"
          title={collapsed ? "Change Reg No" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-xl text-sm font-medium transition-colors",
            collapsed ? "justify-center h-10 w-10 mx-auto px-0" : "px-3 py-2.5",
            "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05]"
          )}
        >
          <Edit3 className="w-[18px] h-[18px] shrink-0" />
          {!collapsed && <span>Change Reg No</span>}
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

      {/* useSearchParams inside NavProgress needs a Suspense boundary. */}
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>

      {/* Mobile drawer backdrop */}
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

      {/* Main column */}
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
              <h1 className="text-base font-semibold tracking-tight truncate">{activeTitle}</h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <AnimatedThemeToggler />
              <div className="flex items-center gap-2.5 pl-2 pr-1 py-1 rounded-full border border-border/60 bg-white/[0.03]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={userPhoto || `https://api.dicebear.com/7.x/initials/svg?seed=${userEmail}`}
                  alt=""
                  className="w-7 h-7 rounded-full object-cover ring-1 ring-border/60"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      "https://api.dicebear.com/7.x/initials/svg?seed=" + userEmail;
                  }}
                />
                <span className="hidden md:block text-xs text-muted-foreground max-w-[180px] truncate pr-1">
                  {userEmail}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
