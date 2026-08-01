"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  BookOpen,
  Users,
  GraduationCap,
  CalendarCheck,
  User,
  MessageCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

const quickActions = [
  {
    title: "Results",
    icon: GraduationCap,
    href: "/dashboard/results",
    color: "text-emerald-400",
    bgColor: "bg-emerald-500/10",
  },
  {
    title: "Courses",
    icon: BookOpen,
    href: "/dashboard/courses",
    color: "text-blue-400",
    bgColor: "bg-blue-500/10",
  },
  {
    title: "Attendance",
    icon: CalendarCheck,
    href: "/dashboard/attendance",
    color: "text-amber-400",
    bgColor: "bg-amber-500/10",
  },
  {
    title: "Faculty",
    icon: Users,
    href: "/dashboard/faculty",
    color: "text-cyan-400",
    bgColor: "bg-cyan-500/10",
  },
  {
    title: "Profile",
    icon: User,
    href: "/dashboard/profile",
    color: "text-violet-400",
    bgColor: "bg-violet-500/10",
  },
  {
    title: "SMS",
    icon: MessageCircle,
    href: "/dashboard/sms-history",
    color: "text-pink-400",
    bgColor: "bg-pink-500/10",
  },
];

export function QuickActionsCard() {
  return (
    <div className="glass rounded-xl p-6">
      <h3 className="font-semibold text-foreground mb-4">
        Quick Actions
      </h3>

      <div className="grid grid-cols-3 gap-3">
        {quickActions.map((action, index) => (
          <motion.div
            key={action.title}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.05 }}
          >
            <Link
              href={action.href}
              className={cn(
                "flex flex-col items-center gap-2 p-3 rounded-lg",
                "bg-foreground/[0.05] hover:bg-foreground/[0.09] transition-all duration-200",
                "group"
              )}
            >
              <div
                className={cn(
                  "p-2 rounded-lg transition-transform group-hover:scale-110",
                  action.bgColor
                )}
              >
                <action.icon className={cn("w-5 h-5", action.color)} />
              </div>
              <span className="text-xs text-center text-muted-foreground group-hover:text-foreground transition-colors">
                {action.title}
              </span>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
