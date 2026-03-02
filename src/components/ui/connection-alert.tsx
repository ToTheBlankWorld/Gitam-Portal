"use client";

import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { AlertType } from "@/hooks/use-alert-settings";

const alertConfig: Record<AlertType, {
  bg: string;
  border: string;
  iconColor: string;
  textColor: string;
  subColor: string;
  Icon: React.ElementType;
  label: string;
}> = {
  good: {
    bg: "bg-green-500/10",
    border: "border-green-500/30",
    iconColor: "text-green-400",
    textColor: "text-green-200",
    subColor: "text-green-200/80",
    Icon: CheckCircle2,
    label: "All Systems Operational",
  },
  update: {
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/30",
    iconColor: "text-yellow-400",
    textColor: "text-yellow-200",
    subColor: "text-yellow-200/80",
    Icon: Info,
    label: "Update / Announcement",
  },
  issue: {
    bg: "bg-red-500/10",
    border: "border-red-500/30",
    iconColor: "text-red-400",
    textColor: "text-red-200",
    subColor: "text-red-200/80",
    Icon: AlertCircle,
    label: "Connection Issues",
  },
};

interface ConnectionAlertProps {
  message: string;
  isVisible: boolean;
  type?: AlertType;
}

export function ConnectionAlert({ message, isVisible, type = "issue" }: ConnectionAlertProps) {
  const config = alertConfig[type];
  const { Icon } = config;

  return (
    <AnimatePresence>
      {isVisible && message && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3 }}
          className={`mb-6 p-4 ${config.bg} border ${config.border} rounded-lg flex items-start gap-3`}
        >
          <Icon className={`w-5 h-5 ${config.iconColor} flex-shrink-0 mt-0.5`} />
          <div className="flex-1">
            <p className={`${config.textColor} text-sm font-medium`}>{config.label}</p>
            <p className={`${config.subColor} text-sm mt-1`}>{message}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
