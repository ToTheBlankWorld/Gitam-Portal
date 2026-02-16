"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search, User, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { logSearchHistory } from "@/lib/search-history";
import Image from "next/image";

interface SearchResult {
  registrationNumber?: string;
  name?: string;
  email?: string;
  photoUrl?: string;
  branch?: string;
  semester?: number;
  cgpa?: number;
  section?: string;
  campus?: string;
}

/**
 * Component for searching student profiles
 * Logs all searches to search history
 */
export function StudentProfileSearch() {
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [searched, setSearched] = useState(false);
  const { toast } = useToast();

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!searchQuery.trim()) {
      toast({
        title: "Error",
        description: "Please enter a registration number",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      setSearched(true);
      
      // Log the search to history
      await logSearchHistory(searchQuery.trim());

      // Fetch the student profile
      const response = await fetch(
        `/api/student/profile?regdno=${encodeURIComponent(searchQuery.trim())}`
      );

      if (!response.ok) {
        throw new Error("Student not found");
      }

      const data = await response.json();
      
      if (data.success && data.profile) {
        setResult(data.profile);
        toast({
          title: "Success",
          description: "Profile found",
        });
      } else {
        setResult(null);
        toast({
          title: "Not Found",
          description: "Student profile not found",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Search error:", error);
      setResult(null);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to search",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Form */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-6 rounded-xl"
      >
        <div className="flex items-center gap-3 mb-4">
          <Search className="h-6 w-6 text-blue-500" />
          <h2 className="text-xl font-bold">Search Student Profile</h2>
        </div>

        <form onSubmit={handleSearch} className="flex gap-3">
          <Input
            placeholder="Enter registration number (e.g., 221CS123)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value.toUpperCase())}
            className="flex-1"
            disabled={loading}
          />
          <Button
            type="submit"
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Search className="h-4 w-4 mr-2" />
                Search
              </>
            )}
          </Button>
        </form>

        <p className="text-xs text-gray-400 mt-3">
          💡 Searches are automatically logged for your history (kept for 3 days)
        </p>
      </motion.div>

      {/* Search Results */}
      {searched && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {loading ? (
            <Card className="p-8 glass-card flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-blue-500 mr-3" />
              <span>Searching for student...</span>
            </Card>
          ) : result ? (
            <Card className="glass-card overflow-hidden">
              <div className="p-6 space-y-4">
                <div className="flex gap-6">
                  {/* Photo */}
                  <div className="w-24 h-24 rounded-lg overflow-hidden bg-gradient-to-br from-blue-500 to-purple-600 flex-shrink-0">
                    {result.photoUrl ? (
                      <Image
                        src={result.photoUrl}
                        alt={result.name || "Student"}
                        width={96}
                        height={96}
                        className="w-full h-full object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <User className="h-12 w-12 text-white/50" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1">
                    <h3 className="text-2xl font-bold mb-2">{result.name || "N/A"}</h3>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-gray-400">Registration No.</p>
                        <p className="font-semibold">{result.registrationNumber}</p>
                      </div>
                      <div>
                        <p className="text-gray-400">Branch</p>
                        <p className="font-semibold">{result.branch || "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-gray-400">Semester</p>
                        <p className="font-semibold">{result.semester || "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-gray-400">CGPA</p>
                        <p className="font-semibold">{result.cgpa || "N/A"}</p>
                      </div>
                      {result.email && (
                        <div className="col-span-2">
                          <p className="text-gray-400">Email</p>
                          <p className="font-semibold text-blue-400">{result.email}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <Card className="p-8 glass-card text-center">
              <User className="h-12 w-12 text-gray-500 mx-auto mb-3" />
              <p className="text-gray-400">No student found with this registration number</p>
            </Card>
          )}
        </motion.div>
      )}
    </div>
  );
}
