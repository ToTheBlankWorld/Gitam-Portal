"use client";

import { useState, useEffect, useMemo } from "react";
import {
  User,
  GraduationCap,
  Calendar,
  Building2,
  RefreshCw,
  BookOpen,
  TrendingUp,
  Receipt,
  CreditCard,
  Briefcase,
  Award,
  Layers,
  IdCard,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SkeletonBox, SkeletonAvatar } from "@/components/ui/skeleton-loader";
import {
  PageHeader,
  StatTile,
  Panel,
  EmptyState,
  Pill,
} from "@/components/dashboard/page-kit";

interface ProfileData {
  registrationNumber?: string;
  name?: string;
  email?: string;
  mobile?: string;
  fatherName?: string;
  motherName?: string;
  photoUrl?: string;
  campus?: string;
  college?: string;
  batch?: string;
  degree?: string;
  program?: string;
  programs?: string[];
  branch?: string;
  section?: string;
  semester?: number | string;
  gender?: string;
  parentMobile?: string;
  parentEmail?: string;
  dob?: string;
  status?: string;
}

interface FeePayment {
  transactionId: string;
  paymentDate: string;
  amount: number;
  description?: string;
}

interface FeeData {
  tuitionFees: FeePayment[];
  otherFees: FeePayment[];
  examFees: FeePayment[];
  placementFees: FeePayment[];
}

type MainTab = "personal" | "academic" | "fees";
type FeeTab = "tuition" | "exam" | "other" | "placement";

function ProfileSkeleton() {
  return (
    <div className="space-y-6 pb-10">
      <div className="glass p-6 flex flex-col sm:flex-row gap-6">
        <SkeletonAvatar size={112} />
        <div className="flex-1 space-y-3 pt-2">
          <SkeletonBox width={220} height={28} rounded="md" />
          <SkeletonBox width={160} height={16} rounded="sm" />
          <SkeletonBox width="60%" height={14} rounded="sm" />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="glass p-5 space-y-3">
            <SkeletonBox width={80} height={12} rounded="sm" />
            <SkeletonBox width={60} height={26} rounded="md" />
          </div>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-6">
        <SkeletonBox width="100%" height={280} rounded="md" />
        <SkeletonBox width="100%" height={280} rounded="md" />
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState<MainTab>("personal");
  const [feeTab, setFeeTab] = useState<FeeTab>("tuition");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [attendance, setAttendance] = useState<number | null>(null);
  const [cgpa, setCgpa] = useState<number>(0);
  const [credits, setCredits] = useState<string | null>(null);
  const [fees, setFees] = useState<FeeData | null>(null);
  const [loggedInUserRole, setLoggedInUserRole] = useState<string>("user");

  const isAdmin = loggedInUserRole === "admin" || loggedInUserRole === "owner";

  useEffect(() => {
    const loggedInEmail = localStorage.getItem("userEmail");
    if (loggedInEmail) {
      fetch("/api/auth/check-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loggedInEmail }),
      })
        .then((res) => res.json())
        .then((data) => setLoggedInUserRole(data.role || "user"))
        .catch((err) => console.error("Error fetching user role:", err));
    }

    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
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

      if (profileData.success) setProfile(profileData.profile);

      // null means "no source", which is different from a real 0%.
      setAttendance(attendanceData.success ? attendanceData.overall ?? 0 : null);

      if (resultsData.success) {
        setCgpa(parseFloat(resultsData.latestCgpa) || 0);
        setCredits(resultsData.totalCredits ?? null);
      }

      if (feesData.success) {
        const mapToPayments = (
          txns: Array<{ id: string; date: string; amount: number; type: string }>
        ) =>
          txns?.map((t) => ({
            transactionId: t.id,
            paymentDate: t.date,
            amount: t.amount,
            description: t.type,
          })) || [];

        const tuitionPayments = mapToPayments(feesData.transactions?.tuition);
        const evaluationPayments = mapToPayments(feesData.transactions?.evaluation);
        const othersPayments = mapToPayments(feesData.transactions?.others);

        // glearn tags placement charges inside the "other fee" feed, e.g.
        // "PLACEMENT-Training and Placement-14500".
        const isPlacement = (p: FeePayment) =>
          (p.description || "").toUpperCase().startsWith("PLACEMENT");

        setFees({
          tuitionFees: tuitionPayments,
          otherFees: othersPayments.filter((p) => !isPlacement(p)),
          examFees: evaluationPayments,
          placementFees: othersPayments.filter(isPlacement),
        });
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

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);

  const feeBuckets = useMemo(
    () =>
      [
        { id: "tuition" as const, label: "Tuition", icon: CreditCard, rows: fees?.tuitionFees ?? [] },
        { id: "exam" as const, label: "Exam", icon: GraduationCap, rows: fees?.examFees ?? [] },
        { id: "other" as const, label: "Other", icon: Receipt, rows: fees?.otherFees ?? [] },
        {
          id: "placement" as const,
          label: "Placement",
          icon: Briefcase,
          rows: fees?.placementFees ?? [],
        },
      ],
    [fees]
  );

  const totalFeesPaid = feeBuckets.reduce(
    (sum, bucket) => sum + bucket.rows.reduce((s, p) => s + p.amount, 0),
    0
  );

  if (loading) return <ProfileSkeleton />;

  const tabs: Array<{ id: MainTab; label: string; icon: typeof User }> = [
    { id: "personal", label: "Personal", icon: User },
    { id: "academic", label: "Academic", icon: GraduationCap },
    ...(isAdmin ? [{ id: "fees" as const, label: "Fee History", icon: Receipt }] : []),
  ];

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        icon={User}
        title="Student Profile"
        subtitle="Your record as GITAM holds it"
      >
        <Button variant="outline" onClick={handleRefresh} disabled={refreshing}>
          <RefreshCw className={cn("w-4 h-4 mr-2", refreshing && "animate-spin")} />
          Refresh
        </Button>
      </PageHeader>

      {/* Identity card */}
      <div className="glass overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-blue-600/25 via-blue-500/10 to-transparent" />
        <div className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row gap-5 -mt-12">
            <div className="w-28 h-28 rounded-2xl border-4 border-gitamrepo-dark bg-muted overflow-hidden shrink-0 shadow-xl shadow-black/30">
              {profile?.photoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profile.photoUrl}
                  alt={profile.name || "Student"}
                  className="object-cover w-full h-full"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(
                        profile.name || "Student"
                      )}&background=3b82f6&color=ffffff&size=112`;
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-blue-500/10">
                  <User className="w-12 h-12 text-blue-400" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 sm:pt-14">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground truncate">
                {profile?.name || "Student"}
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">
                <span className="font-mono text-blue-400">{profile?.registrationNumber}</span>
                {profile?.branch && <span className="text-muted-foreground/70"> • {profile.branch}</span>}
              </p>

              <div className="flex flex-wrap gap-x-5 gap-y-2 mt-4 text-sm text-foreground/80">
                <span className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-muted-foreground/70" />
                  {profile?.campus || "GITAM"}
                </span>
                {profile?.semester && (
                  <span className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-muted-foreground/70" />
                    Semester {profile.semester}
                  </span>
                )}
                {profile?.batch && (
                  <span className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-muted-foreground/70" />
                    Batch {profile.batch}
                  </span>
                )}
                {profile?.status && (
                  <span className="flex items-center gap-2">
                    <IdCard className="w-4 h-4 text-muted-foreground/70" />
                    {profile.status}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Headline numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          icon={Award}
          label="CGPA"
          value={cgpa > 0 ? cgpa.toFixed(2) : "--"}
          hint="Out of 10"
          tone={cgpa > 0 ? "good" : "default"}
        />
        <StatTile
          icon={Layers}
          label="Credits"
          value={credits ?? "--"}
          hint="Cumulative, as graded"
        />
        <StatTile
          icon={BookOpen}
          label="Semester"
          value={profile?.semester ?? "--"}
          hint={profile?.section ? `Section ${profile.section}` : undefined}
        />
        <StatTile
          icon={TrendingUp}
          label="Attendance"
          value={attendance === null ? "--" : `${Math.round(attendance)}%`}
          hint={attendance === null ? "Coming soon" : "Overall"}
          tone={attendance !== null && attendance < 75 ? "critical" : "default"}
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        {tabs.map((tab) => (
          <Pill
            key={tab.id}
            active={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            label={tab.label}
            icon={tab.icon}
          />
        ))}
      </div>

      {activeTab === "personal" && (
        <div className="grid grid-cols-1 gap-6">
          <Panel icon={User} title="Personal details">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
              <Field label="Full name" value={profile?.name} className="col-span-2" />
              <Field label="Registration no." value={profile?.registrationNumber} mono />
              {/*
                TEMPORARILY HIDDEN (upstream college API unreliable for these
                fields - do not show placeholders, do not render empty rows).
                The API payload still carries them, so restoring is just
                uncommenting these blocks:
                  <Field label="Gender" value={profile?.gender} />
                  <Field label="Date of birth" value={profile?.dob} />
                  <Field label="Email" value={profile?.email} className="col-span-2" />
              */}
              <Field label="College" value={profile?.college || "GITAM University"} className="col-span-2" />
            </dl>
          </Panel>

          {/*
            TEMPORARILY HIDDEN (upstream college API unreliable for contact
            fields): the whole Contact details panel. Restore with:
              <Panel icon={Mail} title="Contact details">
                <BlurredContactDetails
                  fatherName={profile?.fatherName}
                  mobile={profile?.mobile}
                  parentMobile={profile?.parentMobile}
                  campus={profile?.campus}
                  isAdmin={isAdmin}
                />
              </Panel>
            and re-add the Mail / BlurredContactDetails imports.
          */}
        </div>
      )}

      {activeTab === "academic" && (
        <div className="grid md:grid-cols-2 gap-6">
          <Panel icon={GraduationCap} title="Program details">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
              <Field
                label="Program"
                value={profile?.program || profile?.degree}
                className="col-span-2"
              />
              <Field label="Branch" value={profile?.branch} className="col-span-2" />
              <Field label="Campus" value={profile?.campus} />
              <Field label="Section" value={profile?.section} />
              <Field label="Semester" value={profile?.semester} />
              <Field label="Batch" value={profile?.batch} />
            </dl>

            {profile?.programs && profile.programs.length > 1 && (
              <div className="mt-5 pt-4 border-t border-border/60">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/70 mb-2">
                  Registered programs
                </p>
                <div className="flex flex-wrap gap-2">
                  {profile.programs.map((p) => (
                    <span
                      key={p}
                      className="px-2.5 py-1 rounded-lg bg-foreground/[0.05] text-xs text-foreground/80"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Panel>

          <Panel icon={TrendingUp} title="Academic performance">
            <Meter
              label="CGPA"
              display={cgpa > 0 ? `${cgpa.toFixed(2)} / 10` : "--"}
              percent={(cgpa / 10) * 100}
              tone={cgpa >= 8 ? "good" : cgpa >= 6 ? "default" : "critical"}
            />

            <div className="h-5" />

            {attendance === null ? (
              <div className="rounded-xl bg-foreground/[0.05] p-6 flex flex-col items-center text-center gap-2">
                <div className="p-2.5 rounded-full bg-blue-500/10">
                  <Clock className="h-5 w-5 text-blue-400" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  Attendance coming soon
                </p>
              </div>
            ) : (
              <Meter
                label="Attendance"
                display={`${attendance.toFixed(1)}%`}
                percent={attendance}
                tone={attendance >= 75 ? "good" : attendance >= 65 ? "warning" : "critical"}
              />
            )}
          </Panel>
        </div>
      )}

      {activeTab === "fees" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {feeBuckets.map((bucket) => (
              <StatTile
                key={bucket.id}
                icon={bucket.icon}
                label={bucket.label}
                value={formatCurrency(bucket.rows.reduce((s, p) => s + p.amount, 0))}
                hint={`${bucket.rows.length} payment${bucket.rows.length === 1 ? "" : "s"}`}
              />
            ))}
          </div>

          <Panel
            icon={Receipt}
            title="Fee payment history"
            subtitle={`Total paid ${formatCurrency(totalFeesPaid)}`}
          >
            <div className="flex gap-2 flex-wrap mb-4">
              {feeBuckets.map((bucket) => (
                <Pill
                  key={bucket.id}
                  active={feeTab === bucket.id}
                  onClick={() => setFeeTab(bucket.id)}
                  label={bucket.label}
                  sub={`${bucket.rows.length}`}
                  icon={bucket.icon}
                />
              ))}
            </div>

            <PaymentList
              payments={feeBuckets.find((b) => b.id === feeTab)?.rows ?? []}
              formatCurrency={formatCurrency}
            />
          </Panel>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  mono,
  className,
}: {
  label: string;
  value?: string | number | null;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-[11px] uppercase tracking-wider text-muted-foreground/70">{label}</dt>
      <dd
        className={cn(
          "text-sm text-foreground mt-1 break-words",
          mono && "font-mono"
        )}
      >
        {value === undefined || value === null || value === "" ? "--" : value}
      </dd>
    </div>
  );
}

function Meter({
  label,
  display,
  percent,
  tone,
}: {
  label: string;
  display: string;
  percent: number;
  tone: "good" | "default" | "warning" | "critical";
}) {
  const fill = {
    good: "bg-emerald-500",
    default: "bg-blue-500",
    warning: "bg-amber-500",
    critical: "bg-red-500",
  }[tone];

  return (
    <div>
      <div className="flex justify-between items-baseline mb-2">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="text-sm font-semibold text-foreground tnum">
          {display}
        </span>
      </div>
      <div className="h-2 rounded-full bg-foreground/[0.09] overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", fill)}
          style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
        />
      </div>
    </div>
  );
}

function PaymentList({
  payments,
  formatCurrency,
}: {
  payments: FeePayment[];
  formatCurrency: (amount: number) => string;
}) {
  if (payments.length === 0) {
    return (
      <EmptyState
        icon={Receipt}
        title="No payments recorded"
        body="GITAM has no transaction filed under this category."
      />
    );
  }

  return (
    <div className="space-y-2">
      {payments.map((payment, index) => (
        <div
          key={`${payment.transactionId}-${index}`}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-foreground/[0.05]"
        >
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              {payment.description || "Payment"}
            </p>
            <div className="flex gap-2 text-xs text-muted-foreground/70 mt-0.5">
              <span className="font-mono truncate">{payment.transactionId}</span>
              <span>•</span>
              <span className="shrink-0">{payment.paymentDate}</span>
            </div>
          </div>
          <p className="text-base font-semibold text-emerald-400 tnum shrink-0">
            {formatCurrency(payment.amount)}
          </p>
        </div>
      ))}
    </div>
  );
}
