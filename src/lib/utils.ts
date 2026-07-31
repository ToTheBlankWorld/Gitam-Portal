import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatTime(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const formattedHours = hours % 12 || 12;
  return `${formattedHours}:${minutes.toString().padStart(2, "0")} ${period}`;
}

export function getAttendanceColor(percentage: number): string {
  if (percentage >= 85) return "text-green-500";
  if (percentage >= 75) return "text-gitamrepo-blue";
  if (percentage >= 60) return "text-orange-500";
  return "text-red-500";
}

export function getAttendanceProgressColor(percentage: number): string {
  if (percentage >= 85) return "bg-green-500";
  if (percentage >= 75) return "bg-gitamrepo-blue";
  if (percentage >= 60) return "bg-orange-500";
  return "bg-red-500";
}

export function getGradeColor(grade: string): string {
  if (["S", "A+", "A"].includes(grade)) return "text-green-500";
  if (["B+", "B"].includes(grade)) return "text-gitamrepo-blue";
  if (["C+", "C"].includes(grade)) return "text-orange-500";
  return "text-red-500";
}

export function calculateAttendancePercentage(
  present: number,
  total: number
): number {
  if (total === 0) return 0;
  return Math.round((present / total) * 100 * 100) / 100;
}

export function calculateClassesToAttend(
  currentPresent: number,
  currentTotal: number,
  targetPercentage: number = 75
): number {
  // Formula: (P + x) / (T + x) >= target/100
  // Solving for x: x >= (target * T - 100 * P) / (100 - target)
  const numerator = targetPercentage * currentTotal - 100 * currentPresent;
  const denominator = 100 - targetPercentage;
  
  if (denominator === 0) return 0;
  
  const classesNeeded = Math.ceil(numerator / denominator);
  return Math.max(0, classesNeeded);
}

export function calculateClassesCanSkip(
  currentPresent: number,
  currentTotal: number,
  targetPercentage: number = 75
): number {
  // Formula: P / (T + x) >= target/100
  // Solving for x: x <= (100 * P / target) - T
  const maxTotal = (100 * currentPresent) / targetPercentage;
  const canSkip = Math.floor(maxTotal - currentTotal);
  return Math.max(0, canSkip);
}

export function predictFutureAttendance(
  currentPresent: number,
  currentTotal: number,
  remainingClasses: number,
  attendanceRate: number = 1 // 1 = attend all, 0.5 = attend half
): number {
  const futurePresent = currentPresent + Math.round(remainingClasses * attendanceRate);
  const futureTotal = currentTotal + remainingClasses;
  return calculateAttendancePercentage(futurePresent, futureTotal);
}

export function calculateCGPA(
  semesters: { sgpa: number; credits: number }[]
): number {
  const totalPoints = semesters.reduce(
    (sum, sem) => sum + sem.sgpa * sem.credits,
    0
  );
  const totalCredits = semesters.reduce((sum, sem) => sum + sem.credits, 0);
  
  if (totalCredits === 0) return 0;
  return Math.round((totalPoints / totalCredits) * 100) / 100;
}

export function gradeToPoints(grade: string): number {
  const gradePoints: Record<string, number> = {
    S: 10,
    "A+": 9,
    A: 8,
    "B+": 7,
    B: 6,
    "C+": 5,
    C: 4,
    D: 3,
    F: 0,
  };
  return gradePoints[grade.toUpperCase()] ?? 0;
}

export function pointsToGrade(points: number): string {
  if (points >= 9.5) return "S";
  if (points >= 8.5) return "A+";
  if (points >= 7.5) return "A";
  if (points >= 6.5) return "B+";
  if (points >= 5.5) return "B";
  if (points >= 4.5) return "C+";
  if (points >= 3.5) return "C";
  if (points >= 2.5) return "D";
  return "F";
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length) + "...";
}

export function generateAvatarUrl(name: string): string {
  const encoded = encodeURIComponent(name);
  return `https://api.dicebear.com/7.x/initials/svg?seed=${encoded}&backgroundColor=f7ad19&textColor=121212`;
}
