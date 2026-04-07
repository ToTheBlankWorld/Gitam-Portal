"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { GraduationCap, ChevronRight, TrendingUp, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

interface SemesterSGPA {
  semester: number;
  sgpa: number;
  credits: number;
}

function ResultsCardSkeleton() {
  return (
    <div className="glass rounded-xl p-6">
      {/* Header skeleton */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <SkeletonBox width={40} height={40} rounded="lg" />
          <SkeletonBox width={80} height={18} rounded="sm" />
        </div>
        <SkeletonBox width={32} height={32} rounded="md" />
      </div>

      {/* CGPA Display skeleton */}
      <div className="text-center mb-6">
        <SkeletonBox width={100} height={40} rounded="md" className="mx-auto" />
        <SkeletonBox width={80} height={14} rounded="sm" className="mx-auto mt-2" />
      </div>

      {/* Chart skeleton */}
      <div className="flex items-end justify-between gap-2 h-24 mb-4">
        {[...Array(6)].map((_, i) => (
          <SkeletonBox key={i} width="100%" height={`${30 + Math.random() * 70}%`} rounded="lg" className="flex-1" />
        ))}
      </div>

      {/* Labels skeleton */}
      <div className="flex justify-between mb-4">
        {[...Array(6)].map((_, i) => (
          <SkeletonBox key={i} width={20} height={12} rounded="sm" className="flex-1 mx-1" />
        ))}
      </div>

      {/* Stats skeleton */}
      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
        <div>
          <SkeletonBox width={70} height={12} rounded="sm" className="mb-1" />
          <SkeletonBox width={50} height={24} rounded="md" />
        </div>
        <div>
          <SkeletonBox width={70} height={12} rounded="sm" className="mb-1" />
          <SkeletonBox width={30} height={24} rounded="md" />
        </div>
      </div>
    </div>
  );
}

export function ResultsCard() {
  const [loading, setLoading] = useState(true);
  const [cgpa, setCgpa] = useState(0);
  const [sgpaHistory, setSgpaHistory] = useState<SemesterSGPA[]>([]);

  useEffect(() => {
    fetchResults();
  }, []);

  const fetchResults = async () => {
    try {
      const response = await fetch("/api/v2/student/results");
      const data = await response.json();
      
      if (data.success) {
        setCgpa(parseFloat(data.latestCgpa) || 0);
        // Merge semesters (Sem 1–4) and sem5Plus into one history array
        const fromSemesters: SemesterSGPA[] = (data.semesters || []).map((sem: { semester: number; performance?: { sgpa: string; credits: string } }) => ({
          semester: sem.semester,
          sgpa: parseFloat(sem.performance?.sgpa || "0"),
          credits: parseInt(sem.performance?.credits || "0"),
        }));
        const fromSem5Plus: SemesterSGPA[] = (data.sem5Plus || [])
          .filter((sem: { performance?: { sgpa: string } | null }) => sem.performance?.sgpa)
          .map((sem: { semester: number; performance?: { sgpa: string; credits: string } }) => ({
            semester: sem.semester,
            sgpa: parseFloat(sem.performance?.sgpa || "0"),
            credits: parseInt(sem.performance?.credits || "0"),
          }));
        const history = [...fromSemesters, ...fromSem5Plus].sort((a, b) => a.semester - b.semester);
        setSgpaHistory(history);
      }
    } catch (error) {
      console.error("Error fetching results:", error);
    } finally {
      setLoading(false);
    }
  };

  const latestSgpa = sgpaHistory.length > 0 ? sgpaHistory[sgpaHistory.length - 1].sgpa : 0;
  const trend = sgpaHistory.length > 1 
    ? sgpaHistory[sgpaHistory.length - 1].sgpa - sgpaHistory[sgpaHistory.length - 2].sgpa 
    : 0;
  const maxSGPA = sgpaHistory.length > 0 ? Math.max(...sgpaHistory.map((s) => s.sgpa)) : 10;

  if (loading) {
    return <ResultsCardSkeleton />;
  }

  return (
    <div className="glass rounded-xl p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-green-500/10 rounded-lg">
            <GraduationCap className="w-5 h-5 text-green-500" />
          </div>
          <h3 className="font-semibold text-white dark:text-white light:text-gray-900">Results</h3>
        </div>
        <Link href="/dashboard/results">
          <Button variant="ghost" size="sm" className="text-gray-400 dark:text-gray-400 light:text-gray-600 hover:text-white dark:hover:text-white light:hover:text-gray-900">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </Link>
      </div>

      {/* CGPA Display */}
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2">
          <span className="text-4xl font-bold text-white dark:text-white light:text-gray-900">
            {cgpa > 0 ? cgpa.toFixed(2) : "--"}
          </span>
          {trend !== 0 && (
            <span
              className={cn(
                "flex items-center text-sm font-medium",
                trend > 0 ? "text-green-400" : "text-red-400"
              )}
            >
              {trend > 0 ? (
                <TrendingUp className="w-4 h-4 mr-1" />
              ) : (
                <TrendingDown className="w-4 h-4 mr-1" />
              )}
              {Math.abs(trend).toFixed(1)}
            </span>
          )}
        </div>
        <p className="text-sm text-gray-400 mt-1">Current CGPA</p>
      </div>

      {/* Semester Progress Chart */}
      {sgpaHistory.length > 0 ? (
        <>
          <div className="flex items-end justify-between gap-2 h-24 mb-4">
            {sgpaHistory.map((sem, index) => {
              const height = (sem.sgpa / 10) * 100;
              return (
                <motion.div
                  key={sem.semester}
                  initial={{ height: 0 }}
                  animate={{ height: `${height}%` }}
                  transition={{ delay: index * 0.1, duration: 0.5 }}
                  className={cn(
                    "flex-1 rounded-t-lg transition-colors cursor-pointer",
                    sem.sgpa === maxSGPA
                      ? "bg-chitti-yellow"
                      : index === sgpaHistory.length - 1
                      ? "bg-blue-500/50"
                      : "bg-white/20 hover:bg-white/30"
                  )}
                  title={`Sem ${sem.semester}: ${sem.sgpa}`}
                />
              );
            })}
          </div>

          {/* Semester Labels */}
          <div className="flex justify-between text-xs text-gray-500">
            {sgpaHistory.map((sem) => (
              <span key={sem.semester} className="flex-1 text-center">
                S{sem.semester}
              </span>
            ))}
          </div>
        </>
      ) : (
        <div className="text-center py-6 text-gray-400">
          <GraduationCap className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No results available</p>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-white/10">
        <div>
          <p className="text-xs text-gray-400 dark:text-gray-400 light:text-gray-600">Latest SGPA</p>
          <p className="text-lg font-semibold text-white dark:text-white light:text-gray-900">
            {latestSgpa > 0 ? latestSgpa.toFixed(2) : "--"}
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-400">Semesters</p>
          <p className="text-lg font-semibold text-blue-400">{sgpaHistory.length}</p>
        </div>
      </div>
    </div>
  );
}
