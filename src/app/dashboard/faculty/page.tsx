"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Users,
  Search,
  Loader2,
  BadgeCheck,
  UserX,
  Download,
  History,
  Info,
  AlertTriangle,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PageHeader, EmptyState, NoticePanel } from "@/components/dashboard/page-kit";

const RECENT_KEY = "faculty_recent_ids";
const RECENT_LIMIT = 8;

type LookupState =
  | { status: "idle" }
  | { status: "loading"; employeeId: string }
  | { status: "found"; employeeId: string; photo: string }
  | { status: "missing"; employeeId: string }
  | { status: "error"; employeeId: string; message: string };

interface LookupResponse {
  success: boolean;
  employeeId?: string;
  found?: boolean;
  photo?: string | null;
  error?: string;
}

export default function FacultyPage() {
  const [empId, setEmpId] = useState("");
  const [result, setResult] = useState<LookupState>({ status: "idle" });
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(RECENT_KEY);
      if (stored) setRecent(JSON.parse(stored));
    } catch {
      // A malformed entry just means there is no history to show.
    }
  }, []);

  const rememberId = useCallback((id: string) => {
    setRecent((prev) => {
      const next = [id, ...prev.filter((r) => r !== id)].slice(0, RECENT_LIMIT);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // Private-mode storage failure is not worth interrupting the lookup.
      }
      return next;
    });
  }, []);

  const lookup = useCallback(
    async (rawId: string) => {
      const id = rawId.trim();
      if (!id) return;

      if (!/^\d{1,10}$/.test(id)) {
        setResult({ status: "error", employeeId: id, message: "Employee ID must be numbers only." });
        return;
      }

      setEmpId(id);
      setResult({ status: "loading", employeeId: id });

      try {
        const response = await fetch(`/api/faculty/lookup?empid=${id}`);
        const data: LookupResponse = await response.json();

        if (!data.success) {
          setResult({
            status: "error",
            employeeId: id,
            message: data.error || "Lookup failed. Try again.",
          });
          return;
        }

        if (data.found && data.photo) {
          setResult({ status: "found", employeeId: id, photo: data.photo });
          rememberId(id);
        } else {
          setResult({ status: "missing", employeeId: id });
        }
      } catch {
        setResult({
          status: "error",
          employeeId: id,
          message: "Network error. Check your connection and try again.",
        });
      }
    },
    [rememberId]
  );

  const clearRecent = () => {
    setRecent([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      // Nothing to do - the in-memory list is already cleared.
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Users}
        title="Faculty Lookup"
        subtitle="Search the GITAM staff directory by employee ID"
      />

      {/* Search */}
      <div className="glass p-6">
        <div className="flex items-center gap-2 mb-4">
          <Search className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">
            Employee ID
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            inputMode="numeric"
            placeholder="e.g. 2001"
            value={empId}
            onChange={(e) => setEmpId(e.target.value.replace(/[^\d]/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && lookup(empId)}
            className="bg-foreground/[0.05] border-border/60 flex-1 h-11 text-base"
          />
          <Button
            onClick={() => lookup(empId)}
            disabled={!empId.trim() || result.status === "loading"}
            className="h-11 px-6 bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40"
          >
            {result.status === "loading" ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Search className="h-4 w-4 mr-2" />
            )}
            Look up
          </Button>
        </div>

        {/* Recent lookups */}
        {recent.length > 0 && (
          <div className="mt-5 pt-4 border-t border-border/60">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
                <History className="h-3.5 w-3.5" />
                Recent
              </div>
              <button
                onClick={clearRecent}
                className="text-xs text-muted-foreground/70 hover:text-foreground/80 transition-colors flex items-center gap-1"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {recent.map((id) => (
                <button
                  key={id}
                  onClick={() => lookup(id)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                    "bg-foreground/[0.05] text-foreground/80 hover:bg-foreground/[0.09] hover:text-foreground",
                    result.status !== "idle" &&
                      result.employeeId === id &&
                      "bg-blue-600/20 text-blue-300"
                  )}
                >
                  {id}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Result */}
      {result.status === "loading" && <ResultSkeleton employeeId={result.employeeId} />}

      {result.status === "found" && (
        <FacultyCard employeeId={result.employeeId} photo={result.photo} />
      )}

      {result.status === "missing" && (
        <NoticePanel
          tone="warning"
          icon={UserX}
          title={`No record for ${result.employeeId}`}
          body="The staff directory has no photo filed against this employee ID. Either the ID does not exist or the record carries no photo."
        />
      )}

      {result.status === "error" && (
        <NoticePanel
          tone="critical"
          icon={AlertTriangle}
          title="Lookup failed"
          body={result.message}
        />
      )}

      {result.status === "idle" && (
        <EmptyState
          icon={Search}
          title="Enter an employee ID to begin"
          body="IDs are numeric and appear on staff profiles and course allocations."
        />
      )}

      {/* What this page can and cannot show */}
      <div className="glass p-4 flex gap-3">
        <Info className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          GITAM publishes no open faculty-details API - every name, department and email
          endpoint sits behind the staff login. The official portrait is the only record
          reachable without credentials, so that is what this lookup returns.
        </p>
      </div>
    </div>
  );
}

function FacultyCard({ employeeId, photo }: { employeeId: string; photo: string }) {
  return (
    <div className="glass p-6 flex flex-col sm:flex-row gap-6">
      {/* Portrait */}
      <div className="w-40 h-40 mx-auto sm:mx-0 flex-shrink-0 rounded-xl overflow-hidden bg-foreground/[0.05] ring-1 ring-border/60">
        {/* Data URI from our own API - next/image optimisation adds nothing here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt={`Faculty ${employeeId}`} className="w-full h-full object-cover" />
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0 flex flex-col justify-center text-center sm:text-left">
        <div className="inline-flex items-center gap-1.5 self-center sm:self-start px-2.5 py-1 rounded-full bg-emerald-500/10 mb-3">
          <BadgeCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span className="text-xs font-medium text-emerald-400">Record found</span>
        </div>

        <p className="text-xs uppercase tracking-wider text-muted-foreground/70">Employee ID</p>
        <p className="text-2xl font-semibold tracking-tight text-foreground tnum">
          {employeeId}
        </p>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          <Field label="Source" value="GITAM staff directory" />
          <Field label="Portrait" value="On record" />
        </div>

        <div className="mt-5 flex flex-wrap gap-2 justify-center sm:justify-start">
          <a href={photo} download={`faculty-${employeeId}.jpg`}>
            <Button
              variant="ghost"
              size="sm"
              className="text-foreground/80 hover:text-foreground bg-foreground/[0.05] hover:bg-foreground/[0.09]"
            >
              <Download className="h-4 w-4 mr-2" />
              Download photo
            </Button>
          </a>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-foreground/[0.05] px-3 py-2">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground/70">{label}</p>
      <p className="text-sm text-foreground mt-0.5">{value}</p>
    </div>
  );
}


function ResultSkeleton({ employeeId }: { employeeId: string }) {
  return (
    <div className="glass p-6 flex flex-col sm:flex-row gap-6">
      <div className="w-40 h-40 mx-auto sm:mx-0 rounded-xl bg-foreground/[0.05] animate-pulse flex items-center justify-center">
        <Loader2 className="h-6 w-6 text-muted-foreground/60 animate-spin" />
      </div>
      <div className="flex-1 flex flex-col justify-center gap-3">
        <div className="h-3 w-24 rounded bg-foreground/[0.05] animate-pulse" />
        <div className="h-8 w-40 rounded bg-foreground/[0.05] animate-pulse" />
        <p className="text-sm text-muted-foreground/70">Checking the staff directory for {employeeId}...</p>
      </div>
    </div>
  );
}
