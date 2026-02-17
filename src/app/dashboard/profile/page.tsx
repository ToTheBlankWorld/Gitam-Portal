"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import {
  User,
  Mail,
  Phone,
  GraduationCap,
  Calendar,
  Building2,
  Shield,
  Bell,
  Moon,
  Sun,
  Loader2,
  RefreshCw,
  BookOpen,
  TrendingUp,
  Receipt,
  CreditCard,
  Briefcase,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BlurredContactDetails } from "@/components/dashboard/blurred-contact-details";
import { cn } from "@/lib/utils";

interface ProfileData {
  registrationNumber?: string;
  name?: string;
  email?: string;
  mobile?: string;
  fatherName?: string;
  photoUrl?: string;
  campus?: string;
  college?: string;
  batch?: string;
  degree?: string;
  program?: string;
  branch?: string;
  section?: string;
  semester?: number;
  gender?: string;
  parentMobile?: string;
}

interface FeePayment {
  transactionId: string;
  paymentDate: string;
  amount: number;
  description?: string;
  status?: string;
}

interface FeeData {
  tuitionFees: FeePayment[];
  otherFees: FeePayment[];
  examFees: FeePayment[];
  placementFees: FeePayment[];
}

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState<"personal" | "academic" | "fees" | "settings">("personal");
  const [isDark, setIsDark] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [attendance, setAttendance] = useState<number>(0);
  const [cgpa, setCgpa] = useState<number>(0);
  const [fees, setFees] = useState<FeeData | null>(null);
  const [loggedInUserRole, setLoggedInUserRole] = useState<string>("user");
  const [notifications, setNotifications] = useState({
    attendance: true,
    results: true,
    assignments: true,
    announcements: false,
    email: true,
    push: false,
  });

  useEffect(() => {
    // First fetch the logged-in user's role
    const loggedInEmail = localStorage.getItem("userEmail");
    if (loggedInEmail) {
      fetch("/api/auth/check-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loggedInEmail }),
      })
        .then(res => res.json())
        .then(data => {
          setLoggedInUserRole(data.role || "user");
        })
        .catch(err => console.error("Error fetching user role:", err));
    }
    
    // Then fetch the student profile
    fetchProfile();
  }, []);;

  const fetchProfile = async () => {
    try {
      // Fetch profile, attendance, results, and fees in parallel
      const [profileRes, attendanceRes, resultsRes, feesRes] = await Promise.all([
        fetch("/api/v2/student/profile"),
        fetch("/api/v2/student/attendance"),
        fetch("/api/v2/student/results"),
        fetch("/api/v2/student/fees"),
      ]);

      const [profileData, attendanceData, resultsData, feesData] = await Promise.all([
        profileRes.json(),
        attendanceRes.json(),
        resultsRes.json(),
        feesRes.json(),
      ]);

      if (profileData.success) {
        setProfile(profileData.profile);
      }

      if (attendanceData.success) {
        setAttendance(attendanceData.overall || 0);
      }

      if (resultsData.success) {
        // Use latestCgpa from the new v2 API
        setCgpa(parseFloat(resultsData.latestCgpa) || 0);
      }

      if (feesData.success) {
        // Map from API structure (transactions object) to profile page structure
        const mapToPayments = (txns: Array<{id: string; date: string; amount: number; type: string}>) => 
          txns?.map(t => ({
            transactionId: t.id,
            paymentDate: t.date,
            amount: t.amount,
            description: t.type,
          })) || [];

        const tuitionPayments = mapToPayments(feesData.transactions?.tuition);
        const hostelPayments = mapToPayments(feesData.transactions?.hostel);
        const evaluationPayments = mapToPayments(feesData.transactions?.evaluation);
        const othersPayments = mapToPayments(feesData.transactions?.others);

        const hasData = tuitionPayments.length > 0 || hostelPayments.length > 0 || 
                        evaluationPayments.length > 0 || othersPayments.length > 0;
        
        if (hasData) {
          setFees({
            tuitionFees: tuitionPayments,
            otherFees: othersPayments,
            examFees: evaluationPayments,
            placementFees: hostelPayments, // hostel fees go to placement for now
          });
        } else {
          // Demo data
          setFees({
            tuitionFees: [
              { transactionId: "TXN2024001", paymentDate: "15-Jan-2024", amount: 150000, description: "Semester 5 Tuition" },
            ],
            otherFees: [
              { transactionId: "OTH2024001", paymentDate: "10-Jan-2024", amount: 5000, description: "Library Fee" },
            ],
            examFees: [
              { transactionId: "EXM2024001", paymentDate: "01-Feb-2024", amount: 2500, description: "Mid Semester Exam" },
            ],
            placementFees: [],
          });
        }
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchProfile();
    setRefreshing(false);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const calculateTotal = (payments: FeePayment[]) => {
    return payments.reduce((sum, p) => sum + p.amount, 0);
  };

  const totalFeesPaid = fees 
    ? calculateTotal([
        ...fees.tuitionFees,
        ...fees.otherFees,
        ...fees.examFees,
        ...fees.placementFees,
      ])
    : 0;

  // Generate email from registration number if not available
  const email = profile?.email || 
    (profile?.name && profile?.registrationNumber 
      ? `${profile.name.split(' ')[0].toLowerCase()}.${profile.registrationNumber}@gitam.in`
      : undefined);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-chitti-yellow" />
          <p className="text-gray-400">Loading profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Header Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card overflow-hidden"
      >
        {/* Banner */}
        <div className="h-36 bg-gradient-to-br from-chitti-yellow/40 via-chitti-yellow/20 to-transparent relative">
          <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
          <div className="absolute inset-0 bg-gradient-to-t from-chitti-dark via-chitti-dark/80 to-transparent" />
          <div className="absolute top-4 right-4 flex gap-2 z-10">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDark(!isDark)}
              className="border-gray-700 bg-black/30 backdrop-blur-sm"
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={refreshing}
              className="border-gray-700 bg-black/30 backdrop-blur-sm"
            >
              <RefreshCw className={cn("w-4 h-4 mr-2", refreshing && "animate-spin")} />
              Refresh
            </Button>
          </div>
        </div>
        
        {/* Profile Info */}
        <div className="px-6 pb-6 relative z-10">
          <div className="flex flex-col sm:flex-row gap-6 -mt-16">
            {/* Avatar */}
            <div className="relative group">
              <div className="w-28 h-28 rounded-full border-4 border-chitti-dark bg-gray-800 overflow-hidden shadow-xl shadow-black/30">
                {profile?.photoUrl ? (
                  <img
                    src={profile.photoUrl}
                    alt={profile.name || "Student"}
                    className="object-cover w-full h-full"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name || "Student")}&background=f7ad19&color=121212&size=112`;
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-chitti-yellow/30 to-chitti-yellow/10">
                    <User className="w-14 h-14 text-chitti-yellow" />
                  </div>
                )}
              </div>
              {/* Status indicator */}
              <div className="absolute bottom-1 right-1 w-5 h-5 bg-green-500 rounded-full border-2 border-chitti-dark" />
            </div>
            
            {/* Info */}
            <div className="flex-1 pt-4 sm:pt-10">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-white">{profile?.name || "Student"}</h1>
                  <p className="text-gray-400 mt-1">
                    <span className="font-mono text-chitti-yellow">{profile?.registrationNumber}</span>
                    {profile?.branch && <span className="text-gray-500"> • {profile.branch}</span>}
                  </p>
                </div>
                
                {/* Quick Stats Badges */}
                <div className="flex gap-2">
                  {cgpa > 0 && (
                    <div className="px-3 py-1.5 rounded-xl bg-green-500/10 border border-green-500/20">
                      <p className="text-[10px] text-gray-400 uppercase tracking-wide">CGPA</p>
                      <p className="text-lg font-bold text-green-400">{cgpa.toFixed(2)}</p>
                    </div>
                  )}
                  {attendance > 0 && (
                    <div className={cn(
                      "px-3 py-1.5 rounded-xl border",
                      attendance >= 75 
                        ? "bg-blue-500/10 border-blue-500/20" 
                        : "bg-red-500/10 border-red-500/20"
                    )}>
                      <p className="text-[10px] text-gray-400 uppercase tracking-wide">Attendance</p>
                      <p className={cn(
                        "text-lg font-bold",
                        attendance >= 75 ? "text-blue-400" : "text-red-400"
                      )}>{Math.round(attendance)}%</p>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Quick Stats */}
              <div className="flex flex-wrap gap-4 mt-4">
                <div className="flex items-center gap-2 text-sm text-gray-300">
                  <Building2 className="w-4 h-4 text-chitti-yellow" />
                  <span>{profile?.campus || "GITAM"}</span>
                </div>
                {profile?.semester && (
                  <div className="flex items-center gap-2 text-sm">
                    <BookOpen className="w-4 h-4 text-gray-400" />
                    <span>Semester {profile.semester}</span>
                  </div>
                )}
                {profile?.batch && (
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <span>Batch {profile.batch}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {[
          { id: "personal", label: "Personal Details", icon: User },
          { id: "academic", label: "Academic Info", icon: GraduationCap },
          ...(loggedInUserRole === "admin" || loggedInUserRole === "owner" ? [{ id: "fees", label: "Fee History", icon: Receipt }] : []),
          { id: "settings", label: "Preferences", icon: Shield },
        ].map((tab) => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? "default" : "outline"}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={cn(
              "flex-shrink-0",
              activeTab === tab.id && "bg-blue-600 text-white hover:bg-blue-700"
            )}
          >
            <tab.icon className="w-4 h-4 mr-2" />
            {tab.label}
          </Button>
        ))}
      </div>

      {/* Content */}
      {activeTab === "personal" && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Personal Details */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card p-6 space-y-4"
          >
            <h3 className="font-semibold flex items-center gap-2">
              <User className="w-5 h-5 text-chitti-yellow" />
              Personal Details
            </h3>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground text-sm">Full Name</Label>
                  <p className="font-medium">{profile?.name || "--"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-sm">Registration No.</Label>
                  <p className="font-medium">{profile?.registrationNumber || "--"}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground text-sm">Gender</Label>
                  <p className="font-medium">{profile?.gender || "--"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-sm">College</Label>
                  <p className="font-medium">{profile?.college || "GITAM University"}</p>
                </div>
              </div>
              
              <div>
                <Label className="text-muted-foreground text-sm">Email</Label>
                <p className="font-medium">{profile?.email || "--"}</p>
              </div>
            </div>
          </motion.div>

          {/* Contact Details */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass-card p-6 space-y-4"
          >
            <h3 className="font-semibold flex items-center gap-2">
              <Mail className="w-5 h-5 text-chitti-yellow" />
              Contact Details
            </h3>
            
            <BlurredContactDetails
              fatherName={profile?.fatherName}
              mobile={profile?.mobile}
              parentMobile={profile?.parentMobile}
              campus={profile?.campus}
              isAdmin={loggedInUserRole === "admin" || loggedInUserRole === "owner"}
            />
          </motion.div>
        </div>
      )}

      {activeTab === "academic" && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Program Details */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card p-6 space-y-4"
          >
            <h3 className="font-semibold flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-chitti-yellow" />
              Program Details
            </h3>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground text-sm">Program</Label>
                  <p className="font-medium">{profile?.program || profile?.degree || "--"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-sm">Branch</Label>
                  <p className="font-medium">{profile?.branch || "--"}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground text-sm">Campus</Label>
                  <p className="font-medium">{profile?.campus || "--"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-sm">Section</Label>
                  <p className="font-medium">{profile?.section || "--"}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground text-sm">Semester</Label>
                  <p className="font-medium">{profile?.semester || "--"}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground text-sm">Batch</Label>
                  <p className="font-medium">{profile?.batch || "--"}</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Academic Stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass-card p-6 space-y-4"
          >
            <h3 className="font-semibold flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-chitti-yellow" />
              Academic Performance
            </h3>
            
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <Label className="text-muted-foreground">CGPA</Label>
                  <span className="font-medium">{cgpa > 0 ? cgpa.toFixed(2) : "--"}/10</span>
                </div>
                <Progress 
                  value={(cgpa / 10) * 100} 
                  className="h-3"
                  indicatorClassName={cn(
                    cgpa >= 9 ? "bg-green-500" :
                    cgpa >= 8 ? "bg-chitti-yellow" :
                    cgpa >= 7 ? "bg-blue-500" :
                    cgpa >= 6 ? "bg-orange-500" : "bg-red-500"
                  )}
                />
              </div>
              
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <Label className="text-muted-foreground">Attendance</Label>
                  <span className="font-medium">{attendance > 0 ? attendance.toFixed(1) : "--"}%</span>
                </div>
                <Progress 
                  value={attendance} 
                  className="h-3"
                  indicatorClassName={cn(
                    attendance >= 75 ? "bg-green-500" :
                    attendance >= 65 ? "bg-orange-500" : "bg-red-500"
                  )}
                />
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {activeTab === "fees" && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Fee Summary */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Receipt className="w-5 h-5 text-chitti-yellow" />
                Fee Payment History
              </h3>
              <Badge variant="outline" className="text-green-500 border-green-500">
                Total Paid: {formatCurrency(totalFeesPaid)}
              </Badge>
            </div>
            
            <Tabs defaultValue="tuition" className="w-full">
              <TabsList className="grid w-full grid-cols-4 mb-4">
                <TabsTrigger value="tuition" className="text-xs sm:text-sm">
                  <CreditCard className="h-4 w-4 mr-1 hidden sm:block" />
                  Tuition
                </TabsTrigger>
                <TabsTrigger value="exam" className="text-xs sm:text-sm">
                  <GraduationCap className="h-4 w-4 mr-1 hidden sm:block" />
                  Exam
                </TabsTrigger>
                <TabsTrigger value="other" className="text-xs sm:text-sm">
                  <Receipt className="h-4 w-4 mr-1 hidden sm:block" />
                  Other
                </TabsTrigger>
                <TabsTrigger value="placement" className="text-xs sm:text-sm">
                  <Briefcase className="h-4 w-4 mr-1 hidden sm:block" />
                  Placement
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="tuition">
                <PaymentList payments={fees?.tuitionFees || []} formatCurrency={formatCurrency} />
              </TabsContent>
              
              <TabsContent value="exam">
                <PaymentList payments={fees?.examFees || []} formatCurrency={formatCurrency} />
              </TabsContent>
              
              <TabsContent value="other">
                <PaymentList payments={fees?.otherFees || []} formatCurrency={formatCurrency} />
              </TabsContent>
              
              <TabsContent value="placement">
                <PaymentList payments={fees?.placementFees || []} formatCurrency={formatCurrency} />
              </TabsContent>
            </Tabs>
          </div>
        </motion.div>
      )}

      {activeTab === "settings" && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Appearance */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card p-6 space-y-4"
          >
            <h3 className="font-semibold flex items-center gap-2">
              <Moon className="w-5 h-5 text-chitti-yellow" />
              Appearance
            </h3>
            
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Dark Mode</p>
                <p className="text-sm text-muted-foreground">Toggle dark/light theme</p>
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setIsDark(!isDark)}
                className="h-10 w-10"
              >
                {isDark ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </Button>
            </div>
          </motion.div>

          {/* Notifications */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass-card p-6 space-y-4"
          >
            <h3 className="font-semibold flex items-center gap-2">
              <Bell className="w-5 h-5 text-chitti-yellow" />
              Notifications
            </h3>
            
            <div className="space-y-3">
              {Object.entries(notifications).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between">
                  <span className="capitalize text-sm">{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                  <Button
                    variant={value ? "default" : "outline"}
                    size="sm"
                    onClick={() => setNotifications(prev => ({ ...prev, [key]: !value }))}
                    className={cn(
                      "h-8 w-16",
                      value && "bg-chitti-yellow text-black hover:bg-chitti-yellow/90"
                    )}
                  >
                    {value ? "On" : "Off"}
                  </Button>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

// Payment List Component for fees tab
function PaymentList({ 
  payments, 
  formatCurrency 
}: { 
  payments: FeePayment[]; 
  formatCurrency: (amount: number) => string;
}) {
  if (payments.length === 0) {
    return (
      <p className="text-center py-8 text-muted-foreground">
        No payment records found.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {payments.map((payment, index) => (
        <div 
          key={index} 
          className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10"
        >
          <div className="flex-1">
            <p className="font-medium">{payment.description || "Payment"}</p>
            <div className="flex gap-3 text-sm text-muted-foreground">
              <span className="font-mono">{payment.transactionId}</span>
              <span>•</span>
              <span>{payment.paymentDate}</span>
            </div>
          </div>
          <p className="text-lg font-semibold text-green-500 mt-2 sm:mt-0">
            {formatCurrency(payment.amount)}
          </p>
        </div>
      ))}
    </div>
  );
}
