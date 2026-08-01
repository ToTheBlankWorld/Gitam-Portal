"use client";

import { Skeleton, configureBoneyard } from "boneyard-js/react";
import { ReactNode } from "react";

// Configure global boneyard settings for dark theme
configureBoneyard({
  color: "rgba(255, 255, 255, 0.06)",
  darkColor: "rgba(255, 255, 255, 0.08)",
  animate: "shimmer",
});

interface SkeletonLoaderProps {
  loading: boolean;
  children: ReactNode;
  name: string;
  fallback?: ReactNode;
  className?: string;
}

/**
 * Wrapper around boneyard Skeleton for consistent loading states.
 * Uses shimmer animation with dark theme colors.
 */
export function SkeletonLoader({
  loading,
  children,
  name,
  fallback,
  className,
}: SkeletonLoaderProps) {
  return (
    <Skeleton
      loading={loading}
      name={name}
      fallback={fallback}
      className={className}
      animate="shimmer"
      color="rgba(255, 255, 255, 0.06)"
      darkColor="rgba(255, 255, 255, 0.1)"
    >
      {children}
    </Skeleton>
  );
}

// ============================================
// MANUAL SKELETON COMPONENTS
// For pages where boneyard auto-detection doesn't work well
// ============================================

interface SkeletonBoxProps {
  className?: string;
  width?: string | number;
  height?: string | number;
  rounded?: "none" | "sm" | "md" | "lg" | "xl" | "full";
}

/**
 * Simple skeleton box with shimmer animation
 */
export function SkeletonBox({
  className = "",
  width,
  height,
  rounded = "md",
}: SkeletonBoxProps) {
  const roundedClasses = {
    none: "",
    sm: "rounded-sm",
    md: "rounded-md",
    lg: "rounded-lg",
    xl: "rounded-xl",
    full: "rounded-full",
  };

  return (
    <div
      className={`skeleton-shimmer bg-foreground/[0.05] ${roundedClasses[rounded]} ${className}`}
      style={{
        width: typeof width === "number" ? `${width}px` : width,
        height: typeof height === "number" ? `${height}px` : height,
      }}
    />
  );
}

/**
 * Skeleton for text lines
 */
export function SkeletonText({
  lines = 1,
  className = "",
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonBox
          key={i}
          height={16}
          width={i === lines - 1 && lines > 1 ? "75%" : "100%"}
          rounded="sm"
        />
      ))}
    </div>
  );
}

/**
 * Skeleton for avatar/profile images
 */
export function SkeletonAvatar({
  size = 48,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <SkeletonBox
      width={size}
      height={size}
      rounded="full"
      className={className}
    />
  );
}

// ============================================
// PRE-BUILT SKELETON LAYOUTS
// ============================================

/**
 * Skeleton for dashboard cards (attendance, results, etc.)
 */
export function DashboardCardSkeleton() {
  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <SkeletonBox width={120} height={20} rounded="sm" />
        <SkeletonBox width={40} height={40} rounded="full" />
      </div>
      <div className="space-y-2">
        <SkeletonBox width="80%" height={32} rounded="md" />
        <SkeletonBox width="60%" height={16} rounded="sm" />
      </div>
      <div className="flex gap-2 mt-4">
        <SkeletonBox width="50%" height={8} rounded="full" />
      </div>
    </div>
  );
}

/**
 * Skeleton for profile page
 */
export function ProfileSkeleton() {
  return (
    <div className="p-6 space-y-6">
      {/* Header with avatar */}
      <div className="flex items-center gap-4">
        <SkeletonAvatar size={80} />
        <div className="space-y-2 flex-1">
          <SkeletonBox width={200} height={24} rounded="md" />
          <SkeletonBox width={150} height={16} rounded="sm" />
        </div>
      </div>
      {/* Info grid */}
      <div className="grid grid-cols-2 gap-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="space-y-1">
            <SkeletonBox width={80} height={12} rounded="sm" />
            <SkeletonBox width="100%" height={20} rounded="md" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton for attendance page
 */
export function AttendanceSkeleton() {
  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="p-4 bg-foreground/[0.05] rounded-xl">
            <SkeletonBox width={60} height={12} rounded="sm" className="mb-2" />
            <SkeletonBox width={80} height={32} rounded="md" />
          </div>
        ))}
      </div>
      {/* Subject list */}
      <div className="space-y-3">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="p-4 bg-foreground/[0.05] rounded-xl flex items-center justify-between"
          >
            <div className="space-y-2 flex-1">
              <SkeletonBox width="70%" height={18} rounded="sm" />
              <SkeletonBox width="40%" height={14} rounded="sm" />
            </div>
            <SkeletonBox width={60} height={60} rounded="full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton for timetable
 */
export function TimetableSkeleton() {
  return (
    <div className="space-y-4">
      {/* Day selector */}
      <div className="flex gap-2">
        {[...Array(6)].map((_, i) => (
          <SkeletonBox key={i} width={50} height={36} rounded="lg" />
        ))}
      </div>
      {/* Schedule items */}
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="p-4 bg-foreground/[0.05] rounded-xl flex gap-4">
            <SkeletonBox width={60} height={40} rounded="md" />
            <div className="flex-1 space-y-2">
              <SkeletonBox width="60%" height={18} rounded="sm" />
              <SkeletonBox width="40%" height={14} rounded="sm" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton for results page
 */
export function ResultsSkeleton() {
  return (
    <div className="space-y-6">
      {/* CGPA summary */}
      <div className="p-6 bg-foreground/[0.05] rounded-xl">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <SkeletonBox width={100} height={14} rounded="sm" />
            <SkeletonBox width={80} height={40} rounded="md" />
          </div>
          <SkeletonBox width={100} height={100} rounded="full" />
        </div>
      </div>
      {/* Semester tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {[...Array(8)].map((_, i) => (
          <SkeletonBox key={i} width={60} height={32} rounded="lg" />
        ))}
      </div>
      {/* Subject grades */}
      <div className="space-y-3">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="p-4 bg-foreground/[0.05] rounded-xl flex items-center justify-between"
          >
            <div className="space-y-1">
              <SkeletonBox width={200} height={16} rounded="sm" />
              <SkeletonBox width={80} height={12} rounded="sm" />
            </div>
            <SkeletonBox width={50} height={28} rounded="md" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Skeleton for list pages (events, courses, faculty)
 */
export function ListSkeleton({ items = 5 }: { items?: number }) {
  return (
    <div className="space-y-4">
      {[...Array(items)].map((_, i) => (
        <div key={i} className="p-4 bg-foreground/[0.05] rounded-xl flex gap-4">
          <SkeletonBox width={64} height={64} rounded="lg" />
          <div className="flex-1 space-y-2">
            <SkeletonBox width="70%" height={18} rounded="sm" />
            <SkeletonBox width="50%" height={14} rounded="sm" />
            <SkeletonBox width="30%" height={12} rounded="sm" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Skeleton for admin tables
 */
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {/* Header */}
      <div className="flex gap-4 p-3 bg-foreground/[0.05] rounded-t-lg">
        <SkeletonBox width="30%" height={16} rounded="sm" />
        <SkeletonBox width="20%" height={16} rounded="sm" />
        <SkeletonBox width="25%" height={16} rounded="sm" />
        <SkeletonBox width="15%" height={16} rounded="sm" />
      </div>
      {/* Rows */}
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="flex gap-4 p-3 bg-white/[0.02] border-b border-border/40">
          <SkeletonBox width="30%" height={14} rounded="sm" />
          <SkeletonBox width="20%" height={14} rounded="sm" />
          <SkeletonBox width="25%" height={14} rounded="sm" />
          <SkeletonBox width={60} height={28} rounded="md" />
        </div>
      ))}
    </div>
  );
}
