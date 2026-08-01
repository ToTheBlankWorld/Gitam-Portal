"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Search, User, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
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

interface RateLimitInfo {
  allowed: boolean;
  count: number;
  limit: number;
  remaining: number;
  message: string;
  resetAt?: string;
}

/**
 * Component for searching student profiles
 * Logs all searches to search history
 * Enforces daily rate limiting (5 searches per day for regular users)
 */
export function StudentProfileSearch() {
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [searched, setSearched] = useState(false);
  const [rateLimitInfo, setRateLimitInfo] = useState<RateLimitInfo | null>(null);
  const [checkingLimit, setCheckingLimit] = useState(false);
  const { toast } = useToast();

  // Check rate limit when component mounts
  useEffect(() => {
    checkRateLimit();
  }, []);

  const checkRateLimit = async () => {
    try {
      const userEmail = localStorage.getItem("userEmail");
      if (!userEmail) return;

      setCheckingLimit(true);
      const response = await fetch("/api/student/rate-limit", {
        method: "GET",
        headers: {
          "x-user-email": userEmail,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setRateLimitInfo(data);
      }
    } catch (error) {
      console.error("Error checking rate limit:", error);
    } finally {
      setCheckingLimit(false);
    }
  };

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
      setResult(null); // Clear previous result
      setSearched(false); // Reset searched state first

      // Fetch FRESH rate limit check right before search
      const userEmail = localStorage.getItem("userEmail");
      if (!userEmail) {
        toast({
          title: "Error",
          description: "User email not found",
          variant: "destructive",
        });
        return;
      }

      const limitCheckRes = await fetch("/api/student/rate-limit", {
        method: "GET",
        headers: { "x-user-email": userEmail },
      });

      if (!limitCheckRes.ok) {
        throw new Error("Failed to check rate limit");
      }

      const limitCheck = await limitCheckRes.json();
      setRateLimitInfo(limitCheck);

      // Block search if limit reached
      if (!limitCheck.allowed) {
        setResult(null); // Ensure no old result is shown
        toast({
          title: "⚠️ Daily Limit Reached!",
          description: "You've reached your limit of 5 student searches per day. Try again tomorrow!",
          variant: "destructive",
        });
        return;
      }

      setSearched(true); // Only show results section if limit check passed

      // Note: Search logging and rate limit increment is handled server-side

      // Fetch the student profile
      const response = await fetch(
        `/api/student/profile?regdno=${encodeURIComponent(searchQuery.trim())}`
      );

      if (!response.ok) {
        if (response.status === 429) {
          setResult(null);
          setSearched(false); // Hide the results section
          toast({
            title: "⚠️ Daily Limit Reached!",
            description: "You've reached your limit of 5 student searches per day. Try again tomorrow!",
            variant: "destructive",
          });
          // Refresh rate limit to update UI
          const updatedRes = await fetch("/api/student/rate-limit", {
            method: "GET",
            headers: { "x-user-email": userEmail },
          });
          if (updatedRes.ok) {
            setRateLimitInfo(await updatedRes.json());
          }
          return;
        }
        
        // Handle protected registration
        if (response.status === 403) {
          const errorData = await response.json();
          if (errorData.error === "PROTECTED_REGISTRATION") {
            setResult(null);
            setSearched(true);
            toast({
              title: "⛔ Access Denied",
              description: errorData.message || "This registration is protected",
              variant: "destructive",
            });
            return;
          }
        }
        
        throw new Error("Student not found");
      }

      const data = await response.json();
      
      if (data.success && data.profile) {
        setResult(data.profile);
        
        // Refresh rate limit after successful search and show warning if limit reached
        await new Promise(resolve => setTimeout(resolve, 500)); // Wait for DB to update
        const updatedLimitRes = await fetch("/api/student/rate-limit", {
          method: "GET",
          headers: { "x-user-email": userEmail },
        });
        if (updatedLimitRes.ok) {
          const updatedLimit = await updatedLimitRes.json();
          setRateLimitInfo(updatedLimit);
          
          if (!updatedLimit.allowed) {
            toast({
              title: "⚠️ Daily Limit Reached!",
              description: "You've reached your limit of 5 student searches per day. Try again tomorrow!",
              variant: "destructive",
            });
          } else {
            toast({
              title: "Success",
              description: `Profile found (${updatedLimit.remaining} searches remaining)`,
            });
          }
        }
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
      {/* Rate Limit Warning */}
      {rateLimitInfo && !rateLimitInfo.allowed && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center gap-3"
        >
          <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
          <div>
            <p className="font-semibold text-red-400">Daily Limit Reached (5/5)</p>
            <p className="text-sm text-red-300">
              You've reached today's limit of 5 student searches.
            </p>
            {rateLimitInfo.resetAt && (
              <p className="text-xs text-red-300 mt-1">
                Resets: {new Date(rateLimitInfo.resetAt).toLocaleString('en-US', { 
                  year: 'numeric', 
                  month: 'short', 
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                  timeZone: 'UTC'
                })} UTC
              </p>
            )}
          </div>
        </motion.div>
      )}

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
            disabled={loading || (rateLimitInfo ? !rateLimitInfo.allowed : false)}
          />
          <Button
            type="submit"
            disabled={loading || (rateLimitInfo ? !rateLimitInfo.allowed : false)}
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

        <div className="mt-3 space-y-2">
          <p className="text-xs text-muted-foreground">
            💡 Searches are automatically logged for your history (kept for 3 days)
          </p>
          {rateLimitInfo && (
            <div className="space-y-1">
              <p className={`text-xs font-semibold ${
                rateLimitInfo.allowed 
                  ? "text-blue-400" 
                  : "text-red-400"
              }`}>
                {rateLimitInfo.allowed
                  ? `📊 Searches today: ${rateLimitInfo.count}/${rateLimitInfo.limit} (${rateLimitInfo.remaining} remaining)`
                  : `⚠️ ${rateLimitInfo.message}`
                }
              </p>
              {rateLimitInfo.resetAt && (
                <p className="text-xs text-muted-foreground/70">
                  ↻ Resets at {new Date(rateLimitInfo.resetAt).toLocaleString('en-US', { 
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                    timeZone: 'UTC'
                  })} UTC
                </p>
              )}
            </div>
          )}
          {checkingLimit && (
            <p className="text-xs text-muted-foreground/70">Checking limit...</p>
          )}
        </div>
      </motion.div>

      {/* Search Results - Only show if search was made AND limit is still available */}
      {searched && rateLimitInfo?.allowed && (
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
                        <User className="h-12 w-12 text-foreground/50" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1">
                    <h3 className="text-2xl font-bold mb-2">{result.name || "N/A"}</h3>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-muted-foreground">Registration No.</p>
                        <p className="font-semibold">{result.registrationNumber}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Branch</p>
                        <p className="font-semibold">{result.branch || "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Semester</p>
                        <p className="font-semibold">{result.semester || "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">CGPA</p>
                        <p className="font-semibold">{result.cgpa || "N/A"}</p>
                      </div>
                      {result.email && (
                        <div className="col-span-2">
                          <p className="text-muted-foreground">Email</p>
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
              <User className="h-12 w-12 text-muted-foreground/70 mx-auto mb-3" />
              <p className="text-muted-foreground">No student found with this registration number</p>
            </Card>
          )}
        </motion.div>
      )}
    </div>
  );
}
