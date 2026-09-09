"use client";

import { useState, useEffect } from "react";
import {
  Building2,
  RefreshCw,
  AlertTriangle,
  Home,
  KeyRound,
  Calendar,
  DoorOpen,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  PageHeader,
  StatTile,
  EmptyState,
  NoticePanel,
} from "@/components/dashboard/page-kit";
import { SkeletonBox } from "@/components/ui/skeleton-loader";
import type { GlearnResidence } from "@/lib/gitam/glearn";

function ResidenceSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <SkeletonBox key={i} width="100%" height={96} rounded="lg" />
        ))}
      </div>
      <SkeletonBox width="100%" height={220} rounded="lg" />
    </div>
  );
}

const MONTH_ABBR = [
  "jan", "feb", "mar", "apr", "may", "jun",
  "jul", "aug", "sep", "oct", "nov", "dec",
];

/** "26-Jun-2024" -> "Jun 26, 2024" (glearn's date format, null-safe). */
function formatAllocatedOn(raw: string): string {
  const parts = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})/.exec(raw.trim());
  if (!parts) return raw;
  const day = parts[1].padStart(2, "0");
  const monthNum = MONTH_ABBR.indexOf(parts[2].toLowerCase());
  const month = monthNum >= 0 ? MONTH_ABBR[monthNum] : "";
  const year = parts[3];
  return month ? `${month[0].toUpperCase()}${month.slice(1)} ${day}, ${year}` : raw;
}

export function StudentResidence() {
  const [residence, setResidence] = useState<GlearnResidence | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch("/api/v2/student/residence", { cache: "no-store" });
      const json = await response.json();

      if (!response.ok || !json.success) {
        setResidence(null);
        setError(json.error || "Failed to fetch residence details");
        return;
      }

      setResidence(json.data ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const isHostler = Boolean(residence?.hostler && (residence.hostel || residence.room));

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        icon={Home}
        title="Residence"
        subtitle="Hostel allotment and room details"
      >
        <Button variant="outline" onClick={fetchData} disabled={loading}>
          <RefreshCw className={cn("w-4 h-4 mr-2", loading && "animate-spin")} />
          Refresh
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile
          icon={Building2}
          label="Hostel"
          value={residence?.hostel || "--"}
          hint="building / block"
          index={1}
        />
        <StatTile
          icon={DoorOpen}
          label="Room"
          value={residence?.room || "--"}
          hint="room number"
          index={2}
        />
        <StatTile
          icon={MapPin}
          label="Floor / Block"
          value={residence?.flooredBlock || "--"}
          hint="floor or hall"
          index={3}
        />
        <StatTile
          icon={Calendar}
          label="Allocated"
          value={residence?.allocatedOn ? formatAllocatedOn(residence.allocatedOn) : "--"}
          hint="allotment date"
          index={4}
        />
      </div>

      {error && (
        <NoticePanel
          tone="critical"
          icon={AlertTriangle}
          title="Could not load residence details"
          body={error}
          action={
            <Button variant="outline" size="sm" onClick={fetchData}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Retry
            </Button>
          }
        />
      )}

      {loading && <ResidenceSkeleton />}

      {!loading && !error && !isHostler && (
        <EmptyState
          icon={Home}
          title="No hostel allotment"
          body="There is no hostel room assigned to this registration number. If you live off campus, you can ignore this page."
        />
      )}

      {!loading && !error && isHostler && residence && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Current allotment - keycard style */}
          <div className="glass beam-border relative overflow-hidden p-6">
            <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-primary/20 to-transparent pointer-events-none" aria-hidden="true" />

            <div className="relative">
              <div className="flex items-center justify-between mb-5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                  <KeyRound className="w-3.5 h-3.5" />
                  Current allotment
                </span>
                <span className="text-[11px] text-muted-foreground/60 tnum">Reg: {residence.regdno}</span>
              </div>

              <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-gradient leading-tight">
                {residence.hostel}
              </div>
              <p className="text-sm text-muted-foreground mt-1 truncate">
                {residence.flooredBlock ? `${residence.flooredBlock} · ` : ""}
                Room {residence.room}
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/[0.04] ring-1 ring-border/60 p-3">
                  <DoorOpen className="w-4 h-4 text-primary mb-1.5" />
                  <p className="text-[11px] text-muted-foreground">Room number</p>
                  <p className="text-lg font-semibold tnum">{residence.room || "—"}</p>
                </div>
                <div className="rounded-xl bg-white/[0.04] ring-1 ring-border/60 p-3">
                  <Calendar className="w-4 h-4 text-primary mb-1.5" />
                  <p className="text-[11px] text-muted-foreground">Allocated on</p>
                  <p className="text-lg font-semibold tnum">
                    {residence.allocatedOn ? formatAllocatedOn(residence.allocatedOn) : "—"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Context panel */}
          <div className="glass p-6">
            <div className="flex items-center gap-2.5 mb-4">
              <span className="grid place-items-center h-8 w-8 rounded-lg bg-primary/10">
                <Building2 className="h-4 w-4 text-primary" />
              </span>
              <h3 className="text-sm font-semibold tracking-tight">About your residence</h3>
            </div>

            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-3">
                <KeyRound className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <span className="text-muted-foreground">
                  You are registered as a <span className="text-foreground font-medium">hosteller</span> at{" "}
                  <span className="text-foreground font-medium">{residence.hostel}</span>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <DoorOpen className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <span className="text-muted-foreground">
                  Your assigned room is <span className="text-foreground font-medium">{residence.room}</span>
                  {residence.flooredBlock ? ` on ${residence.flooredBlock}` : ""}.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <span className="text-muted-foreground">
                  This allotment is recorded since{" "}
                  <span className="text-foreground font-medium">
                    {residence.allocatedOn ? formatAllocatedOn(residence.allocatedOn) : "the start of the academic year"}
                  </span>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-muted-foreground/70 mt-0.5 shrink-0" />
                <span className="text-muted-foreground">
                  For gate entries and check-out records, see the{" "}
                  <a href="/dashboard/security" className="text-primary hover:underline">
                    Security Log
                  </a>.
                </span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}