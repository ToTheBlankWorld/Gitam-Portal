"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users, Search, Building, User, BookOpen, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { SkeletonBox, SkeletonAvatar } from "@/components/ui/skeleton-loader";

function FacultyPageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <div className="flex items-center gap-3">
        <SkeletonBox width={32} height={32} rounded="md" />
        <SkeletonBox width={100} height={28} rounded="md" />
      </div>

      {/* Search box skeleton */}
      <div className="glass rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <SkeletonBox width={20} height={20} rounded="sm" />
          <SkeletonBox width={220} height={18} rounded="sm" />
        </div>
        <div className="flex gap-3 flex-col sm:flex-row">
          <SkeletonBox width="100%" height={40} rounded="md" className="flex-1" />
          <SkeletonBox width={100} height={40} rounded="md" />
        </div>
      </div>

      {/* Your Faculty section skeleton */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <SkeletonBox width={20} height={20} rounded="sm" />
          <SkeletonBox width={150} height={18} rounded="sm" />
        </div>
        <SkeletonBox width="100%" height={40} rounded="md" />
        
        {/* Faculty grid skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="glass rounded-xl p-6">
              <div className="flex items-center gap-4 mb-4">
                <SkeletonAvatar size={56} />
                <div className="flex-1 space-y-2">
                  <SkeletonBox width="80%" height={16} rounded="sm" />
                  <SkeletonBox width="50%" height={14} rounded="sm" />
                </div>
              </div>
              <div className="space-y-2">
                <SkeletonBox width="60%" height={12} rounded="sm" />
                <SkeletonBox width="40%" height={12} rounded="sm" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface FacultyMember {
  name: string;
  employeeId: string;
  designation?: string;
  department?: string;
  email?: string;
  photoUrl: string | null;
  courses?: string[];
  photoLoaded?: boolean;
  photoError?: boolean;
}

export default function FacultyPage() {
  const [faculty, setFaculty] = useState<FacultyMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [empIdSearch, setEmpIdSearch] = useState("");
  const [customFaculty, setCustomFaculty] = useState<FacultyMember | null>(null);
  const [photoStatus, setPhotoStatus] = useState<Record<string, 'loading' | 'loaded' | 'error'>>({});

  useEffect(() => {
    fetchFaculty();
  }, []);

  const fetchFaculty = async () => {
    try {
      // Use v2 API which gets faculty from mobile API timetable (includes empid)
      const response = await fetch("/api/v2/student/faculty");
      const data = await response.json();
      
      if (data.success && data.faculty && data.faculty.length > 0) {
        setFaculty(data.faculty);
      } else {
        // Fallback to v1 API if v2 fails
        const v1Response = await fetch("/api/student/faculty");
        const v1Data = await v1Response.json();
        if (v1Data.success && v1Data.faculty) {
          setFaculty(v1Data.faculty);
        }
      }
    } catch (error) {
      console.error("Error fetching faculty:", error);
    } finally {
      setLoading(false);
    }
  };

  const searchFacultyByEmpId = () => {
    if (!empIdSearch.trim()) return;
    
    // Use proxy API to avoid CORS issues
    const photoUrl = `/api/faculty-photo?empid=${empIdSearch.trim()}`;
    
    setCustomFaculty({
      name: "Faculty Member",
      employeeId: empIdSearch.trim(),
      photoUrl,
    });
    // Reset photo status for custom search
    setPhotoStatus(prev => ({ ...prev, custom: 'loading' }));
  };

  const filteredFaculty = faculty.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    f.department?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return <FacultyPageSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Users className="h-8 w-8 text-chitti-yellow" />
        <h1 className="text-2xl font-bold text-white dark:text-white light:text-gray-900">Faculty</h1>
      </div>

      {/* Search by Employee ID */}
      <div className="glass rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Search className="h-5 w-5 text-gray-400" />
          <h2 className="font-semibold text-white dark:text-white light:text-gray-900">Look Up Faculty by Employee ID</h2>
        </div>
        
        <div className="flex gap-3 flex-col sm:flex-row">
          <Input
            placeholder="Enter Employee ID (e.g., 12345)"
            value={empIdSearch}
            onChange={(e) => setEmpIdSearch(e.target.value)}
            className="bg-white/5 border-white/10 flex-1"
            onKeyDown={(e) => e.key === "Enter" && searchFacultyByEmpId()}
          />
          <Button onClick={searchFacultyByEmpId} className="bg-chitti-yellow text-black hover:bg-chitti-yellow/90">
            <Search className="h-4 w-4 mr-2" />
            Search
          </Button>
        </div>

        {customFaculty && (
          <div className="mt-4 p-4 bg-white/5 rounded-lg flex items-center gap-4">
            <div className="w-20 h-20 rounded-lg overflow-hidden bg-gradient-to-br from-blue-500 to-purple-600 flex-shrink-0 relative">
              {customFaculty.photoUrl && (
                <Image
                  src={customFaculty.photoUrl}
                  alt={customFaculty.name}
                  width={80}
                  height={80}
                  className={cn(
                    "object-cover w-full h-full transition-opacity duration-300",
                    photoStatus['custom'] === 'loaded' ? "opacity-100" : "opacity-0"
                  )}
                  unoptimized
                  onLoad={() => setPhotoStatus(prev => ({ ...prev, custom: 'loaded' }))}
                  onError={() => setPhotoStatus(prev => ({ ...prev, custom: 'error' }))}
                />
              )}
              {(!customFaculty.photoUrl || photoStatus['custom'] !== 'loaded') && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <User className="h-10 w-10 text-white/50" />
                </div>
              )}
            </div>
            <div>
              <h3 className="font-semibold text-white dark:text-white light:text-gray-900">{customFaculty.name}</h3>
              <p className="text-sm text-gray-400 dark:text-gray-400 light:text-gray-600">Employee ID: {customFaculty.employeeId}</p>
            </div>
          </div>
        )}
      </div>

      {/* Your Course Instructors */}
      <div className="glass rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-white">Your Course Instructors</h2>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search faculty..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white/5 border-white/10"
            />
          </div>
        </div>

        {filteredFaculty.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {filteredFaculty.map((member, index) => (
              <div
                key={`${member.name}-${index}`}
                className="glass rounded-xl overflow-hidden hover:bg-white/10 transition-all group"
              >
                {/* Photo Section - Square aspect ratio */}
                <div className="relative aspect-square bg-gradient-to-br from-blue-600 to-purple-700 overflow-hidden">
                  {member.photoUrl && (
                    <Image
                      src={member.photoUrl}
                      alt={member.name}
                      fill
                      className={cn(
                        "object-cover transition-opacity duration-300",
                        photoStatus[member.employeeId] === 'loaded' ? "opacity-100" : "opacity-0"
                      )}
                      unoptimized
                      onLoad={() => setPhotoStatus(prev => ({ ...prev, [member.employeeId]: 'loaded' }))}
                      onError={() => setPhotoStatus(prev => ({ ...prev, [member.employeeId]: 'error' }))}
                    />
                  )}
                  {/* Show fallback icon only if no photo or photo failed to load */}
                  {(!member.photoUrl || photoStatus[member.employeeId] !== 'loaded') && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-b from-secondary to-secondary/80 shadow-md border border-border/30 flex items-center justify-center">
                        <User className="h-8 w-8 text-foreground" />
                      </div>
                    </div>
                  )}
                </div>

                {/* Info Section - Compact */}
                <div className="p-3">
                  <h3 className="font-semibold text-white text-sm truncate group-hover:text-chitti-yellow transition-colors">
                    {member.name}
                  </h3>
                  
                  {member.employeeId && (
                    <p className="text-[10px] text-gray-500 mt-0.5 font-mono">ID: {member.employeeId}</p>
                  )}

                  {member.courses && member.courses.length > 0 && (
                    <div className="flex items-center gap-1 mt-1.5 text-[10px] text-gray-500">
                      <BookOpen className="h-3 w-3 flex-shrink-0" />
                      <span className="truncate">{member.courses[0]}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 text-gray-400">
            <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No faculty members found</p>
            <p className="text-sm mt-2">Faculty information is extracted from your timetable</p>
          </div>
        )}
      </div>

      {/* Note about photos */}
      <div className="text-center text-sm text-gray-500">
        <p>Faculty photos are loaded from GITAM staff portal.</p>
      </div>
    </div>
  );
}
