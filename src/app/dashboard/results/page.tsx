"use client";

import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy,
  TrendingUp,
  TrendingDown,
  GraduationCap,
  BookOpen,
  Target,
  Award,
  ChevronDown,
  ChevronUp,
  Star,
  Minus,
  BarChart3,
  RefreshCw,
  AlertTriangle,
  FileText,
  Calendar,
  Info,
  Calculator,
  X,
  Lightbulb,
  CheckCircle2,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

function ResultsPageSkeleton() {
  return (
    <div className="space-y-6 pb-20">
      {/* Header skeleton */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBox width={180} height={28} rounded="md" />
          <SkeletonBox width={280} height={16} rounded="sm" />
        </div>
        <SkeletonBox width={100} height={36} rounded="md" />
      </div>

      {/* Stats grid skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="glass rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <SkeletonBox width={100} height={14} rounded="sm" />
              <SkeletonBox width={24} height={24} rounded="sm" />
            </div>
            <SkeletonBox width={80} height={36} rounded="md" />
            <SkeletonBox width={60} height={12} rounded="sm" />
          </div>
        ))}
      </div>

      {/* Tabs skeleton */}
      <div className="flex gap-2 mb-6">
        {[...Array(4)].map((_, i) => (
          <SkeletonBox key={i} width={100} height={40} rounded="md" />
        ))}
      </div>

      {/* CGPA chart area skeleton */}
      <div className="glass rounded-xl p-6 space-y-4">
        <SkeletonBox width={150} height={20} rounded="sm" />
        <div className="h-48 flex items-end justify-around gap-3 pt-8">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-2">
              <SkeletonBox width="100%" height={`${30 + Math.random() * 70}%`} rounded="lg" />
              <SkeletonBox width={30} height={12} rounded="sm" />
            </div>
          ))}
        </div>
      </div>

      {/* Semester results skeleton */}
      <div className="space-y-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="glass rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <SkeletonBox width={48} height={48} rounded="lg" />
                <div className="space-y-2">
                  <SkeletonBox width={120} height={18} rounded="sm" />
                  <SkeletonBox width={80} height={14} rounded="sm" />
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right space-y-2">
                  <SkeletonBox width={60} height={20} rounded="sm" className="ml-auto" />
                  <SkeletonBox width={80} height={14} rounded="sm" className="ml-auto" />
                </div>
                <SkeletonBox width={24} height={24} rounded="sm" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Manual subject entry for calculator
interface ManualSubject {
  id: string;
  name: string;
  credits: number;
  grade: string;
}

// Types matching edge function response
interface SessionalSubject {
  subject: string;
  code: string;
  grade: string;
}

interface SemesterPerformance {
  semester: string;
  sgpa: string;
  cgpa: string;
  credits: string;
}

interface SemesterData {
  semester: number;
  subjects: SessionalSubject[];
  performance: SemesterPerformance | null;
}

interface InternalMark {
  subject: string;
  code: string;
  internalMarks: string;
  internalGrade: string;
}

interface ExternalMark {
  subject: string;
  code: string;
  credits: string;
  type: string;
  category: string;
  marks: string;
  grade: string;
  // Sessional 1
  s1Marks: string;
  s1Grade: string;
  s1Month: string;
  s1Year: string;
  // Sessional 2
  s2Marks: string;
  s2Grade: string;
  s2Month: string;
  s2Year: string;
}

interface Sem5PlusData {
  semester: number;
  internal: InternalMark[];
  external: ExternalMark[];
  performance: SemesterPerformance | null;
}

interface SupplyResult {
  subject: string;
  code: string;
  grade: string;
  semester: string;
}

interface SupplyData {
  subjects: SupplyResult[];
  performance: SemesterPerformance | null;
}

interface ResultsResponse {
  success: boolean;
  currentSemester: number;
  semesters: SemesterData[];
  sem5Plus: Sem5PlusData[];
  supply: SupplyData | null;
  latestCgpa: string | null;
  totalCredits: string | null;
  error?: string;
}

// Grade colors
const getGradeColor = (grade: string) => {
  const g = grade.toUpperCase();
  if (g === "O") return "text-green-400 bg-green-500/20 border-green-500/30";
  if (g === "A+" || g === "A") return "text-blue-400 bg-blue-500/20 border-blue-500/30";
  if (g === "B+" || g === "B") return "text-cyan-400 bg-cyan-500/20 border-cyan-500/30";
  if (g === "C") return "text-yellow-400 bg-yellow-500/20 border-yellow-500/30";
  if (g === "P" || g === "S") return "text-purple-400 bg-purple-500/20 border-purple-500/30";
  if (g === "F" || g === "I") return "text-red-400 bg-red-500/20 border-red-500/30";
  return "text-gray-400 bg-gray-500/20 border-gray-500/30";
};

// Get CGPA color and status
const getCGPAStatus = (cgpa: number) => {
  if (cgpa >= 9) return { color: "text-green-500", status: "Outstanding", icon: Trophy };
  if (cgpa >= 8) return { color: "text-chitti-yellow", status: "Excellent", icon: Award };
  if (cgpa >= 7) return { color: "text-blue-500", status: "Good", icon: Star };
  if (cgpa >= 6) return { color: "text-orange-500", status: "Average", icon: Minus };
  return { color: "text-red-500", status: "Needs Improvement", icon: TrendingDown };
};

// CGPA to percentage conversion (GITAM formula)
const cgpaToPercentage = (cgpa: number) => {
  return (cgpa - 0.75) * 10;
};

// Grade to Grade Points mapping (GITAM Evaluation Policy 2025-26)
const gradeToPoints: Record<string, number> = {
  "O": 10,
  "A+": 9,
  "A": 8,
  "B+": 7,
  "B": 6,
  "C": 5,
  "P": 4,
  "S": 4, // Satisfactory
  "F": 0,
  "I": 0, // Incomplete
  "R": 0, // Insufficient attendance
  "Ab": 0, // Absent
};

// Get grade points from grade string
const getGradePoints = (grade: string): number => {
  const g = grade.toUpperCase().trim();
  return gradeToPoints[g] ?? 0;
};

export default function ResultsPage() {
  const [selectedTab, setSelectedTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<ResultsResponse | null>(null);
  const [expandedSemester, setExpandedSemester] = useState<number | null>(null);
  const [showInfoPopup, setShowInfoPopup] = useState(false);
  const [showManualGuide, setShowManualGuide] = useState(false);
  const [error, setError] = useState("");
  
  // Calculator state
  const [calcMode, setCalcMode] = useState<"automatic" | "manual">("automatic");
  const [manualSubjects, setManualSubjects] = useState<ManualSubject[]>([
    { id: "1", name: "Mathematics", credits: 4, grade: "A" },
    { id: "2", name: "Physics", credits: 3, grade: "A+" },
    { id: "3", name: "Chemistry", credits: 3, grade: "B+" },
  ]);

  // Add manual subject
  const addManualSubject = () => {
    const newId = String(Date.now());
    setManualSubjects([...manualSubjects, { id: newId, name: `Subject ${manualSubjects.length + 1}`, credits: 3, grade: "A" }]);
  };

  // Remove manual subject
  const removeManualSubject = (id: string) => {
    if (manualSubjects.length > 1) {
      setManualSubjects(manualSubjects.filter(s => s.id !== id));
    }
  };

  // Update manual subject
  const updateManualSubject = (id: string, field: keyof ManualSubject, value: string | number) => {
    setManualSubjects(manualSubjects.map(s => 
      s.id === id ? { ...s, [field]: value } : s
    ));
  };

  // Calculate SGPA from manual subjects
  const manualSGPA = useMemo(() => {
    let totalCredits = 0;
    let totalGradePoints = 0;
    
    for (const subject of manualSubjects) {
      const gp = getGradePoints(subject.grade);
      totalGradePoints += gp * subject.credits;
      totalCredits += subject.credits;
    }
    
    return totalCredits > 0 ? totalGradePoints / totalCredits : 0;
  }, [manualSubjects]);

  useEffect(() => {
    fetchResults();
  }, []);

  const fetchResults = async () => {
    try {
      setError("");
      const response = await fetch("/api/v2/student/results");
      const result = await response.json();

      if (result.success) {
        setData(result);
        // Expand the current semester
        if (result.currentSemester) {
          setExpandedSemester(result.currentSemester);
        }
      } else {
        setError(result.error || "Failed to fetch results");
      }
    } catch (err) {
      console.error("Error fetching results:", err);
      setError("Failed to connect to results service");
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchResults();
    setRefreshing(false);
  };

  // Computed values
  const cgpa = useMemo(() => {
    if (!data?.latestCgpa) return 0;
    return parseFloat(data.latestCgpa) || 0;
  }, [data]);

  const status = useMemo(() => getCGPAStatus(cgpa), [cgpa]);
  const StatusIcon = status.icon;
  const percentage = useMemo(() => cgpaToPercentage(cgpa), [cgpa]);

  // Build SGPA history from all semesters
  const sgpaHistory = useMemo(() => {
    const history: { semester: number; sgpa: number; credits: number }[] = [];

    // From semesters 1-4
    data?.semesters?.forEach(sem => {
      if (sem.performance?.sgpa) {
        history.push({
          semester: sem.semester,
          sgpa: parseFloat(sem.performance.sgpa) || 0,
          credits: parseInt(sem.performance.credits) || 0,
        });
      }
    });

    // From semesters 5+ (sessional system)
    data?.sem5Plus?.forEach(sem => {
      if (sem.performance?.sgpa) {
        history.push({
          semester: sem.semester,
          sgpa: parseFloat(sem.performance.sgpa) || 0,
          credits: parseInt(sem.performance.credits) || 0,
        });
      }
    });

    return history.sort((a, b) => a.semester - b.semester);
  }, [data]);

  const totalCredits = useMemo(() => {
    if (data?.totalCredits) return parseInt(data.totalCredits) || 0;
    return sgpaHistory.reduce((sum, sem) => sum + sem.credits, 0);
  }, [data, sgpaHistory]);

  // Calculate trend
  const trend = useMemo(() => {
    if (sgpaHistory.length < 2) return 0;
    const lastTwo = sgpaHistory.slice(-2);
    return lastTwo[1].sgpa - lastTwo[0].sgpa;
  }, [sgpaHistory]);

  const totalSemesters = useMemo(() => {
    // Use currentSemester from API if available, otherwise count from data
    if (data?.currentSemester) return data.currentSemester;
    return (data?.semesters?.length || 0) + (data?.sem5Plus?.length || 0);
  }, [data]);

  if (loading) {
    return <ResultsPageSkeleton />;
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Error Banner */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-xl p-4 border border-red-500/30 bg-red-500/10"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <div className="flex-1">
              <p className="text-red-400 font-medium">Error Loading Results</p>
              <p className="text-gray-400 text-sm">{error}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={refreshing}
              className="border-red-500/30 text-red-400 hover:bg-red-500/10"
            >
              <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
            </Button>
          </div>
        </motion.div>
      )}



      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Academic Results</h1>
          <p className="text-gray-400 text-sm">
            {data?.currentSemester 
              ? `Currently in Semester ${data.currentSemester}` 
              : "Your academic performance overview"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowInfoPopup(true)}
            className="border-gray-700"
          >
            <Calculator className="w-4 h-4 mr-2" />
            <span className="hidden sm:inline">How Grades Work</span>
            <Info className="w-4 h-4 sm:hidden" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            className="border-gray-700"
          >
            <RefreshCw className={cn("w-4 h-4 mr-2", refreshing && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* CGPA Hero Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-2xl p-6 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-chitti-yellow/20 to-transparent rounded-full blur-2xl" />
        
        {/* Info button in corner */}
        <button
          onClick={() => setShowInfoPopup(true)}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 transition-colors z-10"
          title="How grades are calculated"
        >
          <Info className="w-5 h-5 text-gray-400 hover:text-chitti-yellow" />
        </button>
        
        <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
          <div className="text-center md:text-left">
            <div className="flex items-center gap-2 mb-2">
              <StatusIcon className={cn("w-6 h-6", status.color)} />
              <span className={cn("text-sm font-medium", status.color)}>{status.status}</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className={cn("text-5xl font-bold", status.color)}>
                {cgpa > 0 ? cgpa.toFixed(2) : "--"}
              </span>
              <span className="text-gray-400">/ 10</span>
            </div>
            <p className="text-gray-400 mt-2">Cumulative Grade Point Average</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="glass rounded-xl p-4 text-center">
              <GraduationCap className="w-5 h-5 mx-auto mb-1 text-blue-500" />
              <span className="text-2xl font-bold">{totalSemesters}</span>
              <p className="text-xs text-gray-400">Semesters</p>
            </div>
            <div className="glass rounded-xl p-4 text-center">
              <BookOpen className="w-5 h-5 mx-auto mb-1 text-green-500" />
              <span className="text-2xl font-bold">{totalCredits}</span>
              <p className="text-xs text-gray-400">Credits</p>
            </div>
            <div className="glass rounded-xl p-4 text-center">
              <Target className="w-5 h-5 mx-auto mb-1 text-purple-500" />
              <span className="text-2xl font-bold">{percentage > 0 ? percentage.toFixed(1) : "--"}%</span>
              <p className="text-xs text-gray-400">Percentage</p>
            </div>
            <div className="glass rounded-xl p-4 text-center">
              {trend >= 0 ? (
                <TrendingUp className="w-5 h-5 mx-auto mb-1 text-green-500" />
              ) : (
                <TrendingDown className="w-5 h-5 mx-auto mb-1 text-red-500" />
              )}
              <span className={cn(
                "text-2xl font-bold",
                trend >= 0 ? "text-green-500" : "text-red-500"
              )}>
                {sgpaHistory.length >= 2 ? (trend >= 0 ? "+" : "") + trend.toFixed(2) : "--"}
              </span>
              <p className="text-xs text-gray-400">Trend</p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList className="glass">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="semesters">Semesters</TabsTrigger>
          <TabsTrigger value="calculator">
            <Calculator className="w-4 h-4 mr-1" />
            Calculator
          </TabsTrigger>
          {data?.supply && (
            <TabsTrigger value="supply">Supply</TabsTrigger>
          )}
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          {/* SGPA Progress Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-xl p-5"
          >
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-5 h-5 text-blue-500" />
              <h3 className="font-semibold">SGPA Progression</h3>
            </div>

            {sgpaHistory.length > 0 ? (
              <div className="space-y-3">
                {sgpaHistory.map((sem, index) => (
                  <div key={sem.semester} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-400">Semester {sem.semester}</span>
                      <span className="font-medium">{sem.sgpa.toFixed(2)}</span>
                    </div>
                    <Progress
                      value={(sem.sgpa / 10) * 100}
                      className="h-3"
                    />
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>{sem.credits} credits</span>
                      {index > 0 && (
                        <span className={cn(
                          sem.sgpa >= sgpaHistory[index - 1].sgpa ? "text-green-500" : "text-red-500"
                        )}>
                          {sem.sgpa >= sgpaHistory[index - 1].sgpa ? "↑" : "↓"}
                          {Math.abs(sem.sgpa - sgpaHistory[index - 1].sgpa).toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-400">
                <GraduationCap className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>No semester results available yet</p>
              </div>
            )}
          </motion.div>

          {/* Quick Stats */}
          {sgpaHistory.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Highest SGPA", value: Math.max(...sgpaHistory.map(s => s.sgpa)).toFixed(2), icon: Trophy, color: "text-green-500" },
                { label: "Lowest SGPA", value: Math.min(...sgpaHistory.map(s => s.sgpa)).toFixed(2), icon: Minus, color: "text-orange-500" },
                { label: "Average SGPA", value: (sgpaHistory.reduce((sum, s) => sum + s.sgpa, 0) / sgpaHistory.length).toFixed(2), icon: Star, color: "text-blue-500" },
                { label: "Latest SGPA", value: sgpaHistory[sgpaHistory.length - 1].sgpa.toFixed(2), icon: Award, color: "text-blue-500" },
              ].map((stat, index) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="glass rounded-xl p-4"
                >
                  <stat.icon className={cn("w-5 h-5 mb-2", stat.color)} />
                  <span className={cn("text-2xl font-bold", stat.color)}>{stat.value}</span>
                  <p className="text-xs text-gray-400 mt-1">{stat.label}</p>
                </motion.div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Semesters Tab - Simple Subject View */}
        <TabsContent value="semesters" className="mt-4 space-y-4">
          {data?.semesters && data.semesters.length > 0 ? (
            data.semesters.map((sem, index) => {
              const isExpanded = expandedSemester === sem.semester;
              const sgpa = sem.performance?.sgpa ? parseFloat(sem.performance.sgpa) : 0;
              
              return (
                <motion.div
                  key={sem.semester}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="glass rounded-xl overflow-hidden"
                >
                  <button
                    onClick={() => setExpandedSemester(isExpanded ? null : sem.semester)}
                    className="w-full p-4 flex items-center justify-between hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-lg flex items-center justify-center font-bold",
                        sgpa >= 9 ? "bg-green-500/20 text-green-500" :
                        sgpa >= 8 ? "bg-chitti-yellow/20 text-chitti-yellow" :
                        sgpa >= 7 ? "bg-blue-500/20 text-blue-500" :
                        sgpa >= 6 ? "bg-orange-500/20 text-orange-500" : "bg-red-500/20 text-red-500"
                      )}>
                        {sem.semester}
                      </div>
                      <div className="text-left">
                        <h3 className="font-semibold">Semester {sem.semester}</h3>
                        <p className="text-sm text-gray-400">{sem.subjects.length} subjects</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      {sem.performance && (
                        <div className="text-right">
                          <span className={cn(
                            "text-xl font-bold",
                            sgpa >= 9 ? "text-green-500" :
                            sgpa >= 8 ? "text-chitti-yellow" :
                            sgpa >= 7 ? "text-blue-500" :
                            sgpa >= 6 ? "text-orange-500" : "text-red-500"
                          )}>
                            {sgpa.toFixed(2)}
                          </span>
                          <p className="text-xs text-gray-400">SGPA</p>
                        </div>
                      )}
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="border-t border-gray-800"
                      >
                        <div className="p-4 space-y-4">
                          {/* Performance Summary */}
                          {sem.performance && (
                            <div className="grid grid-cols-3 gap-4 mb-4">
                              <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                                <span className="text-xs text-gray-400">SGPA</span>
                                <p className="text-lg font-bold">{sem.performance.sgpa}</p>
                              </div>
                              <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                                <span className="text-xs text-gray-400">CGPA</span>
                                <p className="text-lg font-bold">{sem.performance.cgpa}</p>
                              </div>
                              <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                                <span className="text-xs text-gray-400">Credits</span>
                                <p className="text-lg font-bold">{sem.performance.credits}</p>
                              </div>
                            </div>
                          )}

                          {/* Subjects List */}
                          <div className="space-y-2">
                            {sem.subjects.map((subject, idx) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between p-3 bg-gray-800/30 rounded-lg"
                              >
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm truncate">{subject.subject}</p>
                                  <p className="text-xs text-gray-500">{subject.code}</p>
                                </div>
                                <span className={cn(
                                  "px-3 py-1 rounded-lg text-sm font-bold border",
                                  getGradeColor(subject.grade)
                                )}>
                                  {subject.grade}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })
          ) : null}

          {/* Semester 5+ with Calculated SGPA */}
          {data?.sem5Plus && data.sem5Plus.length > 0 && (
            data.sem5Plus.map((sem, index) => {
              const isExpanded = expandedSemester === sem.semester;
              
              // Build subjects list from external marks
              const subjectsWithCredits = sem.external.map(ext => {
                const intl = sem.internal.find(i => i.code === ext.code);
                const credits = ext?.credits ? parseInt(ext.credits) : 3;
                const finalGrade = ext.s2Grade || ext.s1Grade || "";
                return {
                  code: ext.code,
                  subject: ext.subject,
                  internalMarks: intl?.internalMarks || "",
                  internalGrade: intl?.internalGrade || "",
                  s1Marks: ext.s1Marks || "",
                  s1Grade: ext.s1Grade || "",
                  s2Marks: ext.s2Marks || "",
                  s2Grade: ext.s2Grade || "",
                  externalGrade: finalGrade,
                  credits: credits > 0 ? credits : 3,
                };
              });
              
              const realSGPA = parseFloat(sem.performance?.sgpa || "0") || 0;
              const totalCredits = subjectsWithCredits.reduce((sum, s) => sum + s.credits, 0);
              
              return (
                <motion.div
                  key={`sem5-${sem.semester}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: ((data.semesters?.length || 0) + index) * 0.05 }}
                  className="glass rounded-xl overflow-hidden"
                >
                  <button
                    onClick={() => setExpandedSemester(isExpanded ? null : sem.semester)}
                    className="w-full p-4 flex items-center justify-between hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-lg flex items-center justify-center font-bold",
                        realSGPA >= 9 ? "bg-green-500/20 text-green-500" :
                        realSGPA >= 8 ? "bg-chitti-yellow/20 text-chitti-yellow" :
                        realSGPA >= 7 ? "bg-blue-500/20 text-blue-500" :
                        realSGPA >= 6 ? "bg-orange-500/20 text-orange-500" : "bg-purple-500/20 text-purple-500"
                      )}>
                        {sem.semester}
                      </div>
                      <div className="text-left">
                        <h3 className="font-semibold">Semester {sem.semester}</h3>
                        <p className="text-sm text-gray-400">{sem.external.length} subjects</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="flex flex-col items-end">
                          <span className={cn(
                            "text-xl font-bold",
                            realSGPA >= 9 ? "text-green-500" :
                            realSGPA >= 8 ? "text-chitti-yellow" :
                            realSGPA >= 7 ? "text-blue-500" :
                            realSGPA >= 6 ? "text-orange-500" : "text-purple-500"
                          )}>
                            {realSGPA > 0 ? realSGPA.toFixed(2) : "--"}
                          </span>
                          <span className="text-xs text-gray-400">SGPA</span>
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="border-t border-gray-800"
                      >
                        <div className="p-4 space-y-4">
                          {/* Performance Summary */}
                          <div className="grid grid-cols-3 gap-4 mb-4">
                            <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                              <span className="text-xs text-gray-400">SGPA</span>
                              <p className={cn(
                                "text-lg font-bold",
                                realSGPA >= 8 ? "text-chitti-yellow" : ""
                              )}>{realSGPA.toFixed(2)}</p>
                            </div>
                            <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                              <span className="text-xs text-gray-400">Credits</span>
                              <p className="text-lg font-bold">{totalCredits}</p>
                            </div>
                            <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                              <span className="text-xs text-gray-400">Percentage</span>
                              <p className="text-lg font-bold text-purple-400">{cgpaToPercentage(realSGPA).toFixed(1)}%</p>
                            </div>
                          </div>

                          {/* Subjects Table */}
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="border-b border-gray-700">
                                  <th className="text-left py-2 px-2 text-gray-400 font-medium">Subject</th>
                                  <th className="text-center py-2 px-2 text-gray-400 font-medium w-14">Cr</th>
                                  <th className="text-center py-2 px-2 text-gray-400 font-medium">Internal</th>
                                  <th className="text-center py-2 px-2 text-gray-400 font-medium">S1</th>
                                  <th className="text-center py-2 px-2 text-gray-400 font-medium">S2</th>
                                </tr>
                              </thead>
                              <tbody>
                                {subjectsWithCredits.map((subject, idx) => (
                                  <tr key={idx} className="border-b border-gray-800/50 hover:bg-white/5">
                                    <td className="py-3 px-2">
                                      <p className="font-medium text-white truncate max-w-[150px] sm:max-w-[200px]">{subject.subject}</p>
                                      <p className="text-[10px] text-gray-500">{subject.code}</p>
                                    </td>
                                    <td className="text-center py-3 px-2">
                                      <span className="text-gray-300">{subject.credits}</span>
                                    </td>
                                    <td className="text-center py-3 px-2">
                                      {subject.internalGrade ? (
                                        <span className={cn(
                                          "px-2 py-0.5 rounded text-xs font-bold",
                                          getGradeColor(subject.internalGrade)
                                        )}>
                                          {subject.internalGrade}
                                        </span>
                                      ) : subject.internalMarks ? (
                                        <span className="text-gray-400">{subject.internalMarks}</span>
                                      ) : (
                                        <span className="text-gray-600">-</span>
                                      )}
                                    </td>
                                    <td className="text-center py-3 px-2">
                                      <div className="flex flex-col items-center gap-0.5">
                                        {subject.s1Grade ? (
                                          <span className={cn(
                                            "px-1.5 py-0.5 rounded text-[10px] font-bold",
                                            getGradeColor(subject.s1Grade)
                                          )}>
                                            {subject.s1Grade}
                                          </span>
                                        ) : null}
                                        {subject.s1Marks && (
                                          <span className="text-[10px] text-gray-500">{subject.s1Marks}</span>
                                        )}
                                        {!subject.s1Grade && !subject.s1Marks && (
                                          <span className="text-gray-600">-</span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="text-center py-3 px-2">
                                      <div className="flex flex-col items-center gap-0.5">
                                        {subject.s2Grade ? (
                                          <span className={cn(
                                            "px-1.5 py-0.5 rounded text-[10px] font-bold",
                                            getGradeColor(subject.s2Grade)
                                          )}>
                                            {subject.s2Grade}
                                          </span>
                                        ) : null}
                                        {subject.s2Marks && (
                                          <span className="text-[10px] text-gray-500">{subject.s2Marks}</span>
                                        )}
                                        {!subject.s2Grade && !subject.s2Marks && (
                                          <span className="text-gray-600">-</span>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })
          )}

          {/* No results fallback */}
          {(!data?.semesters || data.semesters.length === 0) && (!data?.sem5Plus || data.sem5Plus.length === 0) && (
            <div className="glass rounded-xl p-8 text-center">
              <GraduationCap className="w-16 h-16 mx-auto mb-4 text-gray-600" />
              <h3 className="text-lg font-semibold mb-2">No Results Available</h3>
              <p className="text-gray-400">Your semester results will appear here once published</p>
            </div>
          )}
        </TabsContent>

        {/* Calculator Tab */}
        <TabsContent value="calculator" className="mt-4 space-y-4">
          {/* Mode Toggle */}
          <div className="glass rounded-xl p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-chitti-yellow" />
                <h3 className="font-semibold">SGPA Calculator</h3>
              </div>
              <button
                onClick={() => setShowInfoPopup(true)}
                className="p-2 rounded-full hover:bg-white/10 transition-colors"
              >
                <Info className="w-4 h-4 text-gray-400 hover:text-chitti-yellow" />
              </button>
            </div>
            
            {/* Mode Buttons */}
            <div className="flex gap-2 p-1 bg-gray-800/50 rounded-lg mb-4">
              <button
                onClick={() => setCalcMode("automatic")}
                className={cn(
                  "flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors",
                  calcMode === "automatic" 
                    ? "bg-chitti-yellow text-black" 
                    : "text-gray-400 hover:text-white"
                )}
              >
                Automatic
              </button>
              <button
                onClick={() => setCalcMode("manual")}
                className={cn(
                  "flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors",
                  calcMode === "manual" 
                    ? "bg-chitti-yellow text-black" 
                    : "text-gray-400 hover:text-white"
                )}
              >
                Manual
              </button>
            </div>

            {/* Automatic Mode */}
            {calcMode === "automatic" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-4"
              >
                {data?.sem5Plus && data.sem5Plus.length > 0 ? (
                  data.sem5Plus.map((sem) => {
                    // Build subjects list from external marks
                    const subjectsWithCredits = sem.external.map(ext => {
                      const intl = sem.internal.find(i => i.code === ext.code);
                      const credits = ext?.credits ? parseInt(ext.credits) : 3;
                      const finalGrade = ext.s2Grade || ext.s1Grade || "";
                      return {
                        code: ext.code,
                        subject: ext.subject,
                        internalGrade: intl?.internalGrade || "",
                        internalMarks: intl?.internalMarks || "",
                        externalGrade: finalGrade,
                        s1Grade: ext.s1Grade || "",
                        s2Grade: ext.s2Grade || "",
                        credits: credits > 0 ? credits : 3,
                      };
                    });
                    
                    const realSGPA = parseFloat(sem.performance?.sgpa || "0") || 0;
                    const totalCredits = subjectsWithCredits.reduce((sum, s) => sum + s.credits, 0);
                    
                    return (
                      <div key={sem.semester} className="bg-gray-800/30 rounded-xl p-4">
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="font-semibold">Semester {sem.semester}</h4>
                          <span className={cn(
                            "text-2xl font-bold",
                            realSGPA >= 9 ? "text-green-500" :
                            realSGPA >= 8 ? "text-chitti-yellow" :
                            realSGPA >= 7 ? "text-blue-500" :
                            realSGPA >= 6 ? "text-orange-500" : "text-purple-500"
                          )}>
                            {realSGPA > 0 ? realSGPA.toFixed(2) : "--"}
                          </span>
                        </div>
                        
                        <div className="grid grid-cols-3 gap-3 mb-4">
                          <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                            <span className="text-xs text-gray-400">SGPA</span>
                            <p className="text-lg font-bold">{realSGPA.toFixed(2)}</p>
                          </div>
                          <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                            <span className="text-xs text-gray-400">Credits</span>
                            <p className="text-lg font-bold">{totalCredits}</p>
                          </div>
                          <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                            <span className="text-xs text-gray-400">Percentage</span>
                            <p className="text-lg font-bold text-purple-400">
                              {realSGPA > 0 ? cgpaToPercentage(realSGPA).toFixed(1) : "--"}%
                            </p>
                          </div>
                        </div>

                        {/* Subjects */}
                        <div className="space-y-2">
                          {subjectsWithCredits.map((subject, idx) => (
                            <div key={idx} className="flex items-center justify-between p-2 bg-gray-800/50 rounded-lg text-sm">
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">{subject.subject}</p>
                                <p className="text-xs text-gray-500">{subject.credits} credits</p>
                              </div>
                              <div className="flex gap-2">
                                {subject.internalGrade && (
                                  <span className={cn(
                                    "px-2 py-0.5 rounded text-xs font-bold",
                                    getGradeColor(subject.internalGrade)
                                  )}>
                                    Int: {subject.internalGrade}
                                  </span>
                                )}
                                {subject.externalGrade && (
                                  <span className={cn(
                                    "px-2 py-0.5 rounded text-xs font-bold",
                                    getGradeColor(subject.externalGrade)
                                  )}>
                                    Ext: {subject.externalGrade}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        <p className="text-[10px] text-gray-500 mt-3 flex items-center gap-1">
                          <Info className="w-3 h-3" />
                          Official SGPA from GITAM system
                        </p>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-8">
                    <Calculator className="w-12 h-12 mx-auto mb-3 text-gray-600" />
                    <p className="text-gray-400 mb-2">No current semester data for automatic calculation</p>
                    <p className="text-sm text-gray-500">Switch to Manual mode to calculate SGPA</p>
                  </div>
                )}
              </motion.div>
            )}

            {/* Manual Mode */}
            {calcMode === "manual" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-4"
              >
                {/* Guide Button */}
                <button
                  onClick={() => setShowManualGuide(true)}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-blue-500/10 border border-blue-500/30 rounded-lg text-blue-400 hover:bg-blue-500/20 transition-colors text-sm"
                >
                  <Lightbulb className="w-4 h-4" />
                  How to use this calculator
                </button>

                {/* Result Card */}
                <div className="bg-gradient-to-r from-chitti-yellow/10 to-transparent rounded-xl p-4 border border-chitti-yellow/20">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                      <span className="text-xs text-gray-400">Your SGPA</span>
                      <p className={cn(
                        "text-2xl font-bold",
                        manualSGPA >= 9 ? "text-green-500" :
                        manualSGPA >= 8 ? "text-chitti-yellow" :
                        manualSGPA >= 7 ? "text-blue-500" :
                        manualSGPA >= 6 ? "text-orange-500" : "text-purple-500"
                      )}>
                        {manualSGPA.toFixed(2)}
                      </p>
                    </div>
                    <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                      <span className="text-xs text-gray-400">Total Credits</span>
                      <p className="text-2xl font-bold">
                        {manualSubjects.reduce((sum, s) => sum + s.credits, 0)}
                      </p>
                    </div>
                    <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                      <span className="text-xs text-gray-400">Percentage</span>
                      <p className="text-2xl font-bold text-purple-400">
                        {cgpaToPercentage(manualSGPA).toFixed(1)}%
                      </p>
                    </div>
                  </div>
                </div>

                {/* Subject Entries */}
                <div className="space-y-3">
                  {manualSubjects.map((subject, idx) => (
                    <div key={subject.id} className="bg-gray-800/30 rounded-lg p-3">
                      <div className="flex items-center gap-3">
                        <div className="flex-1">
                          <input
                            type="text"
                            value={subject.name}
                            onChange={(e) => updateManualSubject(subject.id, "name", e.target.value)}
                            className="w-full bg-transparent border-none text-sm font-medium focus:outline-none placeholder:text-gray-600"
                            placeholder="Type subject name..."
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={subject.credits}
                            onChange={(e) => updateManualSubject(subject.id, "credits", parseInt(e.target.value))}
                            className="bg-gray-800 text-sm rounded px-2 py-1 border border-gray-700 focus:outline-none focus:border-chitti-yellow"
                          >
                            {[1, 2, 3, 4, 5, 6].map(c => (
                              <option key={c} value={c}>{c} cr</option>
                            ))}
                          </select>
                          <select
                            value={subject.grade}
                            onChange={(e) => updateManualSubject(subject.id, "grade", e.target.value)}
                            className={cn(
                              "text-sm rounded px-2 py-1 border focus:outline-none focus:border-chitti-yellow font-bold",
                              getGradeColor(subject.grade)
                            )}
                          >
                            {["O", "A+", "A", "B+", "B", "C", "P", "F"].map(g => (
                              <option key={g} value={g} className="bg-gray-800 text-white">{g}</option>
                            ))}
                          </select>
                          <button
                            onClick={() => removeManualSubject(subject.id)}
                            className="p-1.5 rounded hover:bg-red-500/20 text-gray-500 hover:text-red-400 transition-colors"
                            disabled={manualSubjects.length <= 1}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add Subject Button */}
                <button
                  onClick={addManualSubject}
                  className="w-full py-3 border-2 border-dashed border-gray-700 rounded-lg text-gray-400 hover:border-chitti-yellow hover:text-chitti-yellow transition-colors flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Subject
                </button>

                {/* Grade Reference */}
                <div className="bg-gray-800/30 rounded-lg p-3">
                  <p className="text-xs text-gray-500 mb-2">Grade Points Reference:</p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {[
                      { grade: "O", points: 10 },
                      { grade: "A+", points: 9 },
                      { grade: "A", points: 8 },
                      { grade: "B+", points: 7 },
                      { grade: "B", points: 6 },
                      { grade: "C", points: 5 },
                      { grade: "P", points: 4 },
                      { grade: "F", points: 0 },
                    ].map(({ grade, points }) => (
                      <span key={grade} className={cn(
                        "px-2 py-1 rounded",
                        getGradeColor(grade)
                      )}>
                        {grade}={points}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </TabsContent>

        {/* Supply Results Tab */}
        <TabsContent value="supply" className="mt-4">
          {data?.supply ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass rounded-xl p-4"
            >
              <div className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-orange-400" />
                </div>
                <div>
                  <h3 className="font-semibold">Supplementary Results</h3>
                  <p className="text-xs text-gray-400">Re-examination results</p>
                </div>
              </div>

              {/* Performance */}
              {data.supply.performance && (
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                    <span className="text-xs text-gray-400">SGPA</span>
                    <p className="text-lg font-bold text-orange-400">{data.supply.performance.sgpa}</p>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                    <span className="text-xs text-gray-400">CGPA</span>
                    <p className="text-lg font-bold">{data.supply.performance.cgpa}</p>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-3 text-center">
                    <span className="text-xs text-gray-400">Credits</span>
                    <p className="text-lg font-bold">{data.supply.performance.credits}</p>
                  </div>
                </div>
              )}

              {/* Subjects */}
              <div className="space-y-2">
                {data.supply.subjects.map((subject, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 bg-gray-800/30 rounded-lg"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{subject.subject}</p>
                      <p className="text-xs text-gray-500">{subject.code}</p>
                    </div>
                    <span className={cn(
                      "px-3 py-1 rounded-lg text-sm font-bold border",
                      getGradeColor(subject.grade)
                    )}>
                      {subject.grade}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          ) : (
            <div className="glass rounded-xl p-8 text-center">
              <Trophy className="w-16 h-16 mx-auto mb-4 text-gray-600" />
              <h3 className="text-lg font-semibold mb-2">No Supply Results</h3>
              <p className="text-gray-400">Great job! No supplementary exams found</p>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Info Popup Modal */}
      <AnimatePresence>
        {showInfoPopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowInfoPopup(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto"
            >
              {/* Header */}
              <div className="sticky top-0 bg-chitti-dark-light/95 backdrop-blur-sm p-4 border-b border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-chitti-yellow" />
                  <h2 className="font-bold text-lg">SGPA Calculation Guide</h2>
                </div>
                <button
                  onClick={() => setShowInfoPopup(false)}
                  className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 space-y-5">
                {/* How It Works Section */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Info className="w-4 h-4 text-blue-400" />
                    <h3 className="font-semibold text-blue-400">How SGPA is Calculated</h3>
                  </div>
                  <div className="bg-gray-800/50 rounded-xl p-4 space-y-3 text-sm">
                    <p className="text-gray-300">
                      Based on <span className="text-chitti-yellow font-medium">GITAM Evaluation Policy 2025-26</span>, your grade is calculated using:
                    </p>
                    <div className="bg-gray-900/50 rounded-lg p-3 font-mono text-xs">
                      <p className="text-chitti-yellow mb-2">Weighted Grade Point (WGP) =</p>
                      <p className="text-gray-300 pl-2">(Sessional I × 0.30) +</p>
                      <p className="text-gray-300 pl-2">(Learning Engagement × 0.25) +</p>
                      <p className="text-gray-300 pl-2">(Sessional II × 0.45)</p>
                    </div>
                    <div className="bg-gray-900/50 rounded-lg p-3 font-mono text-xs">
                      <p className="text-chitti-yellow mb-2">SGPA =</p>
                      <p className="text-gray-300 pl-2">Σ (Grade Points × Credits) / Σ Credits</p>
                    </div>
                  </div>
                </div>

                {/* Grade Points Table */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Star className="w-4 h-4 text-chitti-yellow" />
                    <h3 className="font-semibold text-chitti-yellow">Grade Points Table</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {[
                      { grade: "O", points: 10, desc: "Outstanding", color: "text-green-400" },
                      { grade: "A+", points: 9, desc: "Excellent", color: "text-blue-400" },
                      { grade: "A", points: 8, desc: "Very Good", color: "text-blue-400" },
                      { grade: "B+", points: 7, desc: "Good", color: "text-cyan-400" },
                      { grade: "B", points: 6, desc: "Above Average", color: "text-cyan-400" },
                      { grade: "C", points: 5, desc: "Average", color: "text-yellow-400" },
                      { grade: "P", points: 4, desc: "Pass", color: "text-purple-400" },
                      { grade: "F", points: 0, desc: "Fail", color: "text-red-400" },
                    ].map((item) => (
                      <div key={item.grade} className="bg-gray-800/50 rounded-lg p-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={cn("font-bold", item.color)}>{item.grade}</span>
                          <span className="text-gray-500">{item.desc}</span>
                        </div>
                        <span className="font-bold">{item.points}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Assessment Structure */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <FileText className="w-4 h-4 text-purple-400" />
                    <h3 className="font-semibold text-purple-400">Assessment Structure</h3>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="bg-gray-800/50 rounded-lg p-3 flex items-center justify-between">
                      <span className="text-gray-300">Sessional I (Midterm)</span>
                      <span className="font-bold text-chitti-yellow">30 marks (30%)</span>
                    </div>
                    <div className="bg-gray-800/50 rounded-lg p-3 flex items-center justify-between">
                      <span className="text-gray-300">Learning Engagement</span>
                      <span className="font-bold text-chitti-yellow">25 marks (25%)</span>
                    </div>
                    <div className="bg-gray-800/50 rounded-lg p-3 flex items-center justify-between">
                      <span className="text-gray-300">Sessional II (End Sem)</span>
                      <span className="font-bold text-chitti-yellow">45 marks (45%)</span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    * Minimum 75% attendance required for Sessional I & II
                  </p>
                </div>

                {/* Tips Section */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Lightbulb className="w-4 h-4 text-green-400" />
                    <h3 className="font-semibold text-green-400">Tips to Improve Your Score</h3>
                  </div>
                  <div className="space-y-2">
                    {[
                      {
                        title: "Focus on Sessional II",
                        desc: "It carries 45% weightage - the highest among all components",
                      },
                      {
                        title: "Maintain 75%+ Attendance",
                        desc: "Below 75% results in 'R' grade and supplementary exam",
                      },
                      {
                        title: "Active Learning Engagement",
                        desc: "Participate in all LE activities - contributes 25% to your grade",
                      },
                      {
                        title: "Score 25+ in Sessionals",
                        desc: "Minimum 25 out of 75 marks in S1+S2 combined is required to pass",
                      },
                      {
                        title: "Aim for Consistency",
                        desc: "A good performance in all components ensures better weighted average",
                      },
                      {
                        title: "Review & Revaluation",
                        desc: "If unsatisfied, apply for answer script review during notified time",
                      },
                    ].map((tip, idx) => (
                      <div key={idx} className="bg-gray-800/30 rounded-lg p-3 flex gap-3">
                        <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="font-medium text-sm text-gray-200">{tip.title}</p>
                          <p className="text-xs text-gray-500">{tip.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pass Criteria */}
                <div className="bg-orange-500/10 border border-orange-500/30 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="w-4 h-4 text-orange-400" />
                    <h4 className="font-semibold text-orange-400 text-sm">Pass Criteria</h4>
                  </div>
                  <ul className="text-xs text-gray-300 space-y-1">
                    <li>• Minimum 25/75 marks in Sessional I + Sessional II combined</li>
                    <li>• Minimum Grade Point of 4 (P grade) required to pass</li>
                    <li>• Practical courses require minimum 35 (RG) or 50 (AG) marks</li>
                    <li>• Supplementary exams have grade cap of B (attendance 50-75%) or C (below 50%)</li>
                  </ul>
                </div>

                {/* Source */}
                <p className="text-[10px] text-gray-600 text-center">
                  Source: GITAM Evaluation Policy 2025-26 (ODA/P/001)
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Manual Calculator Guide Popup */}
      <AnimatePresence>
        {showManualGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowManualGuide(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass rounded-2xl max-w-md w-full max-h-[80vh] overflow-y-auto"
            >
              {/* Header */}
              <div className="sticky top-0 bg-chitti-dark-light/95 backdrop-blur-sm p-4 border-b border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-blue-400" />
                  <h2 className="font-bold text-lg">How to Use</h2>
                </div>
                <button
                  onClick={() => setShowManualGuide(false)}
                  className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 space-y-4">
                {/* Steps */}
                <div className="space-y-3">
                  {[
                    {
                      step: "1",
                      title: "Add your subjects",
                      desc: "Click '+ Add Subject' to add more subjects. You can add as many as you need.",
                    },
                    {
                      step: "2",
                      title: "Rename subjects",
                      desc: "Click on the subject name to edit it. Type your actual subject name like 'Mathematics' or 'Physics'.",
                    },
                    {
                      step: "3",
                      title: "Set credits",
                      desc: "Choose the credit hours (1-6) for each subject. Most theory subjects are 3-4 credits, labs are 1-2.",
                    },
                    {
                      step: "4",
                      title: "Select your expected grade",
                      desc: "Pick the grade you expect to get (O, A+, A, B+, B, C, P, or F).",
                    },
                    {
                      step: "5",
                      title: "See your SGPA instantly",
                      desc: "Your SGPA updates automatically as you make changes!",
                    },
                  ].map((item) => (
                    <div key={item.step} className="flex gap-3">
                      <div className="w-7 h-7 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-sm flex-shrink-0">
                        {item.step}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{item.title}</p>
                        <p className="text-xs text-gray-500">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* How SGPA is calculated */}
                <div className="bg-chitti-yellow/10 border border-chitti-yellow/30 rounded-xl p-4">
                  <h4 className="font-semibold text-chitti-yellow text-sm mb-2">How SGPA is Calculated</h4>
                  <p className="text-xs text-gray-300 mb-2">
                    Each grade has points: O=10, A+=9, A=8, B+=7, B=6, C=5, P=4, F=0
                  </p>
                  <div className="bg-gray-800/50 rounded-lg p-2 font-mono text-xs text-center">
                    SGPA = Σ (Grade Points × Credits) / Σ Credits
                  </div>
                  <p className="text-[10px] text-gray-500 mt-2">
                    Example: If you have Math (4 cr, A=8) and Physics (3 cr, A+=9):<br/>
                    SGPA = (8×4 + 9×3) / (4+3) = (32+27) / 7 = 8.43
                  </p>
                </div>

                {/* Delete subjects */}
                <div className="bg-gray-800/30 rounded-lg p-3 flex items-center gap-3">
                  <Trash2 className="w-5 h-5 text-red-400" />
                  <p className="text-xs text-gray-400">
                    Click the <span className="text-red-400">trash icon</span> to remove a subject
                  </p>
                </div>

                <button
                  onClick={() => setShowManualGuide(false)}
                  className="w-full py-3 bg-chitti-yellow text-black font-medium rounded-lg hover:bg-chitti-yellow/90 transition-colors"
                >
                  Got it!
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
