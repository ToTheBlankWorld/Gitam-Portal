  "use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { BookOpen, User, Search, GraduationCap, Calendar, Award, Clock, FileText, CheckCircle, AlertCircle, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

function CoursesPageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <div className="space-y-2">
        <SkeletonBox width={120} height={28} rounded="md" />
        <SkeletonBox width={200} height={16} rounded="sm" />
      </div>

      {/* Main content skeleton */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left side - course list */}
        <div className="lg:w-1/3 space-y-4">
          <SkeletonBox width="100%" height={40} rounded="md" />
          <div className="flex gap-2">
            {[...Array(5)].map((_, i) => (
              <SkeletonBox key={i} width={60} height={32} rounded="md" />
            ))}
          </div>
          <div className="space-y-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="p-4 bg-white/5 rounded-lg space-y-3">
                <SkeletonBox width="80%" height={16} rounded="sm" />
                <SkeletonBox width="50%" height={14} rounded="sm" />
                <SkeletonBox width={60} height={20} rounded="full" />
              </div>
            ))}
          </div>
        </div>

        {/* Right side - course details */}
        <div className="lg:w-2/3">
          <div className="glass rounded-xl p-6 space-y-6">
            <div className="flex items-start gap-4">
              <SkeletonBox width={56} height={56} rounded="lg" />
              <div className="flex-1 space-y-2">
                <SkeletonBox width="70%" height={24} rounded="md" />
                <SkeletonBox width="40%" height={16} rounded="sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="p-4 bg-white/5 rounded-lg space-y-2">
                  <SkeletonBox width={60} height={12} rounded="sm" />
                  <SkeletonBox width={40} height={20} rounded="sm" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface Course {
  courseCode: string;
  courseName: string;
  courseType: string;
  category: string;
  audit: string;
  credits: number;
}

interface Semester {
  semester: number;
  courses: Course[];
}

interface TimetableCourse {
  courseCode: string;
  courseName: string;
  instructor: string;
  credits: number;
  type: string;
  category: string;
}

export default function CoursesPage() {
  const [loading, setLoading] = useState(true);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [currentCourses, setCurrentCourses] = useState<TimetableCourse[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSemester, setSelectedSemester] = useState<number | "current">("current");
  const [selectedCourse, setSelectedCourse] = useState<TimetableCourse | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [coursesRes, timetableRes] = await Promise.all([
        fetch("/api/student/courses"),
        fetch("/api/v2/student/timetable")
      ]);
      
      const coursesData = await coursesRes.json();
      const timetableData = await timetableRes.json();
      
      if (coursesData.success) {
        setSemesters(coursesData.semesters || []);
      }
      
      if (timetableData.success) {
        const courses = timetableData.courseDetails || [];
        setCurrentCourses(courses);
        if (courses.length > 0) {
          setSelectedCourse(courses[0]);
        }
      }
    } catch (error) {
      console.error("Error fetching courses:", error);
    } finally {
      setLoading(false);
    }
  };

  const totalCredits = currentCourses.reduce((sum, c) => sum + (c.credits || 0), 0);

  const filteredCourses = currentCourses.filter(c => 
    c.courseName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.instructor?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return <CoursesPageSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Courses</h1>
        <p className="text-gray-400 mt-1">
          {currentCourses.length} courses enrolled • {totalCredits} total credits
        </p>
      </div>

      {/* Main Content - Split Layout */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left Side - Course List */}
        <div className="lg:w-1/3 space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search courses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white/5 border-white/10"
            />
          </div>

          {/* Semester Filter */}
          <div className="flex gap-2 flex-wrap">
            <Button
              variant={selectedSemester === "current" ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedSemester("current")}
              className={cn(selectedSemester === "current" && "bg-chitti-yellow text-black")}
            >
              Current
            </Button>
            {semesters.slice(-4).reverse().map(sem => (
              <Button
                key={sem.semester}
                variant={selectedSemester === sem.semester ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedSemester(sem.semester)}
                className={cn(selectedSemester === sem.semester && "bg-chitti-yellow text-black")}
              >
                S{sem.semester}
              </Button>
            ))}
          </div>

          {/* Course List */}
          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-2">
            {filteredCourses.map((course, index) => {
              const isLab = course.courseCode.endsWith("P");
              const isSelected = selectedCourse?.courseCode === course.courseCode;

              return (
                <motion.div
                  key={course.courseCode}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => setSelectedCourse(course)}
                  className={cn(
                    "p-3 rounded-lg cursor-pointer transition-all border-l-4",
                    isLab ? "border-purple-500" : "border-chitti-yellow",
                    isSelected 
                      ? "bg-white/10 border-l-4" 
                      : "bg-white/5 hover:bg-white/10"
                  )}
                >
                  <div className="flex items-start justify-between">
                    <span className={cn(
                      "text-xs px-2 py-0.5 rounded-full",
                      isLab ? "bg-purple-500/20 text-purple-400" : "bg-chitti-yellow/20 text-chitti-yellow"
                    )}>
                      {course.courseCode}
                    </span>
                    <span className="text-xs text-gray-500">{course.credits} cr</span>
                  </div>
                  <h3 className="font-medium text-white mt-2 text-sm line-clamp-2">
                    {course.courseName}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1 truncate">
                    {course.instructor}
                  </p>
                </motion.div>
              );
            })}

            {filteredCourses.length === 0 && (
              <div className="text-center py-8 text-gray-400">
                <GraduationCap className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No courses found</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Side - Course Details */}
        <div className="lg:w-2/3">
          {selectedCourse ? (
            <motion.div
              key={selectedCourse.courseCode}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass rounded-xl p-6 space-y-6"
            >
              {/* Course Header */}
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-sm font-medium",
                      selectedCourse.courseCode.endsWith("P") 
                        ? "bg-purple-500/20 text-purple-400" 
                        : "bg-chitti-yellow/20 text-chitti-yellow"
                    )}>
                      {selectedCourse.courseCode}
                    </span>
                    {selectedCourse.category && (
                      <span className="px-3 py-1 rounded-full text-sm bg-white/10 text-gray-400">
                        {selectedCourse.category}
                      </span>
                    )}
                  </div>
                  <h2 className="text-2xl font-bold text-white">
                    {selectedCourse.courseName}
                  </h2>
                </div>
                <button 
                  onClick={() => setSelectedCourse(null)}
                  className="lg:hidden p-2 text-gray-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Course Info Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white/5 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-gray-400 text-sm mb-1">
                    <Award className="h-4 w-4" />
                    Credits
                  </div>
                  <div className="text-2xl font-bold text-white">{selectedCourse.credits}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-gray-400 text-sm mb-1">
                    <User className="h-4 w-4" />
                    Instructor
                  </div>
                  <div className="text-sm font-medium text-white truncate">
                    {selectedCourse.instructor || "TBA"}
                  </div>
                </div>
                <div className="bg-white/5 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-gray-400 text-sm mb-1">
                    <BookOpen className="h-4 w-4" />
                    Type
                  </div>
                  <div className="text-sm font-medium text-white">
                    {selectedCourse.courseCode.endsWith("P") ? "Lab" : "Theory"}
                  </div>
                </div>
                <div className="bg-white/5 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-gray-400 text-sm mb-1">
                    <Clock className="h-4 w-4" />
                    Hours/Week
                  </div>
                  <div className="text-2xl font-bold text-white">
                    {selectedCourse.courseCode.endsWith("P") ? selectedCourse.credits : selectedCourse.credits}
                  </div>
                </div>
              </div>

              {/* Assignments & Quizzes Section */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <FileText className="h-5 w-5 text-chitti-yellow" />
                  Assignments & Quizzes
                </h3>
                
                <div className="bg-white/5 rounded-lg p-6 text-center">
                  <div className="text-gray-400 mb-4">
                    <Calendar className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>No assignments or quizzes data available</p>
                    <p className="text-sm mt-1">Check G-Repo portal for detailed information</p>
                  </div>
                  <a 
                    href="https://login.gitam.edu/gstudent/Courses.aspx"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-chitti-yellow text-black rounded-lg font-medium text-sm hover:bg-chitti-yellow/90 transition-colors"
                  >
                    <BookOpen className="h-4 w-4" />
                    Open G-Repo
                  </a>
                </div>
              </div>

              {/* Course Progress Placeholder */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500" />
                  Course Progress
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-gray-400">Attendance</span>
                      <span className="text-sm font-medium text-chitti-yellow">--</span>
                    </div>
                    <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-chitti-yellow rounded-full" style={{ width: "0%" }} />
                    </div>
                  </div>
                  
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-gray-400">Assignments</span>
                      <span className="text-sm font-medium text-green-500">--</span>
                    </div>
                    <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-green-500 rounded-full" style={{ width: "0%" }} />
                    </div>
                  </div>
                  
                  <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-gray-400">Quizzes</span>
                      <span className="text-sm font-medium text-blue-500">--</span>
                    </div>
                    <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full" style={{ width: "0%" }} />
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="glass rounded-xl p-12 text-center">
              <GraduationCap className="h-16 w-16 mx-auto mb-4 text-gray-600" />
              <h3 className="text-xl font-semibold text-white mb-2">Select a Course</h3>
              <p className="text-gray-400">
                Choose a course from the list to view details, assignments, and quizzes
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Semester History */}
      {semesters.length > 0 && (
        <div className="glass rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Course History by Semester</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {semesters.map(sem => (
              <div 
                key={sem.semester}
                className="bg-white/5 rounded-lg p-4 text-center hover:bg-white/10 transition-colors cursor-pointer"
                onClick={() => setSelectedSemester(sem.semester)}
              >
                <div className="text-2xl font-bold text-chitti-yellow">{sem.semester}</div>
                <div className="text-xs text-gray-400 mt-1">Semester</div>
                <div className="text-sm text-white mt-2">{sem.courses.length} courses</div>
                <div className="text-xs text-gray-500">
                  {sem.courses.reduce((sum, c) => sum + c.credits, 0)} credits
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
